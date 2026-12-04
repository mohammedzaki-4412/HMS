import {
  AlertCircle,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../components/common/AlertBanner';
import { EmptyState } from '../components/common/EmptyState';
import { Modal } from '../components/common/Modal';
import { StatCard } from '../components/dashboard/StatCard';
import { TransferStatusBadge } from '../components/layout/StatusBadge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { TableSkeleton } from '../components/ui/Skeleton';
import { fetchTransfersOverview } from '../services/dischargeApi';
import type { DischargeTransfer, TransfersOverview } from '../types/hms';

export function TransfersPage() {
  const [data, setData] = useState<TransfersOverview | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'succeeded' | 'failed' | 'pending'>(
    'all'
  );
  const [selected, setSelected] = useState<DischargeTransfer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchTransfersOverview();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load integration transfers.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const filtered = (data?.transfers || []).filter((tr) =>
    statusFilter === 'all' ? true : tr.status === statusFilter
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Integration audit monitor tracking discharge payloads transmitted from this hospital to
          the separate <strong>DischargeBridge</strong> recovery platform.
        </p>
        <Button variant="outline" size="sm" onClick={() => void load()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Transfers
        </Button>
      </div>

      {/* Clear Distinction Between Hospital Records & Transferred Recovery Records */}
      <AlertBanner variant="info" title="System Boundary: Hospital Records vs. DischargeBridge Recovery Records">
        Local clinical records (<code>hms_patients</code>, <code>hms_admissions</code>) remain
        managed inside this hospital administration database. Confirmed transfers create external{' '}
        <strong>Recovery Cases</strong> inside DischargeBridge referenced by{' '}
        <code>recovery_case_code</code> and <code>event_id</code>.
      </AlertBanner>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Transfers"
          value={data?.summary.total ?? 0}
          subtitle="All webhook attempts"
          icon={<ArrowRightLeft className="h-4 w-4" />}
          tone="navy"
        />
        <StatCard
          title="Successful Transfers"
          value={data?.summary.succeeded ?? 0}
          subtitle="Confirmed by DischargeBridge"
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="green"
        />
        <StatCard
          title="Failed Transfers"
          value={data?.summary.failed ?? 0}
          subtitle="Require error review & retry"
          icon={<AlertCircle className="h-4 w-4" />}
          tone={(data?.summary.failed ?? 0) > 0 ? 'red' : 'navy'}
        />
        <StatCard
          title="Pending Transfers"
          value={data?.summary.pending ?? 0}
          subtitle="In-flight webhook dispatches"
          icon={<Clock className="h-4 w-4" />}
          tone="amber"
        />
      </div>

      {error && <AlertBanner variant="error">{error}</AlertBanner>}

      <Card className="overflow-hidden">
        <CardHeader
          title="Recent Transfer History"
          subtitle="Click any transfer row to inspect the exact JSON payload, response, and error details"
          action={
            <div className="flex items-center gap-1.5">
              {(['all', 'succeeded', 'failed', 'pending'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium capitalize ${
                    statusFilter === st
                      ? 'bg-[#0F2942] text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          }
        />

        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={5} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ArrowRightLeft className="h-5 w-5" />}
              title="No transfer events recorded"
              description="Complete a discharge in Discharge Management to transmit a patient discharge event to DischargeBridge."
              action={
                <Link to="/discharges">
                  <Button variant="primary" size="sm">
                    Go to Discharge Management
                  </Button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Event ID</th>
                  <th className="px-4 py-3">Patient Reference</th>
                  <th className="px-4 py-3">Hospital Encounter</th>
                  <th className="px-4 py-3">External Recovery Case</th>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Error / HTTP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tr) => (
                  <tr
                    key={tr.id}
                    onClick={() => setSelected(tr)}
                    className="cursor-pointer hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-[#0F2942]">
                      {tr.event_id}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {tr.hms_patients?.full_name || 'Unknown'}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {tr.hms_patients?.patient_code}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono font-medium text-slate-800">
                        {tr.hms_admissions?.encounter_code || '—'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {tr.hms_admissions?.department}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">
                      {tr.recovery_case_code || '—'}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">
                      {new Date(tr.completed_at || tr.attempted_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <TransferStatusBadge status={tr.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {tr.status === 'failed' ? (
                        <span className="text-rose-700 font-medium">
                          {tr.error_code || 'ERR'}: {tr.error_message}
                        </span>
                      ) : (
                        <span className="font-mono text-slate-500">
                          HTTP {tr.http_status ?? '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Transfer Inspection Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        maxWidthClass="max-w-3xl"
        title={`Integration Event · ${selected?.event_id || ''}`}
        subtitle={
          selected
            ? `${selected.hms_patients?.full_name || ''} (${selected.hms_patients?.patient_code || ''}) → ${selected.target_endpoint}`
            : undefined
        }
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-md border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-slate-500">Transfer Status</p>
                <div className="mt-1">
                  <TransferStatusBadge status={selected.status} />
                </div>
              </div>
              <div>
                <p className="text-slate-500">HTTP Status & Timestamp</p>
                <p className="mt-1 font-medium text-slate-900">
                  HTTP {selected.http_status ?? 'No response'} ·{' '}
                  {new Date(selected.completed_at || selected.attempted_at).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Hospital Record Reference</p>
                <p className="mt-1 font-mono font-semibold text-slate-900">
                  {selected.hms_patients?.patient_code} / {selected.hms_admissions?.encounter_code}
                </p>
              </div>
              <div>
                <p className="text-slate-500">DischargeBridge Recovery Reference</p>
                <p className="mt-1 font-mono font-semibold text-teal-800">
                  {selected.recovery_case_code || 'Not created'}
                  {selected.recovery_case_id ? ` (${selected.recovery_case_id})` : ''}
                </p>
              </div>
            </div>

            {selected.error_message && (
              <AlertBanner variant="error" title={selected.error_code || 'Transfer Error'}>
                <p>{selected.error_message}</p>
              </AlertBanner>
            )}

            <div>
              <p className="mb-1.5 font-semibold text-slate-700">Transmitted Payload Snapshot</p>
              <pre className="max-h-56 overflow-auto rounded-md bg-slate-900 p-3.5 font-mono text-[11px] text-emerald-300">
                {JSON.stringify(selected.payload_snapshot, null, 2)}
              </pre>
            </div>

            {selected.response_payload && (
              <div>
                <p className="mb-1.5 font-semibold text-slate-700">DischargeBridge Response</p>
                <pre className="max-h-44 overflow-auto rounded-md bg-slate-900 p-3.5 font-mono text-[11px] text-slate-200">
                  {JSON.stringify(selected.response_payload, null, 2)}
                </pre>
              </div>
            )}

            <div className="flex justify-between border-t border-slate-200 pt-3">
              <Link
                to={`/discharges?encounter=${selected.admission_id}`}
                onClick={() => setSelected(null)}
              >
                <Button variant="secondary" size="sm">
                  <ExternalLink className="h-3.5 w-3.5" />
                  {selected.status === 'failed'
                    ? 'Open in Discharge Workspace to Retry'
                    : 'View in Discharge Workspace'}
                </Button>
              </Link>
              <Button variant="outline" size="sm" onClick={() => setSelected(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
