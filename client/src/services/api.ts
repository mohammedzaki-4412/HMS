const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
  'http://localhost:5001/api';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let json: Record<string, unknown> | null = null;
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = null;
    }
  }

  if (!response.ok) {
    const errObj =
      json && typeof json.error === 'object' && json.error !== null
        ? (json.error as Record<string, unknown>)
        : null;
    const code = (errObj && typeof errObj.code === 'string' && errObj.code) || `HTTP_${response.status}`;
    const message =
      (errObj && typeof errObj.message === 'string' && errObj.message) ||
      `Request failed with HTTP ${response.status}`;
    throw new ApiError(response.status, code, message, errObj?.details);
  }

  return (json as T) ?? ({} as T);
}
