<p align="center">
  <img src="apps/web/public/favicon.svg" alt="Símbolo do YouGraph" width="72">
</p>

<h1 align="center">YouGraph</h1>
<p align="center">Um universo de conhecimento organizacional.</p>
<p align="center"><strong><a href="https://yougraph-mu.vercel.app/">Testar o YouGraph — Acessar plataforma</a></strong> · <a href="#como-utilizar">Guia de utilização</a> · <a href="#avaliação-do-protótipo">Resultados da avaliação</a></p>
<p align="center">Desafio de Inovação — Programa de Estágio YouShop 2027</p>

## Sobre o projeto

Imagine chegar a uma empresa e precisar descobrir quem conhece uma tecnologia, quem já participou de um projeto ou quem pode ajudar no seu desenvolvimento profissional. Encontrar essas pessoas nem sempre é simples, principalmente quando o conhecimento está distribuído entre várias equipes.

Criei o YouGraph para explorar uma maneira diferente de resolver esse problema. A plataforma organiza pessoas, competências e projetos em um universo interativo, no qual é possível navegar pelas relações de trabalho e consultar o conhecimento da organização com a ajuda de inteligência artificial.

A proposta parte da hipótese de que facilitar o acesso ao conhecimento interno pode ajudar na integração de novos colaboradores, na colaboração entre áreas e no desenvolvimento profissional. O protótipo utiliza uma organização fictícia para demonstrar essa ideia; não representa dados internos da YouShop.

**[Acesse o YouGraph: https://yougraph-mu.vercel.app/](https://yougraph-mu.vercel.app/)**

## Como utilizar

A aplicação já está publicada. Não é necessário instalar nada, configurar uma chave de IA ou criar uma conta para conhecer a demonstração. Para a primeira visita, recomendo utilizar um computador e seguir o roteiro abaixo.

### 1. Entre no universo

1. Abra [yougraph-mu.vercel.app](https://yougraph-mu.vercel.app/).
2. Escolha uma das três identidades demonstrativas na tela de entrada.
3. Clique em **Explorar universo**.

| Identidade | O que explorar |
| --- | --- |
| Colaborador | Perfis, competências, projetos e desenvolvimento profissional. |
| Liderança | Experiências dos colaboradores e relações entre equipes. |
| RH | Os mesmos recursos de descoberta, além da visão de pessoas e mentores por departamento. |

Você pode experimentar as três perspectivas. Para trocar de identidade, clique em **Sair** e escolha outra na tela inicial. Alterações de perfil, contribuições e progresso feitas na demonstração são isoladas por sessão e expiram após quatro horas ou ao sair. Não é necessário criar uma conta para seguir este roteiro.

### 2. Explore o grafo

Cada constelação representa um dos cinco departamentos: Tecnologia, Produto, Recursos Humanos, Operações e Marketing.

1. Clique na constelação de **Tecnologia**.
2. No modo **Pessoas**, clique em um dos círculos para abrir o perfil rápido. Você também pode buscar por `Mariana Alves` no campo de busca do departamento.
3. Abra o perfil completo para conhecer suas competências, projetos, trajetória e conexões.
4. Volte ao departamento e alterne entre **Pessoas**, **Projetos** e **Competências** para explorar diferentes tipos de informação.

**Controles do universo**

| Controle | Como usar |
| --- | --- |
| Arrastar | Mova a visualização pelo espaço. |
| Scroll do mouse ou `+` e `−` | Aproxime ou afaste a câmera. |
| Centralizar | Retorne suavemente ao enquadramento inicial. |
| Lista | Abra uma alternativa de navegação aos elementos do grafo. |
| Universo | Retorne à visão dos cinco departamentos. |

No modo Pessoas, as linhas indicam relações baseadas em projetos em comum. Elas não representam amizade, produtividade ou avaliação de desempenho.

### 3. Conheça os projetos e as conexões entre áreas

Abra **Projetos** no menu superior. O catálogo permite buscar pelo nome do projeto, pela área responsável ou por uma competência.

Escolha um projeto, como um dos resultados da busca por `Marketing`, e observe sua equipe, as competências relacionadas e o que cada participante contribuiu. Quando disponível, a ação de exploração do grafo mostra a equipe e suas conexões, inclusive entre departamentos diferentes.

Para experimentar uma contribuição, preencha **Minha contribuição** com um texto fictício e clique em **Registrar contribuição**. Depois, consulte a seção de projetos do seu perfil.

Um colaborador pode participar de projetos de qualquer área sem mudar seu próprio departamento.

No menu **Competências**, também é possível procurar um conhecimento, como React ou SQL, e abrir os perfis das pessoas que o registraram.

### 4. Converse com o YouGraph AI

Clique no círculo verde com o símbolo de brilho, no canto inferior direito. Digite uma pergunta e envie-a pelo botão de consulta.

O assistente consulta os registros que você tem permissão para acessar. Quando encontra evidências, pode apresentar links para os perfis e projetos relacionados e permitir que você explore o resultado no grafo.

Experimente algumas destas perguntas. Para as consultas gerais, comece na página Universo; para mudar completamente de assunto, use **Nova conversa**.

| O que descobrir | Pergunta sugerida |
| --- | --- |
| Pessoas com uma competência | Dê três exemplos de pessoas que conhecem React. |
| Conhecimento por área | Em quais departamentos há colaboradores com PostgreSQL? |
| Colaboração entre equipes | Mostre exemplos de projetos com participantes de áreas diferentes. |
| Experiência profissional | Conte um pouco sobre a trajetória de Mariana Alves. |
| Mentoria | Quem oferece mentoria em alguma competência de tecnologia? |
| Limites do conhecimento | Existe alguém com experiência em uma tecnologia fictícia chamada AstroFlux-X999? |

Se quiser testar uma consulta mais específica, pergunte também quem conhece React e participou de um projeto de checkout. Confira os perfis e projetos retornados: consultas que combinam vários filtros podem apresentar resultados incompletos ou imprecisos.

Depois de uma resposta com evidências, experimente **Ver no grafo**, quando a opção estiver disponível. Use **Restaurar universo** para voltar à visão geral. Abra os perfis e projetos citados para conferir os registros que sustentam a resposta.

O YouGraph identifica quando está usando o modelo GPT-OSS 20B via Groq ou a consulta direta ao catálogo, sem LLM. Se o serviço externo estiver temporariamente indisponível ou atingir sua cota, a opção **Consultar em modo demo** permite continuar explorando o conhecimento registrado. A aplicação utiliza serviços com limites de uso e as respostas podem não listar todos os resultados existentes.

### 5. Explore sua carreira

No menu superior, entre em **Minha carreira**.

1. Escolha criar ou editar o objetivo profissional.
2. Informe um título, uma descrição e competências que deseja desenvolver. Por exemplo: aprender desenvolvimento backend, com interesse em PostgreSQL e APIs, escolhendo as competências disponíveis no catálogo.
3. Salve o objetivo e observe a trilha de desenvolvimento.
4. Marque uma etapa como concluída para acompanhar o progresso.
5. Consulte as sugestões de pessoas e projetos relacionados ao seu objetivo.
6. Abra **Explorar meu desenvolvimento com IA** e envie a pergunta sugerida.

O histórico preserva as revisões de objetivos e o progresso anterior. A consulta de carreira do titular funciona diretamente no YouGraph, sem enviar o plano profissional ao modelo externo. Pessoas com experiência relevante não são necessariamente mentores voluntários, e projetos relacionados não representam vagas garantidas.

### 6. Conheça a perspectiva do RH

Saia da conta atual e entre com a identidade demonstrativa de RH. Abra **Visão RH** no menu superior para consultar a distribuição de pessoas e ofertas de mentoria entre os departamentos.

Explore também os projetos interdepartamentais e as consultas do assistente. A intenção é ajudar o RH a conhecer melhor as competências e as relações de colaboração existentes, sem classificar pessoas automaticamente.

### 7. Crie seu próprio perfil (opcional)

A demonstração é suficiente para conhecer o produto. Caso queira testar a persistência dos dados e a criação de um perfil, siga estes passos:

1. Na tela de entrada, escolha a opção de entrar com outra conta e depois a opção de criar perfil.
2. Informe um nome, cargo, departamento, e-mail e senha exclusivos para o teste. A senha deve ter pelo menos dez caracteres.
3. Entre na plataforma e abra seu perfil pelas iniciais no menu superior.
4. Edite a apresentação, registre competências e contribuições e defina um objetivo de carreira.
5. Se desejar aparecer para outras pessoas autorizadas, habilite o compartilhamento nas configurações do perfil. Seu perfil começa privado.
6. Em Minha carreira, você também pode selecionar competências que está disposto a ensinar e salvar sua disponibilidade de mentoria. Remover todas as competências e salvar desativa a oferta.

Contas cadastradas e suas alterações são persistidas no banco, ao contrário das edições das sessões demonstrativas. Para este desafio, utilize informações fictícias, um e-mail de teste e uma senha que não seja utilizada em outros serviços. Evite dados pessoais ou confidenciais.

<details>
<summary>Credenciais públicas da demonstração (login alternativo)</summary>

O acesso direto pelas três identidades não exige senha. Se preferir experimentar o formulário de login tradicional, as contas fictícias são:

| Perfil | E-mail |
| --- | --- |
| Colaborador | `mariana.alves@yougraph.example` |
| Liderança | `lucas.lima@yougraph.example` |
| RH | `mariana.lima@yougraph.example` |

Senha pública das três identidades demonstrativas: `Universo2027!`

Essas credenciais pertencem exclusivamente à demonstração.

</details>

## Como o YouGraph funciona

A plataforma reúne três elementos: o diretório profissional, o grafo que conecta seus registros e o assistente que facilita a busca. Os colaboradores registram experiências e competências, participam de projetos de diferentes áreas e podem oferecer mentoria. RH e liderança podem explorar esse conhecimento dentro das permissões disponíveis.

O grafo é construído a partir dos vínculos registrados entre colaboradores, projetos e competências. A inteligência artificial interpreta perguntas e utiliza ferramentas de recuperação estruturada para consultar o conhecimento autorizado. O backend verifica os registros e identificadores usados nas respostas e nas ações de exploração.

```mermaid
flowchart LR
    A[Colaborador] --> B[YouGraph - React e Canvas]
    B --> C[API Express]
    C --> D[(PostgreSQL / Neon)]
    C --> E[Assistente e ferramentas de recuperação]
    E --> D
    E <--> F[Groq - GPT-OSS 20B]
    E --> C
```

A arquitetura é inspirada na ideia de combinar recuperação de conhecimento e relações de um grafo. O armazenamento é relacional, em PostgreSQL, e a visualização é feita em Canvas. O YouGraph não depende de treinamento próprio de um modelo nem de um banco de grafos dedicado.

### Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Interface | React, TypeScript, Vite e Canvas |
| API | Node.js, Express e TypeScript |
| Dados | PostgreSQL e Prisma |
| Inteligência artificial | GroqCloud, GPT-OSS 20B e ferramentas de recuperação |
| Hospedagem | Vercel e Neon |
| Desenvolvimento e testes | Docker, pnpm, Vitest, Playwright e OpenSpec |

## Avaliação do protótipo

O catálogo foi construído com informações fictícias para representar uma organização com várias áreas e projetos compartilhados.

| Catálogo sintético | Quantidade |
| --- | ---: |
| Colaboradores | 150 |
| Departamentos | 5 |
| Projetos | 40 |
| Competências | 110 |
| Participações em projetos | 400 |
| Ofertas de mentoria | 26 |
| Pares únicos de colaboração | 1.424 |

Foi criado um conjunto de 40 casos de avaliação, com gabarito independente. Os resultados abaixo descrevem a versão avaliada `f7de65c`.

| Indicador | Resultado |
| --- | ---: |
| Testes automatizados aprovados | 104 |
| Testes reprovados / ignorados | 0 / 2 |
| Verificações públicas de disponibilidade | 6/6 |
| Tarefas estruturais aprovadas pelas ferramentas de recuperação | 33/35 |
| Precision (micro), recuperação determinística | 98,51% |
| Recall integral (micro), recuperação determinística | 60,27% |
| F1 (micro), recuperação determinística | 74,79% |

A precisão indica quantos resultados recuperados eram relevantes. A cobertura considera o conjunto integral esperado, inclusive em consultas que aceitam exemplos, e é afetada pelo limite de resultados e por falhas de combinação de filtros encontradas nos testes. Nas três baterias locais (ferramentas, assistente determinístico e integração simulada), o sistema reconheceu 4 de 4 casos sem evidência.

Essas métricas não são uma avaliação do desempenho do modelo Groq. A bateria formal com o LLM real, a revisão humana das respostas e a comparação de tempo entre os métodos de busca ficaram pendentes. A validação automatizada de PostgreSQL e navegador também não pôde ser concluída no ambiente experimental. O protótipo foi homologado manualmente, e as verificações públicas são de uma execução pontual, não um teste de carga ou de disponibilidade contínua.

Para conhecer a metodologia, os resultados completos e as limitações, consulte [a avaliação experimental](evaluation/README.md), o [relatório técnico](evaluation/reports/technical-report.md) e as [evidências para a apresentação](evaluation/reports/presentation-evidence.md).

## Privacidade e uso responsável

- O catálogo inicial não contém registros reais de funcionários da YouShop.
- Perfis cadastrados começam privados e o compartilhamento é voluntário.
- O título de um objetivo pode ser compartilhado explicitamente; a descrição, a trilha, o progresso e o histórico permanecem privados.
- A mentoria é uma oferta voluntária e pode ser desativada.
- A plataforma não realiza rankings de funcionários nem decide contratações, promoções ou avaliações de desempenho.

O YouGraph é um protótipo de descoberta de conhecimento. A hipótese de redução do esforço de busca ainda precisa ser investigada em um piloto com usuários reais.

## Executar localmente (desenvolvedores)

Esta seção é opcional. Para experimentar a aplicação publicada, basta [acessar o protótipo](https://yougraph-mu.vercel.app/).

Requisitos: Node.js 22.12 ou superior, pnpm 12.23.0 e Docker Compose.

```bash
git clone https://github.com/edu74narut/YouGraph.git
cd YouGraph
npm install --global pnpm@12.23.0
test -e .env || cp .env.example .env
pnpm install --frozen-lockfile
docker compose up -d --wait db
pnpm demo:dev
```

O comando `pnpm demo:dev` prepara as migrations e os dados sintéticos antes de iniciar o ambiente de desenvolvimento. Abra `http://127.0.0.1:5173`. A API utiliza a porta 3000 e o PostgreSQL local utiliza a porta 54329. Para um banco já preparado, utilize `pnpm dev`.

Para servir o frontend e a API no mesmo processo, após aplicar as migrations e executar o seed, encerre o servidor de desenvolvimento que estiver na porta 3000 e utilize:

```bash
docker compose up -d --build app
```

Nesse modo, abra `http://127.0.0.1:3000`. Os endpoints de saúde são `/api/health/live` e `/api/health/ready`.

Para habilitar o LLM localmente, configure as variáveis `AI_ENABLED=true`, `AI_PROVIDER=groq`, `AI_MODEL=openai/gpt-oss-20b` e uma chave própria em `AI_API_KEY` no `.env`. Nunca publique esse arquivo ou suas credenciais. Sem o LLM, a aplicação permite consultas determinísticas ao catálogo. Com a API local em execução e a integração configurada, `node scripts/ai-smoke.mjs --real` permite verificar a integração real.

### Publicação

O protótipo está hospedado na Vercel, com frontend e API em projetos separados e PostgreSQL no Neon. O frontend encaminha as requisições `/api` para o backend. Para uma nova implantação, configure a conexão `DATABASE_URL`, a conexão direta `DIRECT_DATABASE_URL` para migrations quando necessário e a origem pública `APP_ORIGIN`, conforme o [guia de deploy](docs/deploy.md). Não use o banco de produção para experimentos ou seeds de teste.

### Testes e documentação

```bash
pnpm check
docker compose config --quiet
pnpm spec:check
```

Para os testes de navegador, prepare um banco local de teste, execute as migrations, o seed e o build. Instale as dependências E2E e o Chromium conforme [o guia de avaliação](evaluation/README.md). Utilize exclusivamente um banco descartável nos testes de integração que modificam dados. Depois de preparar esse ambiente, os comandos são:

```bash
npm --prefix tests/e2e install --no-package-lock
npm --prefix tests/e2e exec -- playwright install chromium
AI_ENABLED=false pnpm test:e2e
```

Para verificar os endpoints públicos sem alterar dados:

```bash
node evaluation/scripts/smoke.mjs --public
```

| Documento | Conteúdo |
| --- | --- |
| [Arquitetura](docs/arquitetura.md) | Organização técnica do sistema |
| [Requisitos](docs/requisitos.md) | Escopo e regras de negócio |
| [PRODUCT.md](PRODUCT.md) e [DESIGN.md](DESIGN.md) | Diretrizes de produto e design |
| [Assistente](docs/ai/assistente-v1.md) | Contrato e funcionamento da IA |
| [Deploy](docs/deploy.md) | Infraestrutura e publicação |
| [Avaliação experimental](evaluation/README.md) | Reprodução dos experimentos |
| [Roadmap](docs/roadmap.md) e [OpenSpec](openspec/changes/) | Histórico de desenvolvimento |

O frontend está em `apps/web`, o backend em `apps/api` e os contratos compartilhados em `packages/contracts`. Os experimentos estão em `evaluation/` e os testes de navegador em `tests/e2e/`.

### Ferramentas de desenvolvimento

O projeto utiliza OpenSpec 1.9.0 para organizar especificações e mudanças. No Codex, as skills `$openspec-propose` e `$openspec-apply-change` auxiliam na criação e implementação de mudanças aprovadas. As skills do projeto estão em `.agents/skills/`.

Para instalar a skill de revisão visual Impeccable neste projeto, execute `pnpm design:install`. O instalador fixado utiliza a versão 4.11.1. Recarregue o Codex e utilize `$impeccable critique` ou `$impeccable audit` com a tela desejada. Consulte [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md) e a [referência visual](docs/reference/yougraph-v2.6.html).

---

Desenvolvido por **Eduardo Feliciano** para o Desafio de Inovação YouShop 2027.

[Acessar o YouGraph](https://yougraph-mu.vercel.app/) · [Código-fonte](https://github.com/edu74narut/YouGraph)
