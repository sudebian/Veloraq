export const contentTypes = [
  'text',
  'code',
  'url',
  'json',
  'xml',
  'yaml',
  'csv',
  'markdown',
  'path',
  'image',
  'color',
  'uuid',
  'datetime',
  'regex',
  'sql',
  'html',
  'base64',
] as const;
export type ContentType = (typeof contentTypes)[number];
export type Category = 'text' | 'developer' | 'data' | 'web' | 'generate';
export interface ActionOptions {
  search?: string;
  replacement?: string;
  comparison?: string;
  flags?: string;
  unit?: string;
}
export interface Action {
  id: string;
  name: { en: string; tr: string };
  description: { en: string; tr: string };
  category: Category;
  accepts: ContentType[];
  run: (input: string, options: ActionOptions) => string | Promise<string>;
}
export interface WorkflowStep {
  action: string;
  options?: ActionOptions;
  when?: ContentType;
}
export interface Workflow {
  id: string;
  name: string;
  steps: WorkflowStep[];
}
export interface PluginManifest {
  schemaVersion: 1;
  id: string;
  name: string;
  version: string;
  engine: '1';
  description: string;
  permissions: ['transform'];
  actions: { id: string; name: string; steps: WorkflowStep[] }[];
}
export type Language = 'en' | 'tr';
