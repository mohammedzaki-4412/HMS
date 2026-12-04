import { useEffect, useState } from 'react';
import { createAdmission } from '../../services/admissionsApi';
import type { Patient } from '../../types/hms';
import { AlertBanner } from '../common/AlertBanner';
import { Modal } from '../common/Modal';

interface AdmitPatientModalProps {
  open: boolean;
  onClose: () => void;
  onAdmitted: () => void;
  patients: Patient[];
  preselectedPatient?: Patient | null;
}

const DEPARTMENTS = [
  'General Surgery',
  'Cardiology',
  'Internal Medicine',
  'Orthopedics',
  'Pulmonology',
  'Neurology',
  'Gastroenterology',
  'Pediatrics',
];

export function AdmitPatientModal({
  open,
  onClose,
  onAdmitted,
  patients,
  preselectedPatient,
}: AdmitPatientModalProps) {
  const [patientId, setPatientId] = useState('');
  const [department, setDepartment] = useState('General Surgery');
  const [attendingDoctor, setAttendingDoctor] = useState('');
  const [wardBed, setWardBed] = useState('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [admissionDate, setAdmissionDate] = useState('');
  const [status, setStatus] = useState<'admitted' | 'under_observation' | 'ready_for_discharge'>(
    'admitted'
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPatientId(preselectedPatient?.id || patients[0]?.id || '');
    setDepartment('General Surgery');
    setAttendingDoctor('Dr. Priya Menon');
    setWardBed('');
    setChiefComplaint('');
    setAdmissionDate(new Date().toISOString().slice(0, 16));
    setStatus('admitted');
  }, [open, preselectedPatient, patients]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createAdmission({
        patient_id: patientId,
        department: department.trim(),
        attending_doctor: attendingDoctor.trim(),
        ward_bed: wardBed.trim() || null,
        chief_complaint: chiefComplaint.trim() || null,
        admission_date: admissionDate ? new Date(admissionDate).toISOString() : undefined,
        status,
      });
      onAdmitted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to admit patient.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Admit Patient & Assign Encounter"
      subtitle="Creates a new inpatient encounter ID (e.g., ENC-005) and assigns department care."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <AlertBanner variant="error">{error}</AlertBanner>}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Patient *</label>
            <select
              required
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              disabled={Boolean(preselectedPatient)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none disabled:bg-slate-100"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.patient_code} · {p.full_name} ({p.age ?? '—'} yrs, {p.gender})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Department *</label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Attending Doctor *</label>
            <input
              type="text"
              required
              value={attendingDoctor}
              onChange={(e) => setAttendingDoctor(e.target.value)}
              placeholder="e.g. Dr. Priya Menon"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Admission Date/Time</label>
            <input
              type="datetime-local"
              value={admissionDate}
              onChange={(e) => setAdmissionDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Ward / Bed</label>
            <input
              type="text"
              value={wardBed}
              onChange={(e) => setWardBed(e.target.value)}
              placeholder="e.g. Surgical Ward A · Bed 05"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Initial Status</label>
            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as 'admitted' | 'under_observation' | 'ready_for_discharge')
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            >
              <option value="admitted">Admitted</option>
              <option value="under_observation">Under Observation</option>
              <option value="ready_for_discharge">Ready for Discharge</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Chief Complaint / Admission Reason
            </label>
            <textarea
              rows={2}
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="Reason for admission or presenting symptoms..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !patientId}
            className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {saving ? 'Admitting...' : 'Confirm Admission'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
