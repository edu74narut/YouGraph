import { useCallback, useEffect, useRef, useState } from 'react';
import { directorySchema, personaSchema, identities } from '@yougraph/contracts';
import type { Persona } from '@yougraph/contracts';
import { DirectoryStatus, type DirectoryState } from './DirectoryStatus';
import { api, DirectoryRequestError } from './api';
import { regions, normalize } from './atlas';
import type { Kind } from './atlas';
import { Space } from './Space';
import { Assistant } from './Assistant';
import { Career, HR, Initials, Profile, Projects, Skills } from './Pages';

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
}: {
  enter: (input: LoginInput) => void;
  clearError: () => void;
  busy: boolean;
  error: string;
}) {
  const [role, setRole] = useState<Persona>('colaborador');
  const [traditional, setTraditional] = useState(false);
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
            if (!traditional) {
              enter({ role });
              return;
            }
            const fields = new FormData(e.currentTarget);
            enter({ email: String(fields.get('email')), password: String(fields.get('password')) });
          }}
        >
          <small>Acesso demonstrativo</small>
          <h2>Entre no universo.</h2>
          {traditional ? (
            <fieldset key="credentials">
              <legend>Entre com sua conta fictícia</legend>
              <label>
                E-mail
                <input
                  autoFocus
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  maxLength={254}
                />
              </label>
              <label>
                Senha
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={128}
                />
              </label>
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
            {busy ? 'Entrando…' : traditional ? 'Entrar' : 'Explorar universo'} <span>→</span>
          </button>
          {error && <p role="alert">{error}</p>}
          <button
            type="button"
            className="switch-login"
            disabled={busy}
            onClick={() => {
              clearError();
              setTraditional(!traditional);
            }}
          >
            {traditional
              ? 'Voltar aos acessos demonstrativos'
              : 'Sua conta não está aqui? Entre com outra conta.'}
          </button>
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
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const [directory, setDirectory] = useState<DirectoryState>({ status: 'loading' }),
    [error, setError] = useState('');
  const [[page, id], setRoute] = useState(route),
    [kind, setKind] = useState<Kind>(projectionFromRoute),
    [query, setQuery] = useState(''),
    [selected, setSelected] = useState(''),
    [hits, setHits] = useState<string[]>([]);
  const data = directory.status === 'ready' ? directory.data : null;
  const epoch = useRef(0);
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
        if (active && restored.role) setRole(personaSchema.parse(restored.role));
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
      setHits([]);
      setSelected('');
      setError('Sua sessão expirou. Escolha uma identidade para entrar novamente.');
    };
    window.addEventListener('yougraph:expired', expired);
    return () => window.removeEventListener('yougraph:expired', expired);
  }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected('');
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);
  async function enter(input: LoginInput) {
    setBusy(true);
    setError('');
    try {
      const result = await api('session', 'POST', input);
      setRole(personaSchema.parse(result.role));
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
  async function leave() {
    try {
      await api('session', 'DELETE');
    } catch {
      setError('Falha ao encerrar a sessão.');
      return;
    }
    epoch.current++;
    setRole(null);
    setDirectory({ status: 'loading' });
    setError('');
    setHits([]);
    location.hash = '';
  }
  if (loading)
    return (
      <main className="waiting" role="status">
        Abrindo YouGraph…
      </main>
    );
  if (!role)
    return <Login enter={enter} clearError={() => setError('')} busy={busy} error={error} />;
  const ownId = identities[role].personId,
    own = data?.people.find((p) => p.id === ownId);
  const area = page === 'area' ? regions.find((r) => r.id === id) : undefined;
  const isMap = !page || page === 'universo' || !!area;
  const person = data?.people.find((p) => p.id === id);
  const preview = data?.people.find((p) => p.id === selected);
  const nav = [
    ['universo', 'Universo'],
    ['projetos', 'Projetos'],
    ['competencias', 'Competências'],
    ['carreira', 'Minha carreira'],
    ...(role === 'rh' ? [['rh', 'Visão RH']] : []),
  ];
  function pick(key: string) {
    if (data?.projects.some((p) => p.id === key)) {
      location.hash = '/projetos/' + key;
      return;
    }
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
            <main className="scene" key={area?.id ?? 'home'}>
              <Space
                data={data}
                area={area?.id}
                kind={kind}
                selected={selected}
                hits={hits}
                query={query}
                onPick={pick}
                onTravel={(key) => {
                  location.hash = '/area/' + key;
                }}
              />
              <div className="scene-head">
                {area ? <a href="#/universo">← Universo</a> : <small>YouShop / Universo</small>}
                <h1>{area?.name ?? 'Universo organizacional'}</h1>
                <p>
                  {area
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
                <div className="search">
                  <label>
                    Buscar colaborador
                    <input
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
              {selected && (
                <aside className="preview">
                  <button
                    className="close"
                    aria-label="Fechar prévia"
                    onClick={() => setSelected('')}
                  >
                    ×
                  </button>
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
                      <h2>{selected}</h2>
                      <p>
                        {data.people.filter((p) => p.skills.includes(selected)).length} pessoas com
                        experiência registrada.
                      </p>
                    </>
                  )}
                </aside>
              )}
            </main>
          ) : page === 'perfil' && person ? (
            <Profile
              key={person.id}
              person={person}
              data={data}
              own={ownId === person.id}
              refresh={refresh}
            />
          ) : page === 'projetos' ? (
            <Projects key={id ?? 'index'} data={data} id={id} refresh={refresh} />
          ) : page === 'competencias' ? (
            <Skills data={data} />
          ) : page === 'carreira' ? (
            <Career person={own} refresh={refresh} />
          ) : page === 'rh' && role === 'rh' ? (
            <HR />
          ) : (
            <main className="paper">
              <h1>Página indisponível</h1>
              <a href="#/universo">Voltar ao universo</a>
            </main>
          )}
          <Assistant
            data={data}
            onLocate={(id, related) => {
              const person = data.people.find((p) => p.id === id);
              const members = new Set(
                data.memberships.filter((m) => m.projectId === id).map((m) => m.personId),
              );
              const team = data.people.filter((p) => members.has(p.id));
              const target = person ?? team.find((p) => p.departmentId === area?.id) ?? team[0];
              if (!target) return;
              const view =
                !person || related.some((k) => data.projects.some((p) => p.id === k))
                  ? 'projetos'
                  : related.length
                    ? 'competencias'
                    : 'pessoas';
              setHits([id, ...related]);
              setKind(
                view === 'projetos'
                  ? 'Projetos'
                  : view === 'competencias'
                    ? 'Competências'
                    : 'Pessoas',
              );
              location.hash = '/area/' + target.departmentId + '/' + view;
            }}
            onHighlight={(ids) => {
              setHits(ids);
              if (area && ids.some((k) => data.projects.some((p) => p.id === k)))
                setKind('Projetos');
            }}
          />
        </>
      )}
    </div>
  );
}
