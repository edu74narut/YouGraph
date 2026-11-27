## ADDED Requirements

### Requirement: Acesso demonstrativo
A aplicação SHALL oferecer entrada como colaborador, liderança ou RH fictícios.

#### Scenario: Selecionar identidade
- **WHEN** o usuário escolhe liderança
- **THEN** a API cria uma sessão de liderança válida e exibe a identidade correspondente.

### Requirement: Autorização por sessão
O servidor SHALL verificar papel, objeto e escopo da sessão nas operações.

#### Scenario: Tentativa de acesso de outro papel
- **WHEN** um colaborador abre a visão de RH, inclusive por URL direta da API
- **THEN** a operação é negada pelo backend.
