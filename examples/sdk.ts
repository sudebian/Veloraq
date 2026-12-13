import { execute, detect, runWorkflow } from '../sdk';
const input = '{"name":"Sude","active":true}';
console.log(detect(input));
console.log(await execute('json.format', input));
console.log(
  await runWorkflow(
    {
      id: 'types',
      name: 'Types',
      steps: [{ action: 'json.format' }, { action: 'json.typescript' }],
    },
    input,
  ),
);
