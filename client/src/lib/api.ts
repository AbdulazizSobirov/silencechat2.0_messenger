const API_BASE = import.meta.env.VITE_API_BASE || '';
export interface ApiError { status: number; message: string; }

async function parse(res: Response): Promise<any> {
  const text = await res.text();
  try { return text ? JSON.parse(text) : {}; } catch { return { raw: text }; }
}

let refreshing: Promise<boolean> | null = null;
async function tryRefresh(): Promise<boolean> {
  if (!refreshing) {
    refreshing = fetch(`${API_BASE}/api/auth/refresh`, { method: 'POST', credentials: 'include' })
      .then((r) => r.ok).catch(() => false).finally(() => { refreshing = null; });
  }
  return refreshing;
}

interface Opts { method?: string; body?: unknown; retryOnAuth?: boolean; }
export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const { method = 'GET', body, retryOnAuth = true } = opts;
  const doFetch = () => fetch(`${API_BASE}${path}`, {
    method, credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let res = await doFetch();
  if (res.status === 401 && retryOnAuth) { if (await tryRefresh()) res = await doFetch(); }
  const data = await parse(res);
  if (!res.ok) { const err: ApiError = { status: res.status, message: data?.error ?? 'Xatolik yuz berdi' }; throw err; }
  return data as T;
}

export interface UploadResult { url: string; mime: string; size: number; name: string; }
export async function uploadFile(file: File): Promise<UploadResult> {
  const form = new FormData();
  form.append('file', file);
  const doFetch = () => fetch(`${API_BASE}/api/media`, { method: 'POST', credentials: 'include', body: form });
  let res = await doFetch();
  if (res.status === 401 && await tryRefresh()) res = await doFetch();
  const data = await parse(res);
  if (!res.ok) throw { status: res.status, message: data?.error ?? 'Yuklab bo\u2018lmadi' } as ApiError;
  return data as UploadResult;
}
