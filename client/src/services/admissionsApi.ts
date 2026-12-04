import type { Admission, AdmissionStatus } from '../types/hms';
import { apiRequest } from './api';

export interface CreateAdmissionPayload {
  patient_id: string;
  admission_date?: string;
  department: string;
  attending_doctor: string;
  ward_bed?: string | null;
  chief_complaint?: string | null;
  status?: 'admitted' | 'under_observation' | 'ready_for_discharge';
}

export async function fetchAdmissions(params: { status?: string; search?: string } = {}): Promise<Admission[]> {
  const qs = new URLSearchParams();
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.search) qs.set('search', params.search);
  const query = qs.toString();
  const res = await apiRequest<{ admissions: Admission[] }>(`/admissions${query ? `?${query}` : ''}`);
  return res.admissions;
}

export async function createAdmission(payload: CreateAdmissionPayload): Promise<Admission> {
  const res = await apiRequest<{ admission: Admission }>('/admissions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.admission;
}

export async function updateAdmissionStatus(
  admissionId: string,
  payload: {
    status: AdmissionStatus;
    ward_bed?: string | null;
    attending_doctor?: string;
    department?: string;
  }
): Promise<Admission> {
  const res = await apiRequest<{ admission: Admission }>(`/admissions/${admissionId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.admission;
}
