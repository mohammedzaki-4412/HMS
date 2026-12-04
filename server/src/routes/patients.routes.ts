import { Router, type Request } from 'express';
import { validateBody } from '../middleware/validate.js';
import {
  createPatient,
  getPatientProfile,
  listPatients,
  updatePatient,
} from '../services/patient.service.js';
import { createPatientSchema, updatePatientSchema } from '../validators/hms.validators.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const patients = await listPatients({ search, status });
    res.json({ patients });
  } catch (err) {
    next(err);
  }
});

router.get('/:patientId', async (req: Request<{ patientId: string }>, res, next) => {
  try {
    const profile = await getPatientProfile(req.params.patientId);
    res.json(profile);
  } catch (err) {
    next(err);
  }
});

router.post('/', validateBody(createPatientSchema), async (req, res, next) => {
  try {
    const patient = await createPatient(req.body);
    res.status(201).json({ patient });
  } catch (err) {
    next(err);
  }
});

router.patch('/:patientId', validateBody(updatePatientSchema), async (req: Request<{ patientId: string }>, res, next) => {
  try {
    const patient = await updatePatient(req.params.patientId, req.body);
    res.json({ patient });
  } catch (err) {
    next(err);
  }
});

export default router;
