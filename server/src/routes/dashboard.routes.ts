import { Router } from 'express';
import { env, getDischargeBridgeEndpoint, isSupabaseConfigured } from '../config/env.js';
import { getDashboardSummary } from '../services/dashboard.service.js';

const router = Router();

router.get('/summary', async (_req, res, next) => {
  try {
    const summary = await getDashboardSummary();
    res.json({
      ...summary,
      system: {
        hospital_id: env.hospitalId,
        hospital_name: env.hospitalName,
        supabase_configured: isSupabaseConfigured(),
        dischargebridge_endpoint: getDischargeBridgeEndpoint(),
        dischargebridge_secret_configured: Boolean(env.dischargeBridgeSecret),
        demo_mode: true,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
