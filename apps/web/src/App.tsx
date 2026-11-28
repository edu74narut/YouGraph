import type { AssistantResponse } from '@yougraph/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { careerQuestion, directorySchema, personaSchema, identities } from '@yougraph/contracts';
import type { Persona } from '@yougraph/contracts';
import { DirectoryStatus, type DirectoryState } from './DirectoryStatus';
import { api, DirectoryRequestError } from './api';
import { regions, normalize } from './atlas';
import type { Kind } from './atlas';
import { Space } from './Space';
import { Assistant, type AssistantDraft } from './Assistant';
import { HR, Initials, Profile, Projects, Skills } from './Pages';
import { Career } from './Career';
import { SelectField } from './FormControls';

function Brand() {
  return (
    <span className="brand">
      <svg aria-hidden="true" viewBox="0 0 36 36">
        <path d="M5 24 14 8l16 7-9 14z M14 8l7 21M5 24l25-9" />
        {[
          [5, 24],
          [14, 8],
          [30, 15],
          [21, 29],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="3" />
        ))}
      </svg>
      You<span>Graph</span>
    </span>
  );
}
type LoginInput = { role: Persona } | { email: string; password: string };
export function Login({
  enter,
  clearError,
  busy,
  error,
  register,
}: {
  enter: (input: LoginInput) => void;
  clearError: () => void;
  busy: boolean;
  error: string;
  register: (input: { name: string; email: string; password: string; confirmPassword: string; departmentId: string; role: string }) => void;
}) {
  const [role, setRole] = useState<Persona>('colaborador');
  const [mode, setMode] = useState<'demo' | 'traditional' | 'register'>('demo');
  return (
    <main className="login">
      <div className="login-art">
        <Space />
        <div className="signature">
          <Brand />
        </div>
        <div className="login-title">
          <h1>
            Conheça as pessoas
            <br />
            por trás da <em>empresa.</em>
          </h1>
          <p>Explore os conhecimentos, projetos e conexões da organização.</p>
        </div>
      </div>
      <div className="access">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (mode === 'demo') {
              enter({ role });
              return;
            }
            const fields = new FormData(e.currentTarget);
            if (mode === 'register') {
              register({ name: String(fields.get('name')), email: String(fields.get('email')), password: String(fields.get('password')), confirmPassword: String(fields.get('confirmPassword')), departmentId: String(fields.get('departmentId')), role: String(fields.get('jobTitle')) });
              return;
            }
            enter({ email: String(fields.get('email')), password: String(fields.get('password')) });
          }}
        >
          <small>{mode === 'register' ? 'Nova conta' : 'Acesso demonstrativo'}</small>
          <h2>{mode === 'register' ? 'Crie seu perfil.' : 'Entre no universo.'}</h2>
          {mode !== 'demo' ? (
            <fieldset key="credentials">
              <legend>{mode === 'register' ? 'Seus dados profissionais' : 'Entre com sua conta'}</legend>
              {mode === 'register' && <>
                <label className="field"><span>Nome completo</span><input autoFocus name="name" autoComplete="name" required minLength={2} maxLength={100} /></label>
                <div className="form-row">
                  <SelectField id="departmentId" label="Departamento" required>
                    <option value="tech">Tecnologia</option><option value="prod">Produto</option><option value="rh">Recursos Humanos</option><option value="ops">Operações</option><option value="mkt">Marketing</option>
                  </SelectField>
                  <label className="field"><span>Cargo</span><input name="jobTitle" required minLength={2} maxLength={100} /></label>
                </div>
                <p className="field-hint">Seu perfil começa privado. Você pode compartilhá-lo depois, nas configurações do perfil.</p>
              </>}
                <label className="field">
                <span>E-mail</span>
                <input
                  autoFocus={mode === 'traditional'}
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  maxLength={254}
                />
              </label>
              <label className="field">
                <span>Senha</span>
                <input
                  name="password"
                  type="password"
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  required
                  minLength={mode === 'register' ? 10 : undefined}
                  maxLength={128}
                />
              </label>
              {mode === 'register' && <label className="field"><span>Confirmar senha</span><input name="confirmPassword" type="password" autoComplete="new-password" required minLength={10} maxLength={128} /></label>}
            </fieldset>
          ) : (
            <>
              <p>
                Escolha uma identidade fictícia. Suas edições ficam disponíveis durante esta sessão.
              </p>
              <fieldset>
                <legend>Entrar como</legend>
                {(['colaborador', 'lideranca', 'rh'] as const).map((r) => (
                  <label className={'identity ' + (r === role ? 'chosen' : '')} key={r}>
                    <input
                      type="radio"
                      name="role"
                      value={r}
                      checked={r === role}
                      onChange={() => setRole(r)}
                    />
                    <Initials name={identities[r].name} />
                    <span>
                      <b>{identities[r].title}</b>
                      <span>{identities[r].name + ' · ' + identities[r].area}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            </>
          )}
          <button className="primary launch" disabled={busy}>
            {busy ? 'Aguarde…' : mode === 'register' ? 'Criar conta' : mode === 'traditional' ? 'Entrar' : 'Explorar universo'} <span>→</span>
          </button>
          {error && <p className="form-feedback error" role="alert">{error}</p>}
          <button
            type="button"
            className="switch-login"
            disabled={busy}
            onClick={() => {
              clearError();
              setMode(mode === 'demo' ? 'traditional' : 'demo');
            }}
          >
            {mode !== 'demo'
              ? 'Voltar aos acessos demonstrativos'
              : 'Sua conta não está aqui? Entre com outra conta.'}
          </button>
          {mode === 'traditional' && <button type="button" className="switch-login" disabled={busy} onClick={() => { clearError(); setMode('register'); }}>Ainda não tem conta? Criar perfil</button>}
          {mode === 'register' && <button type="button" className="switch-login" disabled={busy} onClick={() => { clearError(); setMode('traditional'); }}>Já tenho uma conta</button>}
        </form>
      </div>
    </main>
  );
}

const route = () => location.hash.slice(2).split('/');
function projectionFromRoute(): Kind {
  const view = route()[2];
  return view === 'projetos' ? 'Projetos' : view === 'competencias' ? 'Competências' : 'Pessoas';
}
export function App() {
  const [role, setRole] = useState<Persona | null>(null),
    [accountPersonId, setAccountPersonId] = useState<string | null>(null),
    [persistentAccount, setPersistentAccount] = useState(false),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const [assistantDraft, setAssistantDraft] = useState<AssistantDraft>();
  const [evidence, setEvidence] = useState<AssistantResponse['highlights']>();
  const [directory, setDirectory] = useState<DirectoryState>({ status: 'loading' }),
    [error, setError] = useState('');
  const [[page, id], setRoute] = useState(route),
    [kind, setKind] = useState<Kind>(projectionFromRoute),
    [query, setQuery] = useState(''),
    [selected, setSelected] = useState(''),
    [previewId, setPreviewId] = useState(''),
    [hits, setHits] = useState<string[]>([]);
  const data = directory.status === 'ready' ? directory.data : null;
  const epoch = useRef(0);
  const searchInput = useRef<HTMLInputElement>(null);
  const previewClose = useRef<HTMLButtonElement>(null);
  const fromSearch = useRef(false);
  const previewPanel = useRef<HTMLElement>(null);
  const previewSource = useRef<HTMLElement | null>(null);
  const sceneTitle = useRef<HTMLHeadingElement>(null);
  const sceneId = page === 'evidencias' ? page : page === 'area' ? id : 'universo';
  const previousScene = useRef(sceneId);
  useEffect(() => {
    if (previousScene.current !== sceneId) sceneTitle.current?.focus({ preventScroll: true });
    previousScene.current = sceneId;
  }, [sceneId]);

  const closePreview = useCallback(() => {
    setSelected('');
    if (fromSearch.current) {
      fromSearch.current = false;
      searchInput.current?.focus();
    } else if (previewPanel.current?.contains(document.activeElement)) {
      previewSource.current?.focus({ preventScroll: true });
    }
  }, []);

  useEffect(() => {
    if (selected && fromSearch.current) previewClose.current?.focus();
  }, [selected]);
  const refresh = useCallback(async () => {
    const current = ++epoch.current;
    setDirectory((previous) => (previous.status === 'ready' ? previous : { status: 'loading' }));
    try {
      const rows = directorySchema.parse(await api('directory'));
      if (current === epoch.current) setDirectory({ status: 'ready', data: rows });
    } catch (cause) {
      if (current !== epoch.current) return;
      const message =
        cause instanceof DirectoryRequestError
          ? cause.message
          : 'Verifique a conexão com a API e tente novamente.';
      setDirectory({ status: 'error', message });
      throw cause;
    }
  }, []);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const restored = await api('session');
        if (active && restored.role) { setRole(personaSchema.parse(restored.role)); setAccountPersonId(restored.personId ?? null); setPersistentAccount(restored.persistent === true); }
      } catch {
        if (active)
          setError(
            'A API não respondeu. Quando estiver disponível, escolha uma conta para entrar.',
          );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (role) {
      setError('');
      refresh().catch(() => {});
    }
  }, [role, refresh]);
  useEffect(() => {
    function change() {
      fromSearch.current = false;
      setRoute(route());
      setSelected('');
      setKind(projectionFromRoute());
      setQuery('');
    }
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  useEffect(() => {
    const expired = () => {
      epoch.current++;
      setDirectory({ status: 'loading' });
      setRole(null);
      setAccountPersonId(null);
      setPersistentAccount(false);
      setHits([]);
      setEvidence(undefined);
      setAssistantDraft(undefined);
      setSelected('');
      setError('Sua sessão expirou. Escolha uma identidade para entrar novamente.');
    };
    window.addEventListener('yougraph:expired', expired);
    return () => window.removeEventListener('yougraph:expired', expired);
  }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) closePreview();
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [closePreview]);
  async function enter(input: LoginInput) {
    setBusy(true);
    setError('');
    try {
      const result = await api('session', 'POST', input);
      setRole(personaSchema.parse(result.role));
      setAccountPersonId(result.personId ?? null);
      setPersistentAccount(result.persistent === true);
      location.hash = '/universo';
    } catch (cause) {
      setError(
        cause instanceof DirectoryRequestError
          ? cause.message
          : 'Falha ao entrar. Verifique se a API está disponível e tente novamente.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function register(input: { name: string; email: string; password: string; confirmPassword: string; departmentId: string; role: string }) {
    setBusy(true); setError('');
    try {
      const result = await api('register', 'POST', input);
      setRole(personaSchema.parse(result.role));
      setAccountPersonId(result.personId);
      setPersistentAccount(true);
      location.hash = '/universo';
    } catch (cause) {
      setError(cause instanceof DirectoryRequestError ? cause.message : 'Falha ao criar a conta. Verifique a conexão com a API.');
    } finally { setBusy(false); }
  }
  async function leave() {
    try {
      await api('session', 'DELETE');
    } catch {
      setError('Falha ao encerrar a sessão.');
      return;
    }
    epoch.current++;
    setRole(null);
    setAccountPersonId(null);
    setPersistentAccount(false);
    setDirectory({ status: 'loading' });
    setError('');
    setHits([]);
    setEvidence(undefined);
    setAssistantDraft(undefined);
    location.hash = '';
  }
  if (loading)
    return (
      <main className="waiting" role="status">
        Abrindo YouGraph…
      </main>
    );
  if (!role)
    return <Login enter={enter} register={register} clearError={() => setError('')} busy={busy} error={error} />;
  const ownId = accountPersonId ?? identities[role].personId,
    own = data?.people.find((p) => p.id === ownId);
  const area = page === 'area' ? regions.find((r) => r.id === id) : undefined;
  const evidenceView = page === 'evidencias' && evidence;
  const isMap = !page || page === 'universo' || !!area || !!evidenceView;
  function exploreEvidence(group: AssistantResponse['highlights']) {
    if (!group.people.length && !group.projects.length && !group.skills.length) {
      if (group.departments[0]) location.hash = '/area/' + group.departments[0];
      return;
    }
    setEvidence(group);
    setHits([...group.people, ...group.projects, ...group.skills]);
    setSelected('');
    location.hash = '/evidencias';
  }

  function restoreUniverse() {
    setEvidence(undefined);
    setHits([]);
    setSelected('');
    location.hash = '/universo';
  }
  const person = data?.people.find((p) => p.id === id);
  const preview = data?.people.find((p) => p.id === previewId);
  const nav = [
    ['universo', 'Universo'],
    ['projetos', 'Projetos'],
    ['competencias', 'Competências'],
    ['carreira', 'Minha carreira'],
    ...(role === 'rh' ? [['rh', 'Visão RH']] : []),
  ];
  function pick(key: string) {
    fromSearch.current = false;
    if (data?.projects.some((p) => p.id === key)) {
      location.hash = '/projetos/' + key;
      return;
    }
    previewSource.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPreviewId(key);
    setSelected(key);
  }
  return (
    <div className="app">
      <header className="top">
        <a href="#/universo" aria-label="YouGraph, início">
          <Brand />
        </a>
        <nav aria-label="Navegação principal">
          {nav.map(([key, title]) => (
            <a
              href={'#/' + key}
              key={key}
              aria-current={(isMap ? 'universo' : page) === key ? 'page' : undefined}
            >
              {title}
            </a>
          ))}
        </nav>
        <a className="account" aria-label="Meu perfil" href={'#/perfil/' + ownId}>
          <Initials name={own?.name ?? 'Minha conta'} />
        </a>
        <button className="plain" onClick={leave}>
          Sair
        </button>
      </header>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {!data || !own ? (
        <DirectoryStatus
          state={directory}
          retry={() => {
            void refresh().catch(() => {});
          }}
        />
      ) : (
        <>
          {isMap ? (
            <main className="scene">
              <Space
                data={data}
                area={evidenceView ? 'evidence' : area?.id}
                evidence={evidenceView || undefined}
                kind={kind}
                selected={selected}
                hits={hits}
                query={query}
                onPick={pick}
                onTravel={(key) => {
                  location.hash = '/area/' + key;
                }}
              />
              <div className="scene-head" key={sceneId}>
                {evidenceView ? (
                  <button onClick={restoreUniverse}>Restaurar universo</button>
                ) : area ? (
                  <a href="#/universo">← Universo</a>
                ) : (
                  <small>YouShop / Universo</small>
                )}
                <h1 ref={sceneTitle} tabIndex={-1}>
                  {evidenceView ? 'Grafo de evidências' : (area?.name ?? 'Universo organizacional')}
                </h1>
                <p>
                  {evidenceView
                    ? 'Relações e registros da consulta selecionada.'
                    : area
                      ? 'Explore as relações entre pessoas e conhecimentos.'
                      : 'Escolha uma constelação para explorar suas conexões.'}
                </p>
                {area && (
                  <div className="filters">
                    {(['Pessoas', 'Projetos', 'Competências'] as const).map((k) => (
                      <button
                        key={k}
                        aria-pressed={kind === k}
                        onClick={() => {
                          setKind(k);
                          setSelected('');
                        }}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {area && (
                <div className="search" onKeyDown={(event) => {
                  if (event.key === 'Escape' && query) {
                    event.stopPropagation();
                    event.preventDefault();
                    setQuery('');
                    searchInput.current?.focus();
                  }
                }}>
                  <label>
                    Buscar colaborador
                    <input
                      ref={searchInput}
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Nome da pessoa"
                    />
                  </label>
                  {query && (
                    <div className="matches">
                      {data.people
                        .filter(
                          (p) =>
                            p.departmentId === area.id &&
                            normalize(p.name).includes(normalize(query)),
                        )
                        .map((p) => (
                          <button
                            key={p.id}
                            onClick={() => {
                              fromSearch.current = true;
                              if (p.id === selected) previewClose.current?.focus();
                              setPreviewId(p.id);
                              setSelected(p.id);
                              setQuery('');
                            }}
                          >
                            {p.name}
                          </button>
                        ))}
                      {!data.people.some(
                        (p) =>
                          p.departmentId === area.id &&
                          normalize(p.name).includes(normalize(query)),
                      ) && <p>Nenhum resultado.</p>}
                    </div>
                  )}
                </div>
              )}
              {previewId && (
                <aside ref={previewPanel} className="preview" hidden={!selected} inert={!selected}>
                  <button
                    ref={previewClose}
                    className="close"
                    aria-label="Fechar prévia"
                    onClick={closePreview}
                  >
                    ×
                  </button>
                  <div className="preview-content" key={previewId}>
                    <small>{preview ? 'Perfil rápido' : 'Competência registrada'}</small>
                    {preview ? (
                      <>
                        <Initials name={preview.name} />
                        <h2>{preview.name}</h2>
                        <p>{preview.role}</p>
                        <p>{preview.bio}</p>
                        <div className="tags">
                          {preview.skills.map((s) => (
                            <span key={s}>{s}</span>
                          ))}
                        </div>
                        <h3>Projetos recentes</h3>
                        {data.memberships
                          .filter((m) => m.personId === preview.id)
                          .slice(0, 3)
                          .map((m) => (
                            <a
                              className="evidence"
                              href={'#/projetos/' + m.projectId}
                              key={m.projectId}
                            >
                              {data.projects.find((p) => p.id === m.projectId)?.name}
                            </a>
                          ))}
                        <a className="primary launch" href={'#/perfil/' + preview.id}>
                          Abrir perfil completo →
                        </a>
                      </>
                    ) : (
                      <>
                        <h2>{previewId}</h2>
                        <p>
                          {data.people.filter((p) => p.skills.includes(previewId)).length} pessoas com
                          experiência registrada.
                        </p>
                      </>
                    )}
                  </div>
                </aside>
              )}
            </main>
          ) : page === 'perfil' && person ? (
            <Profile
              key={person.id}
              person={person}
              data={data}
              own={ownId === person.id}
              persistent={persistentAccount}
              refresh={refresh}
            />
          ) : page === 'projetos' ? (
            <Projects key={id ?? 'index'} data={data} id={id} refresh={refresh} onExplore={exploreEvidence} />
          ) : page === 'competencias' ? (
            <Skills data={data} />
          ) : page === 'carreira' ? (
            <Career key={own.id} person={own} data={data} persistent={persistentAccount} refresh={refresh}
              onExplore={exploreEvidence}
              onAssistant={(source) => setAssistantDraft({ source, question: careerQuestion })} />
          ) : page === 'rh' && role === 'rh' ? (
            <HR />
          ) : (
            <main className="paper">
              <h1>Página indisponível</h1>
              <a href="#/universo">Voltar ao universo</a>
            </main>
          )}
          <Assistant
            draft={assistantDraft}
            personNames={new Map(data.people.map((p) => [p.id, p.name]))}
            context={{
              departmentId: area?.id,
              personId: (selected ? preview?.id : undefined) ?? (page === 'perfil' ? person?.id : undefined),
              projectId:
                page === 'projetos' && data.projects.some((p) => p.id === id) ? id : undefined,
              filter: kind,
            }}
            onExplore={(result) => exploreEvidence(result.highlights)}
            onRestore={restoreUniverse}
          />
        </>
      )}
    </div>
  );
}
