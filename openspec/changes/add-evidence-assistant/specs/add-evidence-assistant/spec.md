## ADDED Requirements

### Requirement: LLM fundamentado
O assistente SHALL usar um adaptador LLM real quando configurado e declarar o modo ao usuário.

#### Scenario: React e checkout
- **WHEN** o avaliador pergunta por experiência em React e participação no checkout
- **THEN** a resposta cita vínculos persistidos, permite abrir evidências e realça nós e arestas na cena.

### Requirement: Permissões e consumo
O servidor SHALL excluir registros confidenciais antes de recuperar dados e limitar uso por sessão e instalação.

#### Scenario: Perguntar por avaliações privadas
- **WHEN** a consulta tenta acessar avaliações direta ou indiretamente
- **THEN** a resposta não divulga dados nem fornece IDs restritos ao modelo ou à UI.

### Requirement: Modo demonstrativo
O assistente SHALL usar recuperação autorizada determinística e rotular o modo demo na ausência de credenciais.

#### Scenario: Aplicação sem chave
- **WHEN** o usuário abre a consulta sem provedor configurado
- **THEN** a interface identifica modo demo e apresenta a cobertura e evidências disponíveis.

#### Scenario: Explorar resultados de dois departamentos
- **WHEN** o visitante aciona Ver no grafo após uma consulta interdisciplinar
- **THEN** os nós dos dois departamentos e as participações verificadas aparecem na mesma cena e o visitante pode restaurar o universo.

#### Scenario: Continuar após uma consulta
- **WHEN** o visitante referencia a resposta anterior
- **THEN** a API aceita somente o último turno da própria sessão e recalcula as evidências na leitura atual.

#### Scenario: Provedor indisponível
- **WHEN** a chamada real falha ou excede o prazo
- **THEN** a interface informa a falha e oferece uma consulta demonstrativa explícita.

#### Scenario: Diagnosticar falhas sem expor o provedor
- **WHEN** a Groq retorna falha de autenticação, configuração, cota, tokens ou validação
- **THEN** a API classifica a falha e registra apenas metadados operacionais
- **AND** o painel apresenta a alternativa demo explicitamente.

#### Scenario: Conta persistente em duas sessões
- **WHEN** a mesma conta consulta o assistente em duas sessões
- **THEN** a cota de uso aplica-se à conta, e referências só recuperam o último turno da sessão que o originou.
