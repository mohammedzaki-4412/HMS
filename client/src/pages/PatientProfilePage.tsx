import {
  ArrowLeft,
  BedDouble,
  ClipboardList,
  FileCheck2,
  FlaskConical,
  Pencil,
  Pill,
  Stethoscope,
  User,
  UserPlus,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AdmitPatientModal } from '../components/admissions/AdmitPatientModal';
import { AlertBanner } from '../components/common/AlertBanner';
import { EmptyState } from '../components/common/EmptyState';
import {
  AdmissionStatusBadge,
  ConsentStatusBadge,
  TransferStatusBadge,
} from '../components/layout/StatusBadge';
import { PatientFormModal } from '../components/patients/PatientFormModal';
import { ClinicalNotesSection } from '../components/records/ClinicalNotesSection';
import { DiagnosisSection } from '../components/records/DiagnosisSection';
import { DischargeSummarySection } from '../components/records/DischargeSummarySection';
import { LabReportsSection } from '../components/records/LabReportsSection';
import { PrescriptionsSection } from '../components/records/PrescriptionsSection';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { updateAdmissionStatus } from '../services/admissionsApi';
import { fetchPatientProfile } from '../services/patientsApi';
import type { AdmissionStatus, PatientProfileData } from '../types/hms';

type ProfileTab =
  | 'overview'
  | 'admissions'
  | 'diagnosis'
  | 'prescriptions'
  | 'labs'
  | 'notes'
  | 'discharge';

export function PatientProfilePage() {
  const { patientId } = useParams<{ patientId: string }>();
  const { showToast } = useToast();
  const [profile, setProfile] = useState<PatientProfileData | null>(null);
  const [selectedAdmissionId, setSelectedAdmissionId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [admitOpen, setAdmitOpen] = useState(false);

  async function loadProfile() {
    if (!patientId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPatientProfile(patientId);
      setProfile(data);
      setSelectedAdmissionId((prev) => {
        if (prev && data.admissions.some((a) => a.id === prev)) return prev;
        return data.admissions[0]?.id || null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load patient profile.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error || !profile) {
    return (
      <div className="space-y-4">
        <Link
          to="/patients"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Patient Directory
        </Link>
        <AlertBanner variant="error">{error || 'Patient not found.'}</AlertBanner>
      </div>
    );
  }

  const { patient, admissions } = profile;
  const currentAdmission =
    admissions.find((a) => a.id === selectedAdmissionId) || admissions[0] || null;
  const hasActiveAdmission = admissions.some((a) =>
    ['admitted', 'under_observation', 'ready_for_discharge'].includes(a.status)
  );

  const encDiagnoses = profile.diagnoses.filter((d) => d.admission_id === currentAdmission?.id);
  const encPrescriptions = profile.prescriptions.filter(
    (p) => p.admission_id === currentAdmission?.id
  );
  const encLabs = profile.lab_reports.filter((l) => l.admission_id === currentAdmission?.id);
  const encNotes = profile.clinical_notes.filter((n) => n.admission_id === currentAdmission?.id);
  const encSummary =
    profile.discharge_summaries.find((s) => s.admission_id === currentAdmission?.id) || null;
  const encTransfers = profile.discharge_transfers.filter(
    (t) => t.admission_id === currentAdmission?.id
  );
  const latestTransfer = encTransfers[0] || null;
  const isAlreadyTransferred = encTransfers.some((t) => t.status === 'succeeded');

  async function handleStatusUpdate(nextStatus: AdmissionStatus) {
    if (!currentAdmission) return;
    try {
      await updateAdmissionStatus(currentAdmission.id, { status: nextStatus });
      showToast({
        variant: 'success',
        title: 'Encounter status updated',
        description: `${currentAdmission.encounter_code} is now ${nextStatus.replace(/_/g, ' ')}.`,
      });
      await loadProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  }

  const tabs: Array<{ id: ProfileTab; label: string; count?: number; icon: typeof User }> = [
    { id: 'overview', label: 'Overview & Demographics', icon: User },
    { id: 'admissions', label: 'Admission History', count: admissions.length, icon: BedDouble },
    { id: 'diagnosis', label: 'Diagnosis', count: encDiagnoses.length, icon: Stethoscope },
    { id: 'prescriptions', label: 'Prescriptions', count: encPrescriptions.length, icon: Pill },
    { id: 'labs', label: 'Lab Reports', count: encLabs.length, icon: FlaskConical },
    { id: 'notes', label: "Doctor's Notes", count: encNotes.length, icon: ClipboardList },
    { id: 'discharge', label: 'Discharge & Consent', icon: FileCheck2 },
  ];

  return (
    <div className="space-y-5">
      {/* Patient Identity Banner */}
      <Card>
        <div className="p-5 flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-[#0F2942]">
                {patient.patient_code}
              </span>
              <h2 className="text-xl font-semibold text-slate-900">{patient.full_name}</h2>
              {currentAdmission && <AdmissionStatusBadge status={currentAdmission.status} />}
              {latestTransfer && <TransferStatusBadge status={latestTransfer.status} />}
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-600">
              <span>
                <strong>Age / Gender:</strong> {patient.age ?? '—'} yrs · {patient.gender}
              </span>
              <span>
                <strong>Blood Group:</strong> {patient.blood_group}
              </span>
              <span>
                <strong>Phone:</strong> {patient.phone || '—'}
              </span>
              <span>
                <strong>Email:</strong> {patient.email || '—'}
              </span>
              {patient.allergies && patient.allergies.toLowerCase() !== 'none' && (
                <span className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 font-medium text-rose-800">
                  Allergies: {patient.allergies}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit Demographics
            </Button>
            {!hasActiveAdmission && (
              <Button variant="secondary" size="sm" onClick={() => setAdmitOpen(true)}>
                <UserPlus className="h-3.5 w-3.5" />
                Admit Patient
              </Button>
            )}
            {currentAdmission && currentAdmission.status !== 'cancelled' && (
              <Link to={`/discharges?encounter=${currentAdmission.id}`}>
                <Button variant="primary" size="sm">
                  <FileCheck2 className="h-3.5 w-3.5" />
                  {isAlreadyTransferred ? 'View Discharge Receipt' : 'Open Discharge Workflow'}
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Active Encounter Selector Bar */}
        {currentAdmission && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-500">Active Encounter:</span>
                <select
                  value={currentAdmission.id}
                  onChange={(e) => setSelectedAdmissionId(e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 font-mono font-semibold text-slate-800"
                >
                  {admissions.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.encounter_code} · {a.department} ({a.status.replace(/_/g, ' ')})
                    </option>
                  ))}
                </select>
              </div>
              <span className="text-slate-600">
                <strong>Attending:</strong> {currentAdmission.attending_doctor}
              </span>
              <span className="text-slate-600">
                <strong>Ward/Bed:</strong> {currentAdmission.ward_bed || 'Unassigned'}
              </span>
            </div>

            {currentAdmission.status !== 'discharged' &&
              currentAdmission.status !== 'cancelled' && (
                <select
                  aria-label="Encounter status"
                  value={currentAdmission.status}
                  onChange={(e) => void handleStatusUpdate(e.target.value as AdmissionStatus)}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                >
                  <option value="admitted">Status: Admitted</option>
                  <option value="under_observation">Status: Under Observation</option>
                  <option value="ready_for_discharge">Status: Ready for discharge</option>
                </select>
              )}
          </div>
        )}
      </Card>

      {/* Structured Profile Tabs */}
      <div className="border-b border-slate-200 bg-white rounded-t-lg px-3 pt-2">
        <nav className="flex flex-wrap gap-1" aria-label="Patient record tabs">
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
                {tab.count !== undefined && (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Demographic Information" subtitle="Registered identity & contact" />
            <CardContent>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div>
                  <dt className="text-slate-500">Full Name</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{patient.full_name}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Patient ID</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900">
                    {patient.patient_code}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Date of Birth</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {patient.date_of_birth || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Age / Gender</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {patient.age ?? '—'} yrs · {patient.gender}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Phone</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{patient.phone || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Email</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{patient.email || '—'}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-slate-500">Address</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{patient.address || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Emergency Contact</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {patient.emergency_contact_name || '—'}{' '}
                    {patient.emergency_contact_phone ? `(${patient.emergency_contact_phone})` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Known Allergies</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{patient.allergies || 'None'}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title="Clinical Summary Snapshot"
              subtitle={
                currentAdmission
                  ? `Encounter ${currentAdmission.encounter_code} · ${currentAdmission.department}`
                  : 'No encounter selected'
              }
            />
            <CardContent className="space-y-3 text-xs">
              {!currentAdmission ? (
                <p className="text-slate-500">
                  No inpatient encounters yet. Click &ldquo;Admit Patient&rdquo; to create an encounter.
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded border border-slate-200 bg-slate-50 p-3">
                      <p className="text-slate-500">Diagnoses</p>
                      <p className="mt-1 text-lg font-semibold text-slate-900">
                        {encDiagnoses.length}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {encDiagnoses[0]?.diagnosis_name || 'Pending'}
                      </p>
                    </div>
                    <div className="rounded border border-slate-200 bg-slate-50 p-3">
                      <p className="text-slate-500">Active Medications</p>
                      <p className="mt-1 text-lg font-semibold text-slate-900">
                        {encPrescriptions.filter((p) => p.status === 'active').length}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {encLabs.length} lab report(s) recorded
                      </p>
                    </div>
                  </div>
                  <div className="rounded border border-slate-200 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-800">Discharge Readiness</span>
                      <ConsentStatusBadge status={encSummary?.consent_status} />
                    </div>
                    <p className="text-slate-600">
                      {encSummary
                        ? encSummary.summary_text
                        : 'Discharge summary has not been drafted for this encounter yet.'}
                    </p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'admissions' && (
        <Card className="overflow-hidden">
          <CardHeader title="Admission History" subtitle="All inpatient encounters for this patient" />
          {admissions.length === 0 ? (
            <CardContent>
              <EmptyState
                icon={<BedDouble className="h-5 w-5" />}
                title="No admissions recorded"
                description="Admit this patient to begin recording clinical encounters."
              />
            </CardContent>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Encounter</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Attending Doctor</th>
                    <th className="px-4 py-3">Ward / Bed</th>
                    <th className="px-4 py-3">Admitted</th>
                    <th className="px-4 py-3">Discharged</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {admissions.map((adm) => (
                    <tr
                      key={adm.id}
                      onClick={() => setSelectedAdmissionId(adm.id)}
                      className={`cursor-pointer hover:bg-slate-50 ${
                        adm.id === currentAdmission?.id ? 'bg-sky-50/50' : ''
                      }`}
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-[#0F2942]">
                        {adm.encounter_code}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{adm.department}</td>
                      <td className="px-4 py-3 text-slate-700">{adm.attending_doctor}</td>
                      <td className="px-4 py-3 text-slate-600">{adm.ward_bed || '—'}</td>
                      <td className="px-4 py-3 tabular-nums text-slate-600">
                        {new Date(adm.admission_date).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-600">
                        {adm.discharge_date
                          ? new Date(adm.discharge_date).toLocaleDateString()
                          : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <AdmissionStatusBadge status={adm.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {activeTab !== 'overview' && activeTab !== 'admissions' && !currentAdmission && (
        <EmptyState
          icon={<BedDouble className="h-5 w-5" />}
          title="No active encounter selected"
          description="Admit this patient first to manage diagnoses, medications, labs, and discharge summaries."
          action={
            <Button variant="primary" size="sm" onClick={() => setAdmitOpen(true)}>
              Admit Patient
            </Button>
          }
        />
      )}

      {currentAdmission && activeTab === 'diagnosis' && (
        <DiagnosisSection
          patientId={patient.id}
          admissionId={currentAdmission.id}
          defaultDoctor={currentAdmission.attending_doctor}
          diagnoses={encDiagnoses}
          readOnly={isAlreadyTransferred}
          onUpdated={() => void loadProfile()}
        />
      )}

      {currentAdmission && activeTab === 'prescriptions' && (
        <PrescriptionsSection
          patientId={patient.id}
          admissionId={currentAdmission.id}
          defaultDoctor={currentAdmission.attending_doctor}
          prescriptions={encPrescriptions}
          readOnly={isAlreadyTransferred}
          onUpdated={() => void loadProfile()}
        />
      )}

      {currentAdmission && activeTab === 'labs' && (
        <LabReportsSection
          patientId={patient.id}
          admissionId={currentAdmission.id}
          labReports={encLabs}
          readOnly={isAlreadyTransferred}
          onUpdated={() => void loadProfile()}
        />
      )}

      {currentAdmission && activeTab === 'notes' && (
        <ClinicalNotesSection
          patientId={patient.id}
          admissionId={currentAdmission.id}
          defaultAuthor={currentAdmission.attending_doctor}
          notes={encNotes}
          readOnly={isAlreadyTransferred}
          onUpdated={() => void loadProfile()}
        />
      )}

      {currentAdmission && activeTab === 'discharge' && (
        <div className="space-y-4">
          <DischargeSummarySection
            patientId={patient.id}
            admissionId={currentAdmission.id}
            defaultDoctor={currentAdmission.attending_doctor}
            summary={encSummary}
            readOnly={isAlreadyTransferred}
            onUpdated={() => void loadProfile()}
          />
          <div className="flex justify-end">
            <Link to={`/discharges?encounter=${currentAdmission.id}`}>
              <Button variant="primary" size="md">
                <FileCheck2 className="h-4 w-4" />
                Proceed to 7-Step Discharge Management Workspace
              </Button>
            </Link>
          </div>
        </div>
      )}

      <PatientFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        initialPatient={patient}
        onSaved={() => {
          showToast({ variant: 'success', title: 'Patient demographics saved' });
          void loadProfile();
        }}
      />

      <AdmitPatientModal
        open={admitOpen}
        onClose={() => setAdmitOpen(false)}
        patients={[patient]}
        preselectedPatient={patient}
        onAdmitted={() => {
          showToast({ variant: 'success', title: 'Patient admitted' });
          void loadProfile();
        }}
      />
    </div>
  );
}
