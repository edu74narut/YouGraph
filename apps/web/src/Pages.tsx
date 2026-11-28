import { useEffect, useRef, useState } from 'react';
import type { AssistantResponse, Directory, Person } from '@yougraph/contracts';
import { api } from './api';
import { normalize } from './atlas';
import { SelectField, ShareSwitch } from './FormControls';
import { initials } from './graphLabels';
import { projectEvidence } from './projectEvidence';

export function Initials({ name }: { name: string }) {
  return (
    <span className="initials" aria-hidden="true">
      {initials(name)}
    </span>
  );
}
export function Profile({
  person,
  data,
  own,
  persistent,
  refresh,
}: {
  person: Person;
  data: Directory;
  own: boolean;
  persistent: boolean;
  refresh: () => Promise<void>;
}) {
  const [editing, setEdit] = useState(false),
    [editingSkills, setEditingSkills] = useState(false),
    [saving, setSaving] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  const [section, setSection] = useState('Visão geral');
  const [newSkill, setNewSkill] = useState('');
  const [skillFeedback, setSkillFeedback] = useState<{ text: string; error?: boolean }>();
  const [savingSkill, setSavingSkill] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const editProfile = useRef<HTMLButtonElement>(null);
  const bioField = useRef<HTMLTextAreaElement>(null);

  const records = data.memberships.filter((m) => m.personId === person.id);
  const team = new Set(
    data.memberships
      .filter((m) => records.some((r) => r.projectId === m.projectId))
      .map((m) => m.personId),
  );
  const mentorSkills = person.mentorSkills?.length ? person.mentorSkills : person.skills.slice(0, 1);
  const connections = data.people.filter((p) => p.id !== person.id && team.has(p.id));
  const skillOptions = editingSkills
    ? [...new Set([...data.people.flatMap((p) => p.skills), ...data.projects.flatMap((p) => p.technologies)])]
        .sort((a, b) => a.localeCompare(b, 'pt'))
    : [];

  useEffect(() => {
    if (editing && section === 'Visão geral') bioField.current?.focus();
  }, [editing, section]);

  function finishProfileEdit() {
    setEdit(false);
    editProfile.current?.focus();
  }

  async function updateSkills(skills: string[], added: boolean) {
    if (savingSkill) return;
    setSavingSkill(true);
    setSkillFeedback(undefined);
    try {
      await api('me', 'PATCH', { skills });
      if (added) setNewSkill('');
      await refresh();
      setSkillFeedback({ text: added ? 'Competência adicionada.' : 'Competência removida.' });
      if (!added) document.getElementById('newSkill')?.focus();
    } catch {
      setSkillFeedback({
        text: added ? 'Não foi possível adicionar essa competência.' : 'Não foi possível remover esta competência.',
        error: true,
      });
    } finally {
      setSavingSkill(false);
    }
  }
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
          {own && persistent && (
            <p className="visibility-state" role="status">
              {person.isShared === false ? 'Perfil privado' : 'Perfil compartilhado no universo'}
            </p>
          )}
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
        <div className="section-heading">
          <h2>Sobre</h2>
          {own && (
            <button
              ref={editProfile}
              type="button"
              className="secondary"
              aria-expanded={editing}
              aria-disabled={editing}
              onClick={() => { if (!editing) { setEdit(true); setError(''); setMessage(''); } }}
            >
              Editar apresentação
            </button>
          )}
        </div>
        <p>{person.bio || (own ? 'Adicione uma apresentação para contar sobre sua experiência.' : 'Este perfil ainda não tem uma apresentação.')}</p>
        {editing && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const bio = form.get('bio');
              setSaving(true); setError(''); setMessage('');
              try {
                await api('me', 'PATCH', persistent
                  ? { bio, trajectory: String(form.get('trajectory') ?? '').split('\n').map((s) => s.trim()).filter(Boolean), certificate: form.get('certificate'), softSkill: form.get('softSkill'), isShared: form.has('isShared') }
                  : { bio });
                await refresh();
                finishProfileEdit();
                setMessage('Perfil atualizado.');
              } catch {
                setError('Falha ao salvar a apresentação.');
              } finally { setSaving(false); }
            }}
          >
            <label className="field">
              <span>Apresentação</span>
              <textarea ref={bioField} name="bio" maxLength={800} required defaultValue={person.bio} />
            </label>
            {persistent && <>
              <label className="field"><span>Experiências, uma por linha</span><textarea name="trajectory" maxLength={2400} defaultValue={person.trajectory.join('\n')} /></label>
              <label className="field"><span>Certificação</span><input name="certificate" maxLength={240} defaultValue={person.certificate} /></label>
              <label className="field"><span>Competências interpessoais com contexto</span><input name="softSkill" maxLength={240} defaultValue={person.softSkill} /></label>
            </>}
            {persistent && <ShareSwitch defaultChecked={person.isShared !== false} />}
            <div className="form-actions">
              <button className="primary" disabled={saving}>{saving ? 'Salvando…' : 'Salvar perfil'}</button>
              <button type="button" className="secondary" disabled={saving} onClick={() => { finishProfileEdit(); setError(''); }}>Cancelar</button>
            </div>
          </form>
        )}
        {error && <p role="alert" className="form-feedback error">{error}</p>}
        {message && <p role="status" className="form-feedback success">{message}</p>}
      </section>
      <section hidden={section !== 'Visão geral'}>
        <div className="section-heading">
          <h2>Competências</h2>
          {own && (
            <button
              type="button"
              className="secondary"
              aria-expanded={editingSkills}
              disabled={savingSkill}
              onClick={() => { setEditingSkills(!editingSkills); setSkillFeedback(undefined); }}
            >
              {editingSkills ? 'Concluir edição' : 'Editar competências'}
            </button>
          )}
        </div>
        {own && editingSkills && (
          <form className="skill-editor" onSubmit={(e) => {
            e.preventDefault();
            if (newSkill && !person.skills.some((s) => normalize(s) === normalize(newSkill)))
              void updateSkills([...person.skills, newSkill], true);
          }}>
            <SelectField id="newSkill" label="Nova competência" value={newSkill} onChange={setNewSkill}>
              <option value="">Selecione uma competência</option>
              {skillOptions.map((skill) => (
                <option key={skill} value={skill} disabled={person.skills.some((s) => normalize(s) === normalize(skill))}>
                  {skill}
                </option>
              ))}
            </SelectField>
            <button className="primary" disabled={!newSkill || savingSkill}>Adicionar competência</button>
          </form>
        )}
        {person.skills.length ? (
          <div className="tags skill-tags">
            {person.skills.map((skill) => (
              <span className="skill-chip" key={skill}>
                {skill}
                {own && editingSkills && (
                  <button
                    type="button"
                    className="danger"
                    aria-label={'Remover ' + skill}
                    disabled={savingSkill}
                    onClick={() => void updateSkills(person.skills.filter((item) => item !== skill), false)}
                  >
                    Remover
                  </button>
                )}
              </span>
            ))}
          </div>
        ) : <p className="empty-state">Nenhuma competência cadastrada ainda.</p>}
        {savingSkill && <p className="form-feedback" role="status">Atualizando competências…</p>}
        {skillFeedback && (
          <p role={skillFeedback.error ? 'alert' : 'status'} className={'form-feedback ' + (skillFeedback.error ? 'error' : 'success')}>
            {skillFeedback.text}
          </p>
        )}
        {person.softSkill && <p>{person.softSkill}</p>}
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
        {!records.length && <p className="empty-state">Nenhum projeto ou contribuição registrado ainda.</p>}
      </section>
      <section hidden={section !== 'Trajetória'}>
        <h2>Trajetória</h2>
        {person.trajectory.map((t) => (
          <p key={t}>{t}</p>
        ))}
        {!person.trajectory.length && <p className="empty-state">Nenhuma experiência registrada ainda.</p>}
        <h3>Certificação</h3>
        <p>{person.certificate || 'Nenhuma certificação informada.'}</p>
      </section>
      <section hidden={section !== 'Visão geral'}>
        <h2>Objetivo compartilhado</h2>
        <p>{person.goal || 'Nenhum objetivo profissional informado.'}</p>
        {person.mentor && (
          <p>{mentorSkills.length
            ? 'Disponível para mentoria em ' + mentorSkills.join(', ') + '.'
            : 'Disponível para mentoria.'}</p>
        )}
      </section>
      <section hidden={section !== 'Conexões'}>
        <h2>Conexões por projeto</h2>
        <div className="tags">
          {connections.map((p) => (
            <a key={p.id} href={'#/perfil/' + p.id}>{p.name}</a>
          ))}
        </div>
        {!connections.length && <p>Nenhuma conexão por projeto registrada.</p>}
      </section>
      {own && persistent && (
        <section hidden={section !== 'Visão geral'}>
          <h2>Conta</h2>
          <button type="button" className="danger" disabled={deleting} onClick={async () => {
            if (!window.confirm('Excluir sua conta e os dados profissionais associados? Esta ação não pode ser desfeita.')) return;
            setDeleting(true);
            setDeleteError('');
            try {
              await api('account', 'DELETE');
              window.dispatchEvent(new Event('yougraph:expired'));
              location.hash = '';
            } catch {
              setDeleteError('Não foi possível excluir a conta.');
            } finally {
              setDeleting(false);
            }
          }}>
            {deleting ? 'Excluindo…' : 'Excluir minha conta'}
          </button>
          {deleteError && <p className="form-feedback error" role="alert">{deleteError}</p>}
        </section>
      )}
    </article>
  );
}
export function Projects({
  data,
  id,
  refresh,
  onExplore,
}: {
  data: Directory;
  id?: string;
  refresh: () => Promise<void>;
  onExplore: (group: AssistantResponse['highlights']) => void;
}) {
  const [query, setQuery] = useState(''),
    [message, setMessage] = useState(''),
    [saving, setSaving] = useState(false);
  const project = data.projects.find((p) => p.id === id);
  const participants = data.memberships.filter((m) => m.projectId === project?.id);
  const departmentName = (departmentId?: string | null) =>
    data.departments.find((d) => d.id === departmentId)?.name ?? 'Área responsável não informada';
  const graph = project ? projectEvidence(data, [project.id]) : undefined;
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const list = data.projects.filter((p) => {
    const text = normalize([p.name, departmentName(p.departmentId), ...p.technologies].join(' '));
    return terms.every((term) => text.includes(term));
  });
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
          <p><strong>Área responsável</strong> · {departmentName(project.departmentId)}</p>
          <div className="tags">
            {project.technologies.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          <div className="section-heading">
            <h2>Participantes e contribuições</h2>
            {!!graph?.links.length && (
              <button type="button" onClick={() => onExplore(graph)}>Explorar no grafo</button>
            )}
          </div>
          {!!graph?.departments.length && (
            <p><strong>Áreas com participação visível</strong> · {graph.departments.map(departmentName).join(', ')}</p>
          )}
          {!participants.length && <p className="empty-state">Nenhuma contribuição registrada para este projeto.</p>}
          {participants.map((m) => (
              <div className="entry" key={m.personId}>
                <a href={'#/perfil/' + m.personId}>
                  {data.people.find((p) => p.id === m.personId)?.name}
                </a>
                <p className="field-hint">{departmentName(data.people.find((p) => p.id === m.personId)?.departmentId)}</p>
                <p>{m.contribution}</p>
              </div>
            ))}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              setSaving(true); setMessage('');
              try {
                await api('contributions', 'POST', {
                  projectId: id,
                  contribution: new FormData(form).get('text'),
                });
                await refresh();
                form.reset();
                setMessage('Contribuição registrada.');
              } catch {
                setMessage('Falha ao registrar contribuição.');
              } finally { setSaving(false); }
            }}
          >
            <label className="field">
              <span>Minha contribuição</span>
              <textarea name="text" minLength={3} maxLength={600} required />
            </label>
            <button className="primary" disabled={saving}>{saving ? 'Registrando…' : 'Registrar contribuição'}</button>
            {message && <p role={message.startsWith('Falha') ? 'alert' : 'status'} className={'form-feedback ' + (message.startsWith('Falha') ? 'error' : 'success')}>{message}</p>}
          </form>
        </>
      ) : (
        <>
          <label className="field">
            <span>Buscar por nome, área responsável ou competência</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          {list.map((p) => (
            <a className="catalog-row" key={p.id} href={'#/projetos/' + p.id}>
              <b>{p.name}</b>
              <span>{departmentName(p.departmentId)} · {p.status} ↗</span>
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
      <label className="field">
        <span>Encontrar competência</span>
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
export function Career({ person, data, persistent, refresh }: { person: Person; data: Directory; persistent: boolean; refresh: () => Promise<void> }) {
  const [progress, setProgress] = useState<number | null>(null),
    [progressFailed, setProgressFailed] = useState(false),
    [feedback, setFeedback] = useState<{ area: 'goal' | 'progress' | 'mentor'; text: string; error?: boolean }>(),
    [saving, setSaving] = useState<'goal' | 'progress' | 'mentor'>();
  const mentorOptions = persistent
    ? [...new Set([...data.people.flatMap((p) => p.skills), ...data.projects.flatMap((p) => p.technologies)])]
        .sort((a, b) => a.localeCompare(b, 'pt'))
    : [];

  function feedbackFor(area: 'goal' | 'progress' | 'mentor') {
    if (feedback?.area !== area) return null;
    return (
      <p role={feedback.error ? 'alert' : 'status'} className={'form-feedback ' + (feedback.error ? 'error' : 'success')}>
        {feedback.text}
      </p>
    );
  }
  useEffect(() => {
    api('progress')
      .then((r) => setProgress(r.progress))
      .catch(() => setProgressFailed(true));
  }, []);
  return (
    <article className="paper">
      <small>Desenvolvimento profissional</small>
      <h1>Minha carreira</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving('goal');
          setFeedback(undefined);
          try {
            await api('me', 'PATCH', { goal: new FormData(e.currentTarget).get('goal') });
            await refresh();
            setFeedback({ area: 'goal', text: 'Objetivo atualizado.' });
          } catch {
            setFeedback({ area: 'goal', text: 'Falha ao salvar o objetivo.', error: true });
          } finally { setSaving(undefined); }
        }}
      >
        <label className="field">
          <span>Objetivo profissional</span>
          <input name="goal" required maxLength={200} defaultValue={person.goal} />
        </label>
        <button className="primary" disabled={!!saving}>{saving === 'goal' ? 'Salvando…' : 'Salvar objetivo'}</button>
        {feedbackFor('goal')}
      </form>
      <section>
        <h2>Trilha de desenvolvimento</h2>
        {progress === null && <p role={progressFailed ? 'alert' : 'status'}>{progressFailed ? 'Não foi possível consultar o progresso.' : 'Carregando progresso…'}</p>}
        {progress !== null && <p>{progress} de 3 etapas concluídas</p>}
        <ol className="tree">
          {[
            'Explorar ' + (person.skills[0] ?? 'uma competência do seu interesse'),
            'Praticar ' + (person.skills[1] ?? person.skills[0] ?? 'uma nova competência'),
            'Compartilhar aprendizados',
          ].map((s, i) => (
            <li key={s}>
              <button
                aria-pressed={progress !== null && progress > i}
                onClick={async () => {
                  const next = progress === i + 1 ? i : i + 1;
                  try {
                    setSaving('progress');
                    setFeedback(undefined);
                    await api('me', 'PATCH', { progress: next });
                    setProgress(next);
                    setFeedback({ area: 'progress', text: 'Progresso atualizado.' });
                  } catch {
                    setFeedback({ area: 'progress', text: 'Falha ao salvar progresso.', error: true });
                  } finally { setSaving(undefined); }
                }}
                disabled={progress === null || !!saving}
              >
                {s}
              </button>
            </li>
          ))}
        </ol>
        {saving === 'progress' && <p className="form-feedback" role="status">Salvando progresso…</p>}
        {feedbackFor('progress')}
      </section>
      <section>
        <h2>Mentoria voluntária</h2>
        {persistent ? (
          <form onSubmit={async (e) => {
            e.preventDefault();
            const skills = String(new FormData(e.currentTarget).get('mentorSkills'))
              .split(',').map((skill) => skill.trim()).filter(Boolean);
            setSaving('mentor');
            setFeedback(undefined);
            try {
              await api('me', 'PATCH', { mentorSkills: skills });
              await refresh();
              setFeedback({ area: 'mentor', text: skills.length ? 'Oferta de mentoria atualizada.' : 'Oferta de mentoria removida.' });
            } catch {
              setFeedback({ area: 'mentor', text: 'Falha ao atualizar mentoria. Confira se as competências existem no catálogo.', error: true });
            } finally {
              setSaving(undefined);
            }
          }}>
            <label className="field">
              <span>Competências para mentoria</span>
              <input name="mentorSkills" list="mentor-skills" aria-describedby="mentor-help" defaultValue={person.mentorSkills?.join(', ') ?? ''} maxLength={500} />
            </label>
            <datalist id="mentor-skills">
              {mentorOptions.map((skill) => <option value={skill} key={skill} />)}
            </datalist>
            <p id="mentor-help" className="field-hint">Informe competências do catálogo, separadas por vírgulas. Deixe vazio para remover a oferta.</p>
            <button className="primary" disabled={!!saving}>{saving === 'mentor' ? 'Salvando…' : 'Salvar disponibilidade'}</button>
            {feedbackFor('mentor')}
          </form>
        ) : <p className="empty-state">A disponibilidade para mentoria pode ser editada em um perfil persistente.</p>}
      </section>
    </article>
  );
}
export function HR() {
  const [rows, setRows] = useState<{ name: string; people: number; mentors: number }[]>(),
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
        <p className="form-feedback error" role="alert">{error}</p>
      ) : !rows ? (
        <p role="status">Carregando áreas…</p>
      ) : !rows.length ? (
        <p className="empty-state" role="status">Nenhum departamento disponível.</p>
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
