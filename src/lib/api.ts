import type {
  AdminStats,
  AdminUser,
  BulkPreviewRow,
  CatalogData,
  ComparisonResponse,
  ContactMessage,
  NormalUser,
  PriceHistoryEntry,
  PricesResponse,
} from '../types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(apiUrl(url), {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed with status ${res.status}`) as Error & {
      status?: number;
      duplicate?: boolean;
      errors?: string[];
    };
    err.status = res.status;
    err.duplicate = data.duplicate;
    err.errors = data.errors;
    throw err;
  }
  return data as T;
}

export const api = {
  getCatalog: () => request<CatalogData>('/api/catalog'),

  getPrices: (params: Record<string, string>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const query = qs.toString();
    return request<PricesResponse>(`/api/prices${query ? `?${query}` : ''}`);
  },

  comparePrices: (crop: string, date?: string) => {
    const qs = new URLSearchParams({ crop });
    if (date) qs.set('date', date);
    return request<ComparisonResponse>(`/api/prices/compare?${qs.toString()}`);
  },

  submitContact: (payload: { name: string; email: string; subject: string; message: string }) =>
    request<{ ok: boolean; id: number | string }>('/api/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginUser: (identifier: string, password: string) =>
    request<{ authenticated: boolean; user: NormalUser }>('/api/auth/user/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),

  loginAdmin: (email: string, password: string) =>
    request<{ authenticated: boolean; admin: AdminUser }>('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getAdminMe: () => request<{ authenticated: boolean; admin?: AdminUser }>('/api/auth/admin/me'),

  logoutAdmin: () =>
    request<{ ok: boolean }>('/api/auth/admin/logout', {
      method: 'POST',
    }),

  getAdminStats: () => request<AdminStats>('/api/admin/stats'),

  createPrice: (payload: {
    cropId: number;
    marketId: number;
    minPrice: number;
    maxPrice: number;
    modalPrice: number;
    unit: string;
    priceDate: string;
    remarks?: string;
    overwrite?: boolean;
  }) =>
    request<{ ok: boolean; action: string }>('/api/admin/prices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePrice: (
    id: number | string,
    payload: {
      cropId: number;
      marketId: number;
      minPrice: number;
      maxPrice: number;
      modalPrice: number;
      unit: string;
      priceDate: string;
      remarks?: string;
    }
  ) =>
    request<{ ok: boolean }>(`/api/admin/prices/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deletePrice: (id: number | string) =>
    request<{ ok: boolean; deletedId: number | string }>(`/api/admin/prices/${id}`, {
      method: 'DELETE',
    }),

  bulkPreview: (rows: Record<string, unknown>[]) =>
    request<{
      total: number;
      validCount: number;
      duplicateCount: number;
      invalidCount: number;
      rows: BulkPreviewRow[];
    }>('/api/admin/prices/bulk-preview', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    }),

  bulkImport: (rows: Record<string, unknown>[], duplicateMode: 'skip' | 'overwrite') =>
    request<{
      ok: boolean;
      inserted: number;
      updated: number;
      skipped: number;
      failed: number;
      errors: Array<{ rowNumber: number; errors: string[] }>;
    }>('/api/admin/prices/bulk-import', {
      method: 'POST',
      body: JSON.stringify({ rows, duplicateMode }),
    }),

  getAdminHistory: () => request<{ history: PriceHistoryEntry[] }>('/api/admin/history'),

  getAdminMessages: () => request<{ messages: ContactMessage[] }>('/api/admin/messages'),
};
