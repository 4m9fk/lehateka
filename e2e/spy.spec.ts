import { test, expect } from '@playwright/test';

test('первая партия без сети после загрузки только каталога', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText('Готово к игре без интернета');
  await expect(page.locator('.tile .meta')).toHaveText([
    '3–12',
    '3–12',
    '2–16',
    '2–16',
    '2–16',
    '2–16',
    '2–16',
  ]);
  await context.setOffline(true);
  await page.close();
  const game = await context.newPage();
  const response = await game.goto('/');
  expect(response?.fromServiceWorker()).toBe(true);
  await expect(game.getByRole('status')).toHaveText('Готово к игре без интернета');
  const press = async (name: string | RegExp) => game.getByRole('button', { name }).tap();
  await press(/Кто шпион/);
  await expect(game.locator('.cover')).toContainText('3–12 игроков');
  await press('Игроки меньше');
  await press('Игроки меньше');
  await expect(game.getByRole('button', { name: 'Игроки меньше' })).toBeDisabled();
  await press('150 локаций');
  await expect(game.getByRole('listitem')).toHaveCount(150);
  await press('Понятно');
  await press('Город');
  await press('15 локаций');
  await expect(game.getByRole('listitem')).toHaveCount(15);
  await press('Понятно');
  await press('К составу игроков');
  await press('Начать раздачу');
  for (let round = 0; round < 2; round++) {
    let spy = 0;
    const locations = new Set<string>();
    for (let n = 1; n <= 3; n++) {
      await expect(game.locator('.pass')).toContainText('Игроку № ' + n);
      await game.locator('.pass img').evaluate((img) => (img as HTMLImageElement).decode());
      await press(/Показать роль/);
      const role = await game.locator('h1').innerText();
      if (role === 'Ты шпион!') spy = n;
      else locations.add(role);
      await press(/Скрыть и/);
    }
    expect(spy).toBeGreaterThan(0);
    expect(locations.size).toBe(1);
    await press('Перейти к голосованию');
    await press('Игрок № ' + spy);
    await press('Подтвердить выбор');
    await expect(game.locator('main')).not.toContainText([...locations][0]);
    await press('Показать локацию');
    await expect(game.locator('h1')).toHaveText([...locations][0]);
    await press('Да, угадал');
    await expect(game.locator('h1')).toHaveText('Победил шпион!');
    await press('Ещё раунд');
  }
  await game.reload();
  await expect(game.locator('h1')).toHaveText('Кто шпион?');
  await expect(game.locator('output').first()).toHaveText('3');
  await expect(game.getByRole('button', { name: 'Город' })).toHaveAttribute('aria-pressed', 'true');
  await game.locator('.cover img').evaluate((img) => (img as HTMLImageElement).decode());
});

test('после обрыва загрузки предлагает повторную подготовку', async ({ page, context }) => {
  await context.route('**/lyokha/host.png', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('Не удалось');
  await context.unroute('**/lyokha/host.png');
  await page.getByRole('button', { name: 'Повторить загрузку' }).tap();
  await expect(page.getByRole('status')).toHaveText('Готово к игре без интернета');
});

test('на небольшом экране второе касание не раскрывает следующую роль', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await page.getByRole('button', { name: /Кто шпион/ }).tap();
  await page.getByRole('button', { name: 'К составу игроков' }).tap();
  await page.getByRole('button', { name: 'Начать раздачу' }).tap();
  await page.getByRole('button', { name: /Показать роль/ }).tap();
  const hide = page.getByRole('button', { name: 'Скрыть и передать' });
  await hide.scrollIntoViewIfNeeded();
  const box = (await hide.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.touchscreen.tap(x, y);
  await page.touchscreen.tap(x, y);
  await expect(page.locator('.pass')).toContainText('Игроку № 2');
});

test('все колоды открываются без сети и показывают следующую карточку', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText('Готово к игре без интернета');
  await context.setOffline(true);
  await page.reload();
  const dialog = page.getByRole('dialog');
  const previews = page.locator('.tile:not([data-game="spy"])');
  await expect(previews).toHaveCount(6);
  for (const tile of await previews.all()) {
    await tile.tap();
    await page.getByRole('button', { name: 'Посмотреть карточки' }).tap();
    await expect(dialog).toContainText('1 из ');
    const card = dialog.locator('section strong').first();
    const first = await card.innerText();
    await dialog.getByText('Следующая карточка').tap();
    await expect(card).not.toHaveText(first);
    await dialog.getByText('К настройкам').tap();
    await page.getByRole('link', { name: 'В каталог' }).tap();
  }
});

test('имена общие для игр, переживают перезагрузку и сохраняют запасные места', async ({ page }) => {
  await page.goto('/');
  const press = async (name: string | RegExp) => page.getByRole('button', { name }).tap();
  const field = (n: number) => page.getByRole('textbox', { name: 'Имя игрока № ' + n, exact: true });
  await press('Имена игроков');
  await field(1).fill('  Лёша  ');
  await field(2).fill('Лёша');
  await field(16).fill('Саша');
  await press('Сохранить');
  await page.reload();
  await press(/Кто шпион/);
  await press('Игроки меньше');
  await press('Игроки меньше');
  await press('Имена игроков');
  await expect(field(1)).toHaveValue('Лёша');
  await expect(page.getByRole('textbox')).toHaveCount(3);
  await press('Сохранить');
  await press('К составу игроков');
  await expect(page.getByRole('textbox')).toHaveCount(3);
  await field(3).fill('Маша');
  await press('Начать раздачу');
  const labels = ['Лёша · № 1', 'Лёша · № 2', 'Маша · № 3'];
  let spy = '';
  for (const name of labels) {
    await expect(page.locator('.pass')).toContainText(name);
    await press(/Показать роль/);
    await expect(page.locator('main header')).toContainText(name);
    if ((await page.locator('h1').innerText()) === 'Ты шпион!') spy = name;
    await press(/Скрыть и/);
  }
  await press('Перейти к голосованию');
  await expect(page.locator('.players button')).toHaveText(labels);
  await press(spy);
  await press('Подтвердить выбор');
  await expect(page.locator('h1')).toHaveText(spy);
  await press('Показать локацию');
  await press('Нет, не угадал');
  await expect(page.locator('.answers')).toContainText(spy);
  await press('Изменить настройки');
  await page.locator('summary').tap();
  await press('Сбросить настройки');
  await page.getByRole('link', { name: 'В каталог' }).tap();
  await press(/Алиас/);
  await press('Имена игроков');
  await expect(field(3)).toHaveValue('Маша');
  await field(3).fill('');
  await press('Сохранить');
  await page.getByRole('link', { name: 'В каталог' }).tap();
  await press('Имена игроков');
  await expect(field(16)).toHaveValue('Саша');
  await expect(field(3)).toHaveValue('');
});
