import {
  useCallback,
  useEffect,
  useRef,
  useState,
  lazy,
  Suspense,
  type CSSProperties,
} from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CircleAlert,
  Braces,
  Check,
  ChevronRight,
  Clipboard,
  Code2,
  Command,
  Copy,
  Download,
  FileInput,
  FileText,
  FolderOpen,
  GitBranch,
  History,
  Info,
  Layers,
  Moon,
  Sun,
  MoreHorizontal,
  Play,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Star,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { registry, fuzzyScore, validatePlugin, validateWorkflow, MAX_INPUT } from './core/engine';
import { detect, isSensitive } from './core/detect';
import { contentTypes, type ActionOptions, type ContentType, type Workflow } from './core/types';
import {
  defaults,
  loadState,
  saveState,
  clearState,
  validateSettings,
  desktop,
  type State,
} from './storage';
import { copyText, readClipboard, saveText, download, replaceShortcut } from './platform';
import { translate, type MessageKey } from './i18n';
import WorkflowEditor from './WorkflowEditor';
import { ActionIcon, EmptyState, LoadingSkeleton, TooltipLayer } from './components/ui';
const FileTools = lazy(() => import('./FileTools'));
type View =
  | 'workspace'
  | 'library'
  | 'workflows'
  | 'plugins'
  | 'clipboard'
  | 'favorites'
  | 'history'
  | 'settings'
  | 'snippets'
  | 'about'
  | 'inspector';
const nav = [
  ['workspace', Layers],
  ['library', Zap],
  ['workflows', GitBranch],
  ['plugins', Plus],
  ['clipboard', Clipboard],
  ['favorites', Star],
  ['history', History],
  ['snippets', Code2],
] as const;
const sample =
  '{"project":"Veloraq","local":true,"tools":["format","transform","create"],"version":1}';
export default function App() {
  const [state, setState] = useState<State>(defaults),
    [loaded, setLoaded] = useState(false),
    [storeFailed, setStoreFailed] = useState(false),
    [view, setView] = useState<View>('workspace'),
    [input, setInput] = useState(''),
    [output, setOutput] = useState(''),
    [selected, setSelected] = useState('json.format'),
    [query, setQuery] = useState(''),
    [category, setCategory] = useState('all'),
    [manualType, setManualType] = useState<ContentType | 'auto'>('auto'),
    [options, setOptions] = useState<ActionOptions>({}),
    [busy, setBusy] = useState(false),
    [toast, setToast] = useState<{ message: string; kind: 'success' | 'error' | 'info' } | null>(
      null,
    ),
    [copied, setCopied] = useState(false),
    [palette, setPalette] = useState(false),
    [paletteIndex, setPaletteIndex] = useState(0),
    [files, setFiles] = useState<File[]>([]),
    [editing, setEditing] = useState<Workflow>(),
    [workflowKey, setWorkflowKey] = useState(0),
    [clipQuery, setClipQuery] = useState(''),
    [group, setGroup] = useState(''),
    [pattern, setPattern] = useState(''),
    [flags, setFlags] = useState('g'),
    [shortcutDraft, setShortcutDraft] = useState(''),
    [snippetName, setSnippetName] = useState('');
  const worker = useRef<Worker | null>(null),
    runToken = useRef(0),
    inputRef = useRef(input),
    dialog = useRef<HTMLDialogElement>(null),
    fileInput = useRef<HTMLInputElement>(null),
    importInput = useRef<HTMLInputElement>(null),
    importKind = useRef<'workflow' | 'plugin' | 'settings'>('workflow');
  const language = state.settings.language,
    t = useCallback((key: MessageKey) => translate(language, key), [language]);
  const notify = useCallback(
    (message: string, kind: 'success' | 'error' | 'info' = 'success') =>
      setToast({ message, kind }),
    [],
  );
  const notifyError = useCallback((message: string) => notify(message, 'error'), [notify]);
  const openCommands = useCallback(() => {
    setPalette(true);
    setQuery('');
    setPaletteIndex(0);
  }, []);
  const setSettings = (patch: Partial<State['settings']>) =>
    setState((s) => ({ ...s, settings: validateSettings({ ...s.settings, ...patch }) }));
  useEffect(() => {
    let active = true;
    loadState()
      .then((s) => {
        if (active) {
          setState(s);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setStoreFailed(true);
          notify(translate(defaults().settings.language, 'storeError'), 'error');
        }
      });
    return () => {
      active = false;
    };
  }, [notify]);
  useEffect(() => {
    if (!loaded || storeFailed) return;
    const timer = setTimeout(() => {
      saveState(state).catch(() => {
        setStoreFailed(true);
        notify(t('storeError'), 'error');
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [state, loaded, storeFailed, notify, t]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1200);
    return () => clearTimeout(timer);
  }, [copied]);
  useEffect(() => {
    if (!loaded || !state.settings.clipboard || !state.clips.length) return;
    const timer = setInterval(
      () =>
        setState((s) => {
          const clips = s.clips.filter(
            (c) => c.created > Date.now() - s.settings.retention * 86_400_000,
          );
          return clips.length === s.clips.length ? s : { ...s, clips };
        }),
      60_000,
    );
    return () => clearInterval(timer);
  }, [loaded, state.settings.clipboard, state.clips.length]);
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      document.documentElement.dataset.theme =
        state.settings.theme === 'system'
          ? media.matches
            ? 'dark'
            : 'light'
          : state.settings.theme;
      document.documentElement.lang = language;
      document.documentElement.dataset.compact = String(state.settings.compact);
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [state.settings.theme, state.settings.compact, language]);
  useEffect(() => {
    inputRef.current = input;
  }, [input]);
  useEffect(() => {
    if (palette) dialog.current?.showModal();
    else dialog.current?.close();
  }, [palette]);
  useEffect(
    () => () => {
      worker.current?.terminate();
      if (desktop) void replaceShortcut(null).catch(() => {});
    },
    [],
  );
  useEffect(() => {
    if (!desktop || !loaded) return;
    void replaceShortcut(state.settings.shortcut, openCommands).catch((e) =>
      notify(String(e), 'error'),
    );
  }, [state.settings.shortcut, loaded, notify, openCommands]);
  const type = manualType === 'auto' ? detect(input) : manualType;
  const ranked = registry
    .map((a) => ({
      a,
      score:
        fuzzyScore(query, `${a.name[language]} ${a.description[language]} ${a.id}`) +
        (a.accepts.includes(type) ? 0.2 / a.accepts.length : 0),
    }))
    .filter(
      ({ a, score }) =>
        (!query || score > 0.2) &&
        (palette || category === 'all' || a.category === category) &&
        (palette || view !== 'favorites' || state.favorites.includes(a.id)),
    )
    .sort((a, b) => b.score - a.score)
    .map((v) => v.a);
  const suggested = registry
    .filter((a) => a.accepts.includes(type))
    .sort((a, b) => a.accepts.length - b.accepts.length)
    .slice(0, 4);
  function toggleFavorite(id: string) {
    setState((s) => ({
      ...s,
      favorites: s.favorites.includes(id)
        ? s.favorites.filter((v) => v !== id)
        : [...s.favorites, id],
    }));
  }
  const safe = async (fn: () => void | Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      notify(e instanceof Error ? e.message : t('error'), 'error');
    }
  };
  function cancel() {
    runToken.current++;
    worker.current?.terminate();
    worker.current = null;
    setBusy(false);
  }
  function run(action = selected, workflow?: Workflow, regex = false) {
    if (busy) return;
    if (!input && !['uuid.generate', 'hash.sha256'].includes(action)) {
      notify(t('noInput'), 'info');
      return;
    }
    const start = performance.now(),
      snapshot = input;
    setBusy(true);
    const token = ++runToken.current;
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    const timer = setTimeout(() => {
      if (runToken.current === token) {
        cancel();
        notify('Operation timed out (8 s)', 'error');
      }
    }, 8000);
    const finish = () => {
      clearTimeout(timer);
      w.terminate();
      if (worker.current === w) worker.current = null;
    };
    w.onerror = () => {
      finish();
      if (runToken.current === token) {
        setBusy(false);
        notify(t('error'), 'error');
      }
    };
    w.onmessage = ({ data }) => {
      finish();
      if (runToken.current !== token) return;
      setBusy(false);
      if (!data.ok) {
        notify(data.error, 'error');
        return;
      }
      if (snapshot !== inputRef.current) {
        notify(t('inputChanged'), 'info');
        return;
      }
      setOutput(data.output);
      setState((s) => ({
        ...s,
        history: [
          {
            id: crypto.randomUUID(),
            action: workflow?.name ?? (regex ? 'Regex' : action),
            time: Date.now(),
            duration: Math.round(performance.now() - start),
          },
          ...s.history,
        ].slice(0, 100),
      }));
      notify(t('resultReady'));
    };
    w.postMessage({ action, input, options, workflow, regex, pattern, flags });
  }
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setPalette((v) => !v);
        setQuery('');
        setPaletteIndex(0);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        run();
      } else if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const id = Object.keys(state.settings.actionKeys).find(
          (k) => state.settings.actionKeys[k] === e.key.toLowerCase(),
        );
        if (id) {
          e.preventDefault();
          setSelected(id);
          run(id);
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });
  async function paste(capture = false) {
    const text = await readClipboard();
    if (text.length > MAX_INPUT) throw new Error(t('fileLimit'));
    if (capture) {
      if (!state.settings.clipboard) return;
      if (isSensitive(text)) {
        notify(t('sensitive'), 'info');
        return;
      }
      if (text.length > 20_000) throw new Error('Clipboard history limit: 20,000 characters');
      setState((s) => ({
        ...s,
        clips: [
          { id: crypto.randomUUID(), text, created: Date.now(), favorite: false, group },
          ...s.clips.filter(
            (c) => c.text !== text && c.created > Date.now() - s.settings.retention * 86_400_000,
          ),
        ].slice(0, 100),
      }));
      notify(t('clipSaved'));
    } else setInput(text);
  }
  async function openFiles(list: FileList | File[] | null) {
    if (!list?.length) return;
    const values = Array.from(list);
    if (values.length > 20 || values.some((f) => f.size > 20_000_000))
      throw new Error(t('fileLimit'));
    setFiles(values);
    const f = values[0];
    if (f.type.startsWith('image/') || values.length > 1) {
      setView('inspector');
      return;
    }
    if (f.size > MAX_INPUT) throw new Error(t('fileLimit'));
    const text = await f.text();
    if (text.includes('\u0000')) throw new Error('Binary document extraction is not supported');
    setInput(text);
    setView('workspace');
  }
  function openImport(kind: typeof importKind.current) {
    importKind.current = kind;
    importInput.current?.click();
  }
  async function importFile(file?: File) {
    if (!file) return;
    if (file.size > 200_000) throw new Error('Manifest/settings limit: 200 KB');
    const raw = JSON.parse(await file.text());
    if (importKind.current === 'settings') {
      const settings = validateSettings(raw);
      if (desktop) await replaceShortcut(settings.shortcut, openCommands);
      setSettings(settings);
      notify(t('saved'));
    } else if (importKind.current === 'workflow') {
      const w = validateWorkflow(raw);
      setState((s) => ({ ...s, workflows: [...s.workflows.filter((v) => v.id !== w.id), w] }));
      setEditing(w);
      setWorkflowKey((k) => k + 1);
    } else {
      const manifest = validatePlugin(raw);
      if (
        !confirm(
          `${manifest.name} ${manifest.version}\n${manifest.description}\n\n${t('permission')}\n${t('approvePlugin')}`,
        )
      )
        return;
      setState((s) => ({
        ...s,
        plugins: [
          ...s.plugins.filter((p) => p.manifest.id !== manifest.id),
          { manifest, enabled: true },
        ],
      }));
    }
  }
  const exportJson = (data: unknown, name: string) =>
    download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), name);
  function actionCard(a: (typeof registry)[number], compact = false) {
    return (
      <div
        key={a.id}
        className={`action-card ${compact ? 'compact-card' : ''} ${selected === a.id ? 'chosen' : ''}`}
      >
        <button
          className="action-main"
          onClick={() => {
            setSelected(a.id);
            setView('workspace');
            setOptions({});
          }}
        >
          <span className={`action-icon ${a.category}`}>
            <ActionIcon category={a.category} />
          </span>
          <span>
            <strong>{a.name[language]}</strong>
            <small>{compact ? t(a.category) : a.description[language]}</small>
          </span>
          <ArrowUpRight className="card-arrow" size={16} />
        </button>
        <button
          className={`star-button ${state.favorites.includes(a.id) ? 'is-favorite' : ''}`}
          aria-label={`${t('favorite')}: ${a.name[language]}`}
          data-tooltip={t('favorite')}
          aria-pressed={state.favorites.includes(a.id)}
          onClick={() => toggleFavorite(a.id)}
        >
          <Star size={16} />
        </button>
      </div>
    );
  }
  const titles: Partial<Record<View, MessageKey>> = {
    workspace: 'workspace',
    library: 'library',
    workflows: 'workflows',
    plugins: 'plugins',
    clipboard: 'clipboard',
    favorites: 'favorites',
    history: 'history',
    settings: 'settings',
    snippets: 'snippets',
    about: 'about',
    inspector: 'inspector',
  };
  return (
    <div
      className="app-shell"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void safe(() => openFiles(e.dataTransfer.files));
      }}
    >
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setView('workspace');
          }}
        >
          <img src="/icon.svg" alt="" />
          <span>
            veloraq<span className="brand-dot">.</span>
          </span>
        </a>
        <button
          className="quick-button"
          onClick={() => {
            setPalette(true);
            setQuery('');
            setPaletteIndex(0);
          }}
        >
          <Search size={17} />
          {t('quick')}
          <kbd>⌘ K</kbd>
        </button>
        <div className="nav-caption">{t('local')}</div>
        <nav
          aria-label={t('local')}
          data-active={nav.some(([id]) => id === view)}
          style={{ '--active-index': nav.findIndex(([id]) => id === view) } as CSSProperties}
        >
          {nav.map(([id, Icon]) => (
            <button
              key={id}
              aria-label={t(id)}
              data-tooltip={t(id)}
              data-tooltip-side="right"
              aria-current={view === id ? 'page' : undefined}
              className={view === id ? 'nav-item active' : 'nav-item'}
              onClick={() => {
                setView(id);
                setQuery('');
                setCategory('all');
              }}
            >
              <Icon size={18} />
              <span>{t(id)}</span>
              {id === 'favorites' && state.favorites.length > 0 && (
                <span className="nav-count">{state.favorites.length}</span>
              )}
              <span className="active-dot" aria-hidden="true" />
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-card">
            <span className="privacy-icon">
              <ShieldCheck size={19} />
            </span>
            <strong>{t('safe')}</strong>
            <p>{t('private')}</p>
          </div>
          <button
            aria-label={t('settings')}
            data-tooltip={t('settings')}
            data-tooltip-side="right"
            className={`nav-item ${view === 'settings' ? 'active' : ''}`}
            onClick={() => setView('settings')}
          >
            <Settings2 size={18} />
            <span>{t('settings')}</span>
          </button>
          <button
            className="profile-button"
            aria-label={t('about')}
            data-tooltip={t('about')}
            data-tooltip-side="right"
            onClick={() => setView('about')}
          >
            <span className="avatar">V</span>
            <span>
              Veloraq<small>v0.1.0</small>
            </span>
            <MoreHorizontal size={18} />
          </button>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Veloraq</span>
            <ChevronRight size={14} />
            <strong>{t(titles[view] ?? 'workspace')}</strong>
          </div>
          <div className="topbar-right">
            <span className="status-dot" />
            {t('local')}
            <span className="top-divider" />
            <button
              className="icon-button"
              aria-label={t('theme')}
              data-tooltip={t('theme')}
              onClick={() =>
                setSettings({ theme: state.settings.theme === 'dark' ? 'light' : 'dark' })
              }
            >
              {state.settings.theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
            </button>
            <button
              className="icon-button"
              aria-label={t('command')}
              data-tooltip={t('command')}
              onClick={() => {
                setPalette(true);
                setQuery('');
              }}
            >
              <Command size={17} />
            </button>
          </div>
        </header>
        <main id="main-content" key={view}>
          <div className="page-heading">
            <div className="eyebrow">
              <span /> {view === 'workspace' ? t('ready') : t('local')}
            </div>
            <div className="heading-line">
              <h1>{view === 'workspace' ? t('welcome') : t(titles[view] ?? 'workspace')}</h1>
            </div>
            <p>
              {view === 'workspace'
                ? t('workspaceSub')
                : view === 'library'
                  ? t('searchSub')
                  : view === 'workflows'
                    ? t('workflowSub')
                    : view === 'plugins'
                      ? t('pluginSub')
                      : view === 'clipboard'
                        ? t('clipboardSub')
                        : view === 'settings'
                          ? t('settingsSub')
                          : view === 'snippets'
                            ? t('snippetsSub')
                            : t('private')}
            </p>
          </div>
          {view === 'workspace' && (
            <>
              <div className="workspace-toolbar">
                <div className="mode-tabs">
                  <button className="selected">
                    <FileText size={15} />
                    {t('text')}
                  </button>
                  <button
                    onClick={() => {
                      setView('inspector');
                    }}
                  >
                    <FolderOpen size={15} />
                    {t('file')}
                  </button>
                </div>
                <div className="toolbar">
                  <button className="quiet-button" onClick={() => setInput(sample)}>
                    <Braces size={15} />
                    {t('tryJson')}
                  </button>
                  <button
                    className="quiet-button"
                    onClick={() => {
                      setInput(t('sampleText'));
                      setSelected('text.trim');
                    }}
                  >
                    {t('tryText')}
                  </button>
                </div>
              </div>
              <div className="editor-grid">
                <section className="panel editor-panel">
                  <div className="panel-header">
                    <div>
                      <span className="tiny-label">01</span>
                      <h2>{t('input')}</h2>
                      <select
                        aria-label={t('type')}
                        value={manualType}
                        onChange={(e) => setManualType(e.target.value as ContentType | 'auto')}
                      >
                        <option value="auto">
                          {t('auto')} · {type}
                        </option>
                        {contentTypes.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div className="toolbar">
                      <button
                        className="icon-button"
                        data-tooltip={t('open')}
                        aria-label={t('open')}
                        onClick={() => fileInput.current?.click()}
                      >
                        <FolderOpen size={16} />
                      </button>
                      <button className="mini-button" onClick={() => safe(() => paste())}>
                        <Clipboard size={14} />
                        {t('paste')}
                      </button>
                      <button
                        className="icon-button"
                        aria-label={t('clear')}
                        data-tooltip={t('clear')}
                        onClick={() => {
                          cancel();
                          setInput('');
                          setOutput('');
                        }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                  <div className="editor-body">
                    <div className="line-numbers" aria-hidden="true">
                      {input ? (
                        input
                          .split('\n')
                          .slice(0, 80)
                          .map((_, i) => <span key={i}>{i + 1}</span>)
                      ) : (
                        <span>1</span>
                      )}
                    </div>
                    <textarea
                      data-testid="input"
                      spellCheck={false}
                      aria-label={t('input')}
                      placeholder={t('placeholder')}
                      value={input}
                      maxLength={MAX_INPUT}
                      onChange={(e) => setInput(e.target.value)}
                    />
                  </div>
                  <footer className="editor-footer">
                    <span className="content-badge">{type.toUpperCase()}</span>
                    <span>
                      {input.length.toLocaleString()} {t('chars')}
                    </span>
                    <span>UTF-8</span>
                  </footer>
                </section>
                <span className="between-editors">
                  <ArrowRight size={16} />
                </span>
                <section className="panel editor-panel result-panel">
                  <div className="panel-header">
                    <div>
                      <span className="tiny-label">02</span>
                      <h2>{t('output')}</h2>
                      {output && <span className="success-dot" />}
                    </div>
                    <div className="toolbar">
                      <button
                        className="icon-button"
                        disabled={!output}
                        aria-label={t('save')}
                        data-tooltip={t('save')}
                        onClick={() => safe(() => saveText(output))}
                      >
                        <Download size={16} />
                      </button>
                      <button
                        className="mini-button"
                        disabled={!output}
                        data-copied={copied}
                        onClick={() =>
                          safe(async () => {
                            await copyText(output);
                            setCopied(true);
                            notify(t('copied'));
                          })
                        }
                      >
                        {copied ? <Check size={14} /> : <Copy size={14} />}
                        {t('copy')}
                      </button>
                    </div>
                  </div>
                  <div className="output-body" aria-busy={busy}>
                    {busy ? (
                      <div className="result-empty">
                        <LoadingSkeleton label={t('working')} />
                        <button onClick={cancel}>{t('stop')}</button>
                      </div>
                    ) : output ? (
                      <textarea
                        aria-label={t('output')}
                        data-testid="output"
                        spellCheck={false}
                        readOnly
                        value={output}
                      />
                    ) : (
                      <div className="result-empty">
                        <span className="result-mark">
                          <Command size={25} />
                        </span>
                        <p>{t('outputPlaceholder')}</p>
                        <span>
                          {t('choose')} <ArrowDownLeft size={12} />
                        </span>
                      </div>
                    )}
                  </div>
                  <footer className="editor-footer">
                    <span>
                      {output.length.toLocaleString()} {t('chars')}
                    </span>
                    <button
                      disabled={!output}
                      onClick={() => {
                        if (!input || confirm(t('confirmApply'))) setInput(output);
                      }}
                    >
                      {t('apply')}
                      <ArrowUpRight size={13} />
                    </button>
                  </footer>
                </section>
              </div>
              <div className="run-strip">
                <div className="action-select">
                  <Zap size={18} />
                  <select
                    aria-label={t('choose')}
                    value={selected}
                    onChange={(e) => {
                      setSelected(e.target.value);
                      setOptions({});
                    }}
                  >
                    {registry.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name[language]}
                      </option>
                    ))}
                  </select>
                </div>
                <span className="local-note">
                  <ShieldCheck size={14} />
                  {t('safe')}
                </span>
                <button className="primary run-button" disabled={busy} onClick={() => run()}>
                  <Play size={15} />
                  {t('run')}
                  <kbd>⌘ ↵</kbd>
                </button>
              </div>
              {['text.replace', 'text.diff'].includes(selected) && (
                <section className="panel option-panel">
                  <h3>{t('options')}</h3>
                  {selected === 'text.replace' ? (
                    <div className="form-row">
                      <label>
                        {t('searchText')}
                        <input
                          value={options.search ?? ''}
                          onChange={(e) => setOptions((o) => ({ ...o, search: e.target.value }))}
                        />
                      </label>
                      <label>
                        {t('replacement')}
                        <input
                          value={options.replacement ?? ''}
                          onChange={(e) =>
                            setOptions((o) => ({ ...o, replacement: e.target.value }))
                          }
                        />
                      </label>
                    </div>
                  ) : (
                    <textarea
                      aria-label={t('comparison')}
                      value={options.comparison ?? ''}
                      onChange={(e) => setOptions((o) => ({ ...o, comparison: e.target.value }))}
                    />
                  )}
                </section>
              )}
              <div className="section-title suggested-heading">
                <h2>{t('suggested')}</h2>
                <span className="subtle-badge">{type}</span>
                <button
                  onClick={() => {
                    setView('library');
                    setQuery('');
                    setCategory('all');
                  }}
                >
                  {t('all')}
                  <ArrowRight size={14} />
                </button>
              </div>
              <div className="suggested-grid">{suggested.map((a) => actionCard(a, true))}</div>
              <div className="workspace-foot">
                <span>
                  <FolderOpen size={14} />
                  {t('drop')}
                </span>
                <span>
                  {registry.length} {t('tools')}
                  <span className="foot-dot">·</span>
                  {t('safe')}
                </span>
              </div>
            </>
          )}
          {(view === 'library' || view === 'favorites') && (
            <>
              <div className="library-toolbar">
                <div className="search-field">
                  <Search size={18} />
                  <input
                    aria-label={t('search')}
                    placeholder={t('search')}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <div className="category-tabs">
                  {(['all', 'text', 'developer', 'data', 'web', 'generate'] as const).map((c) => (
                    <button
                      key={c}
                      className={category === c ? 'selected' : ''}
                      onClick={() => setCategory(c)}
                    >
                      {c !== 'all' && <ActionIcon category={c} size={15} />}
                      {t(c)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="action-grid">{ranked.map((a) => actionCard(a))}</div>
              {!ranked.length && (
                <EmptyState icon={view === 'favorites' ? Star : Search}>
                  {t(view === 'favorites' ? 'noFavorites' : 'noResults')}
                </EmptyState>
              )}
              {view === 'library' && (
                <section className="panel padded regex-tool">
                  <h2>{t('regex')}</h2>
                  <p className="muted">
                    {t('regexText')} = {t('input')}
                  </p>
                  <div className="form-row">
                    <label>
                      {t('pattern')}
                      <input
                        value={pattern}
                        maxLength={1000}
                        onChange={(e) => setPattern(e.target.value)}
                      />
                    </label>
                    <label>
                      Flags
                      <input
                        value={flags}
                        maxLength={8}
                        onChange={(e) => setFlags(e.target.value)}
                      />
                    </label>
                    <button
                      disabled={busy}
                      onClick={() => {
                        setView('workspace');
                        run('regex', undefined, true);
                      }}
                    >
                      {t('regexRun')}
                    </button>
                  </div>
                </section>
              )}
            </>
          )}
          {view === 'workflows' && (
            <>
              <div className="toolbar section-actions">
                <button
                  className="primary"
                  onClick={() => {
                    setEditing(undefined);
                    setWorkflowKey((k) => k + 1);
                  }}
                >
                  <Plus size={16} />
                  {t('newWorkflow')}
                </button>
                <button onClick={() => openImport('workflow')}>
                  <FileInput size={16} />
                  {t('import')}
                </button>
              </div>
              <div className="workflow-layout">
                <div className="saved-workflows">
                  {!state.workflows.length && <p className="muted">{t('noWorkflows')}</p>}
                  {state.workflows.map((w) => (
                    <div className="saved-item" key={w.id}>
                      <button
                        onClick={() => {
                          setEditing(w);
                          setWorkflowKey((k) => k + 1);
                        }}
                      >
                        <GitBranch size={17} />
                        <span>
                          {w.name}
                          <small>
                            {w.steps.length} {t('steps')}
                          </small>
                        </span>
                      </button>
                      <button
                        aria-label={t('remove')}
                        onClick={() =>
                          setState((s) => ({
                            ...s,
                            workflows: s.workflows.filter((v) => v.id !== w.id),
                          }))
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
                <WorkflowEditor
                  key={workflowKey}
                  initial={editing}
                  language={language}
                  t={t}
                  onSave={(w) => {
                    setState((s) => ({
                      ...s,
                      workflows: [...s.workflows.filter((v) => v.id !== w.id), w],
                    }));
                    setEditing(w);
                    notify(t('workflowSaved'));
                  }}
                  onRun={(w) => {
                    setView('workspace');
                    run(selected, w);
                  }}
                />
              </div>
            </>
          )}
          {view === 'plugins' && (
            <>
              <div className="info-banner">
                <ShieldCheck size={21} />
                <p>{t('pluginSafety')}</p>
              </div>
              <div className="toolbar section-actions">
                <button className="primary" onClick={() => openImport('plugin')}>
                  <Plus size={16} />
                  {t('install')}
                </button>
                <div className="search-field">
                  <Search size={16} />
                  <input
                    placeholder={t('search')}
                    aria-label={t('search')}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
              </div>
              {!state.plugins.length && <EmptyState icon={Plus}>{t('noPlugins')}</EmptyState>}
              <div className="plugin-grid">
                {state.plugins
                  .filter(
                    (p) => fuzzyScore(query, p.manifest.name + ' ' + p.manifest.description) > 0,
                  )
                  .map((p) => (
                    <section className="panel padded" key={p.manifest.id}>
                      <div className="section-title">
                        <span className="action-icon data">
                          <Plus size={22} />
                        </span>
                        <h2>{p.manifest.name}</h2>
                        <span className="subtle-badge">{p.manifest.version}</span>
                      </div>
                      <p>{p.manifest.description}</p>
                      <p className="muted small">{t('permission')}</p>
                      <div className="toolbar">
                        <button
                          onClick={() =>
                            setState((s) => ({
                              ...s,
                              plugins: s.plugins.map((v) =>
                                v.manifest.id === p.manifest.id ? { ...v, enabled: !v.enabled } : v,
                              ),
                            }))
                          }
                        >
                          {t(p.enabled ? 'disable' : 'enable')}
                        </button>
                        <button
                          onClick={() =>
                            setState((s) => ({
                              ...s,
                              plugins: s.plugins.filter((v) => v.manifest.id !== p.manifest.id),
                            }))
                          }
                        >
                          {t('uninstall')}
                        </button>
                      </div>
                      {p.enabled &&
                        p.manifest.actions.map((a) => (
                          <button
                            className="plugin-action"
                            key={a.id}
                            onClick={() => {
                              setView('workspace');
                              run(selected, { id: a.id, name: a.name, steps: a.steps });
                            }}
                          >
                            <Play size={15} />
                            {a.name}
                            <ArrowRight size={15} />
                          </button>
                        ))}
                    </section>
                  ))}
              </div>
            </>
          )}
          {view === 'clipboard' && (
            <>
              <section className="panel padded">
                <div className="section-title">
                  <Clipboard size={22} />
                  <h2>{t(state.settings.clipboard ? 'historyOn' : 'historyOff')}</h2>
                  <label className="switch">
                    <input
                      type="checkbox"
                      aria-label={t('enableHistory')}
                      checked={state.settings.clipboard}
                      onChange={(e) => {
                        setSettings({ clipboard: e.target.checked });
                        if (!e.target.checked) setState((s) => ({ ...s, clips: [] }));
                      }}
                    />
                    <span />
                  </label>
                </div>
                <p className="muted">{t('clipboardNote')}</p>
                <div className="form-row">
                  <label>
                    {t('group')}
                    <input
                      value={group}
                      maxLength={60}
                      onChange={(e) => setGroup(e.target.value)}
                    />
                  </label>
                  <button
                    disabled={!state.settings.clipboard}
                    onClick={() => safe(() => paste(true))}
                  >
                    <Clipboard size={16} />
                    {t('capture')}
                  </button>
                </div>
              </section>
              <div className="search-field section-actions">
                <Search size={17} />
                <input
                  aria-label={t('search')}
                  placeholder={t('search')}
                  value={clipQuery}
                  onChange={(e) => setClipQuery(e.target.value)}
                />
              </div>
              {!state.clips.length && <EmptyState icon={Clipboard}>{t('noClips')}</EmptyState>}
              <div className="clip-grid">
                {state.clips
                  .filter((c) => fuzzyScore(clipQuery, c.text + ' ' + c.group) > 0)
                  .sort((a, b) => Number(b.favorite) - Number(a.favorite))
                  .map((c) => (
                    <section key={c.id} className="panel padded">
                      <div className="section-title">
                        <span className="subtle-badge">{detect(c.text)}</span>
                        <small>{c.group}</small>
                        <button
                          className="icon-button"
                          aria-label={t('favorite')}
                          onClick={() =>
                            setState((s) => ({
                              ...s,
                              clips: s.clips.map((v) =>
                                v.id === c.id ? { ...v, favorite: !v.favorite } : v,
                              ),
                            }))
                          }
                        >
                          <Star size={16} fill={c.favorite ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                      <pre>{c.text.slice(0, 500)}</pre>
                      <div className="toolbar">
                        <button
                          onClick={() => {
                            setInput(c.text);
                            setView('workspace');
                          }}
                        >
                          {t('use')}
                        </button>
                        <button onClick={() => safe(() => copyText(c.text))}>{t('copy')}</button>
                        <button
                          aria-label={t('remove')}
                          onClick={() =>
                            setState((s) => ({ ...s, clips: s.clips.filter((v) => v.id !== c.id) }))
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </section>
                  ))}
              </div>
            </>
          )}
          {view === 'history' && (
            <>
              <div className="toolbar section-actions">
                <button onClick={() => setState((s) => ({ ...s, history: [] }))}>
                  <Trash2 size={16} />
                  {t('clearHistory')}
                </button>
              </div>
              {!state.history.length && <EmptyState icon={History}>{t('noHistory')}</EmptyState>}
              <section className="panel history-list">
                {state.history.map((h) => (
                  <div key={h.id}>
                    <span className="history-icon">
                      <Check size={17} />
                    </span>
                    <strong>
                      {registry.find((a) => a.id === h.action)?.name[language] ?? h.action}
                    </strong>
                    <span>{new Date(h.time).toLocaleString(language)}</span>
                    <code>{h.duration} ms</code>
                  </div>
                ))}
              </section>
            </>
          )}
          {view === 'snippets' && (
            <>
              <div className="form-row section-actions">
                <label>
                  {t('name')}
                  <input
                    value={snippetName}
                    maxLength={100}
                    onChange={(e) => setSnippetName(e.target.value)}
                  />
                </label>
                <button
                  className="primary"
                  disabled={!input || !snippetName.trim() || input.length > 200_000}
                  onClick={() => {
                    if (
                      isSensitive(input) &&
                      !confirm(t('sensitive') + '\n' + t('saveSnippet') + '?')
                    )
                      return;
                    setState((s) => ({
                      ...s,
                      snippets: [
                        { id: crypto.randomUUID(), name: snippetName.trim(), text: input },
                        ...s.snippets,
                      ].slice(0, 100),
                    }));
                    setSnippetName('');
                    notify(t('saved'));
                  }}
                >
                  <Plus size={16} />
                  {t('saveSnippet')}
                </button>
              </div>
              {!state.snippets.length && <EmptyState icon={Code2}>{t('noSnippets')}</EmptyState>}
              <div className="clip-grid">
                {state.snippets.map((s) => (
                  <section className="panel padded" key={s.id}>
                    <h3>{s.name}</h3>
                    <pre>{s.text.slice(0, 500)}</pre>
                    <div className="toolbar">
                      <button
                        onClick={() => {
                          setInput(s.text);
                          setView('workspace');
                        }}
                      >
                        {t('use')}
                      </button>
                      <button onClick={() => safe(() => copyText(s.text))}>{t('copy')}</button>
                      <button
                        aria-label={t('remove')}
                        onClick={() =>
                          setState((v) => ({
                            ...v,
                            snippets: v.snippets.filter((w) => w.id !== s.id),
                          }))
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </section>
                ))}
              </div>
            </>
          )}
          {view === 'settings' && (
            <div className="settings-layout">
              <section className="panel padded">
                <h2>{t('appearance')}</h2>
                <div className="form-row">
                  <label>
                    {t('theme')}
                    <select
                      aria-label={t('theme')}
                      value={state.settings.theme}
                      onChange={(e) =>
                        setSettings({ theme: e.target.value as State['settings']['theme'] })
                      }
                    >
                      {(['dark', 'light', 'system'] as const).map((k) => (
                        <option key={k} value={k}>
                          {t(k)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t('language')}
                    <select
                      aria-label={t('language')}
                      value={language}
                      onChange={(e) => setSettings({ language: e.target.value as 'tr' | 'en' })}
                    >
                      <option value="en">English</option>
                      <option value="tr">Türkçe</option>
                    </select>
                  </label>
                </div>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={state.settings.compact}
                    onChange={(e) => setSettings({ compact: e.target.checked })}
                  />
                  {t('compact')}
                </label>
              </section>
              <section className="panel padded">
                <h2>{t('shortcuts')}</h2>
                <p className="muted">{t('keyboardHint')}</p>
                <label>
                  {t('shortcut')}
                  <input
                    value={shortcutDraft || state.settings.shortcut}
                    onChange={(e) => setShortcutDraft(e.target.value)}
                    maxLength={100}
                  />
                </label>
                <p className="muted small">{t('shortcutHint')}</p>
                <button
                  disabled={!desktop || !shortcutDraft}
                  onClick={() =>
                    safe(async () => {
                      await replaceShortcut(shortcutDraft, openCommands);
                      setSettings({ shortcut: shortcutDraft });
                      setShortcutDraft('');
                      notify(t('shortcutSaved'));
                    })
                  }
                >
                  {t('saveShortcut')}
                </button>
                <div className="form-row action-key-form">
                  <label>
                    {t('choose')}
                    <select value={selected} onChange={(e) => setSelected(e.target.value)}>
                      {registry.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name[language]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t('customShortcut')}
                    <input
                      maxLength={1}
                      value={state.settings.actionKeys[selected] ?? ''}
                      onChange={(e) => {
                        void safe(() =>
                          setSettings({
                            actionKeys: {
                              ...state.settings.actionKeys,
                              [selected]: e.target.value.toLowerCase().replace(/[^a-z]/g, ''),
                            },
                          }),
                        );
                      }}
                    />
                  </label>
                </div>
              </section>
              <section className="panel padded">
                <h2>{t('privacy')}</h2>
                <p className="muted">{t('network')}</p>
                <p className="muted">{t('networkOff')}</p>
                <label>
                  {t('retention')}
                  <select
                    value={state.settings.retention}
                    onChange={(e) => {
                      const retention = Number(e.target.value);
                      setState((s) => ({
                        ...s,
                        settings: { ...s.settings, retention },
                        clips: s.clips.filter(
                          (c) => c.created > Date.now() - retention * 86_400_000,
                        ),
                      }));
                    }}
                  >
                    {[1, 7, 14, 30, 90, 365].map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                </label>
              </section>
              <section className="panel padded">
                <h2>{t('settings')}</h2>
                <div className="toolbar wrap">
                  <button onClick={() => exportJson(state.settings, 'veloraq-settings.json')}>
                    <Download size={16} />
                    {t('exportSettings')}
                  </button>
                  <button onClick={() => openImport('settings')}>
                    <FileInput size={16} />
                    {t('importSettings')}
                  </button>
                  <button
                    className="danger"
                    onClick={() =>
                      safe(async () => {
                        if (!confirm(t('deleteConfirm'))) return;
                        cancel();
                        await clearState();
                        setState(defaults());
                        setStoreFailed(false);
                        setLoaded(true);
                        setInput('');
                        setOutput('');
                        setFiles([]);
                        notify(t('saved'));
                      })
                    }
                  >
                    <Trash2 size={16} />
                    {t('deleteAll')}
                  </button>
                </div>
              </section>
            </div>
          )}
          {view === 'inspector' && (
            <>
              <button
                className="primary section-actions"
                onClick={() => fileInput.current?.click()}
              >
                <FolderOpen size={16} />
                {t('open')}
              </button>
              <Suspense
                fallback={
                  <section className="panel padded">
                    <LoadingSkeleton label={t('working')} />
                  </section>
                }
              >
                <FileTools
                  files={files}
                  input={input}
                  t={t}
                  onOutput={(s) => {
                    setOutput(s);
                    setView('workspace');
                  }}
                  notify={notifyError}
                />
              </Suspense>
            </>
          )}
          {view === 'about' && (
            <section className="panel about-panel">
              <img src="/icon.svg" alt="Veloraq" />
              <h2>
                Veloraq<span className="brand-dot">.</span>
              </h2>
              <p>{t('aboutText')}</p>
              <span className="subtle-badge">{t('status')}</span>
              <p className="muted">{t('statusNote')}</p>
              <div className="info-banner">
                <Info size={20} />
                <p>{t('checkDocs')}</p>
              </div>
              <p className="muted small">{t('license')}</p>
            </section>
          )}
        </main>
        <footer className="app-footer">
          <span>
            <ShieldCheck size={13} />
            {t('private')}
          </span>
          <span>{t('keyboardHint')}</span>
        </footer>
      </div>
      <input
        ref={fileInput}
        type="file"
        className="sr-only"
        aria-label={t('open')}
        multiple
        onChange={(e) => {
          void safe(() => openFiles(e.target.files));
          e.target.value = '';
        }}
      />
      <input
        ref={importInput}
        type="file"
        className="sr-only"
        accept="application/json,.json"
        aria-label={t('import')}
        onChange={(e) => {
          void safe(() => importFile(e.target.files?.[0]));
          e.target.value = '';
        }}
      />
      <dialog
        ref={dialog}
        className="command-dialog"
        aria-label={t('command')}
        onCancel={(e) => {
          e.preventDefault();
          setPalette(false);
        }}
        onClick={(e) => {
          if (e.target === dialog.current) setPalette(false);
        }}
      >
        <div className="command-search">
          <Search size={22} />
          <input
            autoFocus
            aria-label={t('search')}
            placeholder={t('search')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPaletteIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setPaletteIndex((i) => Math.min(i + 1, Math.min(ranked.length, 30) - 1));
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setPaletteIndex((i) => Math.max(0, i - 1));
              }
              if (e.key === 'Enter' && ranked[paletteIndex]) {
                setSelected(ranked[paletteIndex].id);
                setOptions({});
                setPalette(false);
                setView('workspace');
              }
            }}
          />
          <button onClick={() => setPalette(false)} aria-label={t('close')}>
            <kbd>esc</kbd>
          </button>
        </div>
        <div className="command-results">
          {ranked.slice(0, 30).map((a, i) => (
            <button
              key={a.id}
              className={i === paletteIndex ? 'selected' : ''}
              onClick={() => {
                setSelected(a.id);
                setOptions({});
                setPalette(false);
                setView('workspace');
              }}
              ref={(node) => {
                if (i === paletteIndex && node && palette)
                  node.scrollIntoView({ block: 'nearest' });
              }}
            >
              <span className={`action-icon ${a.category}`}>
                <ActionIcon category={a.category} size={18} />
              </span>
              <span>
                {a.name[language]}
                <small>{t(a.category)}</small>
              </span>
              {state.favorites.includes(a.id) && <Star size={14} />}
              <ArrowRight size={16} />
            </button>
          ))}
          {!ranked.length && <EmptyState>{t('noResults')}</EmptyState>}
        </div>
        <div className="command-footer">
          <span>↑ ↓</span> <span>{t('choose')}</span>
          <span>↵</span>
          <span>{t('use')}</span>
          <span className="push-right">
            {registry.length} {t('tools')}
          </span>
        </div>
      </dialog>
      {toast && (
        <div className="toast" role="status" data-tone={toast.kind} key={toast.message}>
          <span className="toast-icon">
            {toast.kind === 'success' ? (
              <Check size={17} />
            ) : toast.kind === 'error' ? (
              <CircleAlert size={17} />
            ) : (
              <Info size={17} />
            )}
          </span>
          <span>{toast.message}</span>
          <button aria-label={t('close')} onClick={() => setToast(null)}>
            <X size={14} />
          </button>
        </div>
      )}
      {storeFailed && (
        <div className="storage-warning" role="alert">
          {t('storeError')}
        </div>
      )}
      <TooltipLayer />
    </div>
  );
}
