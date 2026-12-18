// Sunucunun HTTP uçları. Adres varsayılan olarak aynı origin; geliştirmede VITE_SERVER_URL.
// Tipler server/auth.ts ve server/worlds.ts ile aynı (o dosyalar Node'a bağımlı olduğu için import edilmez).
export interface User { id: number; username: string }
export interface WorldInfo { id: string; name: string; owner: boolean; inviteCode: string; sahipYokkenGirilebilir: boolean; lastActive: number }

const BASE = ((import.meta.env.VITE_SERVER_URL as string | undefined) ?? '').replace(/\/+$/, '');
const KEY = 'balikhane-net-oturum';

export interface Session { token: string; user: User }

export function getSession(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null;
    return s && typeof s.token === 'string' ? s : null;
  } catch { return null; }
}
function setSession(s: Session | null) {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY);
  } catch { /* depo yok */ }
}
export const logout = () => setSession(null);

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = getSession()?.token;
  let r: Response;
  try {
    r = await fetch(`${BASE}/api${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
  } catch { throw new ApiError(0, 'Sunucuya ulaşılamıyor'); }
  const data = (await r.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!r.ok || data === null) throw new ApiError(r.status, data?.error ?? 'Sunucudan beklenmeyen yanıt');
  return data;
}

async function auth(path: '/login' | '/register', username: string, password: string): Promise<Session> {
  const s = await call<Session>('POST', path, { username, password });
  setSession(s);
  return s;
}

const id = (w: string) => encodeURIComponent(w);
export const api = {
  login: (username: string, password: string) => auth('/login', username, password),
  register: (username: string, password: string) => auth('/register', username, password),
  worlds: () => call<{ worlds: WorldInfo[] }>('GET', '/worlds').then((r) => r.worlds),
  create: (name: string, open: boolean) => call<{ world: WorldInfo }>('POST', '/worlds', { name, sahipYokkenGirilebilir: open }).then((r) => r.world),
  join: (code: string) => call<{ world: WorldInfo }>('POST', '/worlds/join', { code }).then((r) => r.world),
  update: (world: string, patch: { name?: string; sahipYokkenGirilebilir?: boolean }) => call<{ world: WorldInfo }>('PATCH', `/worlds/${id(world)}`, patch).then((r) => r.world),
  importSave: (world: string, code: string) => call<{ ok: boolean }>('POST', `/worlds/${id(world)}/import`, { code }),
  leave: (world: string) => call<{ deleted: boolean }>('POST', `/worlds/${id(world)}/leave`, {}),
};

export function wsUrl(world: string): string {
  const u = new URL(BASE || window.location.origin, window.location.href);
  u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
  u.pathname = u.pathname.replace(/\/+$/, '') + '/ws';
  u.search = new URLSearchParams({ world, token: getSession()?.token ?? '' }).toString();
  return u.toString();
}
