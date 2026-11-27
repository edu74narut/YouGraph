import { useEffect, useState } from 'react';
import { readinessSchema } from '@yougraph/contracts';
import type { Readiness } from '@yougraph/contracts';

const labels: Record<'loading' | 'error' | Readiness['database'], string> = {
  loading: 'Verificando a conexão…',
  available: 'Banco de dados conectado.',
  unavailable: 'Banco de dados temporariamente indisponível.',
  error: 'Não foi possível consultar a API.',
};

export function App() {
  const [status, setStatus] = useState<keyof typeof labels>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function checkReadiness() {
      try {
        const response = await fetch('/api/health/ready', {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]),
        });
        const payload = readinessSchema.parse(await response.json());
        const expectedStatus = payload.database === 'available' ? 200 : 503;
        if (response.status !== expectedStatus) {
          throw new Error('Status divergente do estado do banco.');
        }
        if (!controller.signal.aborted) setStatus(payload.database);
      } catch {
        if (!controller.signal.aborted) setStatus('error');
      }
    }

    void checkReadiness();
    return () => controller.abort();
  }, [attempt]);

  const canRetry = status === 'error' || status === 'unavailable';

  return (
    <main className="status-page">
      <h1>You<span>Graph</span></h1>
      <p role="status">{labels[status]}</p>
      {canRetry && (
        <button type="button" onClick={() => {
          setStatus('loading');
          setAttempt((previous) => previous + 1);
        }}>
          Verificar novamente
        </button>
      )}
    </main>
  );
}
