import { getSupabaseAdmin } from '../config/supabase.js';
import { generateNextSequentialCode } from '../utils/codes.js';
import { HttpError, throwIfSupabaseError } from '../utils/errors.js';
import { logActivity } from './activity.service.js';

export async function listAdmissions(filters: { status?: string; search?: string } = {}) {
  const supabase = getSupabaseAdmin();

  let query = supabase
    .from('hms_admissions')
    .select(
      '*, hms_patients(id, patient_code, full_name, age, gender, phone, email), hms_discharge_transfers(id, status, event_id, recovery_case_code, attempted_at, completed_at, error_message)'
    )
    .order('admission_date', { ascending: false });

  if (filters.status && filters.status !== 'all') {
    query = query.eq('status', filters.status);
  }

  const { data, error } = await query;
  throwIfSupabaseError(error, 'Failed to list admissions');

  let rows = (data || []).map((row) => {
    const transfers = (row.hms_discharge_transfers || []).sort(
      (a: { attempted_at: string }, b: { attempted_at: string }) =>
        Date.parse(b.attempted_at) - Date.parse(a.attempted_at)
    );
    return {
      ...row,
      latest_transfer: transfers[0] || null,
    };
  });

  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    rows = rows.filter((r) => {
      const patient = r.hms_patients;
      return (
        r.encounter_code.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q) ||
        r.attending_doctor.toLowerCase().includes(q) ||
        patient?.full_name?.toLowerCase().includes(q) ||
        patient?.patient_code?.toLowerCase().includes(q)
      );
    });
  }

  return rows;
}

export async function createAdmission(input: {
  patient_id: string;
  admission_date?: string;
  department: string;
  attending_doctor: string;
  ward_bed?: string | null;
  chief_complaint?: string | null;
  status?: 'admitted' | 'under_observation' | 'ready_for_discharge';
}) {
  const supabase = getSupabaseAdmin();

  const { data: patient, error: patientErr } = await supabase
    .from('hms_patients')
    .select('id, full_name, patient_code')
    .eq('id', input.patient_id)
    .maybeSingle();

  throwIfSupabaseError(patientErr, 'Failed to verify patient');
  if (!patient) {
    throw new HttpError(404, 'PATIENT_NOT_FOUND', 'Cannot admit a patient that does not exist.');
  }

  // Prevent opening multiple active admissions for the same patient
  const { data: activeExisting, error: activeErr } = await supabase
    .from('hms_admissions')
    .select('id, encounter_code, status')
    .eq('patient_id', input.patient_id)
    .in('status', ['admitted', 'under_observation', 'ready_for_discharge'])
    .maybeSingle();

  throwIfSupabaseError(activeErr, 'Failed to check active admissions');
  if (activeExisting) {
    throw new HttpError(
      409,
      'ACTIVE_ADMISSION_EXISTS',
      `Patient ${patient.full_name} already has an active encounter (${activeExisting.encounter_code}). Discharge or close it before creating a new admission.`
    );
  }

  const encounterCode = await generateNextSequentialCode(
    supabase,
    'hms_admissions',
    'encounter_code',
    'ENC'
  );

  const { data, error } = await supabase
    .from('hms_admissions')
    .insert({
      encounter_code: encounterCode,
      patient_id: input.patient_id,
      admission_date: input.admission_date
        ? new Date(input.admission_date).toISOString()
        : new Date().toISOString(),
      department: input.department,
      attending_doctor: input.attending_doctor,
      ward_bed: input.ward_bed ?? null,
      chief_complaint: input.chief_complaint ?? null,
      status: input.status || 'admitted',
    })
    .select('*')
    .single();

  throwIfSupabaseError(error, 'Failed to create admission');

  await logActivity({
    actionType: 'patient_admitted',
    entityType: 'admission',
    entityId: data.id,
    patientId: patient.id,
    admissionId: data.id,
    actorName: input.attending_doctor,
    summary: `Admitted ${patient.full_name} (${data.encounter_code}) to ${data.department}`,
  });

  return data;
}

export async function updateAdmission(
  admissionId: string,
  input: {
    status: 'admitted' | 'under_observation' | 'ready_for_discharge' | 'discharged' | 'cancelled';
    ward_bed?: string | null;
    attending_doctor?: string;
    department?: string;
  }
) {
  const supabase = getSupabaseAdmin();

  const { data: existing, error: findErr } = await supabase
    .from('hms_admissions')
    .select('*, hms_patients(full_name, patient_code)')
    .eq('id', admissionId)
    .maybeSingle();

  throwIfSupabaseError(findErr, 'Failed to load admission');
  if (!existing) {
    throw new HttpError(404, 'ADMISSION_NOT_FOUND', 'Admission encounter not found.');
  }

  const updates: Record<string, unknown> = {
    status: input.status,
    updated_at: new Date().toISOString(),
  };

  if (input.ward_bed !== undefined) updates.ward_bed = input.ward_bed;
  if (input.attending_doctor !== undefined) updates.attending_doctor = input.attending_doctor;
  if (input.department !== undefined) updates.department = input.department;
  if (input.status === 'discharged' && !existing.discharge_date) {
    updates.discharge_date = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from('hms_admissions')
    .update(updates)
    .eq('id', admissionId)
    .select('*')
    .single();

  throwIfSupabaseError(error, 'Failed to update admission');

  await logActivity({
    actionType: 'admission_status_updated',
    entityType: 'admission',
    entityId: data.id,
    patientId: data.patient_id,
    admissionId: data.id,
    actorName: data.attending_doctor,
    summary: `Updated ${existing.hms_patients?.full_name || 'patient'} (${data.encounter_code}) status to ${data.status.replace(/_/g, ' ')}`,
  });

  return data;
}
