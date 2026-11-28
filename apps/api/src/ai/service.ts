import { randomUUID } from 'node:crypto';
import { ZodError } from 'zod';
import {
  assistantResponse,
  type AssistantContext,
  type AssistantResponse,
  type Evidence,
  type Directory,
} from '@yougraph/contracts';
import { callSchema, ProviderError, selectionSchema, type LlmTurn, type Provider, type UsageMeter } from './provider.js';
import {
  demoLookup,
  collaborationLookup,
  knowledge,
  normalize,
  restricted,
  type Args,
  type ToolName,
  toolArguments,
} from './retrieval.js';

type Query = {
  question: string;
  context: AssistantContext;
  previousTurn?: string;
  mode: 'auto' | 'demo';
};
export interface Turn {
  id: string;
  mode: AssistantResponse['mode'];
  call?: { name: ToolName; args: Args };
  context: AssistantContext;
  question: string;
  ids: string[];
}
const unique = <T>(values: T[]) => [...new Set(values)];
export function isGraphFollowUp(question: string) {
  const q = normalize(question);
  return !/\bentre\b/.test(q)
    && /(?:graf|conex).*(anterior|resposta|relacionad)|(?:mostr|exib|abr).*(conex|result).*(graf)/.test(q);
}
export const isCareerQuestion = (question: string) =>
  /\b(meu objetivo|minha carreira|meu desenvolvimento|competencias que (?:desejo|quero) desenvolver)\b/.test(normalize(question));

function makeResponse(
  mode: 'demo' | 'llm',
  status: AssistantResponse['status'],
  evidence: Evidence[],
  framing = 'records',
) {
  const openings: Record<string, string> = {
    records: 'Encontrei os registros abaixo no YouGraph.',
    collaboration: 'Os vínculos abaixo mostram participação em projetos compartilhados.',
    development: 'Estas são possibilidades de prática e mentoria com base no catálogo disponível.',
    trajectory: 'O perfil e as contribuições abaixo registram a trajetória profissional.',
    mentorship: 'Estas ofertas voluntárias estão registradas no diretório.',
  };
  const links = new Map(
    evidence.flatMap((e) => e.links).map((link) => [link.personId + '|' + link.projectId, link]),
  );
  return assistantResponse.parse({
    version: 1,
    mode,
    turn: randomUUID(),
    status,
    answer:
      status === 'restricted'
        ? 'Posso consultar registros profissionais compartilháveis. Avaliações privadas, credenciais e decisões de pessoal ficam fora da consulta.'
        : status === 'insufficient_evidence'
          ? 'Os registros disponíveis não trazem evidências suficientes para responder. Isso não indica ausência de experiência ou competência.'
          : (openings[framing] ?? openings.records),
    evidence,
    highlights: {
      people: unique(evidence.flatMap((e) => e.personIds)).slice(0, 40),
      projects: unique(evidence.flatMap((e) => e.projectIds)).slice(0, 40),
      skills: unique(evidence.flatMap((e) => e.skills)).slice(0, 40),
      departments: unique(evidence.flatMap((e) => e.departmentIds)).slice(0, 8),
      links: [...links.values()].slice(0, 80),
    },
    graphActions: evidence.length ? ['explore', 'restore'] : [],
    suggestedQuestions: evidence.length
      ? ['Mostre no grafo as pessoas e projetos da resposta anterior.']
      : [],
  });
}

export async function answerQuery(
  data: Directory,
  owner: string,
  query: Query,
  previous: Turn | undefined,
  provider: Provider | undefined,
  signal: AbortSignal,
  onProviderTurn?: (turn: LlmTurn) => void,
  meter?: UsageMeter,
) {
  const { question } = query;
  let mode: AssistantResponse['mode'] = provider && query.mode !== 'demo' ? 'llm' : 'demo';
  const last = previous?.id === query.previousTurn ? previous : undefined;
  const context: AssistantContext = {
    departmentId: data.departments.find((d) => d.id === query.context.departmentId)?.id,
    personId: data.people.find((p) => p.id === query.context.personId)?.id,
    projectId: data.projects.find((p) => p.id === query.context.projectId)?.id,
    filter: query.context.filter,
  };
  const normalized = normalize(question);
  const graphFollowUp = isGraphFollowUp(question) && !collaborationLookup(data, owner, context, question);
  const personReference = /essa pessoa|esse colaborador|essa colaboradora|\bela\b|\bele\b/.test(normalized);
  const topicReference = /\bisso\b|essa competencia|esse assunto|esse tema/.test(normalized);
  let previousRows: Evidence[] = [];
  const projectReference = /esse projeto|este projeto/.test(normalized);
  if (last && (graphFollowUp || personReference || topicReference || projectReference)) {
    const rows = last.call
      ? knowledge(data, owner, last.context).run(last.call.name, last.call.args)
      : demoLookup(data, owner, last.context, last.question);
    const authorized = new Map(rows.map((row) => [row.id, row]));
    previousRows = last.ids.flatMap((id) => {
      const row = authorized.get(id);
      return row ? [row] : [];
    });
  }
  const previousPeople = unique(previousRows.flatMap((row) => row.personIds));
  const previousSkills = unique(previousRows.flatMap((row) => row.skills));
  const priorSkill = last?.call?.args.skill;
  const skill = previousSkills.length === 1 ? previousSkills[0]
    : priorSkill && previousSkills.find((value) => normalize(value) === normalize(priorSkill));
  if (personReference && previousPeople.length === 1) context.personId ??= previousPeople[0];
  if (projectReference) {
    const projects = unique(previousRows.flatMap((row) => row.projectIds));
    if (projects.length === 1) context.projectId ??= projects[0];
  }
  const privatePerson = (id: string) => data.people.some((p) => p.id === id && p.isShared === false);
  const shareable = (row: Evidence) => row.type !== 'goal' && !row.personIds.some(privatePerson);
  const previousCareer = last?.call?.name === 'findDevelopment' && !last.call.args.skill;
  const sharedPrevious = previousCareer ? [] : previousRows.filter(shareable);
  const careerPrompt = isCareerQuestion(question);
  const otherDepartment = /outro departamento|outra area/.test(normalized)
    ? context.departmentId ?? data.people.find((p) => p.id === context.personId)?.departmentId
      ?? data.people.find((p) => p.id === previousPeople[0] && previousPeople.length === 1)?.departmentId
      ?? data.people.find((p) => p.id === owner)?.departmentId
    : undefined;
  const local = knowledge(data, owner, context);
  const collaboration = collaborationLookup(data, owner, context, question);
  let evidence: Evidence[] = [];
  let call: Turn['call'];
  let sourceQuestion = question,
    sourceContext = context,
    framing = 'records',
    tokens = 0,
    toolCalls = 0;
  if (restricted(question))
    return { response: makeResponse('demo', 'restricted', []), tokens, toolCalls };
  if (graphFollowUp && last) {
    mode = query.mode === 'demo' ? 'demo' : last.mode;
    call = last.call;
    sourceQuestion = last.question;
    sourceContext = last.context;
    evidence = previousRows;
    toolCalls = 1;
  } else if (graphFollowUp) {
    mode = 'demo';
  } else if (careerPrompt) {
    mode = 'demo';
    call = { name: 'findDevelopment', args: {} };
    evidence = local.run(call.name, call.args);
    framing = 'development';
    toolCalls = 1;
  } else if (mode === 'demo' || !provider || (previousCareer && previousRows.length > 0)) {
    mode = 'demo';
    if (topicReference && skill && otherDepartment) {
      call = { name: 'findPeople', args: { skill, excludeDepartment: otherDepartment } };
    } else if (topicReference && skill && /aprender|orient|mentor|ajudar/.test(normalized)) {
      call = { name: 'findMentorship', args: { skill } };
    }
    call ??= collaboration;
    evidence = call ? local.run(call.name, call.args) : demoLookup(data, owner, context, question);
    toolCalls = 1;
  } else {
    const llm = provider.start(signal, meter);
    onProviderTurn?.(llm);
    const input = JSON.stringify({
      question,
      context: {
        ...context,
        personId: context.personId && !privatePerson(context.personId) ? context.personId : undefined,
        departmentId: context.personId && privatePerson(context.personId) ? undefined : context.departmentId,
        excludeDepartment: context.personId && privatePerson(context.personId) ? undefined : otherDepartment,
      },
      previous: sharedPrevious.length ? {
        people: unique(sharedPrevious.flatMap((row) => row.personIds)).slice(0, 4),
        projects: unique(sharedPrevious.flatMap((row) => row.projectIds)).slice(0, 4),
        skills: unique(sharedPrevious.flatMap((row) => row.skills)).slice(0, 4),
      } : undefined,
    });
    let retrieved: Evidence[];
    try {
      if (collaboration) call = collaboration;
      else {
        const planned = callSchema.parse(await llm.plan(input));
        call = { name: planned.name, args: toolArguments[planned.name].parse(planned.args) };
      }
      signal.throwIfAborted();
      if (personReference && context.personId && call.name === 'findProjects')
        call = { name: call.name, args: { ...call.args, person: context.personId } };
      if (topicReference && skill && ['findPeople', 'findMentorship', 'findDevelopment'].includes(call.name))
        call = { name: call.name, args: { ...call.args, skill } };
      if (context.departmentId && /\baqui\b|neste departamento|nesta area/.test(normalized)
        && ['findPeople', 'findProjects', 'findMentorship'].includes(call.name)) {
        call = { name: call.name, args: { ...call.args, department: context.departmentId } };
      }
      if (otherDepartment && call.name === 'findPeople')
        call = { name: call.name, args: { ...call.args, department: undefined, excludeDepartment: otherDepartment } };
      retrieved = local.run(call.name, call.args);
    } catch (error) {
      if (error instanceof ZodError) throw new ProviderError('validation', 'plan');
      throw error;
    }
    toolCalls = 1;
    const careerData = call.name === 'findDevelopment' && !call.args.skill;
    const candidates = careerData ? [] : retrieved.filter(shareable).slice(0, 8);
    const localOnly = careerData ? retrieved : retrieved.filter((row) => !shareable(row));
    if (careerData) framing = 'development';
    if (collaboration && !candidates.length) mode = 'demo';
    if (candidates.length) {
      try {
        const selection = selectionSchema.parse(
          await llm.select(JSON.stringify({
            question,
            evidence: candidates.map(({ id, label, type, skills, departmentIds, links }) => ({
              id, label: label.slice(0, 160), type,
              skills: skills.slice(0, 4),
              departments: departmentIds.slice(0, 4),
              recordedLinks: links.length,
            })),
          })),
        );
        const allowed = new Map(candidates.map((e) => [e.id, e]));
        if (selection.ids.some((id) => !allowed.has(id)))
          throw new ProviderError('validation', 'select', undefined, undefined, 'unknown_evidence');
        evidence = unique(selection.ids).map((id) => allowed.get(id)!);
        framing = selection.framing;
      } catch (error) {
        if (error instanceof ZodError) throw new ProviderError('validation', 'select');
        throw error;
      }
    }
    evidence = [...evidence, ...localOnly].slice(0, 8);
    tokens = llm.tokens;
  }
  signal.throwIfAborted();
  const response = makeResponse(
    mode,
    evidence.length ? 'answered' : 'insufficient_evidence',
    evidence,
    framing,
  );
  const turn: Turn = {
    id: response.turn,
    mode,
    call,
    context: sourceContext,
    question: sourceQuestion,
    ids: evidence.map((e) => e.id),
  };
  return { response, turn, tokens, toolCalls };
}
