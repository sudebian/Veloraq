import { spawn } from 'node:child_process';
import { describe, expect, it } from 'vitest';
function cli(
  args: string[],
  input: string | Uint8Array,
  split = false,
): Promise<{ code: number | null; out: string; err: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, ['--import', 'tsx', 'cli/index.ts', ...args], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let out = '',
      err = '';
    p.stdout.setEncoding('utf8').on('data', (c) => (out += c));
    p.stderr.setEncoding('utf8').on('data', (c) => (err += c));
    p.on('error', reject);
    p.on('close', (code) => resolve({ code, out, err }));
    if (split) {
      const bytes = Buffer.from(input);
      p.stdin.write(bytes.subarray(0, 2));
      setTimeout(() => p.stdin.end(bytes.subarray(2)), 20);
    } else p.stdin.end(input);
  });
}
describe('CLI integration', () => {
  it('returns structured output from stdin', async () => {
    const r = await cli(['json.format', '--json'], '{"x":1}');
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out)).toEqual({ ok: true, output: '{\n  "x": 1\n}' });
  });
  it('decodes UTF-8 across stream chunk boundaries', async () => {
    const r = await cli(['text.upper', '--json'], 'a😀ö', true);
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out).output).toBe('A😀Ö');
  });
  it('redacts parser errors that could expose private input', async () => {
    const r = await cli(['json.format'], '{"secret": "my-private-value", broken}');
    expect(r.code).toBe(1);
    expect(r.err).not.toContain('my-private-value');
    expect(JSON.parse(r.err).ok).toBe(false);
    expect(r.out).toBe('');
  });
  it('rejects unknown action and invalid options', async () => {
    expect((await cli(['shell.exec'], 'id')).code).toBe(1);
    expect((await cli(['text.trim', '--options', '{"search":123}'], 'a')).code).toBe(1);
  });
});
