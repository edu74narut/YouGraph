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

#### Scenario: Entrar com uma conta fictícia cadastrada
- **WHEN** o visitante troca as identidades rápidas pelo formulário e envia e-mail e senha
- **THEN** a API verifica o par cadastrado, determina o papel da conta e cria a mesma sessão demonstrativa. Credenciais inválidas mantêm o formulário disponível para correção.
