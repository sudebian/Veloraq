import { parse as yamlParse, stringify as yamlStringify } from 'yaml';
import Papa from 'papaparse';
import { XMLParser, XMLBuilder, XMLValidator } from 'fast-xml-parser';
import { diffLines } from 'diff';
import { format as sqlFormat } from 'sql-formatter';
import cronstrue from 'cronstrue';
import type {
  Action,
  ActionOptions,
  Category,
  ContentType,
  Workflow,
  WorkflowStep,
  PluginManifest,
} from './types';
import { detect } from './detect';
export const MAX_INPUT = 2_000_000;
export const MAX_STEPS = 32;
const all: ContentType[] = [
  'text',
  'code',
  'url',
  'json',
  'xml',
  'yaml',
  'csv',
  'markdown',
  'path',
  'color',
  'uuid',
  'datetime',
  'regex',
  'sql',
  'html',
  'base64',
];
const actions: Action[] = [];
function add(
  id: string,
  en: string,
  tr: string,
  category: Category,
  accepts: ContentType[],
  run: Action['run'],
  desc?: [string, string],
) {
  actions.push({
    id,
    name: { en, tr },
    description: { en: desc?.[0] ?? en, tr: desc?.[1] ?? tr },
    category,
    accepts,
    run,
  });
}
function json(s: string): unknown {
  return JSON.parse(s);
}
function pretty(v: unknown): string {
  return JSON.stringify(v, null, 2);
}
function encode64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let b = '';
  for (const byte of bytes) b += String.fromCharCode(byte);
  return btoa(b);
}
function decode64(s: string): string {
  return new TextDecoder('utf-8', { fatal: true }).decode(
    Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
  );
}
add('text.upper', 'UPPERCASE', 'BÜYÜK HARF', 'text', all, (s) => s.toLocaleUpperCase());
add('text.lower', 'lowercase', 'küçük harf', 'text', all, (s) => s.toLocaleLowerCase());
add('text.title', 'Title case', 'Başlık düzeni', 'text', all, (s) =>
  s.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase()),
);
add('text.trim', 'Clean whitespace', 'Boşlukları temizle', 'text', all, (s) =>
  s
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/[\t ]+/g, ' '))
    .join('\n')
    .trim(),
);
add('text.unique', 'Remove duplicate lines', 'Tekrar eden satırları kaldır', 'text', all, (s) =>
  [...new Set(s.split(/\r?\n/))].join('\n'),
);
add('text.sort', 'Sort lines', 'Satırları sırala', 'text', all, (s) =>
  s
    .split(/\r?\n/)
    .sort((a, b) => a.localeCompare(b))
    .join('\n'),
);
add('text.replace', 'Find & replace', 'Bul ve değiştir', 'text', all, (s, o) => {
  if (!o.search) throw new Error('Enter search text');
  return s.split(o.search).join(o.replacement ?? '');
});
add('text.count', 'Count words & characters', 'Kelime ve karakter say', 'text', all, (s) =>
  pretty({
    characters: [...s].length,
    words: s.trim() ? s.trim().split(/\s+/u).length : 0,
    lines: s ? s.split(/\r?\n/).length : 0,
    bytes: new TextEncoder().encode(s).length,
  }),
);
add('text.diff', 'Compare text', 'Metin karşılaştır', 'text', all, (s, o) =>
  diffLines(s, o.comparison ?? '')
    .map((p) => `${p.added ? '+' : p.removed ? '-' : ' '}${p.value}`)
    .join(''),
);
add('text.unicode', 'Escape Unicode', 'Unicode kaçışları', 'text', all, (s) =>
  [...s]
    .map((c) => (c.codePointAt(0)! > 127 ? `\\u{${c.codePointAt(0)!.toString(16)}}` : c))
    .join(''),
);
add('text.unescape', 'Unescape Unicode', 'Unicode çöz', 'text', all, (s) =>
  s.replace(/\\u\{([\da-f]+)\}|\\u([\da-f]{4})/gi, (_, a, b) =>
    String.fromCodePoint(parseInt(a ?? b, 16)),
  ),
);
add('text.extract', 'Extract links & emails', 'Bağlantı ve e-posta çıkar', 'text', all, (s) =>
  [...new Set(s.match(/https?:\/\/[^\s<>"']+|[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi) ?? [])].join('\n'),
);
add(
  'markdown.html',
  'Markdown → HTML',
  'Markdown → HTML',
  'web',
  ['markdown', 'text'],
  async (s) => {
    const { marked } = await import('marked');
    return marked.parse(s, { async: false });
  },
);
add('url.encode', 'URL encode', 'URL kodla', 'web', all, (s) => encodeURIComponent(s));
add('url.decode', 'URL decode', 'URL çöz', 'web', all, (s) => decodeURIComponent(s));
add('url.inspect', 'Inspect URL', 'URL incele', 'web', ['url'], (s) => {
  const u = new URL(s);
  return pretty({
    protocol: u.protocol,
    host: u.host,
    pathname: u.pathname,
    query: [...u.searchParams],
    hash: u.hash,
  });
});
add('base64.encode', 'Base64 encode', 'Base64 kodla', 'developer', all, encode64);
add('base64.decode', 'Base64 decode', 'Base64 çöz', 'developer', ['base64', 'text'], decode64);
add('json.format', 'Format JSON', 'JSON biçimlendir', 'data', ['json'], (s) => pretty(json(s)), [
  'Validate and indent structured data',
  'Yapısal veriyi doğrula ve girintile',
]);
add('json.minify', 'Minify JSON', 'JSON küçült', 'data', ['json'], (s) => JSON.stringify(json(s)));
add('json.validate', 'Validate JSON', 'JSON doğrula', 'data', ['json', 'text'], (s) => {
  json(s);
  return 'Valid JSON';
});
add('yaml.format', 'Format YAML', 'YAML biçimlendir', 'data', ['yaml'], (s) =>
  yamlStringify(yamlParse(s, { maxAliasCount: 30 })),
);
add('yaml.json', 'YAML → JSON', 'YAML → JSON', 'data', ['yaml'], (s) =>
  pretty(yamlParse(s, { maxAliasCount: 30 })),
);
add('json.yaml', 'JSON → YAML', 'JSON → YAML', 'data', ['json'], (s) => yamlStringify(json(s)));
add('csv.json', 'CSV → JSON', 'CSV → JSON', 'data', ['csv', 'text'], (s) => {
  const result = Papa.parse(s, { header: true, skipEmptyLines: true });
  if (result.errors.length) throw new Error(result.errors[0].message);
  return pretty(result.data);
});
add('json.csv', 'JSON → CSV', 'JSON → CSV', 'data', ['json'], (s) => {
  const v = json(s);
  if (!Array.isArray(v) || !v.every((x) => x && typeof x === 'object' && !Array.isArray(x)))
    throw new Error('Expected an array of objects');
  return Papa.unparse(v, { escapeFormulae: true });
});
add('csv.table', 'CSV → Markdown table', 'CSV → Markdown tablo', 'data', ['csv', 'text'], (s) => {
  const r = Papa.parse<string[]>(s, { skipEmptyLines: true });
  if (r.errors.length || !r.data.length) throw new Error('Invalid CSV');
  const esc = (row: string[]) =>
    '| ' + row.map((c) => c.replace(/\|/g, '\\|').replace(/\n/g, ' ')).join(' | ') + ' |';
  return [esc(r.data[0]), esc(r.data[0].map(() => '---')), ...r.data.slice(1).map(esc)].join('\n');
});
add('xml.format', 'Format XML', 'XML biçimlendir', 'data', ['xml'], (s) => {
  if (/<!DOCTYPE|<!ENTITY/i.test(s)) throw new Error('DTD and entities are disabled');
  const valid = XMLValidator.validate(s);
  if (valid !== true) throw new Error(valid.err.msg);
  return new XMLBuilder({ format: true, ignoreAttributes: false }).build(
    new XMLParser({ ignoreAttributes: false, processEntities: false }).parse(s),
  );
});
function tsType(v: unknown, depth = 0): string {
  if (depth > 24) throw new Error('Structure is too deeply nested');
  if (v === null) return 'null';
  if (Array.isArray(v))
    return `(${[...new Set(v.map((x) => tsType(x, depth + 1)))].join(' | ') || 'unknown'})[]`;
  if (typeof v === 'object')
    return `{\n${Object.entries(v)
      .map(([k, val]) => `  ${JSON.stringify(k)}: ${tsType(val, depth + 1)};`)
      .join('\n')}\n}`;
  return typeof v;
}
add(
  'json.typescript',
  'JSON → TypeScript',
  'JSON → TypeScript',
  'developer',
  ['json'],
  (s) => `export type Root = ${tsType(json(s))};\n`,
);
add('uuid.generate', 'Generate UUID', 'UUID oluştur', 'generate', all, () => crypto.randomUUID());
add('hash.sha256', 'SHA-256 hash', 'SHA-256 özeti', 'developer', all, async (s) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join(''),
);
add(
  'time.convert',
  'Convert timestamp',
  'Zaman damgası dönüştür',
  'developer',
  ['datetime', 'text'],
  (s) => {
    const t = s.trim();
    const d = /^-?\d+(\.\d+)?$/.test(t)
      ? new Date(Number(t) * (t.replace('-', '').length <= 10 ? 1000 : 1))
      : new Date(t);
    if (!Number.isFinite(d.getTime())) throw new Error('Invalid date');
    return pretty({
      iso: d.toISOString(),
      unix: Math.floor(d.getTime() / 1000),
      milliseconds: d.getTime(),
    });
  },
);
add(
  'jwt.inspect',
  'Inspect JWT offline',
  'JWT çevrimdışı incele',
  'developer',
  ['text', 'base64'],
  (s) => {
    const parts = s.trim().split('.');
    if (parts.length !== 3) throw new Error('Expected a three-part JWT');
    const dec = (v: string) =>
      json(
        decode64(
          v
            .replace(/-/g, '+')
            .replace(/_/g, '/')
            .padEnd(Math.ceil(v.length / 4) * 4, '='),
        ),
      );
    return pretty({
      warning: 'UNVERIFIED: signature and claims are not validated. Never trust this content.',
      header: dec(parts[0]),
      payload: dec(parts[1]),
    });
  },
);
add('sql.format', 'Format SQL', 'SQL biçimlendir', 'developer', ['sql'], (s) => sqlFormat(s));
add(
  'code.format',
  'Format JavaScript / TypeScript',
  'JavaScript / TypeScript biçimlendir',
  'developer',
  ['code', 'text'],
  async (s) => {
    const [p, babel, estree, typescript] = await Promise.all([
      import('prettier/standalone'),
      import('prettier/plugins/babel'),
      import('prettier/plugins/estree'),
      import('prettier/plugins/typescript'),
    ]);
    return p.format(s, {
      parser: 'typescript',
      plugins: [babel.default, estree.default, typescript.default],
    });
  },
);
add('html.encode', 'Encode HTML entities', 'HTML entity kodla', 'web', all, (s) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  ),
);
add('html.decode', 'Decode HTML entities', 'HTML entity çöz', 'web', ['html', 'text'], (s) =>
  s.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi, (c) => {
    const named: Record<string, string> = {
      '&amp;': '&',
      '&lt;': '<',
      '&gt;': '>',
      '&quot;': '"',
      '&apos;': "'",
    };
    return (
      named[c] ??
      String.fromCodePoint(
        parseInt(c.slice(c.startsWith('&#x') ? 3 : 2, -1), c.startsWith('&#x') ? 16 : 10),
      )
    );
  }),
);
add('color.convert', 'Convert HEX color', 'HEX renk dönüştür', 'developer', ['color'], (s) => {
  let h = s.trim().replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  if (!/^[\da-f]{6}$/i.test(h)) throw new Error('Expected #RGB or #RRGGBB');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn),
    min = Math.min(rn, gn, bn),
    d = max - min,
    l = (max + min) / 2;
  const hue = !d
    ? 0
    : max === rn
      ? ((gn - bn) / d + 6) % 6
      : max === gn
        ? (bn - rn) / d + 2
        : (rn - gn) / d + 4;
  return pretty({
    hex: '#' + h.toUpperCase(),
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${Math.round(hue * 60)}, ${Math.round((!d ? 0 : d / (1 - Math.abs(2 * l - 1))) * 100)}%, ${Math.round(l * 100)}%)`,
  });
});
add(
  'cron.explain',
  'Explain cron expression',
  'Cron ifadesini açıkla',
  'developer',
  ['text'],
  (s) => cronstrue.toString(s.trim(), { throwExceptionOnParseError: true }),
);
const units: Record<string, [string, number, number?]> = {
  m: ['length', 1],
  km: ['length', 1000],
  cm: ['length', 0.01],
  mm: ['length', 0.001],
  in: ['length', 0.0254],
  ft: ['length', 0.3048],
  mi: ['length', 1609.344],
  kg: ['mass', 1],
  g: ['mass', 0.001],
  lb: ['mass', 0.45359237],
  s: ['time', 1],
  min: ['time', 60],
  h: ['time', 3600],
  c: ['temp', 1, 273.15],
  k: ['temp', 1, 0],
  f: ['temp', 5 / 9, 459.67],
};
add('unit.convert', 'Convert units', 'Birim dönüştür', 'developer', ['text'], (s) => {
  const m = s.trim().match(/^(-?\d+(?:\.\d+)?)\s*(\w+)\s+(?:to|→)\s+(\w+)$/i);
  if (!m) throw new Error('Example: 10 km to mi · 32 f to c');
  const a = units[m[2].toLowerCase()],
    b = units[m[3].toLowerCase()];
  if (!a || !b || a[0] !== b[0]) throw new Error('Unsupported or incompatible units');
  return `${Number((a[0] === 'temp' ? Number((((Number(m[1]) + (a[2] ?? 0)) * a[1]) / b[1] - (b[2] ?? 0)).toFixed(10)) : ((Number(m[1]) + (a[2] ?? 0)) * a[1]) / b[1] - (b[2] ?? 0)).toPrecision(12))} ${m[3]}`;
});
export const registry: readonly Action[] = actions;
export function findAction(id: string): Action {
  const a = actions.find((a) => a.id === id);
  if (!a) throw new Error(`Unknown action: ${id}`);
  return a;
}
export async function execute(
  id: string,
  input: string,
  options: ActionOptions = {},
): Promise<string> {
  if (typeof input !== 'string') throw new Error('Input must be text');
  if (input.length > MAX_INPUT) throw new Error('Input exceeds the 2 MB character limit');
  const output = await findAction(id).run(input, validateOptions(options));
  if (output.length > MAX_INPUT) throw new Error('Output exceeds the 2 MB character limit');
  return output;
}
function validateOptions(raw: unknown = {}): ActionOptions {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid options');
  const options: ActionOptions = {};
  for (const [k, val] of Object.entries(raw)) {
    if (
      !['search', 'replacement', 'comparison', 'flags', 'unit'].includes(k) ||
      typeof val !== 'string' ||
      val.length > 20_000
    )
      throw new Error('Invalid action option');
    Object.assign(options, { [k]: val });
  }
  return options;
}
export function validateSteps(raw: unknown): WorkflowStep[] {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_STEPS)
    throw new Error('A workflow needs 1–32 steps');
  return raw.map((v) => {
    if (!v || typeof v !== 'object' || typeof v.action !== 'string')
      throw new Error('Invalid workflow step');
    findAction(v.action);
    if (v.when !== undefined && !all.includes(v.when)) throw new Error('Invalid condition');
    const options = validateOptions(v.options);
    return { action: v.action, ...(v.when ? { when: v.when } : {}), options };
  });
}
export function validateWorkflow(raw: unknown): Workflow {
  const v = raw as Workflow;
  if (
    !v ||
    typeof v.id !== 'string' ||
    !/^[\w.-]{1,80}$/.test(v.id) ||
    typeof v.name !== 'string' ||
    !v.name.trim() ||
    v.name.length > 100
  )
    throw new Error('Invalid workflow');
  return { id: v.id, name: v.name, steps: validateSteps(v.steps) };
}
export async function runWorkflow(
  workflow: Workflow,
  input: string,
  signal?: AbortSignal,
): Promise<string> {
  let value = input;
  const steps = validateSteps(workflow.steps);
  for (const step of steps) {
    signal?.throwIfAborted();
    if (!step.when || detect(value) === step.when)
      value = await execute(step.action, value, step.options);
  }
  signal?.throwIfAborted();
  return value;
}
export function validatePlugin(raw: unknown): PluginManifest {
  const p = raw as PluginManifest;
  if (
    !p ||
    p.schemaVersion !== 1 ||
    p.engine !== '1' ||
    typeof p.id !== 'string' ||
    !/^[a-z][a-z0-9.-]{2,79}$/.test(p.id) ||
    typeof p.name !== 'string' ||
    !p.name.trim() ||
    p.name.length > 100 ||
    typeof p.version !== 'string' ||
    !/^\d+\.\d+\.\d+$/.test(p.version) ||
    typeof p.description !== 'string' ||
    p.description.length > 500
  )
    throw new Error('Invalid or incompatible plugin manifest');
  if (
    !Array.isArray(p.permissions) ||
    p.permissions.length !== 1 ||
    p.permissions[0] !== 'transform'
  )
    throw new Error('Only isolated transform permission is supported');
  if (!Array.isArray(p.actions) || !p.actions.length || p.actions.length > 20)
    throw new Error('A plugin needs 1–20 actions');
  const ids = new Set<string>();
  return {
    schemaVersion: 1,
    engine: '1',
    id: p.id,
    name: p.name,
    version: p.version,
    description: p.description,
    permissions: ['transform'],
    actions: p.actions.map((a) => {
      if (
        !a ||
        typeof a.id !== 'string' ||
        !/^[a-z][a-z0-9.-]{1,79}$/.test(a.id) ||
        ids.has(a.id) ||
        typeof a.name !== 'string' ||
        !a.name.trim() ||
        a.name.length > 100
      )
        throw new Error('Invalid or duplicate plugin action');
      ids.add(a.id);
      return { id: a.id, name: a.name, steps: validateSteps(a.steps) };
    }),
  };
}
export function fuzzyScore(query: string, text: string): number {
  const q = query.toLocaleLowerCase().trim(),
    t = text.toLocaleLowerCase();
  if (!q) return 1;
  if (t.includes(q)) return 100 - q.length / 100;
  let i = 0,
    score = 0,
    last = -2;
  for (let j = 0; j < t.length && i < q.length; j++)
    if (t[j] === q[i]) {
      score += j === last + 1 ? 3 : 1;
      last = j;
      i++;
    }
  return i === q.length ? score : 0;
}
