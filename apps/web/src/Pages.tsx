import { useEffect, useState } from 'react';
import type { Directory, Person } from '@yougraph/contracts';
import { api } from './api';
import { normalize } from './atlas';

export function Initials({ name }: { name: string }) {
  return (
    <span className="initials" aria-hidden="true">
      {name
        .split(' ')
        .map((s) => s[0])
        .join('')}
    </span>
  );
}
export function Profile({
  person,
  data,
  own,
  refresh,
}: {
  person: Person;
  data: Directory;
  own: boolean;
  refresh: () => Promise<void>;
}) {
  const [editing, setEdit] = useState(false),
    [error, setError] = useState('');
  const [section, setSection] = useState('Visão geral');
  const records = data.memberships.filter((m) => m.personId === person.id);
  const team = new Set(
    data.memberships
      .filter((m) => records.some((r) => r.projectId === m.projectId))
      .map((m) => m.personId),
  );
  return (
    <article className="paper">
      <a href={'#/area/' + person.departmentId}>← Voltar ao departamento</a>
      <header className="profile-head">
        <Initials name={person.name} />
        <div>
          <small>Perfil profissional</small>
          <h1>{person.name}</h1>
          <p>
            {person.role} · {data.departments.find((d) => d.id === person.departmentId)?.name}
          </p>
        </div>
      </header>
      <nav aria-label="Seções do perfil" className="profile-nav">
        {['Visão geral', 'Projetos', 'Trajetória', 'Conexões'].map((item) => (
          <button key={item} aria-pressed={section === item} onClick={() => setSection(item)}>
            {item}
          </button>
        ))}
      </nav>
      <section hidden={section !== 'Visão geral'}>
        <h2>Sobre</h2>
        <p>{person.bio}</p>
        {own && <button onClick={() => setEdit(!editing)}>Editar apresentação</button>}
        {editing && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const bio = new FormData(e.currentTarget).get('bio');
              try {
                await api('me', 'PATCH', { bio });
                await refresh();
                setEdit(false);
              } catch {
                setError('Falha ao salvar a apresentação.');
              }
            }}
          >
            <label>
              Apresentação
              <textarea name="bio" maxLength={800} required defaultValue={person.bio} />
            </label>
            <button>Salvar</button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
      <section hidden={section !== 'Visão geral'}>
        <h2>Competências</h2>
        <div className="tags">
          {person.skills.map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
        <p>{person.softSkill}</p>
      </section>
      <section hidden={section !== 'Projetos'}>
        <h2>Projetos e contribuições</h2>
        {records.map((m) => (
          <div className="entry" key={m.projectId}>
            <a href={'#/projetos/' + m.projectId}>
              {data.projects.find((p) => p.id === m.projectId)?.name}
            </a>
            <p>{m.contribution}</p>
          </div>
        ))}
      </section>
      <section hidden={section !== 'Trajetória'}>
        <h2>Trajetória</h2>
        {person.trajectory.map((t) => (
          <p key={t}>{t}</p>
        ))}
        <h3>Certificação</h3>
        <p>{person.certificate}</p>
      </section>
      <section hidden={section !== 'Visão geral'}>
        <h2>Objetivo compartilhado</h2>
        <p>{person.goal}</p>
        {person.mentor && <p>Disponível para mentoria em {person.skills[0]}.</p>}
      </section>
      <section hidden={section !== 'Conexões'}>
        <h2>Conexões por projeto</h2>
        <div className="tags">
          {data.people
            .filter((p) => p.id !== person.id && team.has(p.id))
            .map((p) => (
              <a key={p.id} href={'#/perfil/' + p.id}>
                {p.name}
              </a>
            ))}
        </div>
      </section>
    </article>
  );
}
export function Projects({
  data,
  id,
  refresh,
}: {
  data: Directory;
  id?: string;
  refresh: () => Promise<void>;
}) {
  const [query, setQuery] = useState(''),
    [message, setMessage] = useState('');
  const project = data.projects.find((p) => p.id === id);
  const list = data.projects.filter((p) => normalize(p.name).includes(normalize(query)));
  return (
    <article className="paper">
      <small>Catálogo organizacional</small>
      <h1>{project?.name ?? 'Projetos'}</h1>
      {project ? (
        <>
          <a href="#/projetos">← Todos os projetos</a>
          <p>{project.description}</p>
          <p>
            {project.status} · {project.period}
          </p>
          <div className="tags">
            {project.technologies.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          <h2>Participantes e contribuições</h2>
          {data.memberships
            .filter((m) => m.projectId === project.id)
            .map((m) => (
              <div className="entry" key={m.personId}>
                <a href={'#/perfil/' + m.personId}>
                  {data.people.find((p) => p.id === m.personId)?.name}
                </a>
                <p>{m.contribution}</p>
              </div>
            ))}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              try {
                await api('contributions', 'POST', {
                  projectId: id,
                  contribution: new FormData(form).get('text'),
                });
                await refresh();
                form.reset();
                setMessage('Contribuição registrada nesta sessão.');
              } catch {
                setMessage('Falha ao registrar contribuição.');
              }
            }}
          >
            <label>
              Minha contribuição
              <textarea name="text" minLength={3} maxLength={600} required />
            </label>
            <button className="primary">Registrar contribuição</button>
            <p role="status">{message}</p>
          </form>
        </>
      ) : (
        <>
          <label>
            Buscar projeto
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          {list.map((p) => (
            <a className="catalog-row" key={p.id} href={'#/projetos/' + p.id}>
              <b>{p.name}</b>
              <span>{p.status} ↗</span>
            </a>
          ))}
          {!list.length && <p>Nenhum projeto encontrado.</p>}
        </>
      )}
    </article>
  );
}
export function Skills({ data }: { data: Directory }) {
  const [selected, setSelected] = useState(''),
    [q, setQ] = useState('');
  const skills = [...new Set(data.people.flatMap((p) => p.skills))].sort((a, b) =>
    a.localeCompare(b, 'pt'),
  );
  const filtered = skills.filter((s) => normalize(s).includes(normalize(q)));
  return (
    <article className="paper">
      <small>Conhecimento da organização</small>
      <h1>Competências</h1>
      <label>
        Encontrar competência
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <div className="tags">
        {filtered.map((s) => (
          <button aria-pressed={s === selected} key={s} onClick={() => setSelected(s)}>
            {s}
          </button>
        ))}
      </div>
      {!filtered.length && <p>Nenhuma competência encontrada.</p>}
      {selected && (
        <section>
          <h2>Experiência em {selected}</h2>
          {data.people
            .filter((p) => p.skills.includes(selected))
            .map((p) => (
              <a className="catalog-row" key={p.id} href={'#/perfil/' + p.id}>
                {p.name}
                <span>Ver perfil ↗</span>
              </a>
            ))}
        </section>
      )}
    </article>
  );
}
export function Career({ person, refresh }: { person: Person; refresh: () => Promise<void> }) {
  const [progress, setProgress] = useState<number | null>(null),
    [message, setMessage] = useState('');
  useEffect(() => {
    api('progress')
      .then((r) => setProgress(r.progress))
      .catch(() => setMessage('Falha ao consultar progresso.'));
  }, []);
  return (
    <article className="paper">
      <small>Desenvolvimento profissional</small>
      <h1>Minha carreira</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api('me', 'PATCH', { goal: new FormData(e.currentTarget).get('goal') });
            await refresh();
            setMessage('Objetivo atualizado.');
          } catch {
            setMessage('Falha ao salvar.');
          }
        }}
      >
        <label>
          Objetivo compartilhado
          <input name="goal" required maxLength={200} defaultValue={person.goal} />
        </label>
        <button>Salvar objetivo</button>
      </form>
      <h2>Trilha de desenvolvimento</h2>
      <ol className="tree">
        {[
          'Explorar ' + person.skills[0],
          'Praticar ' + person.skills[1],
          'Compartilhar aprendizados',
        ].map((s, i) => (
          <li key={s}>
            <button
              disabled={progress === null}
              aria-pressed={progress !== null && progress > i}
              onClick={async () => {
                const next = progress === i + 1 ? i : i + 1;
                try {
                  await api('me', 'PATCH', { progress: next });
                  setProgress(next);
                  setMessage(next + ' de 3 etapas concluídas.');
                } catch {
                  setMessage('Falha ao salvar progresso.');
                }
              }}
            >
              {s}
            </button>
          </li>
        ))}
      </ol>
      <p role="status">{message}</p>
    </article>
  );
}
export function HR() {
  const [rows, setRows] = useState<{ name: string; people: number; mentors: number }[]>([]),
    [error, setError] = useState('');
  useEffect(() => {
    api('rh')
      .then(setRows)
      .catch(() => setError('Falha ao consultar a visão de RH.'));
  }, []);
  return (
    <article className="paper">
      <small>Recursos Humanos</small>
      <h1>Conhecimento por área</h1>
      <p>Distribuição de pessoas e ofertas voluntárias de mentoria.</p>
      {error ? (
        <p role="alert">{error}</p>
      ) : !rows.length ? (
        <p role="status">Carregando áreas…</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Departamento</th>
              <th>Pessoas</th>
              <th>Mentores</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                <td>{r.people}</td>
                <td>{r.mentors}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </article>
  );
}
