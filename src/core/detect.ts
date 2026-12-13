import { parse } from 'yaml';
import type { ContentType } from './types';
export function detect(input: string): ContentType {
  const s = input.trim();
  if (!s) return 'text';
  try {
    if (/^[{[]/.test(s)) {
      JSON.parse(s);
      return 'json';
    }
  } catch {
    /* keep detecting */
  }
  if (/^https?:\/\/[^\s]+$/i.test(s)) {
    try {
      new URL(s);
      return 'url';
    } catch {
      /* invalid URL */
    }
  }
  if (/^#[\da-f]{3}(?:[\da-f]{3})?(?:[\da-f]{2})?$/i.test(s) || /^rgba?\(/.test(s)) return 'color';
  if (/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(s)) return 'uuid';
  if (/^\d{4}-\d\d-\d\d(?:T.*)?$/.test(s) && !Number.isNaN(Date.parse(s))) return 'datetime';
  if (/^\/.+\/[gimsuy]*$/.test(s)) return 'regex';
  if (/^(?:[a-z]:[\\/]|\/|~\/|\\\\)[^\n]+$/i.test(s)) return 'path';
  if (/^data:image\//.test(s)) return 'image';
  if (/^<!doctype html|^<(?:html|div|p|span|main|body|h[1-6])(?:\s|>)/i.test(s)) return 'html';
  if (/^<\?xml|^<[\w:-]+(?:\s[^>]*)?>[\s\S]*<\/[\w:-]+>$/.test(s)) return 'xml';
  if (/^(SELECT|INSERT|UPDATE|DELETE|CREATE|WITH)\b/i.test(s)) return 'sql';
  if (/^\/.+\/[gimsuy]*$/.test(s)) return 'regex';
  if (/^(#{1,6} |[-*] |```|> )/m.test(s)) return 'markdown';
  if (/^(import |export |const |let |function |class |def |fn |use )/m.test(s)) return 'code';
  if (/^[\w.-]+:\s+\S/m.test(s)) {
    try {
      const v = parse(s, { maxAliasCount: 30 });
      if (v && typeof v === 'object') return 'yaml';
    } catch {
      /* plain text */
    }
  }
  const lines = s.split(/\r?\n/);
  if (lines.length > 1 && lines.every((l) => l.includes(','))) return 'csv';
  if (s.length >= 8 && s.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(s)) return 'base64';
  return 'text';
}
export function isSensitive(s: string): boolean {
  return /-----BEGIN .*PRIVATE KEY-----|\b(?:sk-[a-zA-Z0-9_-]{12,}|gh[pousr]_[\w]{12,})|\beyJ[\w-]+\.[\w-]+\.[\w-]+|(?:password|secret|api[_-]?key|authorization)\s*[:=]/i.test(
    s,
  );
}
