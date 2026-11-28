## Context

O catálogo usa Prisma e PostgreSQL. A sessão demonstrativa compartilhada com o diretório define o titular e as contribuições visíveis.

## Decisions

O backend valida contexto e intenção, oferece sete ferramentas locais com Zod e usa Groq em duas chamadas. A primeira seleciona uma ferramenta. A segunda recebe até oito citações e devolve uma seleção estruturada. O servidor monta texto, links e ações a partir dos registros selecionados. O modo demo escolhe as mesmas ferramentas por regras. Confira os contratos e as cotas no [documento do assistente](../../../docs/ai/assistente-v1.md).

## Estabilização F03

A API usa o hash da sessão validada para recuperar o último turno. Contas persistentes compartilham a cota entre sessões da mesma conta, mantendo seus turnos isolados. O provedor recebe uma projeção estruturada das evidências públicas e o servidor compõe as respostas com a leitura mais recente. Erros da Groq recebem classificação sanitizada, e a cota reportada aciona espera para novas consultas reais.
