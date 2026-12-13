/// <reference lib="webworker" />
import { execute, runWorkflow } from './core/engine';
self.onmessage = async ({ data }) => {
  try {
    let output: string;
    if (data.regex) {
      if (data.input.length > 100_000 || data.pattern.length > 1000)
        throw new Error('Regex input limit exceeded');
      const re = new RegExp(data.pattern, data.flags || 'g');
      const matches = [];
      let match;
      while ((match = re.exec(data.input)) && matches.length < 1000) {
        matches.push({ index: match.index, match: match[0], groups: match.slice(1) });
        if (!re.global) break;
        if (!match[0]) re.lastIndex++;
      }
      output = JSON.stringify(matches, null, 2);
    } else
      output = data.workflow
        ? await runWorkflow(data.workflow, data.input)
        : await execute(data.action, data.input, data.options);
    self.postMessage({ ok: true, output });
  } catch (e) {
    self.postMessage({ ok: false, error: e instanceof Error ? e.message : 'Operation failed' });
  }
};
