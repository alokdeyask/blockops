export type ServerMode = 'online' | 'lan';

export interface LanServerConfig {
  mode: ServerMode;
  host: string;
}

export interface LanAddressInfo {
  ip: string;
  iface: string;
  url: string;
  wsUrl: string;
}

export interface LanInfoResponse {
  ok: boolean;
  port: number;
  addresses: LanAddressInfo[];
  primaryUrl: string | null;
  primaryHost: string | null;
  rooms: number;
}

export const DEFAULT_LAN_PORT = 3000;
const STORAGE_KEY = 'blockops_lan_config_v1';

export function loadLanConfig(): LanServerConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { mode: 'online', host: '' };
    const parsed = JSON.parse(raw) as Partial<LanServerConfig>;
    const host = typeof parsed.host === 'string' ? parsed.host.trim() : '';
    const isHttpsPage = typeof window !== 'undefined' && window.location.protocol === 'https:';
    // On HTTPS custom domains, default cleanly to Online mode unless an explicit wss:// or https:// host is configured
    const allowLan = parsed.mode === 'lan' && (!isHttpsPage || /^(wss|https):\/\//i.test(host));
    return {
      mode: allowLan ? 'lan' : 'online',
      host,
    };
  } catch {
    return { mode: 'online', host: '' };
  }
}

export function saveLanConfig(config: LanServerConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export function normalizeLanHost(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  let value = trimmed
    .replace(/^wss?:\/\//i, '')
    .replace(/^https?:\/\//i, '')
    .replace(/\/ws\/?$/i, '')
    .replace(/\/+$/, '');

  // If user typed only an IP or hostname (no port), append default BlockOps port
  if (value && !value.includes(':') && !value.includes('/')) {
    value = `${value}:${DEFAULT_LAN_PORT}`;
  }
  return value;
}

export function buildWsUrl(mode: ServerMode, lanHost: string): string | null {
  if (mode === 'lan') {
    const raw = lanHost.trim();
    if (!raw) return null;
    const isSecure = /^wss:\/\//i.test(raw) || /^https:\/\//i.test(raw);
    const normalized = normalizeLanHost(raw);
    if (!normalized) return null;
    return `${isSecure ? 'wss:' : 'ws:'}//${normalized}/ws`;
  }
  const envWs = (import.meta.env.VITE_WS_URL as string | undefined)?.trim();
  if (envWs) {
    return envWs.replace(/\/+$/, '').endsWith('/ws')
      ? envWs.replace(/\/+$/, '')
      : `${envWs.replace(/\/+$/, '')}/ws`;
  }
  if (typeof window === 'undefined') return null;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export function buildHttpBaseUrl(mode: ServerMode, lanHost: string): string | null {
  if (mode === 'lan') {
    const raw = lanHost.trim();
    if (!raw) return null;
    const isSecure = /^wss:\/\//i.test(raw) || /^https:\/\//i.test(raw);
    const normalized = normalizeLanHost(raw);
    if (!normalized) return null;
    return `${isSecure ? 'https:' : 'http:'}//${normalized}`;
  }
  const envWs = (import.meta.env.VITE_WS_URL as string | undefined)?.trim();
  if (envWs) {
    return envWs
      .replace(/^wss:\/\//i, 'https://')
      .replace(/^ws:\/\//i, 'http://')
      .replace(/\/ws\/?$/i, '')
      .replace(/\/+$/, '');
  }
  if (typeof window === 'undefined') return null;
  return window.location.origin;
}
