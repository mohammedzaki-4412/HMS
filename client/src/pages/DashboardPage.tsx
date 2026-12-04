import {
  AlertTriangle,
  ArrowRight,
  BedDouble,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../components/common/AlertBanner';
import { ActivityFeed } from '../components/dashboard/ActivityFeed';
import { StatCard } from '../components/dashboard/StatCard';
import {
  AdmissionStatusBadge,
  ConsentStatusBadge,
  TransferStatusBadge,
} from '../components/layout/StatusBadge';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { fetchDashboardSummary } from '../services/dashboardApi';
import type { DashboardSummary } from '../types/hms';

export function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const summary = await fetchDashboardSummary();
      setData(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load hospital dashboard.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error || !data) {
    return (
      <AlertBanner variant="error" title="Unable to load hospital operations data">
        <p>{error || 'Unknown error'}</p>
        <div className="mt-2.5">
          <Button variant="danger" size="sm" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      </AlertBanner>
    );
  }

  const {
    metrics,
    active_admissions,
    upcoming_scheduled_discharges,
    recent_discharges,
    department_distribution,
    recent_activity,
    system,
  } = data;

  const maxDeptTotal = Math.max(
    1,
    ...department_distribution.map((d) => d.active_total + d.discharged)
  );

  return (
    <div className="space-y-5">
      {/* Operational Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500">
            Inpatient census, discharge readiness, and DischargeBridge integration health for{' '}
            <span className="font-medium text-slate-700">{system.hospital_name}</span>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Link to="/patients">
            <Button variant="outline" size="sm">
              <Users className="h-3.5 w-3.5" />
              Patients
            </Button>
          </Link>
          <Link to="/discharges">
            <Button variant="primary" size="sm">
              <FileCheck2 className="h-3.5 w-3.5" />
              Discharge Workspace
            </Button>
          </Link>
        </div>
      </div>

      {/* What Requires Staff Attention */}
      {(metrics.dischargebridge_failed > 0 ||
        metrics.ready_for_discharge > 0 ||
        !system.dischargebridge_secret_configured) && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div className="text-xs text-amber-950">
                <p className="font-semibold">Staff Attention Required</p>
                <p className="mt-0.5 text-amber-900">
                  {metrics.ready_for_discharge > 0 && (
                    <span>
                      <strong>{metrics.ready_for_discharge}</strong> patient(s) marked Ready for
                      Discharge.{' '}
                    </span>
                  )}
                  {metrics.dischargebridge_failed > 0 && (
                    <span>
                      <strong>{metrics.dischargebridge_failed}</strong> DischargeBridge transfer(s)
                      failed and need retry.{' '}
                    </span>
                  )}
                  {!system.dischargebridge_secret_configured && (
                    <span>
                      <code>DISCHARGEBRIDGE_INTEGRATION_SECRET</code> is not configured in{' '}
                      <code>server/.env</code>.
                    </span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {metrics.dischargebridge_failed > 0 && (
                <Link to="/transfers">
                  <Button variant="outline" size="sm">
                    Inspect Failed Transfers
                  </Button>
                </Link>
              )}
              {metrics.ready_for_discharge > 0 && (
                <Link to="/discharges">
                  <Button variant="secondary" size="sm">
                    Review Discharge Queue
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4 Core KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Registered Patients"
          value={metrics.total_patients}
          subtitle={`${metrics.todays_admissions} new admission(s) today`}
          icon={<Users className="h-4 w-4" />}
          tone="navy"
        />
        <StatCard
          title="Currently Admitted"
          value={metrics.currently_admitted}
          subtitle={`${department_distribution.length} active department(s)`}
          icon={<BedDouble className="h-4 w-4" />}
          tone="teal"
        />
        <StatCard
          title="Discharges Today"
          value={metrics.discharges_today}
          subtitle={`${metrics.discharged_patients} total discharged (${metrics.dischargebridge_synced} synced)`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="green"
        />
        <StatCard
          title="Pending Discharge Approvals"
          value={metrics.pending_discharge_approvals}
          subtitle={`${metrics.ready_for_discharge} ready · ${metrics.dischargebridge_failed} transfer retry`}
          icon={<ClipboardCheck className="h-4 w-4" />}
          tone={metrics.pending_discharge_approvals > 0 ? 'amber' : 'navy'}
        />
      </div>

      {/* Main Operations Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Recent Admissions Table */}
        <Card className="xl:col-span-2 overflow-hidden">
          <CardHeader
            title="Recent & Active Admissions"
            subtitle="Current inpatient encounters across hospital wards"
            action={
              <Link
                to="/admissions"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                All admissions <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Encounter</th>
                  <th className="px-4 py-2.5">Patient</th>
                  <th className="px-4 py-2.5">Department & Bed</th>
                  <th className="px-4 py-2.5">Attending</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Next Step</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {active_admissions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No active inpatient admissions in the database.
                    </td>
                  </tr>
                ) : (
                  active_admissions.map((adm) => (
                    <tr key={adm.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-700">
                        {adm.encounter_code}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          to={`/patients/${adm.patient_id}`}
                          className="font-semibold text-slate-900 hover:text-[#1D4ED8]"
                        >
                          {adm.hms_patients?.full_name || 'Unknown'}
                        </Link>
                        <div className="text-[11px] text-slate-500">
                          {adm.hms_patients?.patient_code} ·{' '}
                          {new Date(adm.admission_date).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">{adm.department}</div>
                        <div className="text-[11px] text-slate-500">
                          {adm.ward_bed || 'Unassigned'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{adm.attending_doctor}</td>
                      <td className="px-4 py-3">
                        <AdmissionStatusBadge status={adm.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {adm.status === 'ready_for_discharge' ? (
                          <Link
                            to={`/discharges?encounter=${adm.id}`}
                            className="inline-flex items-center rounded border border-teal-700/20 bg-teal-50 px-2.5 py-1 font-medium text-teal-800 hover:bg-teal-100"
                          >
                            Discharge
                          </Link>
                        ) : (
                          <Link
                            to={`/patients/${adm.patient_id}`}
                            className="inline-flex items-center rounded border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Open Chart
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Department-Wise Patient Distribution (Real DB Data) */}
        <Card>
          <CardHeader
            title="Department Distribution"
            subtitle="Database-backed census by clinical unit"
          />
          <CardContent className="space-y-3.5">
            {department_distribution.length === 0 ? (
              <p className="text-xs text-slate-500">No department encounter data yet.</p>
            ) : (
              department_distribution.map((dept) => {
                const total = dept.active_total + dept.discharged;
                const admittedPct = Math.round((dept.admitted / maxDeptTotal) * 100);
                const readyPct = Math.round((dept.ready_for_discharge / maxDeptTotal) * 100);
                const dischargedPct = Math.round((dept.discharged / maxDeptTotal) * 100);

                return (
                  <div key={dept.department} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">{dept.department}</span>
                      <span className="tabular-nums text-[11px] text-slate-500">
                        {dept.active_total} active · {dept.discharged} discharged
                      </span>
                    </div>
                    <div className="flex h-2 w-full overflow-hidden rounded bg-slate-100">
                      {admittedPct > 0 && (
                        <div
                          className="bg-[#0F2942]"
                          style={{ width: `${admittedPct}%` }}
                          title={`Admitted: ${dept.admitted}`}
                        />
                      )}
                      {readyPct > 0 && (
                        <div
                          className="bg-amber-500"
                          style={{ width: `${readyPct}%` }}
                          title={`Ready for discharge: ${dept.ready_for_discharge}`}
                        />
                      )}
                      {dischargedPct > 0 && (
                        <div
                          className="bg-emerald-600"
                          style={{ width: `${dischargedPct}%` }}
                          title={`Discharged: ${dept.discharged}`}
                        />
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Total encounters: {total}
                    </p>
                  </div>
                );
              })
            )}

            <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[#0F2942]" /> Admitted
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-amber-500" /> Ready for Discharge
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-emerald-600" /> Discharged
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Scheduled Discharges & Recent Discharge Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader
            title="Upcoming & Ready Discharges"
            subtitle="Encounters awaiting final review and DischargeBridge dispatch"
            action={
              <Link
                to="/discharges"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                Open queue <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {upcoming_scheduled_discharges.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-slate-500">
              No patients are currently marked &ldquo;Ready for discharge&rdquo;.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcoming_scheduled_discharges.map((adm) => (
                <div
                  key={adm.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-700">
                        {adm.encounter_code}
                      </span>
                      <Link
                        to={`/patients/${adm.patient_id}`}
                        className="text-xs font-semibold text-slate-900 hover:text-[#1D4ED8]"
                      >
                        {adm.hms_patients?.full_name}
                      </Link>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {adm.department} · {adm.attending_doctor}
                      {adm.follow_up_date && (
                        <>
                          {' '}
                          · <CalendarClock className="inline h-3 w-3" /> Follow-up{' '}
                          {adm.follow_up_date}
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <ConsentStatusBadge status={adm.consent_status} />
                    <Link to={`/discharges?encounter=${adm.id}`}>
                      <Button variant="secondary" size="sm">
                        Review & Send
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="overflow-hidden">
          <CardHeader
            title="Recent Discharge Activity"
            subtitle="Completed discharges and DischargeBridge transfer confirmation"
            action={
              <Link
                to="/transfers"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                Transfer monitor <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {recent_discharges.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-slate-500">
              No discharged encounters recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recent_discharges.map((adm) => (
                <div
                  key={adm.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-700">
                        {adm.encounter_code}
                      </span>
                      <Link
                        to={`/patients/${adm.patient_id}`}
                        className="text-xs font-semibold text-slate-900 hover:text-[#1D4ED8]"
                      >
                        {adm.hms_patients?.full_name}
                      </Link>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {adm.department} · Discharged{' '}
                      {adm.discharge_date
                        ? new Date(adm.discharge_date).toLocaleDateString()
                        : '—'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <TransferStatusBadge status={adm.latest_transfer?.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recent Hospital Activity Timeline */}
      <Card className="overflow-hidden">
        <CardHeader
          title="Recent Activity Timeline"
          subtitle="Audit log of clinical registrations, admissions, medical records, and discharge events"
        />
        <ActivityFeed items={recent_activity} />
      </Card>
    </div>
  );
}
