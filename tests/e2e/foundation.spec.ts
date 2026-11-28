import { expect, test } from '@playwright/test';

test('explora o universo, consulta registros e registra sua contribuição', async ({
  page,
  request,
}, testInfo) => {
  expect((await request.get('/api/health/ready')).ok()).toBe(true);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Entre no universo.' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('login.png') });
  await page.getByRole('button', { name: 'Explorar universo' }).click();
  await expect(page.getByRole('heading', { name: 'Universo organizacional' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pausar', exact: true })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('universo.png') });
  await page.getByText('Lista', { exact: true }).click();
  await page.getByRole('button', { name: 'Tecnologia', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tecnologia', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Aumentar zoom' }).click();
  await page.getByRole('button', { name: 'Centralizar' }).click();
  await page.getByRole('button', { name: 'Competências', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Buscar colaborador' }).fill('Mariana');
  await page.getByRole('button', { name: 'Mariana Alves', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mariana Alves' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fechar prévia' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('searchbox', { name: 'Buscar colaborador' })).toBeFocused();
  await page.getByRole('searchbox', { name: 'Buscar colaborador' }).fill('Mariana');
  await page.getByRole('button', { name: 'Mariana Alves', exact: true }).click();
  await page.screenshot({ path: testInfo.outputPath('previa.png') });
  await page.getByRole('link', { name: 'Abrir perfil completo' }).click();
  for (const [tab, title] of [
    ['Conexões', 'Conexões por projeto'],
    ['Trajetória', 'Trajetória'],
    ['Projetos', 'Projetos e contribuições'],
    ['Visão geral', 'Sobre'],
  ]) {
    await page.getByRole('button', { name: tab, exact: true }).click();
    const section = page.getByRole('heading', { name: title, exact: true }).locator('xpath=ancestor::section[1]');
    await expect(section).toHaveCSS('border-top-width', '0px');
  }
  await page.getByRole('button', { name: 'Editar apresentação' }).click();
  await expect(page.getByLabel('Apresentação', { exact: true })).toBeFocused();
  await page
    .getByLabel('Apresentação', { exact: true })
    .fill('Sou uma pessoa fictícia testando o perfil.');
  await page.getByRole('button', { name: 'Salvar perfil', exact: true }).click();
  await expect(page.getByText('Sou uma pessoa fictícia testando o perfil.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Editar apresentação' })).toBeFocused();
  await page.getByRole('button', { name: 'Abrir YouGraph AI' }).click();
  await page
    .getByLabel('O que você quer explorar?')
    .fill('Quem tem React e participou do checkout?');
  await page.getByRole('button', { name: 'Consultar registros' }).click();
  await expect(page.getByRole('heading', { name: 'Evidências encontradas' })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar YouGraph AI' }).click();
  await page.getByRole('navigation').getByRole('link', { name: 'Projetos' }).click();
  await page.getByRole('link', { name: /Checkout integrado · Piloto/ }).click();
  await page.getByLabel('Minha contribuição').fill('Coordenei uma oficina entre departamentos.');
  await page.getByRole('button', { name: 'Registrar contribuição' }).click();
  await expect(
    page.getByText('Coordenei uma oficina entre departamentos.', { exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Minha carreira' }).click();
  await expect(page.getByText('Trilha de desenvolvimento')).toBeVisible();
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await page.getByRole('radio', { name: /Recursos Humanos/ }).check();
  await page.getByRole('button', { name: 'Explorar universo' }).click();
  await page.getByRole('link', { name: 'Visão RH' }).click();
  await expect(page.getByRole('rowheader', { name: 'Tecnologia' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('em 390 px percorre as cinco áreas, move a câmera e recompõe a vista inicial', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Explorar universo' }).click();
  for (const area of ['Produto', 'Recursos Humanos', 'Operações', 'Marketing', 'Tecnologia']) {
    await page.getByText('Lista', { exact: true }).click();
    await page.getByRole('button', { name: area, exact: true }).click();
    await expect(page.getByRole('heading', { name: area, exact: true })).toBeVisible();
    if (area !== 'Tecnologia') await page.getByRole('link', { name: '← Universo' }).click();
  }
  const canvas = page.getByLabel(/^Mapa interativo/);
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error('Canvas do departamento ausente');
  const x = bounds.x + bounds.width * 0.51,
    y = bounds.y + bounds.height * 0.54;
  const before = await canvas.screenshot();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 85, y + 45, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
  await expect(page.getByLabel('Fechar prévia')).toHaveCount(0);
  await page.getByRole('button', { name: 'Centralizar' }).click();
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(true);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -160);
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
  await page.screenshot({ path: testInfo.outputPath('departamento-mobile.png') });
});

test('recupera o diretório após indisponibilidade e entra no grafo usando e-mail', async ({
  page,
}) => {
  // Only the first read is interrupted. The retry must reach the seeded server.
  await page.route('**/api/demo/directory', (route) => route.abort('connectionrefused'), {
    times: 1,
  });
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Sua conta não está aqui? Entre com outra conta.' })
    .click();
  await page.getByRole('button', { name: 'Voltar aos acessos demonstrativos' }).click();
  await expect(page.getByRole('radio')).toHaveCount(3);
  await page
    .getByRole('button', { name: 'Sua conta não está aqui? Entre com outra conta.' })
    .click();
  await page.getByLabel('E-mail', { exact: true }).fill('mariana.alves@yougraph.example');
  await page.getByLabel('Senha', { exact: true }).fill('incorreta');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('E-mail ou senha incorretos.');
  await page.getByLabel('Senha', { exact: true }).fill('Universo2027!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
  await expect(page.getByText('Carregando diretório…')).toHaveCount(0);
  const retry = page.waitForResponse(
    (response) => response.url().endsWith('/api/demo/directory') && response.ok(),
  );
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await retry;
  await expect(page.getByRole('heading', { name: 'Universo organizacional' })).toBeVisible();
  await page.getByText('Lista', { exact: true }).click();
  await page.getByRole('button', { name: 'Tecnologia', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Buscar colaborador' }).fill('Mariana');
  await page.getByRole('button', { name: 'Mariana Alves', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Abrir perfil completo' })).toBeVisible();
});

test('registra Home e cinco escalas com os controles fixos', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Explorar universo' }).click();
  await expect(page.getByRole('heading', { name: 'Universo organizacional' })).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
    await document.fonts.load('500 12px "Atlas Sans"');
  });
  await page.screenshot({ path: testInfo.outputPath('universo-f012.png') });
  await page.getByText('Lista', { exact: true }).click();
  await page.getByRole('button', { name: 'Tecnologia', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tecnologia', exact: true })).toBeVisible();
  const canvas = page.getByLabel(/^Mapa interativo/);
  const controls = page.getByRole('button', { name: 'Centralizar' });
  const initial = await controls.boundingBox();
  for (const zoom of [0.35, 0.5, 1, 2, 4]) {
    await controls.click();
    await canvas.evaluate((el, factor) => {
      const rect = el.getBoundingClientRect(),
        steps = Math.ceil(Math.abs(Math.log(factor)) / 0.35);
      for (let i = 0; i < steps; i++)
        el.dispatchEvent(
          new WheelEvent('wheel', {
            deltaY: -Math.log(factor) / steps / 0.002,
            clientX: rect.x + rect.width / 2,
            clientY: rect.y + rect.height / 2,
            cancelable: true,
          }),
        );
      return new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    }, zoom);
    expect(await controls.boundingBox()).toEqual(initial);
    await page.screenshot({
      path: testInfo.outputPath('tecnologia-' + Math.round(100 * zoom) + '.png'),
    });
  }
});

test('abre evidências de Tecnologia e Produto no mesmo grafo', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Explorar universo' }).click();
  await page.getByRole('button', { name: 'Abrir YouGraph AI' }).click();
  await page
    .getByLabel('O que você quer explorar?')
    .fill('Quais colaboradores de Tecnologia e Produto já trabalharam juntos?');
  await page.getByRole('button', { name: 'Consultar registros' }).click();
  await page.getByRole('button', { name: 'Ver no grafo' }).click();
  await expect(page.getByRole('heading', { name: 'Grafo de evidências' })).toBeVisible();
  await page.getByText('Lista', { exact: true }).click();
  await expect(page.locator('.node-list button').first()).toBeVisible();
  await page.getByRole('button', { name: 'Restaurar universo' }).click();
  await expect(page.getByRole('heading', { name: 'Universo organizacional' })).toBeVisible();
});

test('revisa a trilha e abre o assistente sob demanda em 390 px', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let queries = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/demo/assistant')) queries++;
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Explorar universo' }).click();
  await page.getByRole('link', { name: 'Minha carreira' }).click();
  await page.getByRole('button', { name: 'Editar objetivo' }).click();
  const title = page.getByLabel('Título', { exact: true });
  await expect(title).toBeFocused();
  await title.fill('Praticar React com colegas');
  await page.getByRole('button', { name: 'Salvar objetivo' }).click();
  await expect(page.getByRole('heading', { name: 'Praticar React com colegas' })).toBeVisible();
  await page.getByRole('checkbox', { name: /Aplicar o aprendizado/ }).check();
  await expect(page.getByText('1 de 3 etapas concluídas')).toBeVisible();
  await expect(page.getByText('33%')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: /Aplicar o aprendizado/ })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: /Mapear conhecimentos/ })).not.toBeChecked();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({ path: testInfo.outputPath('carreira-mobile.png'), fullPage: true });
  const assistant = page.getByRole('button', { name: 'Explorar meu desenvolvimento com IA' });
  await assistant.click();
  await expect(page.getByLabel('O que você quer explorar?')).toBeFocused();
  await expect(page.getByLabel('O que você quer explorar?')).toHaveValue(/meu objetivo profissional/);
  expect(queries).toBe(0);
  await page.keyboard.press('Escape');
  await expect(assistant).toBeFocused();
});

test('encontra projetos de Marketing e edita mentoria com competências do catálogo', async ({ page }) => {
  await page.goto('/');
  const origin = new URL(page.url()).origin;
  const headers = { origin };
  const created = await page.request.post('/api/demo/register', { headers, data: {
    name: 'Colaboradora F04.3', email: 'e2e-f043-' + Date.now() + '@example.test',
    password: 'senha-sintetica-f043', confirmPassword: 'senha-sintetica-f043',
    departmentId: 'tech', role: 'Engenharia',
  } });
  expect(created.ok()).toBe(true);
  try {
    await page.goto('/#/projetos');
    await page.reload();
    await page.getByRole('searchbox', { name: 'Buscar por nome, área responsável ou competência' }).fill('Marketing');
    await page.getByRole('link', { name: /Marketing · / }).first().click();
    await expect(page.getByRole('link', { name: 'Tecnologia', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Explorar no grafo' }).click();
    await expect(page.getByRole('heading', { name: 'Grafo de evidências' })).toBeVisible();
    await page.getByRole('link', { name: 'Minha carreira' }).click();
    const picker = page.getByRole('group', { name: 'Competências que posso orientar' });
    for (const name of ['React', 'Git']) {
      await picker.getByRole('searchbox').fill(name);
      await picker.getByRole('button', { name, exact: true }).click();
    }
    await page.getByRole('button', { name: 'Salvar disponibilidade' }).click();
    await expect(page.getByText('Disponibilidade ativa', { exact: true })).toBeVisible();
    await page.reload();
    for (const name of ['React', 'Git'])
      await picker.getByRole('button', { name: 'Remover ' + name }).click();
    await page.getByRole('button', { name: 'Salvar disponibilidade' }).click();
    await expect(page.getByText('Disponibilidade desativada', { exact: true })).toBeVisible();
  } finally {
    await page.request.delete('/api/demo/account', { headers });
  }
});
