import { ClipboardList, Plus } from 'lucide-react';
import { useState } from 'react';
import { createClinicalNote } from '../../services/recordsApi';
import type { ClinicalNote } from '../../types/hms';
import { AlertBanner } from '../common/AlertBanner';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';

interface ClinicalNotesSectionProps {
  patientId: string;
  admissionId: string;
  defaultAuthor: string;
  notes: ClinicalNote[];
  readOnly?: boolean;
  onUpdated: () => void;
}

export function ClinicalNotesSection({
  patientId,
  admissionId,
  defaultAuthor,
  notes,
  readOnly = false,
  onUpdated,
}: ClinicalNotesSectionProps) {
  const { showToast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [noteType, setNoteType] = useState<ClinicalNote['note_type']>('progress');
  const [authorName, setAuthorName] = useState(defaultAuthor);
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (content.trim().length < 2) {
      setError('Please enter clinical note observations.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createClinicalNote({
        patient_id: patientId,
        admission_id: admissionId,
        note_type: noteType,
        author_name: authorName.trim() || defaultAuthor,
        content: content.trim(),
      });
      setContent('');
      setShowForm(false);
      showToast({ variant: 'success', title: 'Clinical note recorded' });
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save clinical note.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-[#0F2942]" />
          <h3 className="text-sm font-semibold text-slate-900">Doctor & Clinical Notes</h3>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
            {notes.length}
          </span>
        </div>
        {!readOnly && !showForm && (
          <Button variant="outline" size="sm" onClick={() => setShowForm(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add Note
          </Button>
        )}
      </div>

      {error && <AlertBanner variant="error">{error}</AlertBanner>}

      {notes.length === 0 ? (
        <p className="text-xs text-slate-500">No clinical notes recorded for this encounter yet.</p>
      ) : (
        <div className="space-y-2">
          {notes.map((n) => (
            <div key={n.id} className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium capitalize text-slate-700">
                  {n.note_type.replace('_', ' ')} Note
                </span>
                <span className="text-[11px] text-slate-400">
                  {n.author_name} · {new Date(n.created_at).toLocaleString()}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                {n.content}
              </p>
            </div>
          ))}
        </div>
      )}

      {!readOnly && showForm && (
        <form onSubmit={handleAdd} className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-3">
          <p className="text-xs font-semibold text-slate-700">New Clinical Note</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">Note Type</label>
              <select
                value={noteType}
                onChange={(e) => setNoteType(e.target.value as ClinicalNote['note_type'])}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              >
                <option value="progress">Progress Note</option>
                <option value="admission">Admission Note</option>
                <option value="consultation">Consultation Note</option>
                <option value="nursing">Nursing Note</option>
                <option value="discharge_prep">Discharge Prep Note</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">
                Author Name *
              </label>
              <input
                type="text"
                required
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700">
              Clinical Observations *
            </label>
            <textarea
              required
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Enter inpatient progress, vital stability, or care plan..."
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#0F2942] focus:outline-none"
            />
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
              {saving ? 'Saving...' : 'Save Note'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
