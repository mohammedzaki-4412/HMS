import type {
  Admission,
  ConsentStatus,
  DischargeBridgePayload,
  DischargePreviewData,
  DischargeTransfer,
  TransfersOverview,
} from '../types/hms';
import { apiRequest } from './api';

export async function fetchDischarges(): Promise<Admission[]> {
  const res = await apiRequest<{ discharges: Admission[] }>('/discharges');
  return res.discharges;
}

export function fetchTransfersOverview(): Promise<TransfersOverview> {
  return apiRequest<TransfersOverview>('/discharges/transfers');
}

export function fetchDischargePreview(admissionId: string): Promise<DischargePreviewData> {
  return apiRequest<DischargePreviewData>(`/discharges/${admissionId}/preview`);
}

export function executeDischarge(
  admissionId: string,
  payload: {
    discharge_date?: string;
    follow_up_date?: string | null;
    consent_status?: ConsentStatus;
    consent_recorded_by?: string | null;
    performed_by?: string;
  }
): Promise<{
  discharged: boolean;
  transfer_succeeded: boolean;
  transfer: DischargeTransfer;
  payload: DischargeBridgePayload;
}> {
  return apiRequest(`/discharges/${admissionId}/execute`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
