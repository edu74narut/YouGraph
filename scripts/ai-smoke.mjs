import assert from 'node:assert/strict';

const real = process.argv.includes('--real');
const port = Number(process.env.PORT ?? 3000);
const origin = new URL(process.env.AI_SMOKE_URL ?? 'http://127.0.0.1:' + port).origin;
const base = origin + '/api/demo/';
const checkout = 'Quem possui experiência com React e participou de projetos de checkout?';

async function probe() {
  const key = process.env.AI_API_KEY?.trim();
  assert.ok(key, 'Configure AI_API_KEY no ambiente do processo.');
  const start = performance.now();
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'openai/gpt-oss-20b',
      messages: [{ role: 'user', content: 'Responda apenas OK.' }],
      reasoning_effort: 'low',
      reasoning_format: 'hidden',
      max_completion_tokens: 128,
    }),
    signal: AbortSignal.timeout(12000),
  });
  const body = await response.json().catch(() => ({}));
  console.log(JSON.stringify({
    probe: 'groq', status: response.status, latencyMs: Math.round(performance.now() - start),
    inputTokens: body.usage?.prompt_tokens, outputTokens: body.usage?.completion_tokens,
    completed: response.ok && !!body.choices?.[0]?.message?.content,
  }));
  assert.ok(response.ok, 'A Groq rejeitou a consulta mínima.');
  assert.ok(body.choices?.[0]?.message?.content, 'Sem resposta textual na consulta mínima.');
}

async function session(checks) {
  const login = await fetch(base + 'session', {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify({ role: 'colaborador' }),
    signal: AbortSignal.timeout(12000),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.getSetCookie()[0]?.split(';')[0];
  assert.ok(cookie);
  try {
    const status = await fetch(base + 'assistant', { redirect: 'error', headers: { cookie }, signal: AbortSignal.timeout(12000) });
    assert.ok(status.ok);
    if (real)
      assert.equal((await status.json()).mode, 'llm', 'Configure AI_ENABLED e AI_API_KEY no backend.');
    const response = await fetch(base + 'directory', { redirect: 'error', headers: { cookie }, signal: AbortSignal.timeout(12000) });
    assert.ok(response.ok, 'Diretório PostgreSQL indisponível.');
    const directory = await response.json();
    const people = new Map(directory.people.map((p) => [p.id, p]));
    const projects = new Map(directory.projects.map((p) => [p.id, p]));
    const departments = new Set(directory.departments.map((d) => d.id));
    const links = new Set(directory.memberships.map((m) => m.personId + ':' + m.projectId));
    function validate(group) {
      assert.ok(group.people.every((id) => people.has(id)));
      assert.ok(group.projects.every((id) => projects.has(id)));
      assert.ok(group.departments.every((id) => departments.has(id)));
      assert.ok(group.links.every(({ personId, projectId }) => links.has(personId + ':' + projectId)));
    }
    let previous;
    for (const { id, question, context = {}, followUp, verify } of checks) {
      const start = performance.now();
      const reply = await fetch(base + 'assistant', {
        method: 'POST',
        redirect: 'error',
        headers: { cookie, 'Content-Type': 'application/json', Origin: origin },
        body: JSON.stringify({
          question: typeof question === 'function' ? question(people) : question, context, previousTurn: followUp ? previous?.turn : undefined, mode: real ? 'auto' : 'demo',
        }),
        signal: AbortSignal.timeout(17000),
      });
      const data = await reply.json();
      assert.ok(reply.ok, id + ': ' + (data.error ?? 'HTTP ' + reply.status) +
        (reply.headers.has('Retry-After') ? ' (Retry-After: ' + reply.headers.get('Retry-After') + ' s)' : ''));
      assert.equal(data.mode, real ? 'llm' : 'demo');
      validate(data.highlights);
      for (const fact of data.evidence)
        validate({ people: fact.personIds, projects: fact.projectIds, departments: fact.departmentIds, links: fact.links });
      assert.ok(verify(data, previous, people, projects), id + ': resultado factual inesperado');
      console.log(JSON.stringify({
        case: id, mode: data.mode, status: data.status, latencyMs: Math.round(performance.now() - start),
        evidence: data.evidence.map((fact) => fact.id), actions: data.graphActions,
      }));
      previous = data;
    }
  } finally {
    await fetch(base + 'session', { method: 'DELETE', redirect: 'error', headers: { cookie, Origin: origin }, signal: AbortSignal.timeout(5000) })
      .catch(() => {});
  }
}

const hasBothAreas = (d) => d.evidence.some((e) => ['tech', 'prod'].every((id) => e.departmentIds.includes(id)) && e.links.length >= 2);
const first = [
  { id: 'react-checkout', question: checkout,
    verify: (d, _, people, projects) => d.graphActions.includes('explore') && d.evidence.some((e) =>
      e.links.some((l) => people.get(l.personId).skills.includes('React') && /checkout/i.test(projects.get(l.projectId).name))) },
  { id: 'colaboracao', question: 'Quais colaboradores de Tecnologia e Produto já trabalharam juntos?', verify: hasBothAreas },
  { id: 'grafo', question: 'Mostre no grafo as conexões relacionadas.', followUp: true,
    verify: (d, previous) => hasBothAreas(d) && d.graphActions.includes('restore') &&
      JSON.stringify(d.highlights) === JSON.stringify(previous.highlights) },
  { id: 'mentoria', question: 'Quem poderia me orientar em arquitetura de software?',
    verify: (d, _, people) => d.evidence.some((e) => e.personIds.some((id) => {
      const person = people.get(id);
      return (person.mentorSkills?.length ? person.mentorSkills : person.mentor ? person.skills.slice(0, 1) : []).includes('Arquitetura');
    })) },
];
const second = [
  { id: 'trajetoria', question: 'Explique a trajetória profissional de Mariana Alves.',
    verify: (d) => d.highlights.people.length === 1 && d.highlights.people[0] === 'tech-0' },
  { id: 'projetos', question: 'Quais projetos essa pessoa participou?', followUp: true,
    verify: (d) => d.highlights.links.length > 0 && d.highlights.links.every((l) => l.personId === 'tech-0') },
  { id: 'conhecimento', question: 'Quais departamentos possuem experiência com análise de dados?',
    verify: (d) => d.evidence.some((e) => e.type === 'department' && e.skills.length > 0) },
  { id: 'ausencia', question: 'Quem possui experiência com AmaterasuDB?',
    verify: (d) => d.status === 'insufficient_evidence' && !d.evidence.length && !d.graphActions.length },
];
if (process.env.AI_SMOKE_SKILL && process.env.AI_SMOKE_PERSON) {
  const skill = process.env.AI_SMOKE_SKILL;
  const person = process.env.AI_SMOKE_PERSON;
  second.push({
    id: 'competencia-persistida',
    question: (people) => {
      assert.ok(people.get(person)?.skills.includes(skill), 'A conta de teste deve estar compartilhada com a competência cadastrada.');
      return people.get(person).name + ' tem experiência com ' + skill + '?';
    },
    context: { personId: person },
    verify: (d, _, people) => people.get(person)?.skills.includes(skill) &&
      d.evidence.some((e) => e.personIds.includes(person) && e.skills.includes(skill)),
  });
}
try {
  if (process.argv.includes('--probe')) {
    await probe();
  } else if (process.argv.includes('--part=2')) {
    await session(second);
  } else {
    await session(real ? first : first.slice(0, 1));
    if (real && !process.argv.includes('--part=1')) await session(second);
  }
} catch (error) {
  console.error(error.cause?.code ?? error.message);
  process.exitCode = 1;
}
