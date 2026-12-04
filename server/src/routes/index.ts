import { Router } from 'express';
import admissionsRoutes from './admissions.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import dischargeRoutes from './discharge.routes.js';
import patientsRoutes from './patients.routes.js';
import recordsRoutes from './records.routes.js';

const router = Router();

router.use('/dashboard', dashboardRoutes);
router.use('/patients', patientsRoutes);
router.use('/admissions', admissionsRoutes);
router.use('/records', recordsRoutes);
router.use('/discharges', dischargeRoutes);

export default router;
