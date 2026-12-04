import { getSupabaseAdmin } from '../config/supabase.js';
import { generateNextSequentialCode } from '../utils/codes.js';
import { HttpError, throwIfSupabaseError } from '../utils/errors.js';
import { logActivity } from './activity.service.js';

function calculateAgeFromDob(dob: string | null): number | null {
  if (!dob) return null;
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - parsed.getFullYear();
  const monthDiff = today.getMonth() - parsed.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < parsed.getDate())) {
    age -= 1;
  }
  return age >= 0 && age <= 130 ? age : null;
}

export async function listPatients(filters: { search?: string; status?: string } = {}) {
  const supabase = getSupabaseAdmin();

  let query = supabase
    .from('hms_patients')
    .select(
      '*, hms_admissions(id, encounter_code, status, admission_date, discharge_date, department, attending_doctor, ward_bed)'
    )
    .order('created_at', { ascending: false });

  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim();
    query = query.or(
      `full_name.ilike.%${q}%,patient_code.ilike.%${q}%,phone.ilike.%${q}%,email.ilike.%${q}%`
    );
  }

  const { data, error } = await query;
  throwIfSupabaseError(error, 'Failed to list patients');

  const enriched = (data || []).map((patient) => {
    const admissions = (patient.hms_admissions || []).sort(
      (a: { admission_date: string }, b: { admission_date: string }) =>
        Date.parse(b.admission_date) - Date.parse(a.admission_date)
    );
    const latestAdmission = admissions[0] || null;
    return {
      ...patient,
      latest_admission: latestAdmission,
      admission_count: admissions.length,
    };
  });

  if (filters.status && filters.status !== 'all') {
    if (filters.status === 'not_admitted') {
      return enriched.filter((p) => !p.latest_admission);
    }
    return enriched.filter((p) => p.latest_admission?.status === filters.status);
  }

  return enriched;
}

export async function getPatientProfile(patientId: string) {
  const supabase = getSupabaseAdmin();

  const { data: patient, error: patientErr } = await supabase
    .from('hms_patients')
    .select('*')
    .eq('id', patientId)
    .maybeSingle();

  throwIfSupabaseError(patientErr, 'Failed to load patient');
  if (!patient) {
    throw new HttpError(404, 'PATIENT_NOT_FOUND', 'Patient record was not found.');
  }

  const [admissionsRes, diagnosesRes, prescriptionsRes, labsRes, notesRes, summariesRes, transfersRes] =
    await Promise.all([
      supabase
        .from('hms_admissions')
        .select('*')
        .eq('patient_id', patientId)
        .order('admission_date', { ascending: false }),
      supabase
        .from('hms_diagnoses')
        .select('*')
        .eq('patient_id', patientId)
        .order('diagnosed_at', { ascending: false }),
      supabase
        .from('hms_prescriptions')
        .select('*')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false }),
      supabase
        .from('hms_lab_reports')
        .select('*')
        .eq('patient_id', patientId)
        .order('recorded_at', { ascending: false }),
      supabase
        .from('hms_clinical_notes')
        .select('*')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false }),
      supabase
        .from('hms_discharge_summaries')
        .select('*')
        .eq('patient_id', patientId)
        .order('updated_at', { ascending: false }),
      supabase
        .from('hms_discharge_transfers')
        .select('*')
        .eq('patient_id', patientId)
        .order('attempted_at', { ascending: false }),
    ]);

  throwIfSupabaseError(admissionsRes.error, 'Failed to load admissions');
  throwIfSupabaseError(diagnosesRes.error, 'Failed to load diagnoses');
  throwIfSupabaseError(prescriptionsRes.error, 'Failed to load prescriptions');
  throwIfSupabaseError(labsRes.error, 'Failed to load lab reports');
  throwIfSupabaseError(notesRes.error, 'Failed to load clinical notes');
  throwIfSupabaseError(summariesRes.error, 'Failed to load discharge summaries');
  throwIfSupabaseError(transfersRes.error, 'Failed to load discharge transfers');

  return {
    patient,
    admissions: admissionsRes.data || [],
    diagnoses: diagnosesRes.data || [],
    prescriptions: prescriptionsRes.data || [],
    lab_reports: labsRes.data || [],
    clinical_notes: notesRes.data || [],
    discharge_summaries: summariesRes.data || [],
    discharge_transfers: transfersRes.data || [],
  };
}

export async function createPatient(input: {
  full_name: string;
  date_of_birth?: string | null;
  age?: number | null;
  gender: 'Male' | 'Female' | 'Other' | 'Prefer not to say';
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  blood_group?: string;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  allergies?: string | null;
}) {
  const supabase = getSupabaseAdmin();
  const patientCode = await generateNextSequentialCode(supabase, 'hms_patients', 'patient_code', 'PAT');
  const computedAge = input.age ?? calculateAgeFromDob(input.date_of_birth ?? null);

  const { data, error } = await supabase
    .from('hms_patients')
    .insert({
      patient_code: patientCode,
      full_name: input.full_name,
      date_of_birth: input.date_of_birth ?? null,
      age: computedAge,
      gender: input.gender,
      email: input.email ?? null,
      phone: input.phone ?? null,
      address: input.address ?? null,
      blood_group: input.blood_group || 'Unknown',
      emergency_contact_name: input.emergency_contact_name ?? null,
      emergency_contact_phone: input.emergency_contact_phone ?? null,
      allergies: input.allergies ?? null,
    })
    .select('*')
    .single();

  throwIfSupabaseError(error, 'Failed to create patient');

  await logActivity({
    actionType: 'patient_registered',
    entityType: 'patient',
    entityId: data.id,
    patientId: data.id,
    summary: `Registered patient ${data.full_name} (${data.patient_code})`,
  });

  return data;
}

export async function updatePatient(
  patientId: string,
  input: Partial<{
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
  }>
) {
  const supabase = getSupabaseAdmin();

  const updatePayload: Record<string, unknown> = {
    ...input,
    updated_at: new Date().toISOString(),
  };

  if (input.date_of_birth !== undefined && input.age === undefined) {
    const calculated = calculateAgeFromDob(input.date_of_birth);
    if (calculated !== null) {
      updatePayload.age = calculated;
    }
  }

  const { data, error } = await supabase
    .from('hms_patients')
    .update(updatePayload)
    .eq('id', patientId)
    .select('*')
    .maybeSingle();

  throwIfSupabaseError(error, 'Failed to update patient');
  if (!data) {
    throw new HttpError(404, 'PATIENT_NOT_FOUND', 'Patient record was not found.');
  }

  await logActivity({
    actionType: 'patient_updated',
    entityType: 'patient',
    entityId: data.id,
    patientId: data.id,
    summary: `Updated demographics for ${data.full_name} (${data.patient_code})`,
  });

  return data;
}
