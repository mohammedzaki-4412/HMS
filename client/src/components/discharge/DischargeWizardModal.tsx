import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Lock,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { executeDischarge, fetchDischargePreview } from '../../services/dischargeApi';
import type { ConsentStatus, DischargePreviewData, DischargeTransfer } from '../../types/hms';
import { AlertBanner } from '../common/AlertBanner';
import { LoadingState } from '../common/LoadingState';
import { Modal } from '../common/Modal';
import { ConsentStatusBadge, TransferStatusBadge } from '../layout/StatusBadge';

interface DischargeWizardModalProps {
  open: boolean;
  admissionId: string | null;
  onClose: () => void;
  onCompleted: () => void;
}

export function DischargeWizardModal({
  open,
  admissionId,
  onClose,
  onCompleted,
}: DischargeWizardModalProps) {
  const [preview, setPreview] = useState<DischargePreviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [followUpDate, setFollowUpDate] = useState('');
  const [consentStatus, setConsentStatus] = useState<ConsentStatus>('pending');
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [performedBy, setPerformedBy] = useState('Dr. Priya Menon');
  const [showJson, setShowJson] = useState(true);
  const [confirmedReview, setConfirmedReview] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [resultTransfer, setResultTransfer] = useState<{
    succeeded: boolean;
    transfer: DischargeTransfer;
  } | null>(null);

  async function loadPreview(id: string) {
    setLoading(true);
    setError(null);
    setResultTransfer(null);
    setConfirmedReview(false);
    try {
      const data = await fetchDischargePreview(id);
      setPreview(data);
      setFollowUpDate(
        data.discharge_summary?.follow_up_date ||
          new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
      );
      const initialConsent = data.discharge_summary?.consent_status || 'pending';
      setConsentStatus(initialConsent);
      setConsentConfirmed(initialConsent === 'granted');
      setPerformedBy(data.admission.attending_doctor || 'Hospital Staff');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load discharge preview.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open && admissionId) {
      void loadPreview(admissionId);
    }
  }, [open, admissionId]);

  async function handleExecute() {
    if (!admissionId) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await executeDischarge(admissionId, {
        follow_up_date: followUpDate || null,
        consent_status: consentStatus,
        consent_recorded_by: performedBy.trim() || 'Hospital Staff',
        performed_by: performedBy.trim() || 'Hospital Staff',
      });
      setResultTransfer({
        succeeded: res.transfer_succeeded,
        transfer: res.transfer,
      });
      await loadPreview(admissionId);
      setResultTransfer({
        succeeded: res.transfer_succeeded,
        transfer: res.transfer,
      });
      onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Discharge transfer failed.');
    } finally {
      setSubmitting(false);
    }
  }

  const livePreviewPayload = preview?.payload_preview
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

  const isLockedDuplicate = Boolean(preview?.already_transferred);
  const canSend =
    Boolean(preview?.discharge_summary) &&
    consentStatus === 'granted' &&
    consentConfirmed &&
    confirmedReview &&
    !isLockedDuplicate &&
    !preview?.transfer_in_progress &&
    !submitting;

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-4xl"
      title="Discharge Review & DischargeBridge Transfer"
      subtitle={
        preview
          ? `${preview.patient.full_name} (${preview.patient.patient_code}) · Encounter ${preview.admission.encounter_code}`
          : 'Loading encounter discharge verification...'
      }
    >
      {loading ? (
        <LoadingState label="Preparing discharge verification & payload preview..." />
      ) : !preview ? (
        <AlertBanner variant="error">{error || 'Unable to load discharge data.'}</AlertBanner>
      ) : (
        <div className="space-y-5">
          {error && <AlertBanner variant="error">{error}</AlertBanner>}

          {/* Transfer Result Banner */}
          {resultTransfer && (
            <AlertBanner
              variant={resultTransfer.succeeded ? 'success' : 'error'}
              title={
                resultTransfer.succeeded
                  ? 'Patient Discharged & Confirmed by DischargeBridge'
                  : 'Discharged Locally — DischargeBridge Transfer Failed'
              }
            >
              {resultTransfer.succeeded ? (
                <div className="space-y-1">
                  <p>
                    Event ID: <code className="font-mono">{resultTransfer.transfer.event_id}</code> ·
                    HTTP {resultTransfer.transfer.http_status}
                  </p>
                  {resultTransfer.transfer.recovery_case_code && (
                    <p>
                      DischargeBridge Recovery Case:{' '}
                      <strong className="font-mono">
                        {resultTransfer.transfer.recovery_case_code}
                      </strong>
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-1">
                  <p>
                    Error ({resultTransfer.transfer.error_code || 'TRANSFER_FAILED'}):{' '}
                    {resultTransfer.transfer.error_message}
                  </p>
                  <p className="text-xs">
                    You can fix the issue or restart DischargeBridge and click{' '}
                    <strong>Retry DischargeBridge Transfer</strong> below.
                  </p>
                </div>
              )}
            </AlertBanner>
          )}

          {/* Already Transferred Lock Banner */}
          {isLockedDuplicate && (
            <AlertBanner
              variant="success"
              title="Duplicate Transfer Guard Active — Already Synced"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p>
                    Confirmed transfer Event ID:{' '}
                    <code className="font-mono font-semibold">
                      {preview.latest_transfer?.event_id}
                    </code>
                    {preview.latest_transfer?.recovery_case_code && (
                      <>
                        {' '}
                        · Recovery Case:{' '}
                        <code className="font-mono font-semibold">
                          {preview.latest_transfer.recovery_case_code}
                        </code>
                      </>
                    )}
                  </p>
                  <p className="text-xs opacity-90">
                    Duplicate discharge transfers for this encounter are permanently blocked.
                  </p>
                </div>
                <Lock className="h-5 w-5 shrink-0 text-emerald-700" />
              </div>
            </AlertBanner>
          )}

          {/* Missing Summary Guard */}
          {!preview.discharge_summary && (
            <AlertBanner variant="warning" title="Discharge Summary Missing">
              Please write and save a Discharge Summary on the patient&apos;s medical records tab
              before proceeding with discharge transfer.
            </AlertBanner>
          )}

          {/* Step 1: Clinical Verification Checklist */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              1. Clinical Record Verification
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 text-sm">
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="text-xs text-slate-500">Diagnoses</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {preview.diagnoses.length} recorded
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {preview.diagnoses[0]?.diagnosis_name || 'None recorded'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="text-xs text-slate-500">Medications</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {preview.prescriptions.filter((p) => p.status !== 'discontinued').length} active
                </p>
                <p className="mt-0.5 text-xs text-slate-500">Included in transfer</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="text-xs text-slate-500">Lab Reports</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {preview.lab_reports.length} results
                </p>
                <p className="mt-0.5 text-xs text-slate-500">Structured lab payload</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="text-xs text-slate-500">Discharge Summary</p>
                <p className="mt-1 flex items-center gap-1 font-semibold text-slate-900">
                  {preview.discharge_summary ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Ready
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-4 w-4 text-amber-600" /> Missing
                    </>
                  )}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {preview.discharge_summary?.prepared_by || 'Not saved yet'}
                </p>
              </div>
            </div>
          </div>

          {/* Step 2: Follow-up & Patient Consent Workflow */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-teal-600" />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  2. Follow-Up & Patient Consent Recording
                </h3>
              </div>
              <ConsentStatusBadge status={consentStatus} />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Follow-Up Date
                </label>
                <input
                  type="date"
                  disabled={isLockedDuplicate}
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Patient Consent Status *
                </label>
                <select
                  disabled={isLockedDuplicate}
                  value={consentStatus}
                  onChange={(e) => {
                    const next = e.target.value as ConsentStatus;
                    setConsentStatus(next);
                    if (next !== 'granted') setConsentConfirmed(false);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                >
                  <option value="granted">Granted</option>
                  <option value="pending">Pending</option>
                  <option value="denied">Denied</option>
                  <option value="revoked">Revoked</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Discharging Clinician / Staff
                </label>
                <input
                  type="text"
                  disabled={isLockedDuplicate}
                  value={performedBy}
                  onChange={(e) => setPerformedBy(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
            </div>

            {consentStatus !== 'granted' ? (
              <AlertBanner variant="warning">
                DischargeBridge requires patient consent status to be <strong>granted</strong> before
                enrolling the patient in post-discharge monitoring.
              </AlertBanner>
            ) : (
              <label className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={isLockedDuplicate}
                  checked={consentConfirmed}
                  onChange={(e) => setConsentConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-emerald-400 text-teal-600"
                />
                <span>
                  <strong>Demo Consent Attestation:</strong> Patient ({preview.patient.full_name})
                  has provided informed consent to transmit this discharge summary, medication list,
                  and lab results to DischargeBridge.
                </span>
              </label>
            )}
          </div>

          {/* Step 3: Exact Payload Confirmation Screen */}
          {livePreviewPayload && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    3. Exact Data Being Transferred to DischargeBridge
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Endpoint:{' '}
                    <code className="font-mono text-slate-700">POST {preview.target_endpoint}</code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowJson((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  {showJson ? 'Hide Raw JSON' : 'Show Raw JSON'}
                </button>
              </div>

              {showJson && (
                <pre className="max-h-64 overflow-auto rounded-lg bg-slate-900 p-4 font-mono text-xs leading-relaxed text-emerald-300">
                  {JSON.stringify(livePreviewPayload, null, 2)}
                </pre>
              )}

              {!isLockedDuplicate && (
                <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmedReview}
                    onChange={(e) => setConfirmedReview(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600"
                  />
                  <span>
                    I have reviewed the diagnosis, medications, lab reports, discharge summary, and
                    follow-up date above and confirm sending this exact payload to DischargeBridge.
                  </span>
                </label>
              )}
            </div>
          )}

          {/* Transfer Attempt Audit Trail */}
          {preview.transfers.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Transfer Audit Log ({preview.transfers.length})
              </h4>
              <div className="space-y-2">
                {preview.transfers.map((tr) => (
                  <div
                    key={tr.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-slate-800">{tr.event_id}</span>
                      <span className="ml-2 text-slate-500">
                        {new Date(tr.attempted_at).toLocaleString()}
                      </span>
                      {tr.error_message && (
                        <p className="mt-0.5 text-rose-700">{tr.error_message}</p>
                      )}
                    </div>
                    <TransferStatusBadge status={tr.status} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>

            {!isLockedDuplicate && (
              <button
                type="button"
                disabled={!canSend}
                onClick={() => void handleExecute()}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {preview.latest_transfer?.status === 'failed' ? (
                  <RefreshCw className={`h-4 w-4 ${submitting ? 'animate-spin' : ''}`} />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {submitting
                  ? 'Sending to DischargeBridge...'
                  : preview.latest_transfer?.status === 'failed'
                    ? 'Retry DischargeBridge Transfer'
                    : 'Discharge Patient & Send to DischargeBridge'}
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
