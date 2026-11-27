import { expect, test } from '@playwright/test';

test('abre a aplicação e confirma prontidão do PostgreSQL', async ({ page, request }) => {
  const ready = await request.get('/api/health/ready');
  expect(ready.status()).toBe(200);
  expect(await ready.json()).toMatchObject({ database: 'available' });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'YouGraph' })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Banco de dados conectado.');
});
