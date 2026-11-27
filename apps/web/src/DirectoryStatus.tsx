import type { Directory } from '@yougraph/contracts';

export type DirectoryState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: Directory };

export function DirectoryStatus({ state, retry }: { state: DirectoryState; retry: () => void }) {
  if (state.status === 'loading') {
    return (
      <main className="waiting" role="status">
        Carregando diretório…
      </main>
    );
  }
  const failed = state.status === 'error';
  const empty = state.status === 'ready' && !state.data.people.length;
  return (
    <main className="paper directory-status">
      <h1>
        {failed
          ? 'Não foi possível abrir o universo'
          : empty
            ? 'Diretório sem dados'
            : 'Perfil demonstrativo ausente'}
      </h1>
      <p role={failed ? 'alert' : 'status'}>
        {failed
          ? state.message
          : 'O diretório precisa da carga demonstrativa. Execute pnpm db:seed e atualize esta página.'}
      </p>
      <button onClick={retry}>{failed ? 'Tentar novamente' : 'Atualizar'}</button>
    </main>
  );
}
