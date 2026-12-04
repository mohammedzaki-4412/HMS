import { getSupabaseAdmin } from '../config/supabase.js';
import { throwIfSupabaseError } from '../utils/errors.js';
import { listRecentActivity } from './activity.service.js';

export async function getDashboardSummary() {
  const supabase = getSupabaseAdmin();

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfTodayIso = startOfToday.toISOString();

  const [
    patientsRes,
    admissionsRes,
    transfersRes,
    summariesRes,
    recentActivity,
  ] = await Promise.all([
    supabase.from('hms_patients').select('id', { count: 'exact', head: true }),
    supabase
      .from('hms_admissions')
      .select(
        'id, encounter_code, patient_id, admission_date, discharge_date, department, attending_doctor, ward_bed, chief_complaint, status, hms_patients(id, patient_code, full_name, age, gender)'
      )
      .order('admission_date', { ascending: false }),
    supabase
      .from('hms_discharge_transfers')
      .select('id, admission_id, patient_id, event_id, status, recovery_case_id, recovery_case_code, attempted_at, completed_at, error_code, error_message')
      .order('attempted_at', { ascending: false }),
    supabase
      .from('hms_discharge_summaries')
      .select('admission_id, follow_up_date, consent_status, prepared_by, updated_at'),
    listRecentActivity(15),
  ]);

  throwIfSupabaseError(patientsRes.error, 'Failed to count patients');
  throwIfSupabaseError(admissionsRes.error, 'Failed to load admissions');
  throwIfSupabaseError(transfersRes.error, 'Failed to load discharge transfers');
  throwIfSupabaseError(summariesRes.error, 'Failed to load discharge summaries');

  const admissions = admissionsRes.data || [];
  const transfers = transfersRes.data || [];
  const summaries = summariesRes.data || [];

  const summaryByAdmission = new Map(summaries.map((s) => [s.admission_id, s]));
  const latestTransferByAdmission = new Map<string, (typeof transfers)[number]>();
  for (const tr of transfers) {
    if (!latestTransferByAdmission.has(tr.admission_id)) {
      latestTransferByAdmission.set(tr.admission_id, tr);
    }
  }

  const activeStatuses = new Set(['admitted', 'under_observation', 'ready_for_discharge']);

  const currentlyAdmitted = admissions.filter((a) => activeStatuses.has(a.status));
  const discharged = admissions.filter((a) => a.status === 'discharged');
  const readyForDischarge = admissions.filter((a) => a.status === 'ready_for_discharge');
  const todaysAdmissions = admissions.filter((a) => a.admission_date >= startOfTodayIso);
  const dischargesToday = discharged.filter(
    (a) => a.discharge_date && a.discharge_date >= startOfTodayIso
  );

  // Pending discharge approvals: encounters marked ready_for_discharge OR discharged without a succeeded transfer
  const pendingApprovals = admissions.filter((a) => {
    if (a.status === 'ready_for_discharge') return true;
    if (a.status === 'discharged') {
      const tr = latestTransferByAdmission.get(a.id);
      return !tr || tr.status !== 'succeeded';
    }
    return false;
  });

  // Real department-wise distribution computed from actual DB admissions
  const deptMap = new Map<
    string,
    { department: string; admitted: number; ready_for_discharge: number; discharged: number; active_total: number }
  >();
  for (const adm of admissions) {
    if (adm.status === 'cancelled') continue;
    const entry = deptMap.get(adm.department) || {
      department: adm.department,
      admitted: 0,
      ready_for_discharge: 0,
      discharged: 0,
      active_total: 0,
    };
    if (adm.status === 'admitted' || adm.status === 'under_observation') {
      entry.admitted += 1;
      entry.active_total += 1;
    } else if (adm.status === 'ready_for_discharge') {
      entry.ready_for_discharge += 1;
      entry.active_total += 1;
    } else if (adm.status === 'discharged') {
      entry.discharged += 1;
    }
    deptMap.set(adm.department, entry);
  }
  const departmentDistribution = Array.from(deptMap.values()).sort(
    (a, b) => b.active_total - a.active_total || b.discharged - a.discharged
  );

  const upcomingScheduledDischarges = readyForDischarge.map((adm) => {
    const sum = summaryByAdmission.get(adm.id);
    const tr = latestTransferByAdmission.get(adm.id);
    return {
      ...adm,
      follow_up_date: sum?.follow_up_date || null,
      consent_status: sum?.consent_status || 'pending',
      has_summary: Boolean(sum),
      latest_transfer: tr || null,
    };
  });

  const recentDischarges = discharged
    .slice()
    .sort((a, b) => Date.parse(b.discharge_date || b.admission_date) - Date.parse(a.discharge_date || a.admission_date))
    .slice(0, 6)
    .map((adm) => ({
      ...adm,
      latest_transfer: latestTransferByAdmission.get(adm.id) || null,
      consent_status: summaryByAdmission.get(adm.id)?.consent_status || 'pending',
    }));

  const succeededTransfers = transfers.filter((t) => t.status === 'succeeded').length;
  const failedTransfers = transfers.filter((t) => t.status === 'failed').length;

  return {
    metrics: {
      total_patients: patientsRes.count ?? 0,
      currently_admitted: currentlyAdmitted.length,
      discharged_patients: discharged.length,
      discharges_today: dischargesToday.length,
      todays_admissions: todaysAdmissions.length,
      ready_for_discharge: readyForDischarge.length,
      pending_discharge_approvals: pendingApprovals.length,
      dischargebridge_synced: succeededTransfers,
      dischargebridge_failed: failedTransfers,
    },
    active_admissions: currentlyAdmitted.slice(0, 8),
    upcoming_scheduled_discharges: upcomingScheduledDischarges,
    recent_discharges: recentDischarges,
    department_distribution: departmentDistribution,
    recent_transfers: transfers.slice(0, 6),
    recent_activity: recentActivity,
  };
}
