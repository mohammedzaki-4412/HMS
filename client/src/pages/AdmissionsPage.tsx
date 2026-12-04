import { BedDouble, FileCheck2, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdmitPatientModal } from '../components/admissions/AdmitPatientModal';
import { AlertBanner } from '../components/common/AlertBanner';
import { EmptyState } from '../components/common/EmptyState';
import { AdmissionStatusBadge, TransferStatusBadge } from '../components/layout/StatusBadge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { TableSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { fetchAdmissions, updateAdmissionStatus } from '../services/admissionsApi';
import { fetchPatients } from '../services/patientsApi';
import type { Admission, AdmissionStatus, Patient } from '../types/hms';

export function AdmissionsPage() {
  const { showToast } = useToast();
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [admitOpen, setAdmitOpen] = useState(false);

  const [pendingCancel, setPendingCancel] = useState<Admission | null>(null);
  const [cancelling, setCancelling] = useState(false);

  async function load(st = statusFilter, q = search) {
    setLoading(true);
    setError(null);
    try {
      const [admList, patList] = await Promise.all([
        fetchAdmissions({ status: st, search: q }),
        fetchPatients(),
      ]);
      setAdmissions(admList);
      setPatients(patList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admissions.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load('all', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleStatusChange(admission: Admission, nextStatus: AdmissionStatus) {
    if (nextStatus === 'cancelled') {
      setPendingCancel(admission);
      return;
    }
    setError(null);
    try {
      await updateAdmissionStatus(admission.id, { status: nextStatus });
      showToast({
        variant: 'success',
        title: 'Admission status updated',
        description: `${admission.encounter_code} → ${nextStatus.replace(/_/g, ' ')}`,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update admission status.');
    }
  }

  async function confirmCancelAdmission() {
    if (!pendingCancel) return;
    setCancelling(true);
    try {
      await updateAdmissionStatus(pendingCancel.id, { status: 'cancelled' });
      showToast({
        variant: 'info',
        title: 'Encounter cancelled',
        description: `${pendingCancel.encounter_code} marked as cancelled.`,
      });
      setPendingCancel(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel encounter.');
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Admit patients, assign encounter IDs, manage ward beds, and update clinical care statuses.
        </p>
        <Button variant="primary" size="sm" onClick={() => setAdmitOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          New Admission
        </Button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load(statusFilter, search);
        }}
        className="flex flex-wrap items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs"
      >
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search encounter ID (ENC-001), patient, department, or doctor..."
            className="w-full rounded-md border border-slate-300 py-1.5 pl-9 pr-3 text-xs focus:border-[#0F2942] focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter admissions by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            void load(e.target.value, search);
          }}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="admitted">Admitted</option>
          <option value="under_observation">Under Observation</option>
          <option value="ready_for_discharge">Ready for discharge</option>
          <option value="discharged">Discharged</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <Button type="submit" variant="outline" size="sm">
          Filter
        </Button>
      </form>

      {error && <AlertBanner variant="error">{error}</AlertBanner>}

      {loading ? (
        <TableSkeleton rows={6} />
      ) : admissions.length === 0 ? (
        <EmptyState
          icon={<BedDouble className="h-5 w-5" />}
          title="No encounters found"
          description="Admit a registered patient to assign an encounter ID and begin clinical charting."
          action={
            <Button variant="primary" size="sm" onClick={() => setAdmitOpen(true)}>
              New Admission
            </Button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Encounter</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Department & Attending</th>
                  <th className="px-4 py-3">Admission Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">DischargeBridge</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {admissions.map((adm) => (
                  <tr key={adm.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3 font-mono font-semibold text-[#0F2942]">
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
                        {adm.hms_patients?.patient_code}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{adm.department}</div>
                      <div className="text-[11px] text-slate-500">
                        {adm.attending_doctor} · {adm.ward_bed || 'No bed assigned'}
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">
                      <div>{new Date(adm.admission_date).toLocaleDateString()}</div>
                      {adm.discharge_date && (
                        <div className="text-[11px] text-slate-400">
                          Out: {new Date(adm.discharge_date).toLocaleDateString()}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-1">
                        <AdmissionStatusBadge status={adm.status} />
                        {adm.status !== 'discharged' && adm.status !== 'cancelled' && (
                          <div>
                            <select
                              aria-label={`Update status for ${adm.encounter_code}`}
                              value={adm.status}
                              onChange={(e) =>
                                void handleStatusChange(adm, e.target.value as AdmissionStatus)
                              }
                              className="mt-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700"
                            >
                              <option value="admitted">Admitted</option>
                              <option value="under_observation">Under Observation</option>
                              <option value="ready_for_discharge">Ready for discharge</option>
                              <option value="cancelled">Cancel Encounter</option>
                            </select>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <TransferStatusBadge status={adm.latest_transfer?.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {adm.status === 'ready_for_discharge' && (
                          <Link
                            to={`/discharges?encounter=${adm.id}`}
                            className="inline-flex items-center gap-1 rounded border border-teal-700/25 bg-teal-50 px-2.5 py-1 text-[11px] font-medium text-teal-800 hover:bg-teal-100"
                          >
                            <FileCheck2 className="h-3 w-3" />
                            Discharge
                          </Link>
                        )}
                        <Link
                          to={`/patients/${adm.patient_id}`}
                          className="inline-flex items-center rounded bg-[#0F2942] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#173758]"
                        >
                          Manage Chart
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AdmitPatientModal
        open={admitOpen}
        onClose={() => setAdmitOpen(false)}
        patients={patients}
        onAdmitted={() => {
          showToast({ variant: 'success', title: 'New admission created' });
          void load();
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingCancel)}
        title={`Cancel encounter ${pendingCancel?.encounter_code}?`}
        description="Cancelling this encounter removes it from active inpatient care and discharge queues. Clinical records already entered remain preserved."
        confirmLabel="Cancel Encounter"
        busy={cancelling}
        onConfirm={() => void confirmCancelAdmission()}
        onCancel={() => setPendingCancel(null)}
      />
    </div>
  );
}
