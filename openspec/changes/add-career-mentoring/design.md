## Context

Carreira e mentoria compõe a demonstração de 29 de novembro de 2026.

## Decisions

Um plano por persona no escopo da sessão com objetivo, competências e ações em estados simples. Uma árvore de habilidades reutiliza os dados em lista acessível. Mentoria tem oferta ativa e revogação.

## Minha carreira

Cada objetivo registra título, descrição e competências escolhidas do catálogo. A trilha usa essas competências ou referências encontradas no texto. Alterações arquivam a revisão anterior com o progresso, e cada etapa muda de estado de forma independente. No PostgreSQL a atualização bloqueia a linha do titular e, na demonstração, a linha da sessão. O campo de progresso anterior continua disponível e o objetivo existente é lido como primeira revisão.

O perfil compartilhado só exibe o título mediante publicação explícita da revisão atual. A pergunta predefinida abre o assistente sem enviar uma requisição. Após o envio, o assistente consulta o catálogo autorizado no backend do YouGraph e identifica o resultado como consulta sem LLM. O seletor de mentoria aceita competências existentes e a oferta pode ser revogada removendo todas e salvando.
