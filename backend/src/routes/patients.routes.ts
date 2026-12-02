import { Router, Request, Response } from 'express';
import { pool } from '../config/db';
import { requireCognitoAuth } from '../middleware/cognitoAuth';
import { buildTelegramQrUrl } from '../services/discharge.service';
import { triggerRemindersNow } from '../services/hermes.service';

const router = Router();
router.use(requireCognitoAuth);

// POST /api/patients/trigger-reminders — Demo button to trigger due Telegram reminders now
router.post('/trigger-reminders', async (req: Request, res: Response) => {
  try {
    const mrn = typeof req.body?.mrn === 'string' ? req.body.mrn : undefined;
    const result = await triggerRemindersNow(mrn);
    res.json({ message: 'Reminders triggered', ...result });
  } catch (err) {
    console.error('Error triggering reminders:', err);
    res.status(500).json({ error: (err as Error).message || 'Failed to trigger reminders' });
  }
});

// GET /api/patients/monitoring — adherence % + Telegram response logs
router.get('/monitoring', async (_req: Request, res: Response) => {
  try {
    const adherenceRes = await pool.query(
      `SELECT
         p.id, p.mrn, p.full_name AS "fullName",
         p.telegram_bot_connected AS "telegramBotConnected",
         p.diagnosis,
         p.registered_at::text AS "registeredAt",
         COUNT(l.id) FILTER (WHERE l.event_type = 'MED_REMINDER' AND l.status IN ('TAKEN', 'MISSED'))::int AS "totalReminders",
         COUNT(l.id) FILTER (WHERE l.event_type = 'MED_REMINDER' AND l.status = 'TAKEN')::int AS "takenCount"
       FROM patients p
       LEFT JOIN interaction_logs l ON l.patient_id = p.id
       GROUP BY p.id
       ORDER BY p.updated_at DESC`
    );

    const patients = adherenceRes.rows.map((row) => ({
      ...row,
      medications: [],
      adherenceRate:
        row.totalReminders > 0
          ? Math.round((row.takenCount / row.totalReminders) * 100)
          : 0,
    }));

    const logsRes = await pool.query(
      `SELECT
         l.id,
         l.patient_id AS "patientId",
         p.full_name AS "patientName",
         p.mrn,
         l.event_type AS "eventType",
         l.status,
         l.medication_name AS "medicationName",
         COALESCE(l.patient_reply, '') AS "patientReply",
         l.ai_triage_summary AS "aiTriageSummary",
         l.severity,
         TO_CHAR(l.created_at AT TIME ZONE 'Asia/Kuala_Lumpur', 'YYYY-MM-DD HH24:MI') AS "createdAt"
       FROM interaction_logs l
       JOIN patients p ON p.id = l.patient_id
       ORDER BY l.created_at DESC
       LIMIT 100`
    );

    res.json({ patients, logs: logsRes.rows });
  } catch (err) {
    console.error('Error fetching patient monitoring:', err);
    res.status(500).json({ error: 'Failed to load monitoring data' });
  }
});

// GET /api/patients — full patient list with active meds & encounter history
router.get('/', async (_req: Request, res: Response) => {
  try {
    const patientsRes = await pool.query(
      `SELECT
         id, mrn, full_name AS "fullName", synthetic_ic AS "syntheticIc",
         preferred_language AS "preferredLanguage",
         caregiver_name AS "caregiverName", caregiver_phone AS "caregiverPhone",
         telegram_username AS "telegramUsername",
         telegram_bot_connected AS "telegramBotConnected",
         hospital_source AS "hospitalSource", department, doctor_name AS "doctorName",
         diagnosis, discharge_timestamp AS "dischargeTimestamp",
         registered_at::date::text AS "registeredAt"
       FROM patients
       ORDER BY updated_at DESC`
    );

    const medsRes = await pool.query(
      `SELECT
         id, patient_id AS "patientId", encounter_id AS "encounterId",
         reg_no AS "regNo", mdc_code AS "mdcCode",
         product_name AS name, generic_name AS "genericName",
         dose_per_intake AS dosage,
         CONCAT(frequency_per_day, 'x / day') AS frequency,
         meal_instruction AS "mealInstruction",
         schedule_times AS "scheduleTimes",
         duration_days AS "durationDays",
         total_pills_dispensed AS "totalPillsDispensed",
         remaining_pills AS "remainingPills",
         active
       FROM prescriptions
       ORDER BY created_at DESC`
    );

    const encountersRes = await pool.query(
      `SELECT
         id, patient_id AS "patientId",
         TO_CHAR(discharge_timestamp AT TIME ZONE 'Asia/Kuala_Lumpur', 'YYYY') AS year,
         TO_CHAR(discharge_timestamp AT TIME ZONE 'Asia/Kuala_Lumpur', 'YYYY-MM-DD') AS "dischargeDate",
         hospital_source AS "hospitalSource", department,
         doctor_name AS "doctorName", diagnosis,
         farmasi_refill_date::text AS "farmasiRefillDate",
         doctor_tca_date::text AS "doctorTcaDate",
         fasting_required AS "fastingRequired",
         doctor_remarks AS "doctorRemarks"
       FROM encounters
       ORDER BY discharge_timestamp DESC`
    );

    const result = patientsRes.rows.map((p) => {
      const patientEncounters = encountersRes.rows.filter((e) => e.patientId === p.id);
      const latestEncounter = patientEncounters[0];
      const activeMeds = medsRes.rows.filter((m) => m.patientId === p.id && m.active);

      const history = patientEncounters.map((enc) => ({
        ...enc,
        medications: medsRes.rows.filter((m) => m.encounterId === enc.id),
      }));

      return {
        ...p,
        telegramQrUrl: buildTelegramQrUrl(p.mrn),
        farmasiRefillDate: latestEncounter?.farmasiRefillDate || undefined,
        doctorTcaDate: latestEncounter?.doctorTcaDate || undefined,
        fastingRequired: latestEncounter?.fastingRequired || false,
        doctorRemarks: latestEncounter?.doctorRemarks || undefined,
        medications: activeMeds,
        history,
      };
    });

    res.json(result);
  } catch (err) {
    console.error('Error fetching patients:', err);
    res.status(500).json({ error: 'Failed to load patients' });
  }
});

export default router;
