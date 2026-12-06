import { pool } from '../config/db';
import { env } from '../config/env';
import type { DischargePayload } from '../types/discharge';

export interface SavedDischargeResult {
  patientId: string;
  encounterId: string;
  mrn: string;
  telegramQrUrl: string;
}

export function buildTelegramQrUrl(mrn: string): string {
  const bot = env.telegramBotUsername || 'ilmu_eubat_bot';
  return `https://t.me/${bot}?start=${encodeURIComponent(mrn)}`;
}

function normalizeHhmm(rawTime: string): string {
  const s = rawTime.trim().toUpperCase();
  const match = /^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/.exec(s);
  if (!match) return rawTime.trim();
  let hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const ampm = match[3];
  if (ampm === 'PM' && hour < 12) hour += 12;
  else if (ampm === 'AM' && hour === 12) hour = 0;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function normalizeScheduleTimes(times?: string[]): string[] {
  if (!Array.isArray(times) || times.length === 0) return ['08:00'];
  return times.map((t) => normalizeHhmm(String(t))).filter(Boolean);
}

export async function saveDischargeRecord(
  payload: DischargePayload
): Promise<SavedDischargeResult> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const { patient, encounter, medications = [], appointments } = payload;
    const dischargeTs = payload.discharge_timestamp || new Date().toISOString();
    const hospitalSource = payload.hospital_source || 'Hospital Cyberjaya (Mock HIS)';

    // 1. Upsert patient master row
    const patientRes = await client.query<{ id: string; mrn: string }>(
      `INSERT INTO patients (
        mrn, full_name, synthetic_ic, preferred_language,
        caregiver_name, caregiver_phone,
        hospital_source, department, doctor_name, diagnosis, discharge_timestamp, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
      ON CONFLICT (mrn) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        synthetic_ic = COALESCE(EXCLUDED.synthetic_ic, patients.synthetic_ic),
        preferred_language = EXCLUDED.preferred_language,
        caregiver_name = COALESCE(EXCLUDED.caregiver_name, patients.caregiver_name),
        caregiver_phone = COALESCE(EXCLUDED.caregiver_phone, patients.caregiver_phone),
        hospital_source = EXCLUDED.hospital_source,
        department = EXCLUDED.department,
        doctor_name = EXCLUDED.doctor_name,
        diagnosis = EXCLUDED.diagnosis,
        discharge_timestamp = EXCLUDED.discharge_timestamp,
        updated_at = NOW()
      RETURNING id, mrn`,
      [
        patient.mrn,
        patient.full_name,
        patient.synthetic_ic || null,
        patient.preferred_language || 'ms',
        patient.caregiver_name || null,
        patient.caregiver_phone || null,
        hospitalSource,
        encounter.department,
        encounter.doctor_name,
        encounter.diagnosis,
        dischargeTs,
      ]
    );

    const patientId = patientRes.rows[0].id;

    // 2. Insert historical encounter row
    const encounterRes = await client.query<{ id: string }>(
      `INSERT INTO encounters (
        patient_id, hospital_source, department, doctor_name, diagnosis,
        discharge_timestamp, farmasi_refill_date, doctor_tca_date,
        fasting_required, doctor_remarks
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING id`,
      [
        patientId,
        hospitalSource,
        encounter.department,
        encounter.doctor_name,
        encounter.diagnosis,
        dischargeTs,
        appointments?.farmasi_refill_date || null,
        appointments?.doctor_tca_date || null,
        Boolean(appointments?.fasting_required),
        appointments?.doctor_remarks || null,
      ]
    );

    const encounterId = encounterRes.rows[0].id;

    // 3. Deactivate previous prescriptions, then insert current encounter's medications
    await client.query(
      `UPDATE prescriptions SET active = FALSE WHERE patient_id = $1 AND active = TRUE`,
      [patientId]
    );

    for (const med of medications) {
      let kkmMedicineId: string | null = null;
      if (med.reg_no || med.mdc_code) {
        const kkmRes = await client.query<{ id: string }>(
          `SELECT id FROM kkm_medicines WHERE reg_no = $1 OR mdc_code = $2 LIMIT 1`,
          [med.reg_no || null, med.mdc_code || null]
        );
        kkmMedicineId = kkmRes.rows[0]?.id || null;
      }

      const totalPills = med.total_pills_dispensed ?? 30;
      await client.query(
        `INSERT INTO prescriptions (
          patient_id, encounter_id, kkm_medicine_id, reg_no, mdc_code,
          product_name, generic_name, dose_per_intake, frequency_per_day,
          meal_instruction, schedule_times, duration_days,
          total_pills_dispensed, remaining_pills, active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13, $13, TRUE)`,
        [
          patientId,
          encounterId,
          kkmMedicineId,
          med.reg_no || null,
          med.mdc_code || null,
          med.product_name,
          med.generic_name || null,
          med.dose_per_intake,
          med.frequency_per_day ?? 1,
          med.meal_instruction || null,
          JSON.stringify(normalizeScheduleTimes(med.schedule_times)),
          med.duration_days ?? 30,
          totalPills,
        ]
      );
    }

    // 4. Create dual follow-up appointments (Farmasi Refill & Doctor TCA)
    if (appointments?.farmasi_refill_date) {
      await client.query(
        `INSERT INTO appointments (
          patient_id, encounter_id, appointment_type, department,
          scheduled_at, status, fasting_required, primary_complaint, doctor_remarks
        ) VALUES ($1, $2, 'PHARMACY_REFILL', 'Farmasi Klinik (MyUBAT)', $3::timestamptz, 'Pending', FALSE, $4, $5)`,
        [
          patientId,
          encounterId,
          `${appointments.farmasi_refill_date}T10:00:00+08:00`,
          `${encounter.diagnosis} — Medication Refill`,
          appointments.doctor_remarks || null,
        ]
      );
    }

    if (appointments?.doctor_tca_date) {
      await client.query(
        `INSERT INTO appointments (
          patient_id, encounter_id, appointment_type, department,
          scheduled_at, status, fasting_required, primary_complaint, doctor_remarks
        ) VALUES ($1, $2, 'DOCTOR_TCA', $3, $4::timestamptz, 'Confirmed', $5, $6, $7)`,
        [
          patientId,
          encounterId,
          encounter.department,
          `${appointments.doctor_tca_date}T09:00:00+08:00`,
          Boolean(appointments.fasting_required),
          encounter.diagnosis,
          appointments.doctor_remarks || null,
        ]
      );
    }

    await client.query('COMMIT');

    return {
      patientId,
      encounterId,
      mrn: patient.mrn,
      telegramQrUrl: buildTelegramQrUrl(patient.mrn),
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

