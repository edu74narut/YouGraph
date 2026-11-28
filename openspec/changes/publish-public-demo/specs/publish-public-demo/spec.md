## ADDED Requirements

### Requirement: URL acessível
A demonstração SHALL ser acessível por HTTPS sem instalar dependências.

#### Scenario: Avaliador externo
- **WHEN** uma sessão anônima de navegador abre a URL autorizada
- **THEN** é possível entrar, explorar grafo, abrir perfil, registrar contribuição e consultar o LLM se configurado.

### Requirement: Custos e isolamento
A implantação SHALL permanecer em planos gratuitos e preservar segredos e isolamento dos visitantes.

#### Scenario: Validação antes da avaliação
- **WHEN** a equipe executa os fluxos em dois navegadores
- **THEN** a base contém apenas dados sintéticos, as alterações são isoladas e o limite de consumo é confirmado.

#### Scenario: Troca de instância
- **WHEN** o visitante continua uma sessão em outra instância Express
- **THEN** a sessão e suas alterações duram até revogação ou expiração, e o último turno autorizado permanece disponível por 15 minutos.

#### Scenario: Reserva concorrente e interrupção
- **WHEN** duas instâncias disputam a cota da IA
- **THEN** somente reservas que cabem no orçamento compartilhado prosseguem para a Groq
- **AND** reservas sem confirmação continuam contadas e a permissão de execução expira automaticamente.

#### Scenario: Mutação fora da origem autorizada
- **WHEN** uma mutação usa uma origem ausente ou diferente da origem pública configurada
- **THEN** a API rejeita a operação e mantém respostas da API fora do cache.
