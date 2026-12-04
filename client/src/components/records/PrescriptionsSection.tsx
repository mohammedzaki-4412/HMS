import { Pill, Plus } from 'lucide-react';
import { useState } from 'react';
import { createPrescription, updatePrescriptionStatus } from '../../services/recordsApi';
import type { Prescription } from '../../types/hms';
import { AlertBanner } from '../common/AlertBanner';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';

interface PrescriptionsSectionProps {
  patientId: string;
  admissionId: string;
  defaultDoctor: string;
  prescriptions: Prescription[];
  readOnly?: boolean;
  onUpdated: () => void;
}

export function PrescriptionsSection({
  patientId,
  admissionId,
  defaultDoctor,
  prescriptions,
  readOnly = false,
  onUpdated,
}: PrescriptionsSectionProps) {
  const { showToast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [medicationName, setMedicationName] = useState('');
  const [strength, setStrength] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState('');
  const [duration, setDuration] = useState('');
  const [instructions, setInstructions] = useState('');
  const [prescribedBy, setPrescribedBy] = useState(defaultDoctor);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createPrescription({
        patient_id: patientId,
        admission_id: admissionId,
        medication_name: medicationName.trim(),
        strength: strength.trim() || null,
        dosage: dosage.trim(),
        frequency: frequency.trim(),
        duration: duration.trim() || null,
        instructions: instructions.trim() || null,
        prescribed_by: prescribedBy.trim() || defaultDoctor,
      });
      setMedicationName('');
      setStrength('');
      setDosage('');
      setFrequency('');
      setDuration('');
      setInstructions('');
      setShowForm(false);
      showToast({ variant: 'success', title: 'Prescription saved' });
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save prescription.');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(id: string, status: Prescription['status']) {
    setError(null);
    try {
      await updatePrescriptionStatus(id, status);
      showToast({ variant: 'info', title: `Medication marked ${status}` });
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update medication status.');
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Pill className="h-4 w-4 text-[#0F2942]" />
          <h3 className="text-sm font-semibold text-slate-900">Prescriptions & Medications</h3>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
            {prescriptions.length}
          </span>
        </div>
        {!readOnly && !showForm && (
          <Button variant="outline" size="sm" onClick={() => setShowForm(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add Medication
          </Button>
        )}
      </div>

      {error && <AlertBanner variant="error">{error}</AlertBanner>}

      {prescriptions.length === 0 ? (
        <p className="text-xs text-slate-500">No prescriptions recorded for this encounter.</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Medication Name</th>
                <th className="px-3 py-2.5">Dosage</th>
                <th className="px-3 py-2.5">Frequency</th>
                <th className="px-3 py-2.5">Duration</th>
                <th className="px-3 py-2.5">Instructions</th>
                <th className="px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {prescriptions.map((rx) => (
                <tr key={rx.id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2.5 font-semibold text-slate-900">
                    {rx.medication_name}
                    {rx.strength && (
                      <span className="ml-1.5 font-normal text-slate-500">{rx.strength}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">{rx.dosage}</td>
                  <td className="px-3 py-2.5 text-slate-700">{rx.frequency}</td>
                  <td className="px-3 py-2.5 text-slate-600">{rx.duration || 'As directed'}</td>
                  <td className="px-3 py-2.5 text-slate-600">{rx.instructions || '—'}</td>
                  <td className="px-3 py-2.5">
                    {readOnly ? (
                      <span className="capitalize font-medium text-slate-700">{rx.status}</span>
                    ) : (
                      <select
                        value={rx.status}
                        onChange={(e) =>
                          void handleStatusChange(rx.id, e.target.value as Prescription['status'])
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px]"
                      >
                        <option value="active">Active</option>
                        <option value="completed">Completed</option>
                        <option value="discontinued">Discontinued</option>
                      </select>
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
          <p className="text-xs font-semibold text-slate-700">New Medication Order</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">
                Medication Name *
              </label>
              <input
                type="text"
                required
                value={medicationName}
                onChange={(e) => setMedicationName(e.target.value)}
                placeholder="e.g. Cefuroxime Axetil"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">Strength</label>
              <input
                type="text"
                value={strength}
                onChange={(e) => setStrength(e.target.value)}
                placeholder="e.g. 500 mg"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">Dosage *</label>
              <input
                type="text"
                required
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
                placeholder="e.g. 1 tablet"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">Frequency *</label>
              <input
                type="text"
                required
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                placeholder="e.g. Twice daily"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">Duration</label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="e.g. 5 days"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">
                Prescribed By *
              </label>
              <input
                type="text"
                required
                value={prescribedBy}
                onChange={(e) => setPrescribedBy(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-700">
                Administration Instructions
              </label>
              <input
                type="text"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="e.g. Take after meals with water"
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
              {saving ? 'Saving...' : 'Save Medication'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
