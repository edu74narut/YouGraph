# Requisitos: experiência profissional

## ADDED Requirements

### Requirement: Controles profissionais consistentes
Os formulários de cadastro, perfil, competências, contribuições, projetos, objetivos, progresso e mentoria MUST usar a tipografia, cores, bordas, espaçamento, foco e feedback definidos no design system existente. O seletor de departamento MUST ser acessível por teclado e mostrar estados de foco, hover, seleção e desativação. Em telas estreitas, grupos de campos devem se reorganizar sem overflow.

#### Cenário: selecionar departamento no cadastro
- DADO que uma pessoa está criando uma conta
- QUANDO navegar pelo seletor de departamento com teclado
- ENTÃO pode escolher uma opção e ver foco e seleção com o destaque lima
- E o campo mantém o mesmo alinhamento e estilo do campo de cargo

### Requirement: Estado de compartilhamento compreensível
O titular MUST poder identificar e alterar o estado privado/compartilhado do perfil com um switch acessível. A interface MUST explicar que o perfil privado continua visível ao titular e que o compartilhamento permite encontrá-lo por outros colaboradores autorizados.

#### Cenário: alternar privacidade
- DADO um perfil privado ou compartilhado
- QUANDO o titular alterna o switch
- ENTÃO a interface anuncia o novo estado e confirma o resultado após salvar
- E oferece feedback de erro ou carregamento quando aplicável

### Requirement: Visibilidade autorizada e nó isolado
Perfis novos MUST iniciar privados. Diretório, busca, grafo, agregados e recuperação da IA MUST omitir o perfil e suas participações para os demais até compartilhamento explícito. O titular mantém acesso ao próprio perfil privado. Nós sem relações comprovadas MUST permanecer na região visual do departamento sem relações artificiais.

#### Cenário: novo perfil privado e posterior compartilhamento
- DADO que um colaborador criou um perfil privado
- QUANDO consulta o próprio diretório
- ENTÃO seu perfil está presente
- E uma sessão de outra pessoa não o encontra no diretório nem na recuperação da IA
- QUANDO o titular compartilha o perfil
- ENTÃO o perfil passa a estar visível às demais sessões autorizadas e aos respectivos contadores
- QUANDO o titular desativa o compartilhamento
- ENTÃO o perfil volta a ser omitido para as demais sessões
