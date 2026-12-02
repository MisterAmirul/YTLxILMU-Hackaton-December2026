import { Router, Request, Response } from 'express';
import multer from 'multer';
import { pool } from '../config/db';
import { requireWebhookKey } from '../middleware/webhookAuth';
import { saveDischargeRecord } from '../services/discharge.service';
import { notifyPatientSynced, requestPdfOcr } from '../services/hermes.service';
import { uploadDischargePdf } from '../services/s3.service';
import type { DischargePayload } from '../types/discharge';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

router.use(requireWebhookKey);

// Option A: Direct JSON webhook from Mock Hospital HIS (Web A)
router.post('/discharge', async (req: Request, res: Response) => {
  try {
    const payload = req.body as DischargePayload;

    if (!payload?.patient?.mrn || !payload?.patient?.full_name || !payload?.encounter?.diagnosis) {
      res.status(400).json({
        error: 'Missing required fields: patient.mrn, patient.full_name, encounter.diagnosis',
      });
      return;
    }

    const result = await saveDischargeRecord(payload);
    await notifyPatientSynced(result.patientId, result.mrn);

    res.status(201).json({
      message: 'Discharge record saved successfully',
      ...result,
    });
  } catch (err) {
    console.error('Error saving JSON discharge:', err);
    res.status(500).json({ error: 'Failed to save discharge record' });
  }
});

// Option B: Discharge PDF upload -> S3 -> Hermes (ILMU Vision OCR) -> RDS
router.post(
  '/discharge-pdf',
  upload.single('file'),
  async (req: Request, res: Response) => {
    let documentId: string | null = null;

    try {
      if (!req.file) {
        res.status(400).json({ error: 'PDF file is required (field name: file)' });
        return;
      }

      const mrnHint = typeof req.body?.mrn === 'string' ? req.body.mrn : undefined;
      const { bucket, key } = await uploadDischargePdf(
        req.file.buffer,
        req.file.originalname,
        mrnHint
      );

      const docInsert = await pool.query<{ id: string }>(
        `INSERT INTO documents (s3_bucket, s3_key, file_name, ocr_status)
         VALUES ($1, $2, $3, 'PENDING') RETURNING id`,
        [bucket, key, req.file.originalname]
      );
      documentId = docInsert.rows[0].id;

      const extracted = await requestPdfOcr(
        req.file.buffer,
        req.file.originalname,
        bucket,
        key
      );

      const result = await saveDischargeRecord(extracted);

      await pool.query(
        `UPDATE documents
         SET patient_id = $1, ocr_status = 'DONE', extracted_json = $2::jsonb
         WHERE id = $3`,
        [result.patientId, JSON.stringify(extracted), documentId]
      );

      await notifyPatientSynced(result.patientId, result.mrn);

      res.status(201).json({
        message: 'Discharge PDF uploaded, parsed via ILMU OCR, and saved',
        documentId,
        s3Key: key,
        ...result,
      });
    } catch (err) {
      console.error('Error processing discharge PDF:', err);
      if (documentId) {
        await pool
          .query(`UPDATE documents SET ocr_status = 'FAILED' WHERE id = $1`, [documentId])
          .catch(() => undefined);
      }
      res.status(500).json({ error: (err as Error).message || 'Failed to process discharge PDF' });
    }
  }
);

export default router;
