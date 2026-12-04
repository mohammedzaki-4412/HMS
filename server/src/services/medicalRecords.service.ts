import { getSupabaseAdmin } from '../config/supabase.js';
import { HttpError, throwIfSupabaseError } from '../utils/errors.js';
import { logActivity } from './activity.service.js';

export async function listMedicalRecordsOverview() {
  const supabase = getSupabaseAdmin();

  const [diagnosesRes, prescriptionsRes, labsRes, notesRes, summariesRes, admissionsRes] =
    await Promise.all([
      supabase
        .from('hms_diagnoses')
        .select('*, hms_patients(id, patient_code, full_name), hms_admissions(id, encounter_code, department, status)')
        .order('diagnosed_at', { ascending: false }),
      supabase
        .from('hms_prescriptions')
        .select('*, hms_patients(id, patient_code, full_name), hms_admissions(id, encounter_code, department, status)')
        .order('created_at', { ascending: false }),
      supabase
        .from('hms_lab_reports')
        .select('*, hms_patients(id, patient_code, full_name), hms_admissions(id, encounter_code, department, status)')
        .order('recorded_at', { ascending: false }),
      supabase
        .from('hms_clinical_notes')
        .select('*, hms_patients(id, patient_code, full_name), hms_admissions(id, encounter_code, department, status)')
        .order('created_at', { ascending: false }),
      supabase
        .from('hms_discharge_summaries')
        .select('*, hms_patients(id, patient_code, full_name), hms_admissions(id, encounter_code, department, status)')
        .order('updated_at', { ascending: false }),
      supabase
        .from('hms_admissions')
        .select('id, encounter_code, patient_id, department, attending_doctor, status, hms_patients(id, patient_code, full_name)')
        .order('admission_date', { ascending: false }),
    ]);

  throwIfSupabaseError(diagnosesRes.error, 'Failed to list diagnoses');
  throwIfSupabaseError(prescriptionsRes.error, 'Failed to list prescriptions');
  throwIfSupabaseError(labsRes.error, 'Failed to list lab reports');
  throwIfSupabaseError(notesRes.error, 'Failed to list clinical notes');
  throwIfSupabaseError(summariesRes.error, 'Failed to list discharge summaries');
  throwIfSupabaseError(admissionsRes.error, 'Failed to list encounters');

  return {
    diagnoses: diagnosesRes.data || [],
    prescriptions: prescriptionsRes.data || [],
    lab_reports: labsRes.data || [],
    clinical_notes: notesRes.data || [],
    discharge_summaries: summariesRes.data || [],
    encounters: admissionsRes.data || [],
  };
}

async function verifyAdmissionBelongsToPatient(admissionId: string, patientId: string) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('hms_admissions')
    .select('id, patient_id, encounter_code')
    .eq('id', admissionId)
    .maybeSingle();

  throwIfSupabaseError(error, 'Failed to verify admission');
  if (!data || data.patient_id !== patientId) {
    throw new HttpError(
      400,
      'INVALID_ENCOUNTER_MAPPING',
      'Admission encounter does not match the specified patient.'
    );
  }
  return data;
}

export async function addDiagnosis(input: {
  patient_id: string;
  admission_id: string;
  diagnosis_name: string;
  icd_code?: string | null;
  diagnosis_type: 'primary' | 'secondary' | 'provisional';
  clinical_notes?: string | null;
  diagnosed_by: string;
}) {
  const encounter = await verifyAdmissionBelongsToPatient(input.admission_id, input.patient_id);
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from('hms_diagnoses')
    .insert({
      patient_id: input.patient_id,
      admission_id: input.admission_id,
      diagnosis_name: input.diagnosis_name,
      icd_code: input.icd_code ?? null,
      diagnosis_type: input.diagnosis_type,
      clinical_notes: input.clinical_notes ?? null,
      diagnosed_by: input.diagnosed_by,
    })
    .select('*')
    .single();

  throwIfSupabaseError(error, 'Failed to add diagnosis');

  await logActivity({
    actionType: 'diagnosis_recorded',
    entityType: 'diagnosis',
    entityId: data.id,
    patientId: input.patient_id,
    admissionId: input.admission_id,
    actorName: input.diagnosed_by,
    summary: `Recorded ${input.diagnosis_type} diagnosis "${input.diagnosis_name}" for ${encounter.encounter_code}`,
  });

  return data;
}

export async function deleteDiagnosis(diagnosisId: string) {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('hms_diagnoses').delete().eq('id', diagnosisId);
  throwIfSupabaseError(error, 'Failed to delete diagnosis');
}

export async function addPrescription(input: {
  patient_id: string;
  admission_id: string;
  medication_name: string;
  strength?: string | null;
  dosage: string;
  frequency: string;
  duration?: string | null;
  instructions?: string | null;
  prescribed_by: string;
  status?: 'active' | 'completed' | 'discontinued';
}) {
  const encounter = await verifyAdmissionBelongsToPatient(input.admission_id, input.patient_id);
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from('hms_prescriptions')
    .insert({
      patient_id: input.patient_id,
      admission_id: input.admission_id,
      medication_name: input.medication_name,
      strength: input.strength ?? null,
      dosage: input.dosage,
      frequency: input.frequency,
      duration: input.duration ?? null,
      instructions: input.instructions ?? null,
      prescribed_by: input.prescribed_by,
      status: input.status || 'active',
    })
    .select('*')
    .single();

  throwIfSupabaseError(error, 'Failed to add prescription');

  await logActivity({
    actionType: 'prescription_added',
    entityType: 'prescription',
    entityId: data.id,
    patientId: input.patient_id,
    admissionId: input.admission_id,
    actorName: input.prescribed_by,
    summary: `Prescribed ${input.medication_name}${input.strength ? ` ${input.strength}` : ''} (${input.frequency}) for ${encounter.encounter_code}`,
  });

  return data;
}

export async function updatePrescriptionStatus(
  prescriptionId: string,
  status: 'active' | 'completed' | 'discontinued'
) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('hms_prescriptions')
    .update({ status })
    .eq('id', prescriptionId)
    .select('*')
    .maybeSingle();

  throwIfSupabaseError(error, 'Failed to update prescription status');
  if (!data) {
    throw new HttpError(404, 'PRESCRIPTION_NOT_FOUND', 'Prescription record not found.');
  }
  return data;
}

export async function addLabReport(input: {
  patient_id: string;
  admission_id: string;
  test_name: string;
  result_value?: string | null;
  unit?: string | null;
  reference_range?: string | null;
  status: 'normal' | 'abnormal' | 'critical' | 'pending';
  recorded_at?: string;
  notes?: string | null;
  attachment_name?: string | null;
}) {
  const encounter = await verifyAdmissionBelongsToPatient(input.admission_id, input.patient_id);
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from('hms_lab_reports')
    .insert({
      patient_id: input.patient_id,
      admission_id: input.admission_id,
      test_name: input.test_name,
      result_value: input.result_value ?? null,
      unit: input.unit ?? null,
      reference_range: input.reference_range ?? null,
      status: input.status,
      recorded_at: input.recorded_at
        ? new Date(input.recorded_at).toISOString()
        : new Date().toISOString(),
      notes: input.notes ?? null,
      attachment_name: input.attachment_name ?? null,
    })
    .select('*')
    .single();

  throwIfSupabaseError(error, 'Failed to add lab report');

  await logActivity({
    actionType: 'lab_report_added',
    entityType: 'lab_report',
    entityId: data.id,
    patientId: input.patient_id,
    admissionId: input.admission_id,
    summary: `Added lab result ${input.test_name}: ${input.result_value ?? 'Pending'} (${input.status}) for ${encounter.encounter_code}`,
  });

  return data;
}

export async function addClinicalNote(input: {
  patient_id: string;
  admission_id: string;
  note_type: 'progress' | 'admission' | 'consultation' | 'nursing' | 'discharge_prep';
  author_name: string;
  content: string;
}) {
  const encounter = await verifyAdmissionBelongsToPatient(input.admission_id, input.patient_id);
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from('hms_clinical_notes')
    .insert({
      patient_id: input.patient_id,
      admission_id: input.admission_id,
      note_type: input.note_type,
      author_name: input.author_name,
      content: input.content,
    })
    .select('*')
    .single();

  throwIfSupabaseError(error, 'Failed to add clinical note');

  await logActivity({
    actionType: 'clinical_note_added',
    entityType: 'clinical_note',
    entityId: data.id,
    patientId: input.patient_id,
    admissionId: input.admission_id,
    actorName: input.author_name,
    summary: `Added ${input.note_type.replace('_', ' ')} note for ${encounter.encounter_code}`,
  });

  return data;
}

export async function upsertDischargeSummary(input: {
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
  consent_status: 'granted' | 'pending' | 'denied' | 'revoked';
  consent_recorded_by?: string | null;
  prepared_by: string;
}) {
  const encounter = await verifyAdmissionBelongsToPatient(input.admission_id, input.patient_id);
  const supabase = getSupabaseAdmin();

  const { data: existing } = await supabase
    .from('hms_discharge_summaries')
    .select('id, consent_status, consent_recorded_at')
    .eq('admission_id', input.admission_id)
    .maybeSingle();

  const nowIso = new Date().toISOString();
  const consentTimestamp =
    input.consent_status !== 'pending'
      ? existing?.consent_status === input.consent_status && existing.consent_recorded_at
        ? existing.consent_recorded_at
        : nowIso
      : existing?.consent_recorded_at || nowIso;

  const { data, error } = await supabase
    .from('hms_discharge_summaries')
    .upsert(
      {
        patient_id: input.patient_id,
        admission_id: input.admission_id,
        summary_text: input.summary_text,
        hospital_course: input.hospital_course ?? null,
        condition_at_discharge: input.condition_at_discharge ?? null,
        diet_instructions: input.diet_instructions ?? null,
        activity_instructions: input.activity_instructions ?? null,
        warning_signs: input.warning_signs ?? null,
        document_url: input.document_url ?? null,
        follow_up_date: input.follow_up_date ? input.follow_up_date.slice(0, 10) : null,
        consent_status: input.consent_status,
        consent_recorded_at: consentTimestamp,
        consent_recorded_by: input.consent_recorded_by ?? input.prepared_by,
        prepared_by: input.prepared_by,
        updated_at: nowIso,
      },
      { onConflict: 'admission_id' }
    )
    .select('*')
    .single();

  throwIfSupabaseError(error, 'Failed to save discharge summary');

  await logActivity({
    actionType: 'discharge_summary_saved',
    entityType: 'discharge_summary',
    entityId: data.id,
    patientId: input.patient_id,
    admissionId: input.admission_id,
    actorName: input.prepared_by,
    summary: `Saved discharge summary & consent (${input.consent_status}) for ${encounter.encounter_code}`,
  });

  return data;
}
