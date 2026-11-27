# YouGraph

Leia [requisitos](docs/requisitos.md), [arquitetura](docs/arquitetura.md), [design](DESIGN.md) e a mudança OpenSpec da tarefa antes de editar. Preserve o HTML em `docs/reference/` como referência histórica. Construa as interfaces em React.

## Fluxo de trabalho

- Cada entrega funcional tem proposta, design, requisitos com cenários verificáveis e tarefas em `openspec/changes/`. Use `pnpm exec openspec validate --all --strict`. Registre a verificação antes de concluir tarefas. Arquive quando a implementação e os cenários estiverem verificados.
- Use somente dados sintéticos. Todo acesso a dados é autorizado no backend. Trate PDI e avaliações privadas como confidenciais. Modelos de IA recebem somente evidências compartilháveis autorizadas.
- Preserve contratos Zod e migrations versionadas. Execute `pnpm check` e a suíte do fluxo alterado. Documente limitações de verificação com o comando e o resultado observado.
- Commits, pushes e publicação precisam de autorização explícita.

Escolha a skill de domínio em `.agents/skills/yougraph-*/SKILL.md`. Skills oficiais do OpenSpec ficam em `.agents/skills/openspec-*/SKILL.md`.
