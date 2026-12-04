import type { Patient, PatientProfileData } from '../types/hms';
import { apiRequest } from './api';

export interface PatientPayload {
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
}

export async function fetchPatients(params: { search?: string; status?: string } = {}): Promise<Patient[]> {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  const query = qs.toString();
  const res = await apiRequest<{ patients: Patient[] }>(`/patients${query ? `?${query}` : ''}`);
  return res.patients;
}

export function fetchPatientProfile(patientId: string): Promise<PatientProfileData> {
  return apiRequest<PatientProfileData>(`/patients/${patientId}`);
}

export async function createPatient(payload: PatientPayload): Promise<Patient> {
  const res = await apiRequest<{ patient: Patient }>('/patients', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.patient;
}

export async function updatePatient(patientId: string, payload: Partial<PatientPayload>): Promise<Patient> {
  const res = await apiRequest<{ patient: Patient }>(`/patients/${patientId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.patient;
}
