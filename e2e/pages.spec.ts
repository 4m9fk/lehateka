import { expect, test } from '@playwright/test';

test('GitHub Pages · установка и запуск игры без сети из подпапки', async ({ page, context }) => {
  const root = 'http://127.0.0.1:4184/lehateka/';
  await page.goto(root);
  await expect(page.getByRole('status')).toHaveText('Готово к игре без интернета');
  expect(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)).toBe(root);
  await context.setOffline(true);
  await page.close();
  const game = await context.newPage();
  const response = await game.goto(root + '#/choice');
  expect(response?.fromServiceWorker()).toBe(true);
  await expect(game.locator('h1')).toHaveText('Что выберешь?');
  await game.locator('.cover img').evaluate((image) => (image as HTMLImageElement).decode());
  await game.getByRole('link', { name: 'В каталог' }).tap();
  await expect(game.locator('.tile')).toHaveCount(7);
  expect(new URL(game.url()).pathname).toBe('/lehateka/');
});
