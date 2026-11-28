import {
  careerResponse, goalSkills, offeredSkills, skillCatalog, skillKey,
  type AssistantResponse, type CareerResponse, type CareerUpdate, type Directory, type Person,
} from '@yougraph/contracts';
import { useEffect, useId, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { api } from './api';
import { projectEvidence } from './projectEvidence';

type Objective = { title: string; description: string; skills: string[] };
type Area = 'goal' | 'progress' | 'mentor';
const blank: Objective = { title: '', description: '', skills: [] };

function SkillPicker({ label, catalog, values, onChange, limit }: {
  label: string; catalog: string[]; values: string[]; onChange: (values: string[]) => void; limit: number;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const selected = new Set(values.map(skillKey));
  const picker = useRef<HTMLFieldSetElement>(null);
  const [departing, setDeparting] = useState<{
    name: string;
    top: number;
    left: number;
    width: number;
    height: number;
  }>();
  const term = skillKey(query);
  const candidates = term ? catalog.filter((name) => !selected.has(skillKey(name))
    && skillKey(name).includes(term)).slice(0, 8) : [];
  function add(name: string) {
    onChange([...values, name]);
    setQuery('');
    input.current?.focus();
  }
  function remove(name: string, event: MouseEvent<HTMLButtonElement>) {
    if (picker.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const bounds = event.currentTarget.getBoundingClientRect();
      const container = picker.current.getBoundingClientRect();
      setDeparting({
        name,
        top: bounds.top - container.top - picker.current.clientTop,
        left: bounds.left - container.left - picker.current.clientLeft,
        width: bounds.width,
        height: bounds.height,
      });
    }
    onChange(values.filter((value) => value !== name));
    input.current?.focus();
  }
  return (
    <fieldset ref={picker} className="career-picker">
      <legend>{label}</legend>
      {departing && (
        <span
          key={departing.name}
          aria-hidden="true"
          className="career-chip-exit"
          style={{ top: departing.top, left: departing.left, width: departing.width, height: departing.height }}
          onAnimationEnd={() => setDeparting(undefined)}
        >
          {departing.name} <span className="career-remove" />
        </span>
      )}
      {!!values.length && (
        <ul className="tags career-chips">
          {values.map((name) => (
            <li key={name}>
              <button type="button" aria-label={'Remover ' + name} onClick={(event) => remove(name, event)}>
                {name} <span className="career-remove" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="field">
        <span className="sr-only">Buscar em {label.toLocaleLowerCase('pt-BR')}</span>
        <input ref={input} type="search" value={query} placeholder="Buscar competência no catálogo"
          aria-describedby={id} onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            if (candidates.length === 1 && values.length < limit) add(candidates[0]!);
          }} />
      </label>
      <p id={id} className="field-hint" role="status">
        {values.length >= limit ? 'Limite de ' + limit + ' competências atingido.'
          : term ? candidates.length ? 'Selecione uma competência abaixo.' : 'Nenhuma competência disponível para esta busca.'
          : 'Digite um termo para buscar no catálogo.'}
      </p>
      {!!candidates.length && values.length < limit && (
        <ul className="career-picker-results">
          {candidates.map((name) => <li key={name}><button type="button" onClick={() => add(name)}>{name}</button></li>)}
        </ul>
      )}
    </fieldset>
  );
}

function Recommendations({ current, data, person, catalog, onExplore }: {
  current: NonNullable<CareerResponse['current']>;
  data: Directory; person: Person; catalog: string[];
  onExplore: (highlights: AssistantResponse['highlights']) => void;
}) {
  const inferred = goalSkills(current.title + ' ' + current.description, catalog);
  const explicit = new Set(current.skills.map(skillKey));
  const related = [...current.skills, ...inferred.filter((name) => !explicit.has(skillKey(name)))];
  const keys = new Set(related.map(skillKey));
  const registered = new Set(person.skills.map(skillKey));
  const projects = data.projects.filter((project) => project.technologies.some((name) => keys.has(skillKey(name))));
  const relatedProjects = new Set(projects.map((p) => p.id));
  const participants = new Map<string, string>();
  for (const m of data.memberships)
    if (relatedProjects.has(m.projectId) && !participants.has(m.personId)) participants.set(m.personId, m.projectId);
  const people = data.people.filter((candidate) => candidate.id !== person.id).flatMap((candidate) => {
    const experience = candidate.skills.filter((name) => keys.has(skillKey(name)));
    const mentoring = offeredSkills(candidate).filter((name) => keys.has(skillKey(name)));
    const project = projects.find((entry) => entry.id === participants.get(candidate.id));
    return experience.length || mentoring.length || project ? [{ candidate, experience, mentoring, project }] : [];
  }).sort((a, b) => Number(!!b.mentoring.length) - Number(!!a.mentoring.length)
    || b.experience.length - a.experience.length);
  const area = (id?: string | null) => data.departments.find((d) => d.id === id)?.name;
  return (
    <>
      <section aria-labelledby="career-skills">
        <h2 id="career-skills">Competências para desenvolver</h2>
        {related.length ? <ul className="career-skill-list">
          {related.map((name) => (
            <li key={name}>
              <strong>{name}</strong>
              <span>{explicit.has(skillKey(name)) ? 'Interesse de desenvolvimento' : 'Relacionada ao objetivo'}
                {registered.has(skillKey(name)) && ' · Já registrada no seu perfil'}</span>
            </li>
          ))}
        </ul> : <p className="empty-state">Ainda não há competências relacionadas. Edite o objetivo para selecionar competências do catálogo.</p>}
      </section>
      <div className="career-resources">
        <section aria-labelledby="career-people">
          <h2 id="career-people">Pessoas que podem ajudar</h2>
          {!people.length && <p className="empty-state">O diretório ainda não traz pessoas com registros relacionados.</p>}
          {people.slice(0, 4).map(({ candidate, experience, mentoring, project }) => (
            <div className="entry" key={candidate.id}>
              <a href={'#/perfil/' + candidate.id}>{candidate.name}</a>
              <p className="field-hint">{area(candidate.departmentId)}</p>
              {!!mentoring.length && <p><strong>Mentoria voluntária</strong> · {mentoring.join(', ')}</p>}
              {!!experience.length && <p>Competências registradas · {experience.join(', ')}</p>}
              {project && <p>Participação em <a href={'#/projetos/' + project.id}>{project.name}</a></p>}
              <button type="button" onClick={() => {
                const ids = data.memberships.filter((m) => m.personId === candidate.id).map((m) => m.projectId);
                const selected = [...new Set([...(project ? [project.id] : []), ...ids])].slice(0, 2);
                onExplore(selected.length ? projectEvidence(data, selected) : {
                  people: [candidate.id], projects: [], departments: [candidate.departmentId], skills: [], links: [],
                });
              }}>Explorar no grafo</button>
            </div>
          ))}
        </section>
        <section aria-labelledby="career-projects">
          <h2 id="career-projects">Projetos relacionados</h2>
          {projects.length ? <p className="field-hint">Registros para explorar exemplos de aplicação das competências.</p>
            : <p className="empty-state">O catálogo ainda não traz projetos com essas competências.</p>}
          {projects.slice(0, 4).map((project) => (
            <div className="entry" key={project.id}>
              <a href={'#/projetos/' + project.id}>{project.name}</a>
              <p className="field-hint">{[area(project.departmentId), project.status].filter(Boolean).join(' · ')}</p>
              <p>{project.technologies.filter((name) => keys.has(skillKey(name))).join(', ')}</p>
              {data.memberships.some((m) => m.projectId === project.id) && (
                <button type="button" onClick={() => onExplore(projectEvidence(data, [project.id]))}>
                  Explorar no grafo
                </button>
              )}
            </div>
          ))}
        </section>
      </div>
    </>
  );
}

export function Career({ person, data, persistent, refresh, onExplore, onAssistant }: {
  person: Person; data: Directory; persistent: boolean; refresh: () => Promise<void>;
  onExplore: (highlights: AssistantResponse['highlights']) => void;
  onAssistant: (source: HTMLButtonElement) => void;
}) {
  const [plan, setPlan] = useState<CareerResponse>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [draft, setDraft] = useState<Objective>();
  const [mentorDraft, setMentorDraft] = useState(() => offeredSkills(person));
  const [busy, setBusy] = useState<Area>();
  const pending = useRef(false);
  const [notice, setNotice] = useState<{ area: Area; text: string; error?: boolean }>();
  const titleInput = useRef<HTMLInputElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const [attempt, retry] = useState(0);
  const catalog = skillCatalog(data);
  const current = plan?.current;
  const completed = current?.completed.length ?? 0;
  const total = current?.steps.length ?? 0;
  const percent = total ? Math.round(completed / total * 100) : 0;

  useEffect(() => {
    const controller = new AbortController();
    api('career', 'GET', undefined, controller.signal).then((body) => {
      if (!controller.signal.aborted) setPlan(careerResponse.parse(body));
    }).catch(() => { if (!controller.signal.aborted) setLoadFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  async function update(area: Area, work: () => Promise<void>, text: string, after?: () => void) {
    if (pending.current) return;
    pending.current = true;
    setBusy(area);
    setNotice(undefined);
    try {
      await work();
      setNotice({ area, text });
      after?.();
    } catch (error) {
      setNotice({ area, text: error instanceof Error ? error.message : 'Não foi possível salvar. Tente novamente.', error: true });
    } finally { pending.current = false; setBusy(undefined); }
  }

  async function patch(change: CareerUpdate) {
    setPlan(careerResponse.parse(await api('career', 'PATCH', change)));
  }

  function feedback(area: Area) {
    return notice?.area === area && (
      <p role={notice.error ? 'alert' : 'status'} className={'form-feedback ' + (notice.error ? 'error' : 'success')}>{notice.text}</p>
    );
  }

  function startEditing() {
    setDraft(current ? { title: current.title, description: current.description, skills: current.skills } : blank);
    requestAnimationFrame(() => titleInput.current?.focus());
  }

  function finishEditing() {
    setDraft(undefined);
    requestAnimationFrame(() => editButton.current?.focus());
  }

  function saveGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    void update('goal', async () => {
      await patch({ action: 'goal', revisionId: current?.id ?? null, ...draft });
      await refresh();
    }, 'Objetivo salvo.', finishEditing);
  }

  return (
    <article className="paper career">
      <h1>Minha carreira</h1>
      {loadFailed ? <div className="career-load" role="alert">
        <p>Não foi possível carregar sua trilha.</p>
        <button type="button" onClick={() => { setLoadFailed(false); retry(attempt + 1); }}>Tentar novamente</button>
      </div> : !plan ? <p role="status">Carregando sua trilha…</p> : (
        <>
          <section className="career-objective" aria-labelledby="career-goal">
            <div className="section-heading">
              <h2 id="career-goal">Objetivo profissional</h2>
              {!draft && <button ref={editButton} type="button" disabled={!!busy} onClick={startEditing}>
                {current ? 'Editar objetivo' : 'Definir objetivo'}
              </button>}
            </div>
            {draft ? <form onSubmit={saveGoal}>
              <fieldset className="career-edit" disabled={!!busy}>
                <label className="field"><span>Título</span>
                  <input ref={titleInput} value={draft.title} required maxLength={200}
                    onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
                </label>
                <label className="field"><span>Descrição</span>
                  <textarea value={draft.description} maxLength={800} rows={3}
                    onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
                </label>
                <SkillPicker label="Competências que quero desenvolver" catalog={catalog} values={draft.skills}
                  onChange={(skills) => setDraft({ ...draft, skills })} limit={8} />
                {current && <p className="field-hint">Ao alterar o objetivo, a trilha anterior e seu progresso ficam no histórico.</p>}
                <div className="career-actions">
                  <button type="button" onClick={finishEditing}>Cancelar</button>
                  <button className="primary">{busy === 'goal' ? 'Salvando…' : 'Salvar objetivo'}</button>
                </div>
              </fieldset>
            </form> : current ? (
              <>
                <h3>{current.title}</h3>
                {current.description && <p className="career-description">{current.description}</p>}
                <div className="career-actions">
                  <button type="button" onClick={(event) => onAssistant(event.currentTarget)}>
                    Explorar meu desenvolvimento com IA
                  </button>
                </div>
                <p className="field-hint">O conteúdo do seu plano fica no YouGraph.</p>
                {persistent && <div className="career-visibility">
                  <p className="field-hint">{plan.shared && person.isShared !== false
                    ? 'Título compartilhado no perfil. A trilha e o progresso são privados.'
                    : 'Objetivo privado. A trilha e o progresso só estão disponíveis para você.'}</p>
                  {(person.isShared !== false || plan.shared) && <button type="button" disabled={!!busy} onClick={() =>
                    void update('goal', async () => {
                      await patch({ action: 'visibility', revisionId: current.id, shared: !plan.shared });
                      await refresh();
                    }, plan.shared ? 'Título mantido em privado.' : 'Título compartilhado no perfil.')
                  }>{plan.shared ? 'Tornar objetivo privado' : 'Compartilhar título no perfil'}</button>}
                </div>}
              </>
            ) : <p className="empty-state">O que você quer aprender ou praticar a seguir? Defina um objetivo para montar sua trilha.</p>}
            {feedback('goal')}
          </section>
          <section aria-labelledby="career-trail">
            <h2 id="career-trail">Trilha de desenvolvimento</h2>
            {current ? <>
              <div className="career-progress">
                <label htmlFor="career-progress">{completed} de {total} etapas concluídas</label><strong>{percent}%</strong>
                <div className="career-progress-track">
                  <progress id="career-progress" value={completed} max={total} />
                  <span aria-hidden="true" style={{ transform: `scaleX(${total ? completed / total : 0})` }} />
                </div>
              </div>
              <ol className="career-trail">
                {current.steps.map((step) => {
                  const checked = current.completed.includes(step.id);
                  return <li key={step.id}>
                    <label className="career-step">
                      <input type="checkbox" checked={checked} aria-disabled={!!busy}
                        onChange={(event) => void update('progress', () =>
                          patch({ action: 'progress', revisionId: current.id, stepId: step.id, completed: event.target.checked }),
                        'Progresso salvo.')} />
                      <span className="career-node" aria-hidden="true" />
                      <span><strong>{step.title}</strong><span>{step.description}</span></span>
                      <span className="career-step-state" aria-hidden="true">{checked ? 'Concluída' : 'Pendente'}</span>
                    </label>
                  </li>;
                })}
              </ol>
              {busy === 'progress' && <p role="status" className="field-hint">Salvando progresso…</p>}
            </> : <p className="empty-state">Sua trilha aparece depois que você define um objetivo.</p>}
            {feedback('progress')}
            {!!plan.history.length && <details className="career-history">
              <summary>Histórico de objetivos ({plan.history.length})</summary>
              {plan.history.map((revision) => (
                <div className="entry" key={revision.id}>
                  <strong>{revision.title}</strong>
                  {revision.description && <p className="career-description">{revision.description}</p>}
                  <p className="field-hint">{revision.completed.length} de {revision.steps.length} etapas concluídas</p>
                  <ul>{revision.steps.map((step) => <li key={step.id}>{step.title} · {revision.completed.includes(step.id) ? 'Concluída' : 'Pendente'}</li>)}</ul>
                </div>
              ))}
            </details>}
          </section>
          {current && <Recommendations current={current} data={data} person={person} catalog={catalog} onExplore={onExplore} />}
        </>
      )}
      <section aria-labelledby="career-mentoring">
        <h2 id="career-mentoring">Mentoria voluntária</h2>
        {persistent ? <>
          <p>{person.mentor ? 'Disponibilidade ativa' : 'Disponibilidade desativada'}</p>
          <p className="field-hint">{person.isShared === false
            ? 'Com o perfil privado, só você vê sua oferta.'
            : 'Colegas que podem ver seu perfil encontram as competências que você oferece.'}</p>
          <form onSubmit={(event) => {
            event.preventDefault();
            void update('mentor', async () => {
              await api('me', 'PATCH', { mentorSkills: mentorDraft });
              await refresh();
            }, mentorDraft.length ? 'Disponibilidade de mentoria atualizada.' : 'Disponibilidade de mentoria removida.');
          }}>
            <fieldset className="career-edit" disabled={!!busy}>
              <SkillPicker label="Competências que posso orientar" catalog={catalog} values={mentorDraft} onChange={setMentorDraft} limit={20} />
              <p className="field-hint">Remova todas as competências e salve para desativar a oferta.</p>
              <button className="primary">{busy === 'mentor' ? 'Salvando…' : 'Salvar disponibilidade'}</button>
            </fieldset>
            {feedback('mentor')}
          </form>
        </> : <p className="empty-state">Entre com uma conta cadastrada para publicar uma oferta de mentoria.</p>}
      </section>
    </article>
  );
}
