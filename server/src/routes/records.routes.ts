import { Router, type Request } from 'express';
import { validateBody } from '../middleware/validate.js';
import {
  addClinicalNote,
  addDiagnosis,
  addLabReport,
  addPrescription,
  deleteDiagnosis,
  listMedicalRecordsOverview,
  updatePrescriptionStatus,
  upsertDischargeSummary,
} from '../services/medicalRecords.service.js';
import {
  createClinicalNoteSchema,
  createDiagnosisSchema,
  createLabReportSchema,
  createPrescriptionSchema,
  updatePrescriptionStatusSchema,
  upsertDischargeSummarySchema,
} from '../validators/hms.validators.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const overview = await listMedicalRecordsOverview();
    res.json(overview);
  } catch (err) {
    next(err);
  }
});

router.post('/diagnoses', validateBody(createDiagnosisSchema), async (req, res, next) => {
  try {
    const diagnosis = await addDiagnosis(req.body);
    res.status(201).json({ diagnosis });
  } catch (err) {
    next(err);
  }
});

router.delete('/diagnoses/:diagnosisId', async (req: Request<{ diagnosisId: string }>, res, next) => {
  try {
    await deleteDiagnosis(req.params.diagnosisId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

router.post('/prescriptions', validateBody(createPrescriptionSchema), async (req, res, next) => {
  try {
    const prescription = await addPrescription(req.body);
    res.status(201).json({ prescription });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/prescriptions/:prescriptionId',
  validateBody(updatePrescriptionStatusSchema),
  async (req: Request<{ prescriptionId: string }>, res, next) => {
    try {
      const prescription = await updatePrescriptionStatus(
        req.params.prescriptionId,
        req.body.status
      );
      res.json({ prescription });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/lab-reports', validateBody(createLabReportSchema), async (req, res, next) => {
  try {
    const lab_report = await addLabReport(req.body);
    res.status(201).json({ lab_report });
  } catch (err) {
    next(err);
  }
});

router.post('/notes', validateBody(createClinicalNoteSchema), async (req, res, next) => {
  try {
    const note = await addClinicalNote(req.body);
    res.status(201).json({ note });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/discharge-summary',
  validateBody(upsertDischargeSummarySchema),
  async (req: Request<{ prescriptionId: string }>, res, next) => {
    try {
      const discharge_summary = await upsertDischargeSummary(req.body);
      res.json({ discharge_summary });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
