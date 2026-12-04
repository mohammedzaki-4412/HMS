import type {
  ClinicalNote,
  ConsentStatus,
  Diagnosis,
  DischargeSummary,
  LabReport,
  MedicalRecordsOverview,
  Prescription,
} from '../types/hms';
import { apiRequest } from './api';

export function fetchMedicalRecordsOverview(): Promise<MedicalRecordsOverview> {
  return apiRequest<MedicalRecordsOverview>('/records');
}

export async function createDiagnosis(payload: {
  patient_id: string;
  admission_id: string;
  diagnosis_name: string;
  icd_code?: string | null;
  diagnosis_type: 'primary' | 'secondary' | 'provisional';
  clinical_notes?: string | null;
  diagnosed_by: string;
}): Promise<Diagnosis> {
  const res = await apiRequest<{ diagnosis: Diagnosis }>('/records/diagnoses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.diagnosis;
}

export function deleteDiagnosis(diagnosisId: string): Promise<void> {
  return apiRequest<void>(`/records/diagnoses/${diagnosisId}`, { method: 'DELETE' });
}

export async function createPrescription(payload: {
  patient_id: string;
  admission_id: string;
  medication_name: string;
  strength?: string | null;
  dosage: string;
  frequency: string;
  duration?: string | null;
  instructions?: string | null;
  prescribed_by: string;
}): Promise<Prescription> {
  const res = await apiRequest<{ prescription: Prescription }>('/records/prescriptions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.prescription;
}

export async function updatePrescriptionStatus(
  prescriptionId: string,
  status: 'active' | 'completed' | 'discontinued'
): Promise<Prescription> {
  const res = await apiRequest<{ prescription: Prescription }>(
    `/records/prescriptions/${prescriptionId}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }
  );
  return res.prescription;
}

export async function createLabReport(payload: {
  patient_id: string;
  admission_id: string;
  test_name: string;
  result_value?: string | null;
  unit?: string | null;
  reference_range?: string | null;
  status: 'normal' | 'abnormal' | 'critical' | 'pending';
  notes?: string | null;
  attachment_name?: string | null;
}): Promise<LabReport> {
  const res = await apiRequest<{ lab_report: LabReport }>('/records/lab-reports', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.lab_report;
}

export async function createClinicalNote(payload: {
  patient_id: string;
  admission_id: string;
  note_type: 'progress' | 'admission' | 'consultation' | 'nursing' | 'discharge_prep';
  author_name: string;
  content: string;
}): Promise<ClinicalNote> {
  const res = await apiRequest<{ note: ClinicalNote }>('/records/notes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.note;
}

export async function saveDischargeSummary(payload: {
  patient_id: string;
  admission_id: string;
  summary_text: string;
  hospital_course?: string | null;
  condition_at_discharge?: string | null;
  diet_instructions?: string | null;
  activity_instructions?: string | null;
  warning_signs?: string | null;
  document_url?: string | null;
  follow_up_date?: string | null;
  consent_status: ConsentStatus;
  consent_recorded_by?: string | null;
  prepared_by: string;
}): Promise<DischargeSummary> {
  const res = await apiRequest<{ discharge_summary: DischargeSummary }>('/records/discharge-summary', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.discharge_summary;
}
