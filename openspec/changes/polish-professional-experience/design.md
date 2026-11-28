# Design

Reutilizar os tokens CSS atuais e controles React pequenos. `SelectField` estiliza o elemento select nativo para preservar navegação por teclado e leitores de tela. `ShareSwitch` usa checkbox semântico como switch e mantém rótulo textual de estado. Os formulários de perfil, competências, contribuição, objetivo e mentoria usam grupos de campos consistentes, uma coluna em telas estreitas e mensagens de sucesso/erro próximas à ação.

O endpoint continua responsável por autorização e visibilidade. Diretório, contadores, grafo e recuperação da IA consomem o conjunto já autorizado pelo backend; perfis novos continuam privados e o titular mantém acesso ao próprio perfil. Nós de pessoas sem relações recebem somente uma atração posicional fraca para o centro da projeção, sem arestas artificiais.
