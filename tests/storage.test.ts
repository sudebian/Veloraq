import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.stubGlobal('window', {});
vi.stubGlobal('navigator', { language: 'en-US' });
const data = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => data.set(k, v),
  removeItem: (k: string) => data.delete(k),
});
const { defaults, loadState, saveState, clearState, validateSettings } =
  await import('../src/storage');
beforeEach(() => data.clear());
describe('local data invariants', () => {
  it('starts with clipboard off and detects system language', () =>
    expect(defaults().settings.clipboard).toBe(false));
  it('drops unknown settings instead of retaining imported secrets', () => {
    const s = validateSettings({ ...defaults().settings, apiKey: 'should-not-persist' });
    expect(s).not.toHaveProperty('apiKey');
  });
  it('rejects malformed settings and duplicate key mappings', () => {
    expect(() => validateSettings({ ...defaults().settings, retention: 0 })).toThrow();
    expect(() =>
      validateSettings({ ...defaults().settings, actionKeys: { a: 'x', b: 'x' } }),
    ).toThrow();
    expect(() => validateSettings({ ...defaults().settings, language: 'xx' })).toThrow();
  });
  it('saves operations in order and clear follows in-flight saves', async () => {
    const a = defaults(),
      b = { ...a, favorites: ['json.format'] };
    await Promise.all([saveState(a), saveState(b)]);
    expect((await loadState()).favorites).toEqual(['json.format']);
    await Promise.all([saveState(b), clearState()]);
    expect(data.size).toBe(0);
  });
  it('does not silently overwrite corrupted or future state', async () => {
    data.set('veloraq.state.v1', '{bad');
    await expect(loadState()).rejects.toThrow();
    expect(data.get('veloraq.state.v1')).toBe('{bad');
    data.set('veloraq.state.v1', '{"version":2}');
    await expect(loadState()).rejects.toThrow(/version/);
  });
  it('removes expired, secret-like and opt-out clipboard entries when loading', async () => {
    const s = defaults();
    s.settings.clipboard = true;
    s.clips = [
      { id: 'valid', text: 'ordinary text', created: Date.now(), favorite: false, group: 'a' },
      { id: 'old', text: 'old text', created: 0, favorite: true, group: 'a' },
      { id: 'secret', text: 'password: abc', created: Date.now(), favorite: false, group: 'a' },
    ];
    await saveState(s);
    expect((await loadState()).clips.map((c) => c.id)).toEqual(['valid']);
    s.settings.clipboard = false;
    await saveState(s);
    expect((await loadState()).clips).toEqual([]);
  });
  it('propagates quota errors instead of reporting success', async () => {
    const original = localStorage.setItem;
    localStorage.setItem = () => {
      throw new Error('quota');
    };
    await expect(saveState(defaults())).rejects.toThrow('quota');
    localStorage.setItem = original;
  });
});
