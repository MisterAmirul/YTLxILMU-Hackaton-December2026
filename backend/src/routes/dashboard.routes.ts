import { Router, Request, Response } from 'express';
import { pool } from '../config/db';
import { requireCognitoAuth } from '../middleware/cognitoAuth';

const router = Router();
router.use(requireCognitoAuth);

// GET /api/dashboard/metrics — Pie chart, 7-day Line chart & Adverse Event Stream
router.get('/dashboard/metrics', async (_req: Request, res: Response) => {
  try {
    const statsRes = await pool.query<{
      taken: number;
      missed: number;
      pending: number;
    }>(
      `SELECT
         COUNT(*) FILTER (WHERE event_type = 'MED_REMINDER' AND status = 'TAKEN')::int AS taken,
         COUNT(*) FILTER (WHERE event_type = 'MED_REMINDER' AND status = 'MISSED')::int AS missed,
         COUNT(*) FILTER (WHERE event_type = 'MED_REMINDER' AND status = 'SENT')::int AS pending
       FROM interaction_logs`
    );

    const trendRes = await pool.query<{
      day: string;
      remindersSent: number;
      responses: number;
    }>(
      `SELECT
         TO_CHAR(created_at AT TIME ZONE 'Asia/Kuala_Lumpur', 'Dy') AS day,
         COUNT(*) FILTER (WHERE event_type = 'MED_REMINDER')::int AS "remindersSent",
         COUNT(*) FILTER (WHERE status IN ('TAKEN', 'ARRIVED', 'ALERT'))::int AS responses
       FROM interaction_logs
       WHERE created_at >= NOW() - INTERVAL '7 days'
       GROUP BY DATE(created_at AT TIME ZONE 'Asia/Kuala_Lumpur'),
                TO_CHAR(created_at AT TIME ZONE 'Asia/Kuala_Lumpur', 'Dy')
       ORDER BY DATE(created_at AT TIME ZONE 'Asia/Kuala_Lumpur') ASC`
    );

    const reportsRes = await pool.query(
      `SELECT
         l.id,
         l.patient_id AS "patientId",
         p.full_name AS "patientName",
         COALESCE(l.medication_name, 'General') AS "medicationName",
         COALESCE(l.patient_reply, '') AS symptom,
         COALESCE(l.severity, 'Medium') AS severity,
         l.ai_triage_summary AS "aiTriageSummary",
         l.resolved,
         TO_CHAR(l.created_at AT TIME ZONE 'Asia/Kuala_Lumpur', 'HH12:MI AM') AS "reportedAt"
       FROM interaction_logs l
       JOIN patients p ON p.id = l.patient_id
       WHERE l.event_type IN ('SIDE_EFFECT', 'EMERGENCY')
       ORDER BY l.created_at DESC
       LIMIT 50`
    );

    res.json({
      reminderStats: statsRes.rows[0] || { taken: 0, missed: 0, pending: 0 },
      trend: trendRes.rows,
      reports: reportsRes.rows,
    });
  } catch (err) {
    console.error('Error fetching dashboard metrics:', err);
    res.status(500).json({ error: 'Failed to load dashboard metrics' });
  }
});

// PATCH /api/side-effects/:id/resolve
router.patch('/side-effects/:id/resolve', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `UPDATE interaction_logs
       SET resolved = TRUE, status = 'RESOLVED'
       WHERE id = $1
       RETURNING id, resolved`,
      [id]
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error resolving side-effect report:', err);
    res.status(500).json({ error: 'Failed to resolve report' });
  }
});

export default router;
