import type { DashboardSummary } from '../types/hms';
import { apiRequest } from './api';

export function fetchDashboardSummary(): Promise<DashboardSummary> {
  return apiRequest<DashboardSummary>('/dashboard/summary');
}
