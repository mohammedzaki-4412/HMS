import { Router, type Request } from 'express';
import { validateBody } from '../middleware/validate.js';
import {
  executeDischargeAndTransfer,
  getDischargePreview,
  listAllDischarges,
  listAllTransfers,
} from '../services/discharge.service.js';
import { executeDischargeSchema } from '../validators/hms.validators.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const discharges = await listAllDischarges();
    res.json({ discharges });
  } catch (err) {
    next(err);
  }
});

router.get('/transfers', async (_req, res, next) => {
  try {
    const data = await listAllTransfers();
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/:admissionId/preview', async (req: Request<{ admissionId: string }>, res, next) => {
  try {
    const preview = await getDischargePreview(req.params.admissionId);
    res.json(preview);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:admissionId/execute',
  validateBody(executeDischargeSchema),
  async (req: Request<{ admissionId: string }>, res, next) => {
    try {
      const result = await executeDischargeAndTransfer(req.params.admissionId, req.body);
      const statusCode = result.transfer_succeeded ? 200 : 207;
      res.status(statusCode).json(result);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
