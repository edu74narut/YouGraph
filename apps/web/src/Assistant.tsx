import { useRef, useState } from 'react';
import type { Directory } from '@yougraph/contracts';
import { retrieve } from './retrieve';
export function Assistant({
  data,
  onHighlight,
  onLocate,
}: {
  data: Directory;
  onHighlight: (ids: string[]) => void;
  onLocate: (id: string, related: string[]) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false),
    [q, setQ] = useState(''),
    [results, setResults] = useState<ReturnType<typeof retrieve> | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <aside className="assistant">
      {open && (
        <form
          className="ask"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              trigger.current?.focus();
              e.stopPropagation();
            }
          }}
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            try {
              await new Promise<void>((r) => requestAnimationFrame(() => r()));
              const rows = retrieve(data, q).slice(0, 20);
              setResults(rows);
              onHighlight([...new Set(rows.flatMap((r) => [r.id, ...r.related]))]);
            } catch {
              setError('Falha ao consultar o diretório. Tente novamente.');
            } finally {
              setBusy(false);
            }
          }}
        >
          <small>Modo demo · consulta sem LLM</small>
          <h2>YouGraph AI</h2>
          <label>
            O que você quer explorar?
            <input
              autoFocus
              required
              maxLength={500}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Quem tem React e participou do checkout?"
            />
          </label>
          <button className="primary" disabled={busy}>
            {busy ? 'Consultando…' : 'Consultar registros'}
          </button>
          {error && <p role="alert">{error}</p>}
          {results && (
            <div role="status">
              <h3>
                {results.length ? 'Evidências encontradas' : 'Sem evidências para esta consulta'}
              </h3>
              {results.map((r) => (
                <div className="evidence" key={r.id}>
                  <a href={r.href}>
                    <b>{r.title}</b>
                    <span>{r.reason}</span>
                  </a>
                  <button
                    className="locate"
                    type="button"
                    onClick={() => {
                      onLocate(r.id, r.related);
                      setOpen(false);
                      trigger.current?.focus();
                    }}
                  >
                    Ver no grafo
                  </button>
                </div>
              ))}
            </div>
          )}
        </form>
      )}
      <button
        ref={trigger}
        className="ai-orb"
        aria-label={open ? 'Fechar YouGraph AI' : 'Abrir YouGraph AI'}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? '×' : '✧'}
      </button>
    </aside>
  );
}
