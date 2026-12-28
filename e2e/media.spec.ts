import { expect, test } from '@playwright/test';

declare global {
  interface Window {
    toneCount: number;
  }
}

test.use({ deviceScaleFactor: 3, viewport: { width: 430, height: 932 } });

test('для экрана 3× хватает разрешения обложек и карточек без сети', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText('Готово к игре без интернета');
  await context.setOffline(true);
  await page.reload();
  const checkImages = async (count: number) => {
    const images = page.locator('img:visible');
    await expect(images).toHaveCount(count);
    for (const image of await images.all()) {
      const ratio = await image.evaluate(async (element: HTMLImageElement) => {
        await element.decode();
        return element.naturalHeight / (element.clientHeight * devicePixelRatio);
      });
      expect(ratio).toBeGreaterThanOrEqual(1);
    }
  };
  await checkImages(7);
  await page.locator('[data-game=spy]').tap();
  await page.getByRole('button', { name: 'К составу игроков' }).tap();
  await page.getByRole('button', { name: 'Начать раздачу' }).tap();
  await checkImages(1);
  await page.locator('.pass').tap();
  await checkImages(1);
});

test('общий выключатель звуков сохраняется между играми и после перезагрузки', async ({ page }) => {
  await page.addInitScript(() => {
    window.toneCount = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      start.call(this, when);
      window.toneCount++;
    };
  });
  const tones = () => page.evaluate(() => window.toneCount);
  const toggle = page.getByRole('button', { name: 'Звуки игры' });
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText('Готово к игре без интернета');
  await page.context().setOffline(true);
  expect(await tones()).toBe(0);
  await page.locator('[data-game=spy]').tap();
  expect(await tones()).toBe(1);
  await toggle.tap();
  await page.getByRole('link', { name: 'В каталог' }).tap();
  await page.locator('[data-game=words]').tap();
  expect(await tones()).toBe(1);
  await page.clock.install();
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'К составу игроков' }).tap();
  await page.getByRole('button', { name: 'Начать игру' }).tap();
  expect(await tones()).toBe(0);
  await toggle.tap();
  await page.locator('.pass').tap();
  await page.getByRole('button', { name: 'Угадали +1' }).tap();
  await page.getByRole('button', { name: /Пропуск/ }).tap();
  expect(await tones()).toBe(4);
  await toggle.tap();
  await page.clock.fastForward(61000);
  await expect(page.locator('h1')).toHaveText('Ход окончен');
  expect(await tones()).toBe(4);
});
