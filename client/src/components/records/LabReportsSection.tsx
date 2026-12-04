import { FlaskConical, Plus, Upload } from 'lucide-react';
import { useState } from 'react';
import { createLabReport } from '../../services/recordsApi';
import type { LabReport } from '../../types/hms';
import { AlertBanner } from '../common/AlertBanner';
import { LabStatusBadge } from '../layout/StatusBadge';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';

interface LabReportsSectionProps {
  patientId: string;
  admissionId: string;
  labReports: LabReport[];
  readOnly?: boolean;
  onUpdated: () => void;
}

export function LabReportsSection({
  patientId,
  admissionId,
  labReports,
  readOnly = false,
  onUpdated,
}: LabReportsSectionProps) {
  const { showToast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [testName, setTestName] = useState('');
  const [resultValue, setResultValue] = useState('');
  const [unit, setUnit] = useState('');
  const [referenceRange, setReferenceRange] = useState('');
  const [status, setStatus] = useState<LabReport['status']>('pending');
  const [notes, setNotes] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileAttach(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachmentName(file.name);

    if (file.name.endsWith('.json')) {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as Record<string, string>;
        if (parsed.test_name) setTestName(parsed.test_name);
        if (parsed.result || parsed.result_value) setResultValue(parsed.result || parsed.result_value);
        if (parsed.unit) setUnit(parsed.unit);
        if (parsed.reference_range) setReferenceRange(parsed.reference_range);
        if (parsed.notes) setNotes(parsed.notes);
      } catch {
        // Ignore non-JSON structure
      }
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createLabReport({
        patient_id: patientId,
        admission_id: admissionId,
        test_name: testName.trim(),
        result_value: resultValue.trim() || null,
        unit: unit.trim() || null,
        reference_range: referenceRange.trim() || null,
        status,
        notes: notes.trim() || null,
        attachment_name: attachmentName.trim() || null,
      });
      setTestName('');
      setResultValue('');
      setUnit('');
      setReferenceRange('');
      setStatus('pending');
      setNotes('');
      setAttachmentName('');
      setShowForm(false);
      showToast({ variant: 'success', title: 'Lab report saved' });
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save lab report.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-[#0F2942]" />
          <h3 className="text-sm font-semibold text-slate-900">Lab Reports & Results</h3>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
            {labReports.length}
          </span>
        </div>
        {!readOnly && !showForm && (
          <Button variant="outline" size="sm" onClick={() => setShowForm(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add Lab Report
          </Button>
        )}
      </div>

      {error && <AlertBanner variant="error">{error}</AlertBanner>}

      {labReports.length === 0 ? (
        <p className="text-xs text-slate-500">No lab reports entered for this encounter.</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Test Name</th>
                <th className="px-3 py-2.5">Result</th>
                <th className="px-3 py-2.5">Unit</th>
                <th className="px-3 py-2.5">Reference Range</th>
                <th className="px-3 py-2.5">Date</th>
                <th className="px-3 py-2.5">Recorded Flag</th>
                <th className="px-3 py-2.5">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {labReports.map((lab) => (
                <tr key={lab.id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2.5 font-semibold text-slate-900">{lab.test_name}</td>
                  <td className="px-3 py-2.5 font-mono text-slate-800">
                    {lab.result_value || 'Pending'}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{lab.unit || '—'}</td>
                  <td className="px-3 py-2.5 text-slate-500">{lab.reference_range || '—'}</td>
                  <td className="px-3 py-2.5 tabular-nums text-slate-600">
                    {new Date(lab.recorded_at).toLocaleDateString()}
                  </td>
                  <td className="px-3 py-2.5">
                    <LabStatusBadge status={lab.status} />
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">
                    <div>{lab.notes || '—'}</div>
                    {lab.attachment_name && (
                      <div className="mt-0.5 font-mono text-[11px] text-teal-700">
                        Attachment: {lab.attachment_name}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!readOnly && showForm && (
        <form onSubmit={handleAdd} className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-700">New Laboratory Report</p>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100">
              <Upload className="h-3.5 w-3.5" />
              <span>{attachmentName ? `Attached: ${attachmentName}` : 'Attach Report File'}</span>
              <input
                type="file"
                accept=".json,.txt,.csv,.pdf"
                onChange={handleFileAttach}
                className="hidden"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">Test Name *</label>
              <input
                type="text"
                required
                value={testName}
                onChange={(e) => setTestName(e.target.value)}
                placeholder="e.g. Hemoglobin"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">Result</label>
              <input
                type="text"
                value={resultValue}
                onChange={(e) => setResultValue(e.target.value)}
                placeholder="e.g. 12.6"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">Unit</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="e.g. g/dL"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">
                Reference Range
              </label>
              <input
                type="text"
                value={referenceRange}
                onChange={(e) => setReferenceRange(e.target.value)}
                placeholder="e.g. 12.0 - 16.0"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">
                Clinician / Lab Flag
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as LabReport['status'])}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              >
                <option value="pending">Pending / Unflagged</option>
                <option value="normal">Normal</option>
                <option value="abnormal">Abnormal</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">Lab Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional specimen or clinician notes"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setShowForm(false);
                setError(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={saving}>
              {saving ? 'Saving...' : 'Save Lab Report'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
