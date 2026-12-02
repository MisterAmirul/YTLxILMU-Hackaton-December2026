import { Router, Request, Response } from 'express';
import { pool } from '../config/db';
import { requireCognitoAuth } from '../middleware/cognitoAuth';
import { triggerAppointmentReminder } from '../services/hermes.service';

const router = Router();
router.use(requireCognitoAuth);

// GET /api/appointments
router.get('/', async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT
         a.id,
         a.patient_id AS "patientId",
         p.full_name AS "patientName",
         p.mrn,
         a.appointment_type AS "appointmentType",
         TO_CHAR(a.scheduled_at AT TIME ZONE 'Asia/Kuala_Lumpur', 'YYYY-MM-DD HH24:MI') AS "dateTime",
         a.department,
         a.status,
         a.fasting_required AS "fastingRequired",
         COALESCE(a.primary_complaint, '') AS "primaryComplaint",
         a.doctor_remarks AS "doctorRemarks",
         a.progress_notes AS "progressNotes",
         TO_CHAR(a.arrived_at AT TIME ZONE 'Asia/Kuala_Lumpur', 'YYYY-MM-DD HH24:MI') AS "arrivedAt"
       FROM appointments a
       JOIN patients p ON p.id = a.patient_id
       ORDER BY a.scheduled_at ASC`
    );

    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching appointments:', err);
    res.status(500).json({ error: 'Failed to load appointments' });
  }
});

// PATCH /api/appointments/:id — Mark Arrived / Mark Completed
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, arrivedAt } = req.body as {
      status?: string;
      arrivedAt?: string;
    };

    const result = await pool.query(
      `UPDATE appointments
       SET
         status = COALESCE($1, status),
         arrived_at = CASE WHEN $2::text IS NOT NULL THEN NOW() ELSE arrived_at END,
         updated_at = NOW()
       WHERE id = $3
       RETURNING id, status, arrived_at AS "arrivedAt"`,
      [status || null, arrivedAt || null, id]
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Appointment not found' });
      return;
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating appointment:', err);
    res.status(500).json({ error: 'Failed to update appointment' });
  }
});

// POST /api/appointments/:id/remind — Nudge patient via Hermes Telegram
router.post('/:id/remind', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const aptRes = await pool.query<{ id: string; patient_id: string }>(
      `SELECT id, patient_id FROM appointments WHERE id = $1`,
      [id]
    );

    if (aptRes.rowCount === 0) {
      res.status(404).json({ error: 'Appointment not found' });
      return;
    }

    await triggerAppointmentReminder(aptRes.rows[0].id, aptRes.rows[0].patient_id);
    await pool.query(`UPDATE appointments SET reminded_at = NOW() WHERE id = $1`, [id]);

    res.json({ message: 'Telegram reminder triggered' });
  } catch (err) {
    console.error('Error triggering appointment reminder:', err);
    res.status(500).json({ error: 'Failed to trigger reminder' });
  }
});

export default router;
