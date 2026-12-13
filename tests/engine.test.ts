import { describe, it, expect } from 'vitest';
import {
  execute,
  registry,
  runWorkflow,
  validateWorkflow,
  validatePlugin,
  fuzzyScore,
  MAX_INPUT,
} from '../src/core/engine';
import { detect, isSensitive } from '../src/core/detect';
describe('content detection', () => {
  it.each([
    ['{"a":1}', 'json'],
    ['[1,2]', 'json'],
    ['https://example.org/a?q=1', 'url'],
    ['#b8f590', 'color'],
    ['57c24c42-e3ad-4cf7-8e66-b4d7fd227ba4', 'uuid'],
    ['2026-12-13T13:00:00Z', 'datetime'],
    ['C:\\Users\\file.txt', 'path'],
    ['<div>Hi</div>', 'html'],
    ['<?xml version="1.0"?><root/>', 'xml'],
    ['SELECT * FROM things', 'sql'],
    ['/foo+/gi', 'regex'],
    ['# Title', 'markdown'],
    ['const a = 1', 'code'],
    ['name: Veloraq\nlocal: true', 'yaml'],
    ['a,b\n1,2', 'csv'],
    ['aGVsbG8=', 'base64'],
    ['hello there', 'text'],
    ['data:image/png;base64,abc', 'image'],
    ['{invalid', 'text'],
  ])('detects %s as %s', (input, type) => expect(detect(input)).toBe(type));
  it('identifies common secret forms without storing them', () => {
    for (const secret of [
      'password: abc',
      'api_key = xyz',
      '-----BEGIN RSA PRIVATE KEY-----',
      'sk-abcdefghijklmno',
      'eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.abcd',
    ])
      expect(isSensitive(secret)).toBe(true);
    expect(isSensitive('hello world')).toBe(false);
  });
});
describe('real transformations', () => {
  it.each([
    ['text.trim', '  a   b \n c  ', 'a b\nc'],
    ['text.unique', 'a\nb\na', 'a\nb'],
    ['text.sort', 'z\na', 'a\nz'],
    ['text.upper', 'hello', 'HELLO'],
    ['text.lower', 'HELLO', 'hello'],
    ['text.unicode', 'ö😀', '\\u{f6}\\u{1f600}'],
    ['text.unescape', '\\u{1f600} \\u00f6', '😀 ö'],
    ['url.encode', 'a b?', 'a%20b%3F'],
    ['url.decode', 'a%20b', 'a b'],
    ['base64.encode', 'Türkçe 😀', 'VMO8cmvDp2Ug8J+YgA=='],
    ['base64.decode', 'VMO8cmvDp2Ug8J+YgA==', 'Türkçe 😀'],
    ['json.minify', '{ "a": 1 }', '{"a":1}'],
    ['json.validate', '[1]', 'Valid JSON'],
    ['unit.convert', '10 km to m', '10000 m'],
    ['unit.convert', '32 f to c', '0 c'],
    ['html.encode', '<b>&', '&lt;b&gt;&amp;'],
    ['html.decode', '&lt;b&gt;&#128512;', '<b>😀'],
  ])('%s transforms correctly', async (id, input, output) =>
    expect(await execute(id, input)).toBe(output),
  );
  it('replaces literal text, including regex metacharacters', async () =>
    expect(await execute('text.replace', 'a.a', { search: '.', replacement: '!' })).toBe('a!a'));
  it('validates malformed JSON', async () =>
    await expect(execute('json.format', '{a}')).rejects.toThrow());
  it('rejects oversized input', async () =>
    await expect(execute('text.upper', 'a'.repeat(MAX_INPUT + 1))).rejects.toThrow(/limit/));
  it('counts Unicode code points and UTF-8 bytes', async () =>
    expect(JSON.parse(await execute('text.count', '😀 ö'))).toEqual({
      characters: 3,
      words: 2,
      lines: 1,
      bytes: 7,
    }));
  it('converts CSV with quoted cells and protects spreadsheet formula output', async () => {
    expect(JSON.parse(await execute('csv.json', 'name,note\nAda,"a,b"'))).toEqual([
      { name: 'Ada', note: 'a,b' },
    ]);
    expect(await execute('json.csv', '[{"value":"=SUM(A1)"}]')).toContain("'=SUM(A1)");
  });
  it('formats XML but rejects external entities', async () => {
    expect(await execute('xml.format', '<root a="1"><x>ok</x></root>')).toContain('a="1"');
    await expect(
      execute(
        'xml.format',
        '<!DOCTYPE root [<!ENTITY x SYSTEM "file:///secret">]><root>&x;</root>',
      ),
    ).rejects.toThrow(/disabled/);
  });
  it('builds types for heterogeneous arrays and quoted keys', async () =>
    expect(await execute('json.typescript', '{"unsafe-key":[1,"x",null]}')).toContain(
      '"unsafe-key": (number | string | null)[]',
    ));
  it('hashes with SHA-256', async () =>
    expect(await execute('hash.sha256', 'abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    ));
  it('generates a version 4 UUID', async () =>
    expect(await execute('uuid.generate', '')).toMatch(/^[\da-f-]{14}4[\da-f-]+$/));
  it('inspects JWT locally with an explicit untrusted warning', async () => {
    const token = 'eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.invalid';
    const result = JSON.parse(await execute('jwt.inspect', token));
    expect(result.payload.sub).toBe('1');
    expect(result.warning).toContain('UNVERIFIED');
  });
  it('converts timestamp and color', async () => {
    expect(JSON.parse(await execute('time.convert', '0')).iso).toBe('1970-01-01T00:00:00.000Z');
    expect(JSON.parse(await execute('color.convert', '#fff')).rgb).toBe('rgb(255, 255, 255)');
  });
  it('formats supported source code and emits HTML as inert text', async () => {
    expect(await execute('code.format', 'const a={x:1}')).toContain('const a = { x: 1 };');
    expect(await execute('markdown.html', '# Hello')).toContain('<h1>Hello</h1>');
  });
  it('has unique action identifiers', () =>
    expect(new Set(registry.map((a) => a.id)).size).toBe(registry.length));
});
describe('workflow and plugin security boundaries', () => {
  const valid = {
    schemaVersion: 1,
    id: 'example.clean',
    name: 'Clean lines',
    version: '1.0.0',
    engine: '1',
    description: 'Normalize local text',
    permissions: ['transform'],
    actions: [
      { id: 'clean', name: 'Clean', steps: [{ action: 'text.trim' }, { action: 'text.unique' }] },
    ],
  };
  it('runs a validated sequence and skips false conditions', async () =>
    expect(
      await runWorkflow(
        {
          id: 'clean',
          name: 'Clean',
          steps: [
            { action: 'text.trim' },
            { action: 'json.format', when: 'json' },
            { action: 'text.unique' },
          ],
        },
        ' a\n a ',
      ),
    ).toBe('a'));
  it('stops on failure before subsequent steps', async () =>
    await expect(
      runWorkflow(
        { id: 'bad', name: 'Bad', steps: [{ action: 'json.format' }, { action: 'text.upper' }] },
        'not json',
      ),
    ).rejects.toThrow());
  it('observes cancellation', async () => {
    const ac = new AbortController();
    ac.abort();
    await expect(
      runWorkflow(
        { id: 'cancel', name: 'Cancel', steps: [{ action: 'text.upper' }] },
        'a',
        ac.signal,
      ),
    ).rejects.toThrow();
  });
  it('accepts declarative plugins and discards unrecognized executable fields', () => {
    const p = validatePlugin({ ...valid, script: 'fetch("https://example.com")' });
    expect(p).not.toHaveProperty('script');
    expect(p.actions[0].steps).toHaveLength(2);
  });
  it.each([['network'], ['filesystem'], ['shell'], [], ['transform', 'network']])(
    'rejects permissions %s',
    (...permissions) => expect(() => validatePlugin({ ...valid, permissions })).toThrow(),
  );
  it('rejects unsupported engine, actions, duplicates and unbounded workflows', () => {
    expect(() => validatePlugin({ ...valid, engine: '2' })).toThrow();
    expect(() =>
      validatePlugin({
        ...valid,
        actions: [{ id: 'bad', name: 'Bad', steps: [{ action: 'shell.exec' }] }],
      }),
    ).toThrow();
    expect(() =>
      validatePlugin({ ...valid, actions: [valid.actions[0], valid.actions[0]] }),
    ).toThrow();
    expect(() =>
      validateWorkflow({ id: 'x', name: 'X', steps: Array(33).fill({ action: 'text.trim' }) }),
    ).toThrow();
    expect(() =>
      validateWorkflow({ id: '../escape', name: 'X', steps: [{ action: 'text.trim' }] }),
    ).toThrow();
  });
  it('rejects unexpected options and malformed values', () => {
    expect(() =>
      validateWorkflow({
        id: 'x',
        name: 'X',
        steps: [{ action: 'text.trim', options: { __unexpected: 'bad' } }],
      }),
    ).toThrow();
    expect(() => validatePlugin(null)).toThrow();
  });
  it('supports typo-tolerant subsequence search', () => {
    expect(fuzzyScore('jsnf', 'JSON format')).toBeGreaterThan(0);
    expect(fuzzyScore('zzzz', 'JSON format')).toBe(0);
  });
});
