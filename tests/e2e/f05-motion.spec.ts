import { expect, test } from '@playwright/test';

test('centraliza com movimento normal e cede o controle durante o retorno', async ({ page, request }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.svg');
  expect((await request.get('/favicon.svg')).ok()).toBe(true);
  await page.getByRole('button', { name: 'Explorar universo' }).click();
  await page.getByText('Lista', { exact: true }).click();
  await page.getByRole('button', { name: 'Tecnologia', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tecnologia', exact: true })).toBeVisible();
  const map = page.getByLabel(/^Mapa interativo/);
  const sky = page.locator('.atmosphere');
  const bitmap = () => map.evaluate((element) => (element as HTMLCanvasElement).toDataURL());
  const stars = () => sky.evaluate((element) => (element as HTMLCanvasElement).toDataURL());
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  await page.waitForTimeout(650);
  const centered = await bitmap();
  const center = page.getByRole('button', { name: 'Centralizar' });
  await map.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(bitmap).not.toBe(centered);
  await page.getByRole('button', { name: 'Aumentar zoom' }).click();
  await page.waitForTimeout(230);
  const displaced = await bitmap();
  const before = await stars();
  // Both activations happen in one task, before any animation frame can advance.
  const immediate = await center.evaluate((element) => {
    (element as HTMLButtonElement).click();
    (element as HTMLButtonElement).click();
    return document.querySelector<HTMLCanvasElement>('.map-canvas')!.toDataURL();
  });
  expect(immediate).toBe(displaced);
  await expect.poll(bitmap, { intervals: [32, 50, 75] }).not.toBe(displaced);
  await expect.poll(bitmap).toBe(centered);
  await expect.poll(stars).not.toBe(before);

  await map.focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(bitmap).not.toBe(centered);
  await page.keyboard.press('Home');
  await page.waitForTimeout(150);
  await page.keyboard.press('ArrowLeft');
  await map.evaluate(() => new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  ));
  const interrupted = await bitmap();
  expect(interrupted).not.toBe(centered);
  await page.waitForTimeout(950);
  expect(await bitmap()).toBe(interrupted);

  for (const name of ['Projetos', 'Competências', 'Pessoas']) {
    const filter = page.getByRole('button', { name, exact: true });
    await filter.click();
    await expect(filter).toHaveAttribute('aria-pressed', 'true');
  }
  await expect.poll(bitmap).toBe(interrupted);
  await center.click();
  await expect.poll(bitmap).toBe(centered);
});
