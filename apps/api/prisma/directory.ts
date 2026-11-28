const areas = [
  [
    'tech',
    'Tecnologia',
    'Engenharia de software',
    'Engenharia de plataforma',
    'React|TypeScript|PostgreSQL|Arquitetura|Node.js|SQL|Testes|Git|Docker|APIs|Observabilidade|Redis|Filas|Acessibilidade web|CSS|CI/CD|Linux|Segurança web|Shell|Telemetria|GraphQL|Modelagem relacional',
  ],
  [
    'prod',
    'Produto',
    'Design de produto',
    'Pesquisa de produto',
    'Discovery|Figma|Pesquisa UX|Prototipagem|Design system|Roadmap|Análise de funil|Entrevistas|Design de serviço|Jornadas|Usabilidade|JTBD|Priorização|Instrumentação|Métricas de produto|Wireframes|Facilitação|Experimentação|Microcopy|Arquitetura da informação|Pesquisa quantitativa|Design inclusivo',
  ],
  [
    'rh',
    'Recursos Humanos',
    'Desenvolvimento de pessoas',
    'Educação corporativa',
    'Onboarding|Mentoria|PDI|Desenho instrucional|Aprendizagem|Facilitação de grupos|Pesquisa de clima|Capacitação|Trilhas formativas|Comunicação interna|Escuta ativa|Gestão de programas|Feedback|Formação de líderes|Mediação|Integração|Acolhimento|Gestão de conhecimento|Comunidades de prática|Oficinas|Curadoria de conteúdo|Avaliação formativa',
  ],
  [
    'ops',
    'Operações',
    'Planejamento operacional',
    'Melhoria contínua',
    'Logística|Planejamento|Lean|SLA|Gestão de estoque|Qualidade|Processos|Auditoria operacional|Kanban|Compras|Mapeamento de fluxo|Inventário|Previsão de demanda|BPMN|Atendimento|Documentação|Gestão de incidentes|Distribuição|Roteirização|Capacidade|Análise de causa|Controle estatístico',
  ],
  [
    'mkt',
    'Marketing',
    'Estratégia de marca',
    'Inteligência de mercado',
    'SEO|Conteúdo|CRM|Campanhas|Copywriting|Branding|Mídia paga|Segmentação|Comunicação visual|Pesquisa de mercado|Growth|E-mail marketing|Storytelling|Direção de arte|Social listening|Mídia orgânica|Calendário editorial|Análise de canais|Posicionamento|Produção audiovisual|Eventos|Comunidades',
  ],
] as const;

const first =
  'Mariana Ana Lucas Davi Clara Helena Rafael Lívia Pedro Caio Elisa Laura Tiago Sofia André Bruna Miguel Isadora Igor Nina Hugo Bia Felipe Luana Vitor Joana Arthur Cora Diego Lara'.split(
    ' ',
  );
const last = [
  'Alves',
  'Moraes',
  'Costa',
  'Nunes',
  'Lima',
  'Reis',
  'Duarte',
  'Freitas',
  'Prado',
  'Matos',
];
const initiatives = [
  'Checkout integrado',
  'Ateliê de descoberta',
  'Jornada de chegada',
  'Rede de distribuição',
  'Voz da marca',
  'Portal de conhecimento',
  'Mapa de oportunidades',
  'Experiência de parceiros',
];
const themes = ['Piloto', 'Expansão', 'Integração', 'Pesquisa', 'Evolução'];

export function makeDirectory() {
  const departments = areas.map(([id, name]) => ({ id, slug: id, name }));
  const people = areas.flatMap(([departmentId, , roleA, roleB, terms], a) =>
    Array.from({ length: 30 }, (_, i) => {
      const catalog = terms.split('|');
      const skills = Array.from({ length: 5 }, (_, k) => catalog[(i + k * 3) % catalog.length]!);
      const role =
        departmentId === 'prod' && i === 2
          ? 'Liderança de produto'
          : [roleA, roleB][i % 2] + ' · ' + ['Júnior', 'Pleno', 'Sênior'][i % 3];
      return {
        id: departmentId + '-' + i,
        departmentId,
        name: first[i] + ' ' + last[(i + a * 2) % 10],
        role,
        bio: [
          'Minha especialidade é ' +
            skills[0] +
            '. Em projetos de engenharia, conecto decisões de implementação aos relatos de quem usa o produto.',
          'Estudo como as pessoas usam nossos produtos. Tenho trabalhado com ' +
            skills[0] +
            ' e ' +
            skills[1] +
            ' para orientar a próxima rodada de descoberta.',
          'Desenvolvo experiências de aprendizagem para quem chega à organização e quem quer mudar de área. Minha prática recente envolve ' +
            skills[0] +
            '.',
          'Acompanho o caminho de um pedido entre equipes. Uso ' +
            skills[0] +
            ' e ' +
            skills[1] +
            ' para investigar atrasos e testar melhorias.',
          'Cuido da comunicação com diferentes públicos. Tenho experiência em ' +
            skills[0] +
            ' e costumo compartilhar os aprendizados de campanha com Produto.',
        ][a]!,
        skills,
        softSkill: [
          'Colaboração · facilitou uma retrospectiva entre os times participantes.',
          'Comunicação · apresentou os resultados de uma rodada de pesquisa às equipes parceiras.',
          'Escuta ativa · consolidou sugestões de colegas em um plano de melhoria.',
          'Facilitação · conduziu uma oficina para definir os próximos experimentos.',
        ][i % 4]!,
        certificate: 'Formação aplicada em ' + skills[2],
        trajectory: ['2023 · Início na área de ' + roleA, '2025 · Especialização em ' + skills[1]],
        goal: 'Aprofundar minha prática em ' + skills[3],
        mentor: i % 6 === 0 || (departmentId === 'tech' && i === 3),
      };
    }),
  );
  const projects = Array.from({ length: 40 }, (_, i) => ({
    id: 'projeto-' + i,
    departmentId: areas[i % areas.length]![0]!,
    name: initiatives[i % 8] + ' · ' + themes[Math.floor(i / 8)],
    description: [
      'Redesenhar a experiência de pagamento com testes entre tecnologia e produto.',
      'Validar hipóteses de produto com pesquisa e protótipos.',
      'Conectar novos colegas às pessoas e práticas da organização.',
      'Melhorar a previsibilidade das entregas.',
      'Investigar como os públicos percebem nossa comunicação.',
      'Documentar conhecimentos para uso entre departamentos.',
      'Identificar oportunidades de colaboração.',
      'Facilitar o acesso dos parceiros aos serviços da organização.',
    ][i % 8]!,
    period: i % 3 === 0 ? 'Fev – Jun 2026' : 'Jul – Dez 2026',
    status: i % 3 === 0 ? 'Concluído' : 'Em andamento',
    technologies:
      i % 8 === 0
        ? ['React', 'PostgreSQL', 'TypeScript']
        : areas[i % 5]![4].split('|').slice(i % 14, (i % 14) + 3),
  }));
  const workload = new Map<string, number>();
  const memberships = projects.flatMap((project, i) => {
    const assigned = new Set<string>();
    return Array.from({ length: 10 }, (_, slot) => {
      const departmentCount = 3 + (i % 3);
      const a = (i + (slot % departmentCount)) % areas.length;
      const offset = Math.floor(slot / departmentCount);
      const start = (i * 7 + a * 3 + offset * 11) % 30;
      const candidates = Array.from(
        { length: 30 },
        (_, j) => people[a * 30 + ((start + j) % 30)]!,
      ).filter((person) => !assigned.has(person.id));
      const affinity = (person: (typeof people)[number]) =>
        person.skills.filter((skill) => project.technologies.includes(skill)).length;
      candidates.sort(
        (left, right) =>
          (workload.get(left.id) ?? 0) - (workload.get(right.id) ?? 0) ||
          affinity(right) - affinity(left),
      );
      const member = candidates[0]!;
      workload.set(member.id, (workload.get(member.id) ?? 0) + 1);
      assigned.add(member.id);
      return {
        personId: member.id,
        projectId: project.id,
        contribution:
          'Aplicou ' +
          member.skills[0] +
          ' na etapa de ' +
          ['levantamento', 'validação', 'implementação', 'documentação'][offset] +
          ' de ' +
          project.name +
          '.',
      };
    });
  });
  return { departments, people, projects, memberships };
}
