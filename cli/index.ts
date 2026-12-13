#!/usr/bin/env node
import { readFile, stat } from 'node:fs/promises';
import process from 'node:process';
import { execute, registry, runWorkflow, validateWorkflow, MAX_INPUT } from '../sdk';
async function main() {
  const args = process.argv.slice(2),
    structured = args.includes('--json');
  if (args.includes('--help') || !args.length) {
    console.log(
      'veloraq <action> [--file path] [--options JSON] [--json]\nveloraq --list\nveloraq --workflow workflow.json < input.txt\nInput: UTF-8 stdin or an explicit file. Output: stdout. No input content is logged.',
    );
    return;
  }
  if (args.includes('--list')) {
    console.log(
      JSON.stringify(
        registry.map((a) => ({ id: a.id, name: a.name.en })),
        null,
        2,
      ),
    );
    return;
  }
  const flag = (f: string) => {
    const i = args.indexOf(f);
    if (i < 0) return undefined;
    if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`Missing value: ${f}`);
    return args[i + 1];
  };
  let input = '';
  const path = flag('--file');
  if (path) {
    if ((await stat(path)).size > MAX_INPUT) throw new Error('File exceeds 2 MB');
    input = await readFile(path, 'utf8');
  } else {
    process.stdin.setEncoding('utf8');
    for await (const chunk of process.stdin) {
      input += chunk.toString();
      if (input.length > MAX_INPUT) throw new Error('Input exceeds 2 MB');
    }
  }
  const workflow = flag('--workflow');
  if (workflow && (await stat(workflow)).size > 200_000) throw new Error('Workflow exceeds 200 KB');
  const output = workflow
    ? await runWorkflow(validateWorkflow(JSON.parse(await readFile(workflow, 'utf8'))), input)
    : await execute(args[0], input, JSON.parse(flag('--options') ?? '{}'));
  console.log(structured ? JSON.stringify({ ok: true, output }) : output);
}
main().catch(() => {
  console.error(
    JSON.stringify({
      ok: false,
      error:
        'Operation failed. Check action identifier, input format, options, file access and size limits. Use --help for usage.',
    }),
  );
  process.exitCode = 1;
});
