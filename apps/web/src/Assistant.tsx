import { useEffect, useRef, useState } from 'react';
import {
  assistantResponse,
  type AssistantContext,
  type AssistantResponse,
} from '@yougraph/contracts';
import { api } from './api';

export type AssistantDraft = { question: string; source: HTMLButtonElement };

export function Assistant({
  draft,
  context,
  personNames,
  onExplore,
  onRestore,
}: {
  draft?: AssistantDraft;
  context: AssistantContext;
  personNames: ReadonlyMap<string, string>;
  onExplore: (result: AssistantResponse) => void;
  onRestore: () => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef<AbortController | undefined>(undefined);
  const [open, setOpen] = useState(false),
    [question, setQuestion] = useState('');
  const [mode, setMode] = useState<'llm' | 'demo'>();
  const [history, setHistory] = useState<{ question: string; result: AssistantResponse }[]>([]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    if (open)
      void api('assistant')
        .then((result) => setMode(result.mode))
        .catch(() => setMode(undefined));
  }, [open]);
  useEffect(() => {
    if (!draft) return;
    returnFocus.current = draft.source;
    setQuestion(draft.question);
    setOpen(true);
    const frame = requestAnimationFrame(() => input.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [draft]);
  useEffect(() => () => pending.current?.abort(), []);
  function close() {
    pending.current?.abort();
    setOpen(false);
    const source = returnFocus.current;
    (source?.isConnected ? source : trigger.current)?.focus();
    returnFocus.current = null;
  }
  async function ask(value: string, requested: 'auto' | 'demo' = 'auto') {
    if (!value.trim() || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    try {
      const body = {
        question: value,
        context,
        previousTurn: history.at(-1)?.result.turn,
        mode: requested,
      };
      const result = assistantResponse.parse(
        await api('assistant', 'POST', body, controller.signal),
      );
      setHistory((rows) => [...rows, { question: value, result }].slice(-3));
      setQuestion('');
    } catch (err) {
      if (!controller.signal.aborted)
        setError(
          err instanceof Error && err.name !== 'ZodError'
            ? err.message
            : 'A consulta falhou. Tente novamente.',
        );
    } finally {
      pending.current = undefined;
      setBusy(false);
    }
  }
  const current = history.at(-1)?.result;
  const suggestions = current?.suggestedQuestions.length
    ? current.suggestedQuestions
    : [
        context.personId
          ? 'Quais projetos essa pessoa desenvolveu?'
          : context.departmentId
            ? 'Quem aqui trabalha com React?'
            : 'Quem tem React e participou do checkout?',
      ];
  return (
    <aside className="assistant">
      {open && (
        <section
          className="ask"
          id="assistant-panel"
          aria-label="YouGraph AI"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              close();
            }
          }}
        >
          <header className="ask-header">
            <div>
              <h2>YouGraph AI</h2>
              {mode && <small>{mode === 'llm' ? 'Modo Groq · GPT-OSS 20B' : 'Modo demo · consulta sem LLM'}</small>}
            </div>
            {history.length > 0 && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setHistory([]);
                  setError('');
                  setQuestion('');
                  input.current?.focus();
                }}
                disabled={busy}
              >
                Nova conversa
              </button>
            )}
          </header>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(question);
            }}
          >
            <label className="field">
              <span>O que você quer explorar?</span>
              <input
                autoFocus
                ref={input}
                required
                value={question}
                maxLength={1000}
                onChange={(e) => setQuestion(e.target.value)}
              />
            </label>
            <div className="form-actions">
              <button className="primary" disabled={busy}>Consultar registros</button>
              {busy && (
                <button type="button" className="secondary" onClick={() => pending.current?.abort()}>
                  Cancelar consulta
                </button>
              )}
            </div>
          </form>
          {busy && <p role="status">Buscando evidências…</p>}
          {error && (
            <div>
              <p className="form-feedback error" role="alert">{error}</p>
              {mode !== 'demo' && (
                <button
                  onClick={() => void ask(question, 'demo')}
                  disabled={busy || !question.trim()}
                >
                  Consultar em modo demo
                </button>
              )}
            </div>
          )}
          <div aria-live="polite">
            {history.map(({ question: asked, result }, index) => (
              <article className="evidence" key={result.turn}>
                <p>{asked}</p>
                <small>
                  {result.status === 'restricted'
                    ? 'Consulta restrita'
                    : result.mode === 'llm'
                      ? 'Resposta com LLM'
                      : 'Consulta sem LLM'}
                </small>
                <p>{result.answer}</p>
                {index === history.length - 1 && result.evidence.length > 0 && (
                  <>
                    <h3>Evidências encontradas</h3>
                    {result.evidence.map((row) => (
                      <div className="evidence" key={row.id}>
                        <b>{row.label}</b>
                        <span>{row.detail}</span>
                        {row.personIds.map((id) => (
                          <a
                            key={id}
                            className="locate"
                            href={'#/perfil/' + encodeURIComponent(id)}
                            onClick={close}
                          >
                            {row.personIds.length === 1
                              ? 'Abrir perfil'
                              : (personNames.get(id) ?? 'Abrir perfil')}
                          </a>
                        ))}
                        {row.projectIds.length === 1 && (
                          <a
                            className="locate"
                            href={'#/projetos/' + encodeURIComponent(row.projectIds[0]!)}
                            onClick={close}
                          >
                            Visualizar projeto
                          </a>
                        )}
                      </div>
                    ))}
                    <div className="form-actions">
                      {result.graphActions.includes('explore') && (
                        <button
                          type="button"
                          onClick={() => {
                            onExplore(result);
                            close();
                          }}
                        >
                          Ver no grafo
                        </button>
                      )}
                      {result.graphActions.includes('restore') && (
                        <button
                          type="button"
                          onClick={() => {
                            onRestore();
                            close();
                          }}
                        >
                          Restaurar universo
                        </button>
                      )}
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
          <div className="ask-suggestions">
            {suggestions.map((text) => (
              <button
                type="button"
                className="locate"
                key={text}
                onClick={() => {
                  setQuestion(text);
                  input.current?.focus();
                }}
              >
                {text}
              </button>
            ))}
          </div>
        </section>
      )}
      <button
        ref={trigger}
        className="ai-orb"
        aria-label={open ? 'Fechar YouGraph AI' : 'Abrir YouGraph AI'}
        aria-expanded={open}
        aria-controls={open ? 'assistant-panel' : undefined}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {open ? '×' : '✧'}
      </button>
    </aside>
  );
}
