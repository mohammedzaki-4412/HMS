import { Plus, Stethoscope, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { createDiagnosis, deleteDiagnosis } from '../../services/recordsApi';
import type { Diagnosis } from '../../types/hms';
import { AlertBanner } from '../common/AlertBanner';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { useToast } from '../ui/Toast';

interface DiagnosisSectionProps {
  patientId: string;
  admissionId: string;
  defaultDoctor: string;
  diagnoses: Diagnosis[];
  readOnly?: boolean;
  onUpdated: () => void;
}

export function DiagnosisSection({
  patientId,
  admissionId,
  defaultDoctor,
  diagnoses,
  readOnly = false,
  onUpdated,
}: DiagnosisSectionProps) {
  const { showToast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [icdCode, setIcdCode] = useState('');
  const [type, setType] = useState<'primary' | 'secondary' | 'provisional'>('primary');
  const [notes, setNotes] = useState('');
  const [doctor, setDoctor] = useState(defaultDoctor);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Diagnosis | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Diagnosis description must be at least 2 characters.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createDiagnosis({
        patient_id: patientId,
        admission_id: admissionId,
        diagnosis_name: name.trim(),
        icd_code: icdCode.trim() || null,
        diagnosis_type: type,
        clinical_notes: notes.trim() || null,
        diagnosed_by: doctor.trim() || defaultDoctor,
      });
      setName('');
      setIcdCode('');
      setNotes('');
      setShowForm(false);
      showToast({ variant: 'success', title: 'Diagnosis recorded' });
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save diagnosis.');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteDiagnosis(pendingDelete.id);
      showToast({ variant: 'info', title: 'Diagnosis removed' });
      setPendingDelete(null);
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove diagnosis.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Stethoscope className="h-4 w-4 text-[#0F2942]" />
          <h3 className="text-sm font-semibold text-slate-900">Diagnoses</h3>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
            {diagnoses.length}
          </span>
        </div>
        {!readOnly && !showForm && (
          <Button variant="outline" size="sm" onClick={() => setShowForm(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add Diagnosis
          </Button>
        )}
      </div>

      {error && <AlertBanner variant="error">{error}</AlertBanner>}

      {diagnoses.length === 0 ? (
        <p className="text-xs text-slate-500">No diagnoses recorded for this encounter yet.</p>
      ) : (
        <div className="space-y-2">
          {diagnoses.map((d) => (
            <div
              key={d.id}
              className="flex items-start justify-between gap-3 rounded-md border border-slate-200 bg-slate-50/70 p-3"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900">{d.diagnosis_name}</span>
                  {d.icd_code && (
                    <span className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                      {d.icd_code}
                    </span>
                  )}
                  <span className="rounded border border-teal-700/20 bg-teal-50 px-2 py-0.5 text-[11px] font-medium capitalize text-teal-800">
                    {d.diagnosis_type}
                  </span>
                </div>
                {d.clinical_notes && <p className="mt-1 text-xs text-slate-600">{d.clinical_notes}</p>}
                <p className="mt-1 text-[11px] text-slate-400">
                  Diagnosed by {d.diagnosed_by} · {new Date(d.diagnosed_at).toLocaleString()}
                </p>
              </div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => setPendingDelete(d)}
                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                  title="Remove diagnosis"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {!readOnly && showForm && (
        <form onSubmit={handleAdd} className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-3">
          <p className="text-xs font-semibold text-slate-700">New Diagnosis Entry</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700">
                Diagnosis Description *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Post-operative laparoscopic cholecystectomy recovery"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">ICD-10 Code</label>
              <input
                type="text"
                value={icdCode}
                onChange={(e) => setIcdCode(e.target.value)}
                placeholder="e.g. K80.20"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'primary' | 'secondary' | 'provisional')}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              >
                <option value="primary">Primary</option>
                <option value="secondary">Secondary</option>
                <option value="provisional">Provisional</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">
                Diagnosing Clinician *
              </label>
              <input
                type="text"
                required
                value={doctor}
                onChange={(e) => setDoctor(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">
                Clinical Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional supporting observations"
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
              {saving ? 'Saving...' : 'Save Diagnosis'}
            </Button>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Remove diagnosis?"
        description={`Remove "${pendingDelete?.diagnosis_name}" from this encounter's medical record?`}
        confirmLabel="Remove"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
