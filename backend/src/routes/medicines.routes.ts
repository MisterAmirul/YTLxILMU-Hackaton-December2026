import { Router, Request, Response } from 'express';
import { pool } from '../config/db';
import { requireCognitoAuth } from '../middleware/cognitoAuth';

const router = Router();
router.use(requireCognitoAuth);

// GET /api/medicines?q=... — search KKM / NPRA catalog
router.get('/', async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const result = q
      ? await pool.query(
          `SELECT id, reg_no AS "regNo", mdc_code AS "mdcCode",
                  product_name AS "productName", generic_name AS "genericName",
                  dosage_form AS "dosageForm", strength, common_side_effects AS "commonSideEffects"
           FROM kkm_medicines
           WHERE product_name ILIKE $1 OR generic_name ILIKE $1 OR reg_no ILIKE $1
           ORDER BY product_name ASC
           LIMIT 50`,
          [`%${q}%`]
        )
      : await pool.query(
          `SELECT id, reg_no AS "regNo", mdc_code AS "mdcCode",
                  product_name AS "productName", generic_name AS "genericName",
                  dosage_form AS "dosageForm", strength, common_side_effects AS "commonSideEffects"
           FROM kkm_medicines
           ORDER BY product_name ASC
           LIMIT 50`
        );

    res.json(result.rows);
  } catch (err) {
    console.error('Error searching KKM medicines:', err);
    res.status(500).json({ error: 'Failed to search medicines' });
  }
});

export default router;
