import { CheckCircle2, Server, ShieldCheck, UserCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AlertBanner } from '../components/common/AlertBanner';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { STAFF_PROFILES, useStaff } from '../context/StaffContext';
import { fetchDashboardSummary } from '../services/dashboardApi';
import type { DashboardSummary } from '../types/hms';

export function SettingsPage() {
  const { staff, setStaffById } = useStaff();
  const { showToast } = useToast();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDashboardSummary();
      setSummary(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch system configuration.');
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

  return (
    <div className="space-y-5 max-w-4xl">
      <p className="text-xs text-slate-500">
        Hospital facility metadata, active demo clinician profile, and server-side DischargeBridge
        integration status. Secrets remain strictly in <code>server/.env</code>.
      </p>

      {error && <AlertBanner variant="error">{error}</AlertBanner>}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card>
          <CardHeader
            title="Hospital & Integration Runtime"
            subtitle="Read-only status reported by Express backend"
          />
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-500">Hospital Name</span>
              <span className="font-semibold text-slate-900">
                {summary?.system.hospital_name || 'Metro General Hospital'}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-500">Facility ID</span>
              <span className="font-mono font-semibold text-slate-900">
                {summary?.system.hospital_id || 'HOSP-001'}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-500">Supabase PostgreSQL</span>
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {summary?.system.supabase_configured ? 'Connected' : 'Not Configured'}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-500">DischargeBridge Endpoint</span>
              <span className="font-mono text-slate-800">
                {summary?.system.dischargebridge_endpoint}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Integration Secret</span>
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  summary?.system.dischargebridge_secret_configured
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {summary?.system.dischargebridge_secret_configured
                  ? 'Configured (Server-only)'
                  : 'Missing in server/.env'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Active Staff Identity (Demo)"
            subtitle="Used to attribute notes, discharge summaries, and approvals"
          />
          <CardContent className="space-y-3">
            {STAFF_PROFILES.map((member) => {
              const active = member.id === staff.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => {
                    setStaffById(member.id);
                    showToast({
                      variant: 'info',
                      title: `Switched staff profile to ${member.name}`,
                      description: `${member.role} · ${member.department}`,
                    });
                  }}
                  className={`flex w-full items-center justify-between rounded-md border px-3 py-2.5 text-left text-xs transition-colors ${
                    active
                      ? 'border-[#0F2942] bg-slate-50 font-semibold text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded bg-[#0F2942] text-[11px] font-semibold text-white">
                      {member.initials}
                    </div>
                    <div>
                      <p>{member.name}</p>
                      <p className="text-[11px] font-normal text-slate-500">
                        {member.role} · {member.department}
                      </p>
                    </div>
                  </div>
                  {active && <UserCheck className="h-4 w-4 text-teal-700" />}
                </button>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Environment Configuration Notes"
          subtitle="Server-side variables (never exposed to browser JavaScript)"
          action={
            <Button variant="outline" size="sm" onClick={() => void load()}>
              <Server className="h-3.5 w-3.5" />
              Re-check Backend Status
            </Button>
          }
        />
        <CardContent className="text-xs text-slate-600 space-y-2">
          <p>
            To change the DischargeBridge target URL, port, hospital ID, or shared secret, update{' '}
            <code>server/.env</code> (<code>DISCHARGEBRIDGE_BASE_URL</code>,{' '}
            <code>DISCHARGEBRIDGE_DISCHARGE_PATH</code>, <code>DISCHARGEBRIDGE_INTEGRATION_SECRET</code>
            ) and restart the Express server.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
