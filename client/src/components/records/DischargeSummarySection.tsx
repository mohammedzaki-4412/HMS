import { FileCheck2, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { saveDischargeSummary } from '../../services/recordsApi';
import type { ConsentStatus, DischargeSummary } from '../../types/hms';
import { AlertBanner } from '../common/AlertBanner';
import { ConsentStatusBadge } from '../layout/StatusBadge';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';

interface DischargeSummarySectionProps {
  patientId: string;
  admissionId: string;
  defaultDoctor: string;
  summary: DischargeSummary | null;
  readOnly?: boolean;
  onUpdated: () => void;
}

export function DischargeSummarySection({
  patientId,
  admissionId,
  defaultDoctor,
  summary,
  readOnly = false,
  onUpdated,
}: DischargeSummarySectionProps) {
  const { showToast } = useToast();
  const [summaryText, setSummaryText] = useState('');
  const [hospitalCourse, setHospitalCourse] = useState('');
  const [conditionAtDischarge, setConditionAtDischarge] = useState('');
  const [dietInstructions, setDietInstructions] = useState('');
  const [activityInstructions, setActivityInstructions] = useState('');
  const [warningSigns, setWarningSigns] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [consentStatus, setConsentStatus] = useState<ConsentStatus>('pending');
  const [preparedBy, setPreparedBy] = useState(defaultDoctor);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    if (summary) {
      setSummaryText(summary.summary_text || '');
      setHospitalCourse(summary.hospital_course || '');
      setConditionAtDischarge(summary.condition_at_discharge || '');
      setDietInstructions(summary.diet_instructions || '');
      setActivityInstructions(summary.activity_instructions || '');
      setWarningSigns(summary.warning_signs || '');
      setFollowUpDate(summary.follow_up_date || '');
      setConsentStatus(summary.consent_status || 'pending');
      setPreparedBy(summary.prepared_by || defaultDoctor);
    } else {
      setSummaryText('');
      setHospitalCourse('');
      setConditionAtDischarge('Stable, afebrile');
      setDietInstructions('');
      setActivityInstructions('');
      setWarningSigns('');
      setFollowUpDate(new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10));
      setConsentStatus('pending');
      setPreparedBy(defaultDoctor);
    }
  }, [summary, defaultDoctor, admissionId]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (summaryText.trim().length < 10) {
      setError('Discharge summary must be at least 10 characters.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveDischargeSummary({
        patient_id: patientId,
        admission_id: admissionId,
        summary_text: summaryText.trim(),
        hospital_course: hospitalCourse.trim() || null,
        condition_at_discharge: conditionAtDischarge.trim() || null,
        diet_instructions: dietInstructions.trim() || null,
        activity_instructions: activityInstructions.trim() || null,
        warning_signs: warningSigns.trim() || null,
        follow_up_date: followUpDate || null,
        consent_status: consentStatus,
        consent_recorded_by: preparedBy.trim() || defaultDoctor,
        prepared_by: preparedBy.trim() || defaultDoctor,
      });
      showToast({ variant: 'success', title: 'Discharge summary & consent saved' });
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save discharge summary.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileCheck2 className="h-4 w-4 text-[#0F2942]" />
          <h3 className="text-sm font-semibold text-slate-900">
            Discharge Summary & Patient Consent
          </h3>
        </div>
        <ConsentStatusBadge status={summary?.consent_status || consentStatus} />
      </div>

      {error && <AlertBanner variant="error">{error}</AlertBanner>}

      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="block text-[11px] font-semibold text-slate-700">
            Clinical Discharge Summary *
          </label>
          <textarea
            required
            disabled={readOnly}
            rows={4}
            value={summaryText}
            onChange={(e) => setSummaryText(e.target.value)}
            placeholder="Summarize hospital stay, procedures, stabilization, and home care guidance..."
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-[#0F2942] focus:outline-none disabled:bg-slate-50"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700">
              Hospital Course
            </label>
            <textarea
              disabled={readOnly}
              rows={2}
              value={hospitalCourse}
              onChange={(e) => setHospitalCourse(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700">
              Condition at Discharge
            </label>
            <input
              type="text"
              disabled={readOnly}
              value={conditionAtDischarge}
              onChange={(e) => setConditionAtDischarge(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none disabled:bg-slate-50"
            />
            <label className="mt-2 block text-[11px] font-semibold text-slate-700">
              Follow-Up Date
            </label>
            <input
              type="date"
              disabled={readOnly}
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700">
              Diet Instructions
            </label>
            <input
              type="text"
              disabled={readOnly}
              value={dietInstructions}
              onChange={(e) => setDietInstructions(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700">
              Activity Restrictions
            </label>
            <input
              type="text"
              disabled={readOnly}
              value={activityInstructions}
              onChange={(e) => setActivityInstructions(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none disabled:bg-slate-50"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-700">
              Warning Signs (Seek Urgent Care)
            </label>
            <input
              type="text"
              disabled={readOnly}
              value={warningSigns}
              onChange={(e) => setWarningSigns(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700">
              Patient Consent Status *
            </label>
            <select
              disabled={readOnly}
              value={consentStatus}
              onChange={(e) => setConsentStatus(e.target.value as ConsentStatus)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none disabled:bg-slate-50"
            >
              <option value="granted">Granted (Authorized for DischargeBridge)</option>
              <option value="pending">Pending</option>
              <option value="denied">Denied</option>
              <option value="revoked">Revoked</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700">Prepared By *</label>
            <input
              type="text"
              required
              disabled={readOnly}
              value={preparedBy}
              onChange={(e) => setPreparedBy(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none disabled:bg-slate-50"
            />
          </div>
        </div>

        {!readOnly && (
          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" disabled={saving}>
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Discharge Summary'}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
