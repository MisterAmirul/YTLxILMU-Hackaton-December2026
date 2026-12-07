from typing import Any, Optional
import psycopg
from psycopg.rows import dict_row
from app.config import DATABASE_URL


def get_conn():
    if not DATABASE_URL:
        raise RuntimeError("DATABASE_URL is not configured")
    return psycopg.connect(DATABASE_URL, row_factory=dict_row)


def confirm_medication_taken(chat_id: str, prescription_id: str) -> Optional[dict[str, Any]]:
    """Single-roundtrip DB update for 'Dah makan ubat' button tap."""
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            WITH p AS (
                SELECT id, full_name FROM patients WHERE telegram_chat_id = %s LIMIT 1
            ),
            upd AS (
                UPDATE prescriptions
                SET remaining_pills = GREATEST(COALESCE(remaining_pills, 0) - 1, 0)
                WHERE id = %s AND patient_id = (SELECT id FROM p)
                RETURNING id, product_name, remaining_pills
            ),
            ins AS (
                INSERT INTO interaction_logs (
                    patient_id, prescription_id, event_type, status, medication_name, patient_reply, severity
                )
                SELECT p.id, upd.id, 'MED_REMINDER', 'TAKEN', upd.product_name, 'Dah makan ubat', 'Low'
                FROM p, upd
            )
            SELECT p.full_name, upd.product_name, upd.remaining_pills
            FROM p, upd
            """,
            (chat_id, prescription_id),
        )
        row = cur.fetchone()
        conn.commit()
        return dict(row) if row else None


def pair_patient_telegram(mrn: str, chat_id: str, username: Optional[str]) -> Optional[dict[str, Any]]:
    with get_conn() as conn, conn.cursor() as cur:
        # Release this chat_id if it was previously paired to another patient (e.g., demo re-pairing)
        cur.execute(
            """
            UPDATE patients
            SET telegram_chat_id = NULL,
                telegram_bot_connected = FALSE,
                updated_at = NOW()
            WHERE telegram_chat_id = %s AND mrn <> %s
            """,
            (chat_id, mrn),
        )
        cur.execute(
            """
            UPDATE patients
            SET telegram_chat_id = %s,
                telegram_username = COALESCE(%s, telegram_username),
                telegram_bot_connected = TRUE,
                updated_at = NOW()
            WHERE mrn = %s
            RETURNING id, mrn, full_name, diagnosis, preferred_language, caregiver_name, caregiver_phone
            """,
            (chat_id, username, mrn),
        )
        patient = cur.fetchone()
        if not patient:
            return None

        cur.execute(
            """
            SELECT id, product_name, dose_per_intake, meal_instruction, schedule_times, remaining_pills
            FROM prescriptions
            WHERE patient_id = %s AND active = TRUE
            """,
            (patient["id"],),
        )
        patient["medications"] = cur.fetchall()
        conn.commit()
        return dict(patient)


def get_patient_by_chat_id(chat_id: str) -> Optional[dict[str, Any]]:
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            SELECT id, mrn, full_name, diagnosis, preferred_language, caregiver_name, caregiver_phone
            FROM patients
            WHERE telegram_chat_id = %s
            LIMIT 1
            """,
            (chat_id,),
        )
        patient = cur.fetchone()
        if not patient:
            return None

        cur.execute(
            """
            SELECT id, product_name, dose_per_intake, meal_instruction, schedule_times, remaining_pills
            FROM prescriptions
            WHERE patient_id = %s AND active = TRUE
            """,
            (patient["id"],),
        )
        patient["medications"] = cur.fetchall()

        cur.execute(
            """
            SELECT appointment_type, department,
                   TO_CHAR(scheduled_at AT TIME ZONE 'Asia/Kuala_Lumpur', 'YYYY-MM-DD HH24:MI') AS scheduled_str,
                   status, fasting_required, doctor_remarks
            FROM appointments
            WHERE patient_id = %s AND status != 'Completed'
            ORDER BY scheduled_at ASC
            LIMIT 5
            """,
            (patient["id"],),
        )
        patient["appointments"] = cur.fetchall()
        return dict(patient)


def log_interaction(
    patient_id: str,
    event_type: str,
    status: str,
    patient_reply: str = "",
    medication_name: Optional[str] = None,
    prescription_id: Optional[str] = None,
    appointment_id: Optional[str] = None,
    ai_triage_summary: Optional[str] = None,
    severity: str = "Low",
) -> None:
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO interaction_logs (
                patient_id, prescription_id, appointment_id,
                event_type, status, medication_name,
                patient_reply, ai_triage_summary, severity
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                patient_id,
                prescription_id,
                appointment_id,
                event_type,
                status,
                medication_name,
                patient_reply,
                ai_triage_summary,
                severity,
            ),
        )
        conn.commit()


def get_active_medications_by_chat_id(chat_id: str) -> Optional[list[dict[str, Any]]]:
    """Get all active medications for the patient bound to this Telegram chat (for button refresh)."""
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            SELECT pr.id AS prescription_id, pr.product_name, pr.dose_per_intake,
                   pr.meal_instruction, pr.remaining_pills, p.full_name
            FROM prescriptions pr
            JOIN patients p ON p.id = pr.patient_id
            WHERE pr.active = TRUE AND p.telegram_chat_id = %s
            ORDER BY pr.product_name
            """,
            (chat_id,),
        )
        rows = [dict(r) for r in cur.fetchall()]
        return rows if rows else None


def decrement_pill_count(prescription_id: str) -> Optional[int]:
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            UPDATE prescriptions
            SET remaining_pills = GREATEST(COALESCE(remaining_pills, 0) - 1, 0)
            WHERE id = %s
            RETURNING remaining_pills
            """,
            (prescription_id,),
        )
        row = cur.fetchone()
        conn.commit()
        return row["remaining_pills"] if row else None


def mark_appointment_arrived(appointment_id: str) -> Optional[dict[str, Any]]:
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            UPDATE appointments
            SET arrived_at = NOW(), status = 'Confirmed', updated_at = NOW()
            WHERE id = %s
            RETURNING id, patient_id, department, appointment_type
            """,
            (appointment_id,),
        )
        row = cur.fetchone()
        conn.commit()
        return dict(row) if row else None


def get_due_medication_reminders(hhmm: str) -> list[dict[str, Any]]:
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            SELECT p.id AS patient_id, p.full_name, p.mrn, p.telegram_chat_id,
                   pr.id AS prescription_id, pr.product_name, pr.dose_per_intake, pr.meal_instruction
            FROM prescriptions pr
            JOIN patients p ON p.id = pr.patient_id
            WHERE pr.active = TRUE
              AND p.telegram_bot_connected = TRUE
              AND p.telegram_chat_id IS NOT NULL
              AND pr.schedule_times ? %s
            """,
            (hhmm,),
        )
        return [dict(r) for r in cur.fetchall()]


def get_demo_medication_reminders(
    mrn: Optional[str] = None, hhmm: Optional[str] = None
) -> list[dict[str, Any]]:
    if hhmm:
        items = get_due_medication_reminders(hhmm)
        return [i for i in items if not mrn or i["mrn"] == mrn]

    with get_conn() as conn, conn.cursor() as cur:
        if mrn:
            cur.execute(
                """
                SELECT p.id AS patient_id, p.full_name, p.mrn, p.telegram_chat_id,
                       pr.id AS prescription_id, pr.product_name, pr.dose_per_intake, pr.meal_instruction
                FROM prescriptions pr
                JOIN patients p ON p.id = pr.patient_id
                WHERE pr.active = TRUE
                  AND p.telegram_bot_connected = TRUE
                  AND p.telegram_chat_id IS NOT NULL
                  AND p.mrn = %s
                """,
                (mrn,),
            )
        else:
            cur.execute(
                """
                SELECT p.id AS patient_id, p.full_name, p.mrn, p.telegram_chat_id,
                       pr.id AS prescription_id, pr.product_name, pr.dose_per_intake, pr.meal_instruction
                FROM prescriptions pr
                JOIN patients p ON p.id = pr.patient_id
                WHERE pr.active = TRUE
                  AND p.telegram_bot_connected = TRUE
                  AND p.telegram_chat_id IS NOT NULL
                """
            )
        return [dict(r) for r in cur.fetchall()]


def get_appointment_with_patient(appointment_id: str) -> Optional[dict[str, Any]]:
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            SELECT a.id, a.patient_id, a.appointment_type, a.department,
                   TO_CHAR(a.scheduled_at AT TIME ZONE 'Asia/Kuala_Lumpur', 'DD/MM/YYYY HH24:MI') AS scheduled_str,
                   a.fasting_required, a.doctor_remarks,
                   p.full_name, p.mrn, p.telegram_chat_id
            FROM appointments a
            JOIN patients p ON p.id = a.patient_id
            WHERE a.id = %s
            """,
            (appointment_id,),
        )
        row = cur.fetchone()
        return dict(row) if row else None


def get_due_appointment_reminders_24h() -> list[dict[str, Any]]:
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            SELECT a.id, a.patient_id, a.appointment_type, a.department,
                   TO_CHAR(a.scheduled_at AT TIME ZONE 'Asia/Kuala_Lumpur', 'DD/MM/YYYY HH24:MI') AS scheduled_str,
                   a.fasting_required, a.doctor_remarks,
                   p.full_name, p.mrn, p.telegram_chat_id
            FROM appointments a
            JOIN patients p ON p.id = a.patient_id
            WHERE a.reminded_at IS NULL
              AND a.arrived_at IS NULL
              AND a.status IN ('Pending', 'Confirmed')
              AND p.telegram_bot_connected = TRUE
              AND p.telegram_chat_id IS NOT NULL
              AND a.scheduled_at > NOW()
              AND a.scheduled_at <= NOW() + INTERVAL '24 hours'
            """
        )
        return [dict(r) for r in cur.fetchall()]


def mark_appointment_reminded(appointment_id: str) -> None:
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            UPDATE appointments
            SET reminded_at = NOW(), updated_at = NOW()
            WHERE id = %s
            """,
            (appointment_id,),
        )
        conn.commit()
