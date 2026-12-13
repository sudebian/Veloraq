import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, Play, Save, Download } from 'lucide-react';
import { registry, validateWorkflow } from './core/engine';
import { contentTypes, type Language, type Workflow, type WorkflowStep } from './core/types';
import type { MessageKey } from './i18n';
import { download } from './platform';
export default function WorkflowEditor({
  initial,
  language,
  t,
  onSave,
  onRun,
}: {
  initial?: Workflow;
  language: Language;
  t: (k: MessageKey) => string;
  onSave: (w: Workflow) => void;
  onRun: (w: Workflow) => void;
}) {
  const [name, setName] = useState(initial?.name ?? t('workflowName')),
    [steps, setSteps] = useState<WorkflowStep[]>(
      initial?.steps ?? [{ action: 'json.format' }, { action: 'json.typescript', when: 'json' }],
    );
  const value = () => validateWorkflow({ id: initial?.id ?? crypto.randomUUID(), name, steps });
  const update = (i: number, patch: Partial<WorkflowStep>) =>
    setSteps((s) => s.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  function move(i: number, d: number) {
    setSteps((s) => {
      const a = [...s];
      [a[i], a[i + d]] = [a[i + d], a[i]];
      return a;
    });
  }
  return (
    <section className="panel workflow-editor">
      <label>
        {t('name')}
        <input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="workflow-path">
        <span className="flow-end">{t('input')}</span>
        {steps.map((step, i) => (
          <div className="workflow-step" key={i}>
            <span className="step-index">{String(i + 1).padStart(2, '0')}</span>
            <div className="step-content">
              <label>
                {t('choose')}
                <select value={step.action} onChange={(e) => update(i, { action: e.target.value })}>
                  {registry.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name[language]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('condition')}
                <select
                  value={step.when ?? ''}
                  onChange={(e) =>
                    update(i, { when: (e.target.value as WorkflowStep['when']) || undefined })
                  }
                >
                  <option value="">{t('always')}</option>
                  {contentTypes.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              {step.action === 'text.replace' && (
                <div className="form-row">
                  <input
                    aria-label={t('searchText')}
                    placeholder={t('searchText')}
                    value={step.options?.search ?? ''}
                    onChange={(e) =>
                      update(i, { options: { ...step.options, search: e.target.value } })
                    }
                  />
                  <input
                    aria-label={t('replacement')}
                    placeholder={t('replacement')}
                    value={step.options?.replacement ?? ''}
                    onChange={(e) =>
                      update(i, { options: { ...step.options, replacement: e.target.value } })
                    }
                  />
                </div>
              )}
            </div>
            <div className="step-buttons">
              <button aria-label={t('up')} disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp size={15} />
              </button>
              <button
                aria-label={t('down')}
                disabled={i === steps.length - 1}
                onClick={() => move(i, 1)}
              >
                <ArrowDown size={15} />
              </button>
              <button
                aria-label={t('remove')}
                onClick={() => setSteps((s) => s.filter((_, j) => i !== j))}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
        <span className="flow-end">{t('output')}</span>
      </div>
      <div className="toolbar wrap">
        <button
          disabled={steps.length >= 32}
          onClick={() => setSteps((s) => [...s, { action: 'text.trim' }])}
        >
          <Plus size={16} />
          {t('addStep')}
        </button>
        <button disabled={!steps.length || !name.trim()} onClick={() => onSave(value())}>
          <Save size={16} />
          {t('saveWorkflow')}
        </button>
        <button
          disabled={!steps.length || !name.trim()}
          onClick={() => onRun(value())}
          className="primary"
        >
          <Play size={16} />
          {t('runWorkflow')}
        </button>
        <button
          disabled={!steps.length || !name.trim()}
          onClick={() =>
            download(
              new Blob([JSON.stringify(value(), null, 2)], { type: 'application/json' }),
              'veloraq-workflow.json',
            )
          }
        >
          <Download size={16} />
          {t('export')}
        </button>
      </div>
    </section>
  );
}
