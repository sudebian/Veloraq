import { desktop } from './storage';
export async function readClipboard(): Promise<string> {
  if (desktop) return (await import('@tauri-apps/plugin-clipboard-manager')).readText();
  return navigator.clipboard.readText();
}
export async function copyText(text: string): Promise<void> {
  if (desktop) return (await import('@tauri-apps/plugin-clipboard-manager')).writeText(text);
  return navigator.clipboard.writeText(text);
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function saveText(text: string) {
  if (desktop) {
    await (await import('@tauri-apps/api/core')).invoke('save_result', { contents: text });
  } else download(new Blob([text], { type: 'text/plain;charset=utf-8' }), 'veloraq-result.txt');
}
let activeShortcut: string | null = null;
let openPalette = () => {};
let shortcutChanges: Promise<void> = Promise.resolve();
export function replaceShortcut(
  shortcut: string | null,
  callback: () => void = () => {},
): Promise<void> {
  if (!desktop) throw new Error('Requires the desktop app');
  const change = shortcutChanges.then(async () => {
    const { register, unregister } = await import('@tauri-apps/plugin-global-shortcut');
    if (shortcut === activeShortcut) {
      openPalette = callback;
      return;
    }
    // Register the candidate first. A conflict must leave the working shortcut intact.
    if (shortcut)
      await register(shortcut, async (e) => {
        if (e.state !== 'Pressed') return;
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        const w = getCurrentWindow();
        await w.show();
        await w.setFocus();
        openPalette();
      });
    try {
      if (activeShortcut) await unregister(activeShortcut);
    } catch (error) {
      if (shortcut) await unregister(shortcut);
      throw error;
    }
    activeShortcut = shortcut;
    openPalette = callback;
  });
  shortcutChanges = change.catch(() => {});
  return change;
}
