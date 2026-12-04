import { Router, type Request } from 'express';
import { validateBody } from '../middleware/validate.js';
import {
  createAdmission,
  listAdmissions,
  updateAdmission,
} from '../services/admission.service.js';
import {
  createAdmissionSchema,
  updateAdmissionStatusSchema,
} from '../validators/hms.validators.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const admissions = await listAdmissions({ status, search });
    res.json({ admissions });
  } catch (err) {
    next(err);
  }
});

router.post('/', validateBody(createAdmissionSchema), async (req, res, next) => {
  try {
    const admission = await createAdmission(req.body);
    res.status(201).json({ admission });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:admissionId',
  validateBody(updateAdmissionStatusSchema),
  async (req: Request<{ admissionId: string }>, res, next) => {
    try {
      const admission = await updateAdmission(req.params.admissionId, req.body);
      res.json({ admission });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
