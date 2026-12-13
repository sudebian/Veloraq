import { validatePlugin, validateWorkflow } from './core/engine';
import { isSensitive } from './core/detect';
import type { Language, PluginManifest, Workflow } from './core/types';
export interface Settings {
  theme: 'dark' | 'light' | 'system';
  language: Language;
  clipboard: boolean;
  retention: number;
  shortcut: string;
  compact: boolean;
  actionKeys: Record<string, string>;
}
export interface Clip {
  id: string;
  text: string;
  created: number;
  favorite: boolean;
  group: string;
}
export interface State {
  version: 1;
  settings: Settings;
  favorites: string[];
  history: { id: string; action: string; time: number; duration: number }[];
  workflows: Workflow[];
  plugins: { manifest: PluginManifest; enabled: boolean }[];
  snippets: { id: string; name: string; text: string }[];
  clips: Clip[];
}
export const desktop = '__TAURI_INTERNALS__' in window;
export function defaults(): State {
  return {
    version: 1,
    settings: {
      theme: 'dark',
      language: navigator.language.startsWith('tr') ? 'tr' : 'en',
      clipboard: false,
      retention: 7,
      shortcut: 'CommandOrControl+Shift+Space',
      compact: false,
      actionKeys: {},
    },
    favorites: [],
    history: [],
    workflows: [],
    plugins: [],
    snippets: [],
    clips: [],
  };
}
export function validateSettings(raw: unknown): Settings {
  const s = raw as Settings;
  if (
    !s ||
    !['dark', 'light', 'system'].includes(s.theme) ||
    !['tr', 'en'].includes(s.language) ||
    typeof s.clipboard !== 'boolean' ||
    !Number.isInteger(s.retention) ||
    s.retention < 1 ||
    s.retention > 365 ||
    typeof s.shortcut !== 'string' ||
    s.shortcut.length > 100 ||
    typeof s.compact !== 'boolean' ||
    !s.actionKeys ||
    typeof s.actionKeys !== 'object' ||
    Array.isArray(s.actionKeys)
  )
    throw new Error('Invalid settings');
  const keys: Record<string, string> = {};
  for (const [k, v] of Object.entries(s.actionKeys)) {
    if (!/^[\w.-]{1,100}$/.test(k) || typeof v !== 'string' || !/^$|^[a-z]$/.test(v))
      throw new Error('Invalid shortcut');
    keys[k] = v;
  }
  if (
    new Set(Object.values(keys).filter(Boolean)).size !== Object.values(keys).filter(Boolean).length
  )
    throw new Error('Duplicate action shortcuts');
  return {
    theme: s.theme,
    language: s.language,
    clipboard: s.clipboard,
    retention: s.retention,
    shortcut: s.shortcut,
    compact: s.compact,
    actionKeys: keys,
  };
}
function validateState(raw: unknown): State {
  const s = raw as State;
  if (!s || s.version !== 1) throw new Error('Unsupported saved data version');
  const base = defaults();
  base.settings = validateSettings(s.settings);
  if (!Array.isArray(s.favorites) || !s.favorites.every((v) => typeof v === 'string'))
    throw new Error('Invalid favorites');
  base.favorites = s.favorites.slice(0, 500);
  base.workflows = (s.workflows ?? []).slice(0, 100).map(validateWorkflow);
  base.plugins = (s.plugins ?? [])
    .slice(0, 100)
    .map((p) => ({ manifest: validatePlugin(p.manifest), enabled: p.enabled === true }));
  base.history = (s.history ?? [])
    .filter(
      (h) =>
        typeof h.action === 'string' &&
        typeof h.id === 'string' &&
        Number.isFinite(h.time) &&
        Number.isFinite(h.duration),
    )
    .slice(0, 100);
  base.snippets = (s.snippets ?? [])
    .filter(
      (v) =>
        typeof v.id === 'string' &&
        typeof v.name === 'string' &&
        typeof v.text === 'string' &&
        v.text.length < 200_000,
    )
    .slice(0, 100);
  base.clips = base.settings.clipboard
    ? (s.clips ?? [])
        .filter(
          (c) =>
            typeof c.id === 'string' &&
            typeof c.text === 'string' &&
            c.text.length < 20_000 &&
            !isSensitive(c.text) &&
            Number.isFinite(c.created) &&
            c.created > Date.now() - base.settings.retention * 86_400_000,
        )
        .slice(0, 100)
    : [];
  return base;
}
export async function loadState(): Promise<State> {
  const raw = desktop
    ? await (await import('@tauri-apps/api/core')).invoke<string | null>('load_state')
    : localStorage.getItem('veloraq.state.v1');
  return raw ? validateState(JSON.parse(raw)) : defaults();
}
let writes: Promise<void> = Promise.resolve();
function serializeWrite(operation: () => Promise<void>): Promise<void> {
  const next = writes.then(operation, operation);
  writes = next.catch(() => {});
  return next;
}
export function saveState(state: State): Promise<void> {
  const json = JSON.stringify(state);
  return serializeWrite(async () => {
    if (json.length > 2_000_000) throw new Error('Local storage limit reached');
    if (desktop) await (await import('@tauri-apps/api/core')).invoke('save_state', { json });
    else localStorage.setItem('veloraq.state.v1', json);
  });
}
export function clearState(): Promise<void> {
  return serializeWrite(async () => {
    if (desktop) await (await import('@tauri-apps/api/core')).invoke('clear_state');
    else localStorage.removeItem('veloraq.state.v1');
  });
}
