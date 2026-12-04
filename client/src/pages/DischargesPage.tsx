import {
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  FileCheck2,
  Lock,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../components/common/AlertBanner';
import { EmptyState } from '../components/common/EmptyState';
import {
  AdmissionStatusBadge,
  ConsentStatusBadge,
  DischargeWorkflowStatusBadge,
  LabStatusBadge,
  TransferStatusBadge,
} from '../components/layout/StatusBadge';
import { DiagnosisSection } from '../components/records/DiagnosisSection';
import { DischargeSummarySection } from '../components/records/DischargeSummarySection';
import { LabReportsSection } from '../components/records/LabReportsSection';
import { PrescriptionsSection } from '../components/records/PrescriptionsSection';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { useStaff } from '../context/StaffContext';
import {
  executeDischarge,
  fetchDischargePreview,
  fetchDischarges,
} from '../services/dischargeApi';
import type {
  Admission,
  ConsentStatus,
  DischargePreviewData,
  DischargeTransfer,
} from '../types/hms';

const STEPS = [
  { id: 1, title: 'Patient Verification' },
  { id: 2, title: 'Medical Review' },
  { id: 3, title: 'Medication Verification' },
  { id: 4, title: 'Discharge Summary' },
  { id: 5, title: 'Follow-up & Consent' },
  { id: 6, title: 'Final Review' },
  { id: 7, title: 'Send to DischargeBridge' },
];

export function DischargesPage() {
  const { staff } = useStaff();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [queue, setQueue] = useState<Admission[]>([]);
  const [queueFilter, setQueueFilter] = useState<'all' | 'ready' | 'discharged' | 'failed'>('all');
  const [selectedAdmissionId, setSelectedAdmissionId] = useState<string | null>(
    searchParams.get('encounter')
  );

  const [preview, setPreview] = useState<DischargePreviewData | null>(null);
  const [activeStep, setActiveStep] = useState<number>(1);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 5 & 6 state
  const [followUpDate, setFollowUpDate] = useState('');
  const [consentStatus, setConsentStatus] = useState<ConsentStatus>('pending');
  const [consentAttested, setConsentAttested] = useState(false);
  const [performedBy, setPerformedBy] = useState(staff.name);
  const [showJson, setShowJson] = useState(true);

  // Step 7 execution state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<{
    succeeded: boolean;
    transfer: DischargeTransfer;
  } | null>(null);

  async function loadQueue(preserveId?: string | null) {
    setLoadingQueue(true);
    setError(null);
    try {
      const rows = await fetchDischarges();
      setQueue(rows);
      const targetId =
        preserveId ||
        searchParams.get('encounter') ||
        rows.find((r) => r.status === 'ready_for_discharge')?.id ||
        rows[0]?.id ||
        null;

      if (targetId && rows.some((r) => r.id === targetId)) {
        setSelectedAdmissionId(targetId);
      } else if (rows[0]) {
        setSelectedAdmissionId(rows[0].id);
      } else {
        setSelectedAdmissionId(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load discharge queue.');
    } finally {
      setLoadingQueue(false);
    }
  }

  async function loadPreview(admissionId: string) {
    setLoadingPreview(true);
    setError(null);
    try {
      const data = await fetchDischargePreview(admissionId);
      setPreview(data);
      setFollowUpDate(
        data.discharge_summary?.follow_up_date ||
          new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
      );
      const cStatus = data.discharge_summary?.consent_status || 'pending';
      setConsentStatus(cStatus);
      setConsentAttested(cStatus === 'granted');
      setPerformedBy(data.admission.attending_doctor || staff.name);

      if (data.already_transferred || data.latest_transfer?.status === 'failed') {
        setActiveStep(7);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load discharge workspace.');
    } finally {
      setLoadingPreview(false);
    }
  }

  useEffect(() => {
    void loadQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedAdmissionId) {
      setLastResult(null);
      setSearchParams({ encounter: selectedAdmissionId }, { replace: true });
      void loadPreview(selectedAdmissionId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAdmissionId]);

  const filteredQueue = queue.filter((item) => {
    if (queueFilter === 'ready') return item.status === 'ready_for_discharge';
    if (queueFilter === 'discharged') return item.status === 'discharged';
    if (queueFilter === 'failed') return item.latest_transfer?.status === 'failed';
    return true;
  });

  async function handleConfirmAndSend() {
    if (!selectedAdmissionId) return;
    setConfirmOpen(false);
    setSubmitting(true);
    setError(null);
    try {
      const res = await executeDischarge(selectedAdmissionId, {
        follow_up_date: followUpDate || null,
        consent_status: consentStatus,
        consent_recorded_by: performedBy.trim() || staff.name,
        performed_by: performedBy.trim() || staff.name,
      });
      setLastResult({
        succeeded: res.transfer_succeeded,
        transfer: res.transfer,
      });
      if (res.transfer_succeeded) {
        showToast({
          variant: 'success',
          title: 'Discharge confirmed by DischargeBridge',
          description: res.transfer.recovery_case_code
            ? `Recovery Case ${res.transfer.recovery_case_code} created.`
            : `Event ${res.transfer.event_id} received.`,
        });
      } else {
        showToast({
          variant: 'error',
          title: 'DischargeBridge transfer failed',
          description: res.transfer.error_message || 'See transfer response details.',
        });
      }
      await Promise.all([loadQueue(selectedAdmissionId), loadPreview(selectedAdmissionId)]);
      setActiveStep(7);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Discharge transfer failed.';
      setError(msg);
      showToast({ variant: 'error', title: 'Discharge blocked', description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingQueue) {
    return <DashboardSkeleton />;
  }

  const isLockedSucceeded = Boolean(preview?.already_transferred);
  const latestTransfer = lastResult?.transfer || preview?.latest_transfer || null;
  const livePayloadPreview = preview?.payload_preview
    ? {
        ...preview.payload_preview,
        follow_up_date: followUpDate || null,
        consent: {
          status: consentStatus,
          recorded_at:
            preview.discharge_summary?.consent_recorded_at || new Date().toISOString(),
        },
      }
    : null;

  const readyToSend =
    Boolean(preview?.discharge_summary) &&
    consentStatus === 'granted' &&
    consentAttested &&
    !isLockedSucceeded &&
    !preview?.transfer_in_progress &&
    !submitting;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Structured 7-step clinical discharge verification and authenticated webhook transmission to
          DischargeBridge.
        </p>
        <div className="flex items-center gap-2">
          <Link to="/transfers">
            <Button variant="outline" size="sm">
              View Transfer Monitor
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadQueue(selectedAdmissionId)}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Queue
          </Button>
        </div>
      </div>

      {error && <AlertBanner variant="error">{error}</AlertBanner>}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left Queue Selector */}
        <Card className="xl:col-span-4 overflow-hidden self-start">
          <CardHeader
            title="Encounter Queue"
            subtitle={`${filteredQueue.length} encounter(s)`}
          />
          <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'ready', label: 'Ready' },
                { id: 'discharged', label: 'Discharged' },
                { id: 'failed', label: 'Failed Sync' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setQueueFilter(f.id)}
                className={`rounded px-2.5 py-1 text-[11px] font-medium ${
                  queueFilter === f.id
                    ? 'bg-[#0F2942] text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredQueue.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No encounters match this filter.
            </div>
          ) : (
            <div className="max-h-[680px] divide-y divide-slate-100 overflow-y-auto">
              {filteredQueue.map((item) => {
                const selected = item.id === selectedAdmissionId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedAdmissionId(item.id);
                      setActiveStep(1);
                    }}
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      selected ? 'bg-sky-50/70 border-l-2 border-l-[#0F2942]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#0F2942]">
                        {item.encounter_code}
                      </span>
                      <DischargeWorkflowStatusBadge
                        admissionStatus={item.status}
                        transferStatus={item.latest_transfer?.status}
                      />
                    </div>
                    <p className="mt-1 text-xs font-semibold text-slate-900">
                      {item.hms_patients?.full_name || 'Unknown Patient'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {item.hms_patients?.patient_code} · {item.department} · {item.attending_doctor}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        {/* Main 7-Step Discharge Workspace */}
        <div className="xl:col-span-8 space-y-4">
          {!selectedAdmissionId ? (
            <EmptyState
              icon={<FileCheck2 className="h-5 w-5" />}
              title="Select an encounter"
              description="Choose an admitted or ready-for-discharge encounter from the queue to begin."
            />
          ) : loadingPreview || !preview ? (
            <DashboardSkeleton />
          ) : (
            <>
              {/* Patient & Encounter Summary Header */}
              <Card>
                <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-[#0F2942]">
                        {preview.patient.patient_code}
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-600">
                        {preview.admission.encounter_code}
                      </span>
                      <h2 className="text-base font-semibold text-slate-900">
                        {preview.patient.full_name}
                      </h2>
                      <AdmissionStatusBadge status={preview.admission.status} />
                      <DischargeWorkflowStatusBadge
                        admissionStatus={preview.admission.status}
                        transferStatus={latestTransfer?.status}
                      />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {preview.admission.department} · Attending:{' '}
                      <strong>{preview.admission.attending_doctor}</strong> ·{' '}
                      {preview.admission.ward_bed || 'Ward unassigned'}
                    </p>
                  </div>

                  <Link to={`/patients/${preview.patient.id}`}>
                    <Button variant="outline" size="sm">
                      Open Full Chart
                    </Button>
                  </Link>
                </div>

                {/* 7-Step Stepper */}
                <div className="border-t border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
                    {STEPS.map((step) => {
                      const isCurrent = activeStep === step.id;
                      const isDone =
                        (step.id === 1 && Boolean(preview.patient)) ||
                        (step.id === 2 && preview.diagnoses.length > 0) ||
                        (step.id === 3 && preview.prescriptions.length > 0) ||
                        (step.id === 4 && Boolean(preview.discharge_summary)) ||
                        (step.id === 5 && consentStatus === 'granted' && consentAttested) ||
                        (step.id === 6 && Boolean(livePayloadPreview)) ||
                        (step.id === 7 && isLockedSucceeded);

                      return (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() => setActiveStep(step.id)}
                          className={`flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-left text-[11px] transition-colors ${
                            isCurrent
                              ? 'border-[#0F2942] bg-[#0F2942] text-white font-semibold'
                              : isDone
                                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 font-medium'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                              isCurrent
                                ? 'bg-white/20 text-white'
                                : isDone
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {isDone && !isCurrent ? <Check className="h-2.5 w-2.5" /> : step.id}
                          </span>
                          <span className="truncate">{step.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </Card>

              {/* Step 1: Patient Verification */}
              {activeStep === 1 && (
                <Card>
                  <CardHeader
                    title="Step 1 · Patient & Admission Verification"
                    subtitle="Confirm patient identity, allergies, and attending clinician before discharge"
                  />
                  <CardContent className="space-y-4 text-xs">
                    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-md border border-slate-200 bg-slate-50 p-4">
                      <div>
                        <dt className="text-slate-500">Patient Name</dt>
                        <dd className="mt-0.5 font-semibold text-slate-900">
                          {preview.patient.full_name}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Patient ID</dt>
                        <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                          {preview.patient.patient_code}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Age / Gender</dt>
                        <dd className="mt-0.5 font-medium text-slate-800">
                          {preview.patient.age ?? '—'} yrs · {preview.patient.gender}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Encounter ID</dt>
                        <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                          {preview.admission.encounter_code}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Department</dt>
                        <dd className="mt-0.5 font-medium text-slate-800">
                          {preview.admission.department}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Attending Doctor</dt>
                        <dd className="mt-0.5 font-medium text-slate-800">
                          {preview.admission.attending_doctor}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Contact Phone</dt>
                        <dd className="mt-0.5 font-medium text-slate-800">
                          {preview.patient.phone || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Email</dt>
                        <dd className="mt-0.5 font-medium text-slate-800">
                          {preview.patient.email || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Known Allergies</dt>
                        <dd className="mt-0.5 font-semibold text-rose-700">
                          {preview.patient.allergies || 'None recorded'}
                        </dd>
                      </div>
                    </dl>
                  </CardContent>
                </Card>
              )}

              {/* Step 2: Medical Information Review */}
              {activeStep === 2 && (
                <div className="space-y-4">
                  <DiagnosisSection
                    patientId={preview.patient.id}
                    admissionId={preview.admission.id}
                    defaultDoctor={preview.admission.attending_doctor}
                    diagnoses={preview.diagnoses}
                    readOnly={isLockedSucceeded}
                    onUpdated={() => void loadPreview(preview.admission.id)}
                  />
                  <LabReportsSection
                    patientId={preview.patient.id}
                    admissionId={preview.admission.id}
                    labReports={preview.lab_reports}
                    readOnly={isLockedSucceeded}
                    onUpdated={() => void loadPreview(preview.admission.id)}
                  />
                </div>
              )}

              {/* Step 3: Medication Verification */}
              {activeStep === 3 && (
                <PrescriptionsSection
                  patientId={preview.patient.id}
                  admissionId={preview.admission.id}
                  defaultDoctor={preview.admission.attending_doctor}
                  prescriptions={preview.prescriptions}
                  readOnly={isLockedSucceeded}
                  onUpdated={() => void loadPreview(preview.admission.id)}
                />
              )}

              {/* Step 4: Discharge Summary */}
              {activeStep === 4 && (
                <DischargeSummarySection
                  patientId={preview.patient.id}
                  admissionId={preview.admission.id}
                  defaultDoctor={preview.admission.attending_doctor}
                  summary={preview.discharge_summary}
                  readOnly={isLockedSucceeded}
                  onUpdated={() => void loadPreview(preview.admission.id)}
                />
              )}

              {/* Step 5: Follow-up & Consent */}
              {activeStep === 5 && (
                <Card>
                  <CardHeader
                    title="Step 5 · Follow-up Schedule & Patient Consent"
                    subtitle="Record outpatient follow-up date and patient consent for DischargeBridge data transfer"
                    action={<ConsentStatusBadge status={consentStatus} />}
                  />
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700">
                          Follow-Up Date
                        </label>
                        <input
                          type="date"
                          disabled={isLockedSucceeded}
                          value={followUpDate}
                          onChange={(e) => setFollowUpDate(e.target.value)}
                          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs disabled:bg-slate-50"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700">
                          Consent Status *
                        </label>
                        <select
                          disabled={isLockedSucceeded}
                          value={consentStatus}
                          onChange={(e) => {
                            const next = e.target.value as ConsentStatus;
                            setConsentStatus(next);
                            if (next !== 'granted') setConsentAttested(false);
                          }}
                          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs disabled:bg-slate-50"
                        >
                          <option value="granted">Granted</option>
                          <option value="pending">Pending</option>
                          <option value="denied">Denied</option>
                          <option value="revoked">Revoked</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700">
                          Recording Staff
                        </label>
                        <input
                          type="text"
                          disabled={isLockedSucceeded}
                          value={performedBy}
                          onChange={(e) => setPerformedBy(e.target.value)}
                          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs disabled:bg-slate-50"
                        />
                      </div>
                    </div>

                    {consentStatus !== 'granted' ? (
                      <AlertBanner variant="warning">
                        DischargeBridge requires patient consent status to be <strong>granted</strong>{' '}
                        before enrollment. Transfers with pending, denied, or revoked consent are
                        rejected.
                      </AlertBanner>
                    ) : (
                      <label className="flex items-start gap-2.5 rounded-md border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={isLockedSucceeded}
                          checked={consentAttested}
                          onChange={(e) => setConsentAttested(e.target.checked)}
                          className="mt-0.5 h-4 w-4 rounded border-emerald-400 text-teal-700"
                        />
                        <span>
                          <strong>Informed Consent Attestation (Demo):</strong> Patient{' '}
                          <strong>{preview.patient.full_name}</strong> authorized sharing their
                          discharge summary, active medications, and lab results with DischargeBridge.
                        </span>
                      </label>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Step 6: Final Review & Exact Confirmation */}
              {activeStep === 6 && (
                <Card>
                  <CardHeader
                    title="Step 6 · Final Discharge Review"
                    subtitle="Verify exact structured records and JSON payload prior to transfer"
                    action={
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowJson((v) => !v)}
                      >
                        <Code2 className="h-3.5 w-3.5" />
                        {showJson ? 'Hide JSON' : 'Show JSON'}
                      </Button>
                    }
                  />
                  <CardContent className="space-y-4 text-xs">
                    {!preview.discharge_summary && (
                      <AlertBanner variant="warning" title="Discharge summary missing">
                        Go back to <strong>Step 4 · Discharge Summary</strong> and save the clinical
                        summary before transferring.
                      </AlertBanner>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-1">
                        <p className="font-semibold text-slate-800">Hospital Encounter</p>
                        <p>
                          Patient: <strong>{preview.patient.full_name}</strong> (
                          {preview.patient.patient_code})
                        </p>
                        <p>
                          Encounter: <span className="font-mono">{preview.admission.encounter_code}</span>{' '}
                          · {preview.admission.department}
                        </p>
                        <p>Attending: {preview.admission.attending_doctor}</p>
                        <p>Primary Diagnosis: {preview.diagnoses[0]?.diagnosis_name || 'None'}</p>
                      </div>
                      <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-1">
                        <p className="font-semibold text-slate-800">Transfer Package</p>
                        <p>
                          Destination: <span className="font-mono">DischargeBridge</span>
                        </p>
                        <p>Follow-Up Date: {followUpDate || 'Not set'}</p>
                        <p>Consent Status: {consentStatus}</p>
                        <p>
                          Medications:{' '}
                          {preview.prescriptions.filter((p) => p.status !== 'discontinued').length}{' '}
                          active · Lab Reports: {preview.lab_reports.length}
                        </p>
                      </div>
                    </div>

                    {preview.lab_reports.length > 0 && (
                      <div className="rounded-md border border-slate-200 p-3">
                        <p className="mb-2 font-semibold text-slate-800">Included Lab Reports</p>
                        <div className="flex flex-wrap gap-2">
                          {preview.lab_reports.map((l) => (
                            <span
                              key={l.id}
                              className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2 py-1"
                            >
                              <span className="font-medium">{l.test_name}:</span>
                              <span className="font-mono">
                                {l.result_value || 'Pending'} {l.unit || ''}
                              </span>
                              <LabStatusBadge status={l.status} />
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {showJson && livePayloadPreview && (
                      <div>
                        <p className="mb-1.5 font-semibold text-slate-700">
                          Exact Webhook Payload (`POST {preview.target_endpoint}`)
                        </p>
                        <pre className="max-h-64 overflow-auto rounded-md bg-slate-900 p-3.5 font-mono text-[11px] leading-relaxed text-emerald-300">
                          {JSON.stringify(livePayloadPreview, null, 2)}
                        </pre>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Step 7: Send to DischargeBridge & Post-Transfer Status */}
              {activeStep === 7 && (
                <Card>
                  <CardHeader
                    title="Step 7 · Send to DischargeBridge"
                    subtitle={`Target endpoint: ${preview.target_endpoint}`}
                    action={<TransferStatusBadge status={latestTransfer?.status} />}
                  />
                  <CardContent className="space-y-4 text-xs">
                    {isLockedSucceeded && latestTransfer && (
                      <AlertBanner
                        variant="success"
                        title="Successfully Transferred to DischargeBridge"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <p>
                              <strong>Event ID:</strong>{' '}
                              <code className="font-mono">{latestTransfer.event_id}</code>
                            </p>
                            <p>
                              <strong>Destination:</strong> DischargeBridge (
                              {latestTransfer.target_endpoint})
                            </p>
                            <p>
                              <strong>Timestamp:</strong>{' '}
                              {new Date(
                                latestTransfer.completed_at || latestTransfer.attempted_at
                              ).toLocaleString()}
                            </p>
                            {latestTransfer.recovery_case_code && (
                              <p>
                                <strong>Recovery Case Code:</strong>{' '}
                                <code className="font-mono font-semibold">
                                  {latestTransfer.recovery_case_code}
                                </code>
                              </p>
                            )}
                          </div>
                          <Lock className="h-5 w-5 shrink-0 text-emerald-700" />
                        </div>
                      </AlertBanner>
                    )}

                    {!isLockedSucceeded && latestTransfer?.status === 'failed' && (
                      <AlertBanner variant="error" title="Transfer Failed — Retry Available">
                        <div className="space-y-1">
                          <p>
                            <strong>Event ID:</strong>{' '}
                            <code className="font-mono">{latestTransfer.event_id}</code> ·{' '}
                            <strong>Error:</strong> {latestTransfer.error_code || 'HTTP_ERROR'}
                          </p>
                          <p>{latestTransfer.error_message}</p>
                          <p className="text-[11px] opacity-90">
                            Timestamp: {new Date(latestTransfer.attempted_at).toLocaleString()}
                          </p>
                        </div>
                      </AlertBanner>
                    )}

                    {!isLockedSucceeded && (
                      <div className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-3">
                        <div className="flex items-center gap-2 font-semibold text-slate-900">
                          <ShieldCheck className="h-4 w-4 text-teal-700" />
                          <span>Pre-Dispatch Readiness</span>
                        </div>
                        <ul className="space-y-1 text-slate-700">
                          <li>
                            • Discharge Summary:{' '}
                            <strong>{preview.discharge_summary ? 'Saved' : 'Missing (Step 4)'}</strong>
                          </li>
                          <li>
                            • Patient Consent:{' '}
                            <strong>
                              {consentStatus === 'granted' && consentAttested
                                ? 'Granted & Attested'
                                : 'Requires Granted Consent & Attestation (Step 5)'}
                            </strong>
                          </li>
                          <li>
                            • Duplicate Guard: <strong>Ready (no confirmed transfer exists)</strong>
                          </li>
                        </ul>

                        <div className="pt-2">
                          <Button
                            variant="secondary"
                            size="md"
                            disabled={!readyToSend}
                            onClick={() => setConfirmOpen(true)}
                          >
                            {latestTransfer?.status === 'failed' ? (
                              <RefreshCw className={`h-4 w-4 ${submitting ? 'animate-spin' : ''}`} />
                            ) : (
                              <Send className="h-4 w-4" />
                            )}
                            {submitting
                              ? 'Transmitting to DischargeBridge...'
                              : latestTransfer?.status === 'failed'
                                ? 'Retry Transfer to DischargeBridge'
                                : 'Discharge Patient & Send to DischargeBridge'}
                          </Button>
                        </div>
                      </div>
                    )}

                    {latestTransfer?.response_payload && (
                      <div>
                        <p className="mb-1.5 font-semibold text-slate-700">
                          DischargeBridge Response Details (HTTP {latestTransfer.http_status ?? '—'})
                        </p>
                        <pre className="max-h-56 overflow-auto rounded-md bg-slate-900 p-3.5 font-mono text-[11px] text-slate-200">
                          {JSON.stringify(latestTransfer.response_payload, null, 2)}
                        </pre>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Step Footer Navigation */}
              <div className="flex items-center justify-between">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={activeStep === 1}
                  onClick={() => setActiveStep((s) => Math.max(1, s - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous Step
                </Button>
                <span className="text-xs font-medium text-slate-500">
                  Step {activeStep} of {STEPS.length}
                </span>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={activeStep === STEPS.length}
                  onClick={() => setActiveStep((s) => Math.min(STEPS.length, s + 1))}
                >
                  Next Step
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        variant="primary"
        title="Confirm Discharge & Webhook Transfer"
        description={`Mark ${preview?.patient.full_name} (${preview?.admission.encounter_code}) as discharged and send their clinical summary, medications, lab reports, and consent to DischargeBridge?`}
        confirmLabel="Confirm & Send"
        busy={submitting}
        onConfirm={() => void handleConfirmAndSend()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
