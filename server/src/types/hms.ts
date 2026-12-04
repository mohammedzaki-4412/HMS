export type AdmissionStatus =
  | 'admitted'
  | 'under_observation'
  | 'ready_for_discharge'
  | 'discharged'
  | 'cancelled';

export type ConsentStatus = 'granted' | 'pending' | 'denied' | 'revoked';

export type TransferStatus = 'pending' | 'succeeded' | 'failed';

export interface PatientRecord {
  id: string;
  patient_code: string;
  full_name: string;
  date_of_birth: string | null;
  age: number | null;
  gender: 'Male' | 'Female' | 'Other' | 'Prefer not to say';
  email: string | null;
  phone: string | null;
  address: string | null;
  blood_group: string;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  allergies: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdmissionRecord {
  id: string;
  encounter_code: string;
  patient_id: string;
  admission_date: string;
  discharge_date: string | null;
  department: string;
  attending_doctor: string;
  ward_bed: string | null;
  chief_complaint: string | null;
  status: AdmissionStatus;
  created_at: string;
  updated_at: string;
}

export interface DiagnosisRecord {
  id: string;
  patient_id: string;
  admission_id: string;
  diagnosis_name: string;
  icd_code: string | null;
  diagnosis_type: 'primary' | 'secondary' | 'provisional';
  clinical_notes: string | null;
  diagnosed_by: string;
  diagnosed_at: string;
  created_at: string;
}

export interface PrescriptionRecord {
  id: string;
  patient_id: string;
  admission_id: string;
  medication_name: string;
  strength: string | null;
  dosage: string;
  frequency: string;
  duration: string | null;
  instructions: string | null;
  prescribed_by: string;
  status: 'active' | 'completed' | 'discontinued';
  created_at: string;
}

export interface LabReportRecord {
  id: string;
  patient_id: string;
  admission_id: string;
  test_name: string;
  result_value: string | null;
  unit: string | null;
  reference_range: string | null;
  status: 'normal' | 'abnormal' | 'critical' | 'pending';
  recorded_at: string;
  notes: string | null;
  attachment_name: string | null;
  created_at: string;
}

export interface ClinicalNoteRecord {
  id: string;
  patient_id: string;
  admission_id: string;
  note_type: 'progress' | 'admission' | 'consultation' | 'nursing' | 'discharge_prep';
  author_name: string;
  content: string;
  created_at: string;
}

export interface DischargeSummaryRecord {
  id: string;
  patient_id: string;
  admission_id: string;
  summary_text: string;
  hospital_course: string | null;
  condition_at_discharge: string | null;
  diet_instructions: string | null;
  activity_instructions: string | null;
  warning_signs: string | null;
  document_url: string | null;
  follow_up_date: string | null;
  consent_status: ConsentStatus;
  consent_recorded_at: string | null;
  consent_recorded_by: string | null;
  prepared_by: string;
  created_at: string;
  updated_at: string;
}

export interface DischargeTransferRecord {
  id: string;
  admission_id: string;
  patient_id: string;
  event_id: string;
  hospital_id: string;
  target_endpoint: string;
  status: TransferStatus;
  payload_hash: string;
  payload_snapshot: DischargeBridgePayload;
  http_status: number | null;
  response_payload: Record<string, unknown> | null;
  recovery_case_id: string | null;
  recovery_case_code: string | null;
  error_code: string | null;
  error_message: string | null;
  attempted_at: string;
  completed_at: string | null;
}

export interface DischargeBridgePayload {
  event_id: string;
  event_type: 'patient.discharged';
  hospital_id: string;
  patient: {
    external_patient_id: string;
    name: string;
    age: number | null;
    email: string | null;
    phone: string | null;
  };
  encounter: {
    external_encounter_id: string;
    diagnosis: string | null;
    discharge_date: string;
  };
  medications: Array<{
    name: string;
    strength: string | null;
    dose: string | null;
    frequency: string | null;
    duration: string | null;
    instructions: string | null;
    source_text: string | null;
  }>;
  lab_reports: Array<{
    test_name: string;
    result: string | null;
    unit: string | null;
    reference_range: string | null;
    status: string | null;
    recorded_at: string | null;
    notes: string | null;
  }>;
  discharge_summary: {
    text: string | null;
    document_url: string | null;
  };
  follow_up_date: string | null;
  consent: {
    status: ConsentStatus;
    recorded_at: string;
  };
}
