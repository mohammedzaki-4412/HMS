import {
  ClipboardList,
  FlaskConical,
  FolderHeart,
  Pill,
  Search,
  Stethoscope,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../components/common/AlertBanner';
import { EmptyState } from '../components/common/EmptyState';
import { LabStatusBadge } from '../components/layout/StatusBadge';
import { ClinicalNotesSection } from '../components/records/ClinicalNotesSection';
import { DiagnosisSection } from '../components/records/DiagnosisSection';
import { LabReportsSection } from '../components/records/LabReportsSection';
import { PrescriptionsSection } from '../components/records/PrescriptionsSection';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { TableSkeleton } from '../components/ui/Skeleton';
import { fetchMedicalRecordsOverview } from '../services/recordsApi';
import type { MedicalRecordsOverview } from '../types/hms';

type RecordTab = 'diagnoses' | 'prescriptions' | 'labs' | 'notes';

export function MedicalRecordsPage() {
  const [data, setData] = useState<MedicalRecordsOverview | null>(null);
  const [activeTab, setActiveTab] = useState<RecordTab>('diagnoses');
  const [search, setSearch] = useState('');
  const [encounterFilter, setEncounterFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const overview = await fetchMedicalRecordsOverview();
      setData(overview);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load medical records.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const selectedEncounter = useMemo(() => {
    if (!data || encounterFilter === 'all') return null;
    return data.encounters.find((e) => e.id === encounterFilter) || null;
  }, [data, encounterFilter]);

  const query = search.trim().toLowerCase();

  const filteredDiagnoses = useMemo(() => {
    if (!data) return [];
    return data.diagnoses.filter((d) => {
      if (encounterFilter !== 'all' && d.admission_id !== encounterFilter) return false;
      if (!query) return true;
      return (
        d.diagnosis_name.toLowerCase().includes(query) ||
        (d.icd_code || '').toLowerCase().includes(query) ||
        (d.hms_patients?.full_name || '').toLowerCase().includes(query) ||
        (d.hms_admissions?.encounter_code || '').toLowerCase().includes(query)
      );
    });
  }, [data, encounterFilter, query]);

  const filteredPrescriptions = useMemo(() => {
    if (!data) return [];
    return data.prescriptions.filter((p) => {
      if (encounterFilter !== 'all' && p.admission_id !== encounterFilter) return false;
      if (!query) return true;
      return (
        p.medication_name.toLowerCase().includes(query) ||
        (p.hms_patients?.full_name || '').toLowerCase().includes(query) ||
        (p.hms_admissions?.encounter_code || '').toLowerCase().includes(query)
      );
    });
  }, [data, encounterFilter, query]);

  const filteredLabs = useMemo(() => {
    if (!data) return [];
    return data.lab_reports.filter((l) => {
      if (encounterFilter !== 'all' && l.admission_id !== encounterFilter) return false;
      if (!query) return true;
      return (
        l.test_name.toLowerCase().includes(query) ||
        (l.hms_patients?.full_name || '').toLowerCase().includes(query) ||
        (l.hms_admissions?.encounter_code || '').toLowerCase().includes(query)
      );
    });
  }, [data, encounterFilter, query]);

  const filteredNotes = useMemo(() => {
    if (!data) return [];
    return data.clinical_notes.filter((n) => {
      if (encounterFilter !== 'all' && n.admission_id !== encounterFilter) return false;
      if (!query) return true;
      return (
        n.content.toLowerCase().includes(query) ||
        n.author_name.toLowerCase().includes(query) ||
        (n.hms_patients?.full_name || '').toLowerCase().includes(query) ||
        (n.hms_admissions?.encounter_code || '').toLowerCase().includes(query)
      );
    });
  }, [data, encounterFilter, query]);

  const tabs: Array<{ id: RecordTab; label: string; count: number; icon: typeof Stethoscope }> = [
    { id: 'diagnoses', label: 'Diagnoses', count: filteredDiagnoses.length, icon: Stethoscope },
    { id: 'prescriptions', label: 'Prescriptions', count: filteredPrescriptions.length, icon: Pill },
    { id: 'labs', label: 'Lab Reports', count: filteredLabs.length, icon: FlaskConical },
    { id: 'notes', label: "Doctor's Notes", count: filteredNotes.length, icon: ClipboardList },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Structured inpatient diagnoses, prescriptions, laboratory results, and clinician notes.
          Select a specific encounter to enter new records directly.
        </p>
        <Button variant="outline" size="sm" onClick={() => void load()}>
          Refresh Records
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by patient, encounter, diagnosis, medication, or lab test..."
            className="w-full rounded-md border border-slate-300 py-1.5 pl-9 pr-3 text-xs focus:border-[#0F2942] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by encounter"
          value={encounterFilter}
          onChange={(e) => setEncounterFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#0F2942] focus:outline-none"
        >
          <option value="all">All Encounters (Read & Filter)</option>
          {(data?.encounters || []).map((enc) => (
            <option key={enc.id} value={enc.id}>
              {enc.encounter_code} · {enc.hms_patients?.full_name} ({enc.department})
            </option>
          ))}
        </select>
      </div>

      {error && <AlertBanner variant="error">{error}</AlertBanner>}

      {/* Tabs */}
      <div className="border-b border-slate-200 bg-white rounded-t-lg px-3 pt-1">
        <nav className="flex flex-wrap gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[#0F2942] text-[#0F2942]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : !data ? null : selectedEncounter ? (
        // When a specific encounter is selected, show full interactive add/edit sections!
        <div className="space-y-4">
          {activeTab === 'diagnoses' && (
            <DiagnosisSection
              patientId={selectedEncounter.patient_id}
              admissionId={selectedEncounter.id}
              defaultDoctor={selectedEncounter.attending_doctor}
              diagnoses={filteredDiagnoses}
              onUpdated={() => void load()}
            />
          )}
          {activeTab === 'prescriptions' && (
            <PrescriptionsSection
              patientId={selectedEncounter.patient_id}
              admissionId={selectedEncounter.id}
              defaultDoctor={selectedEncounter.attending_doctor}
              prescriptions={filteredPrescriptions}
              onUpdated={() => void load()}
            />
          )}
          {activeTab === 'labs' && (
            <LabReportsSection
              patientId={selectedEncounter.patient_id}
              admissionId={selectedEncounter.id}
              labReports={filteredLabs}
              onUpdated={() => void load()}
            />
          )}
          {activeTab === 'notes' && (
            <ClinicalNotesSection
              patientId={selectedEncounter.patient_id}
              admissionId={selectedEncounter.id}
              defaultAuthor={selectedEncounter.attending_doctor}
              notes={filteredNotes}
              onUpdated={() => void load()}
            />
          )}
        </div>
      ) : (
        // Cross-hospital registry view when "All Encounters" is selected
        <Card className="overflow-hidden">
          <CardHeader
            title={
              activeTab === 'diagnoses'
                ? 'Recorded Diagnoses'
                : activeTab === 'prescriptions'
                  ? 'Medication Orders'
                  : activeTab === 'labs'
                    ? 'Laboratory Reports'
                    : "Doctor's Clinical Notes"
            }
            subtitle="Select an encounter in the filter above to add new records, or open a patient's chart."
          />

          {activeTab === 'diagnoses' &&
            (filteredDiagnoses.length === 0 ? (
              <CardContent>
                <EmptyState
                  icon={<FolderHeart className="h-5 w-5" />}
                  title="No diagnoses found"
                  description="Select an encounter above or open a patient profile to record a diagnosis."
                />
              </CardContent>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Encounter</th>
                      <th className="px-4 py-2.5">Patient</th>
                      <th className="px-4 py-2.5">Diagnosis</th>
                      <th className="px-4 py-2.5">ICD-10</th>
                      <th className="px-4 py-2.5">Type</th>
                      <th className="px-4 py-2.5">Clinician</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredDiagnoses.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#0F2942]">
                          {d.hms_admissions?.encounter_code}
                        </td>
                        <td className="px-4 py-2.5">
                          <Link
                            to={`/patients/${d.patient_id}`}
                            className="font-medium text-slate-900 hover:text-[#1D4ED8]"
                          >
                            {d.hms_patients?.full_name}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-800">
                          {d.diagnosis_name}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-600">{d.icd_code || '—'}</td>
                        <td className="px-4 py-2.5 capitalize text-slate-700">{d.diagnosis_type}</td>
                        <td className="px-4 py-2.5 text-slate-600">{d.diagnosed_by}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          {activeTab === 'prescriptions' &&
            (filteredPrescriptions.length === 0 ? (
              <CardContent>
                <EmptyState
                  icon={<Pill className="h-5 w-5" />}
                  title="No prescriptions found"
                  description="Select an encounter above or open a patient profile to add medications."
                />
              </CardContent>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Encounter</th>
                      <th className="px-4 py-2.5">Patient</th>
                      <th className="px-4 py-2.5">Medication</th>
                      <th className="px-4 py-2.5">Dosage</th>
                      <th className="px-4 py-2.5">Frequency</th>
                      <th className="px-4 py-2.5">Duration</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPrescriptions.map((rx) => (
                      <tr key={rx.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#0F2942]">
                          {rx.hms_admissions?.encounter_code}
                        </td>
                        <td className="px-4 py-2.5">
                          <Link
                            to={`/patients/${rx.patient_id}`}
                            className="font-medium text-slate-900 hover:text-[#1D4ED8]"
                          >
                            {rx.hms_patients?.full_name}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {rx.medication_name}{' '}
                          {rx.strength && (
                            <span className="font-normal text-slate-500">{rx.strength}</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">{rx.dosage}</td>
                        <td className="px-4 py-2.5 text-slate-700">{rx.frequency}</td>
                        <td className="px-4 py-2.5 text-slate-600">{rx.duration || '—'}</td>
                        <td className="px-4 py-2.5 capitalize text-slate-700">{rx.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          {activeTab === 'labs' &&
            (filteredLabs.length === 0 ? (
              <CardContent>
                <EmptyState
                  icon={<FlaskConical className="h-5 w-5" />}
                  title="No lab reports found"
                  description="Select an encounter above or open a patient profile to enter lab results."
                />
              </CardContent>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Encounter</th>
                      <th className="px-4 py-2.5">Patient</th>
                      <th className="px-4 py-2.5">Test Name</th>
                      <th className="px-4 py-2.5">Result</th>
                      <th className="px-4 py-2.5">Reference Range</th>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Recorded Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLabs.map((lab) => (
                      <tr key={lab.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#0F2942]">
                          {lab.hms_admissions?.encounter_code}
                        </td>
                        <td className="px-4 py-2.5">
                          <Link
                            to={`/patients/${lab.patient_id}`}
                            className="font-medium text-slate-900 hover:text-[#1D4ED8]"
                          >
                            {lab.hms_patients?.full_name}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{lab.test_name}</td>
                        <td className="px-4 py-2.5 font-mono text-slate-800">
                          {lab.result_value || 'Pending'} {lab.unit || ''}
                        </td>
                        <td className="px-4 py-2.5 text-slate-500">{lab.reference_range || '—'}</td>
                        <td className="px-4 py-2.5 tabular-nums text-slate-600">
                          {new Date(lab.recorded_at).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-2.5">
                          <LabStatusBadge status={lab.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          {activeTab === 'notes' &&
            (filteredNotes.length === 0 ? (
              <CardContent>
                <EmptyState
                  icon={<ClipboardList className="h-5 w-5" />}
                  title="No clinical notes found"
                  description="Select an encounter above or open a patient profile to record doctor notes."
                />
              </CardContent>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredNotes.map((note) => (
                  <div key={note.id} className="px-5 py-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-[#0F2942]">
                          {note.hms_admissions?.encounter_code}
                        </span>
                        <Link
                          to={`/patients/${note.patient_id}`}
                          className="font-semibold text-slate-900 hover:text-[#1D4ED8]"
                        >
                          {note.hms_patients?.full_name}
                        </Link>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-700">
                          {note.note_type.replace('_', ' ')}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {note.author_name} · {new Date(note.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1.5 text-slate-700">{note.content}</p>
                  </div>
                ))}
              </div>
            ))}
        </Card>
      )}
    </div>
  );
}
