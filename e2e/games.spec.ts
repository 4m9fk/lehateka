import { test, expect, type Page } from '@playwright/test';

test.beforeEach(async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText('Готово к игре без интернета');
  await context.setOffline(true);
  await page.reload();
});

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}

async function start(page: Page) {
  await button(page, 'К составу игроков →').tap();
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Кто играет?');
  await button(page, 'Начать игру').tap();
}

async function pair(page: Page) {
  await button(page, 'Игроки меньше').tap();
  await button(page, 'Игроки меньше').tap();
  await expect(button(page, 'Игроки меньше')).toBeDisabled();
}

test('Подмена вопроса · двое из шести, скрытие вопроса, голосование и повтор', async ({ page }) => {
  await page.locator('[data-game=swap]').tap();
  await button(page, 'Игроки больше').tap();
  await page.getByLabel('Кому подменить вопрос').selectOption('2');
  await page.getByText('Настроить правила').tap();
  await page.getByLabel('Тип ответа').selectOption('free');
  await page.getByLabel('Предупредить о подмене').check();
  await start(page);
  const suspects: number[] = [];
  const questions: string[] = [];
  for (let n = 1; n <= 6; n++) {
    await expect(page.locator('.pass')).toContainText('Игроку № ' + n);
    await page.locator('.pass').tap();
    const question = await page.locator('h1').innerText();
    questions.push(question);
    if (n === 1) {
      await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
      await expect(page.locator('main')).not.toContainText(question);
      await page.locator('.pass').tap();
      await expect(page.locator('h1')).toHaveText(question);
    }
    if (await page.getByText(/У тебя подмена/).count()) suspects.push(n);
    await page.locator('main footer .primary').tap();
  }
  expect(suspects).toHaveLength(2);
  expect(new Set(questions).size).toBe(2);
  const other = questions[suspects[0] - 1];
  expect(questions.filter((text) => text === other)).toHaveLength(2);
  await expect(page.locator('main')).not.toContainText(other);
  await button(page, 'Перейти к голосованию').tap();
  await button(page, 'Игрок № ' + suspects[0]).tap();
  await expect(button(page, 'Подтвердить выбор')).toBeDisabled();
  await button(page, 'Игрок № ' + suspects[1]).tap();
  await button(page, 'Подтвердить выбор').tap();
  await expect(page.locator('h1')).toHaveText('Подмена раскрыта!');
  await expect(page.locator('main')).toContainText(other);
  await button(page, 'Ещё раз').tap();
  await expect(page.locator('.pass')).toContainText('Игроку № 1');
});

test('Скажи иначе · вдвоём, без таймера, с запретами и штрафами', async ({ page }) => {
  await page.locator('[data-game=forbidden]').tap();
  await pair(page);
  await page.getByRole('combobox', { name: 'Таймер' }).selectOption('0');
  await page.getByLabel('Запретов на слово').selectOption('2');
  await page.getByText('Настроить правила').tap();
  await page.getByLabel('Минус очко за нарушение').check();
  await start(page);
  for (const n of [1, 2]) {
    await expect(page.locator('.pass')).toContainText('Игрок № ' + n);
    await page.locator('.pass').tap();
    await expect(page.locator('.banned span')).toHaveCount(2);
    await expect(page.getByRole('timer')).toHaveText('∞');
    const card = await page.locator('h1').innerText();
    await button(page, 'Угадали +1').tap();
    await expect(page.locator('h1')).not.toHaveText(card);
    await button(page, 'Пропуск').tap();
    if (n === 1) await button(page, 'Нарушение −1').tap();
    await button(page, 'Завершить ход').tap();
    if (n === 1) await button(page, 'Следующий ход').tap();
  }
  await expect(page.locator('.board b')).toHaveText('1');
  await button(page, 'Изменить настройки').tap();
  await expect(page.getByLabel('Запретов на слово')).toHaveValue('2');
});

test('Алиас · состав команд и равное количество ходов при достижении цели', async ({ page }) => {
  await page.locator('[data-game=words]').tap();
  await page.getByLabel('Цель в очках').fill('1');
  await page.getByText('Состав команд').tap();
  await page.getByLabel('Игрок № 1').selectOption('1');
  await expect(button(page, 'К составу игроков →')).toBeDisabled();
  await page.getByLabel('Игрок № 2').selectOption('0');
  await button(page, 'К составу игроков →').tap();
  const lineup = page.getByRole('dialog');
  await expect(lineup.getByRole('textbox')).toHaveCount(4);
  const second = page.getByLabel('Имя игрока № 2');
  await expect(second).toHaveAccessibleDescription('Команда 1');
  await second.fill('Нина');
  await button(page, 'Назад').tap();
  await button(page, 'К составу игроков →').tap();
  await expect(second).toHaveValue('');
  await second.fill('Ира');
  await button(page, 'Начать игру').tap();
  await expect(page.locator('.pass')).toContainText('Ира · № 2');
  await page.locator('.pass').tap();
  await button(page, 'Угадали +1').tap();
  await button(page, 'Завершить ход').tap();
  await button(page, 'Следующий ход').tap();
  await expect(page.locator('.pass')).toContainText('Игрок № 1');
  await page.locator('.pass').tap();
  await button(page, 'Пропуск −1').tap();
  await button(page, 'Завершить ход').tap();
  await expect(page.locator('h1')).toContainText('Победитель — Команда 1');
  await expect(page.locator('.board b')).toHaveText(['1', '-1']);
  await button(page, 'Изменить настройки').tap();
  await page.getByRole('link', { name: 'В каталог' }).tap();
  await page.reload();
  await page.locator('[data-game=swap]').tap();
  await button(page, 'К составу игроков →').tap();
  await expect(second).toHaveValue('Ира');
});

test('Крокодил · замена до показа и скрытое задание', async ({ page }) => {
  await page.locator('[data-game=croc]').tap();
  await pair(page);
  await page.getByText('Настроить правила').tap();
  await page.getByRole('combobox', { name: 'Задания' }).selectOption('phrase');
  await page.getByLabel('Сложность').selectOption('3');
  await start(page);
  for (const n of [1, 2]) {
    await page.locator('.pass').tap();
    await expect(page.getByRole('timer')).toHaveCount(0);
    const task = await page.locator('h1').innerText();
    expect(task).toContain(' ');
    await button(page, 'Заменить · 1').tap();
    await expect(page.locator('h1')).not.toHaveText(task);
    const next = await page.locator('h1').innerText();
    await button(page, 'Начать показ').tap();
    await expect(page.locator('main')).not.toContainText(next);
    await expect(page.getByRole('timer')).toBeVisible();
    await button(page, n === 1 ? 'Угадали +1' : 'Не угадали').tap();
    await expect(page.locator('main')).toContainText(next);
    if (n === 1) await button(page, 'Следующий ход').tap();
  }
  await expect(page.locator('.board b')).toHaveText(['1', '0']);
});

test('Пять за десять · меняются длительность, цель и счёт по ответам', async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await page.locator('[data-game=time]').tap();
  await pair(page);
  await page.getByRole('combobox', { name: 'Таймер' }).selectOption('15');
  await page.getByLabel('Сколько примеров').selectOption('3');
  await page.getByText('Настроить правила').tap();
  await page.getByLabel('Подготовка').selectOption('3');
  await page.getByLabel('По очку за каждый ответ').check();
  await start(page);
  for (const n of [1, 2]) {
    await page.locator('.pass').tap();
    await expect(page.locator('main')).toContainText('Назови 3 примера за 15 секунд');
    await expect(button(page, 'Засчитать · 0')).toBeDisabled();
    await page.clock.fastForward(3100);
    for (let i = 0; i < 3; i++) await button(page, 'Ответов больше').tap();
    await expect(button(page, 'Ответов больше')).toBeDisabled();
    await button(page, 'Засчитать · 3').tap();
    if (n === 1) await button(page, 'Следующий ход').tap();
  }
  await expect(page.locator('h1')).toHaveText('Ничья!');
});

test('Что выберешь? · на маленьком экране доступны все 16 имён и голосование', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator('[data-game=choice]').tap();
  for (let n = 4; n < 16; n++) await button(page, 'Игроки больше').tap();
  await expect(button(page, 'Игроки больше')).toBeDisabled();
  await button(page, 'К составу игроков →').tap();
  const names = page.getByRole('textbox');
  await expect(names).toHaveCount(16);
  await names.last().fill('Александра-Екатерина');
  await expect(button(page, 'Начать игру')).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => {
    Math.random = () => 131.5 / 150;
  });
  await button(page, 'Начать игру').tap();
  await expect(page.locator('.option')).toHaveCount(2);
  await expect(button(page, 'Подсчитать голоса')).toBeInViewport({ ratio: 1 });
  await button(page, 'Подсчитать голоса').tap();
  await button(page, '16').tap();
  await button(page, 'Показать итог').tap();
  await expect(page.locator('.option strong')).toHaveText(['16', '0']);
});

test('Что выберешь? · жесты, тайная ничья и обсуждение', async ({ page }) => {
  await page.locator('[data-game=choice]').tap();
  await pair(page);
  await start(page);
  await button(page, 'Подсчитать голоса').tap();
  await button(page, '2').tap();
  await button(page, 'Показать итог').tap();
  await expect(page.locator('h1')).toHaveText('Выбрали А!');
  await expect(page.locator('.option strong')).toHaveText(['2', '0']);
  await button(page, 'Изменить настройки').tap();
  await page.getByLabel('Голосование').selectOption('secret');
  await page.getByText('Настроить правила').tap();
  await page.getByLabel('Показать только победителя').check();
  await page.getByLabel('Обсуждение').selectOption('30');
  await start(page);
  for (const i of [0, 1]) {
    await page.locator('.pass').tap();
    await expect(button(page, 'Подтвердить и скрыть')).toBeDisabled();
    await page.locator('.option').nth(i).tap();
    await button(page, 'Подтвердить и скрыть').tap();
    if (!i) await expect(page.locator('main .option')).toHaveCount(0);
  }
  await expect(page.locator('h1')).toHaveText('Ничья!');
  await expect(page.locator('main')).not.toContainText('Игрок');
  await expect(page.locator('.option strong')).toHaveCount(0);
  await expect(page.getByRole('timer')).toBeVisible();
});

test('Алиас · после сигнала даёт ровно одну попытку, даже если карточка была скрыта', async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await page.locator('[data-game=words]').tap();
  await page.getByRole('combobox', { name: 'Таймер' }).selectOption('5');
  await page.getByText('Настроить правила').tap();
  await page.getByLabel('Последняя попытка после сигнала').check();
  await start(page);
  await page.locator('.pass').tap();
  const word = await page.locator('h1').innerText();
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.clock.fastForward(6500);
  await expect(page.locator('main')).not.toContainText(word);
  await page.locator('.pass').tap();
  await expect(page.locator('h1')).toHaveText(word);
  await expect(page.getByText('Последняя попытка', { exact: true })).toBeVisible();
  await button(page, 'Угадали +1').tap();
  await expect(page.locator('.board b')).toHaveText(['1', '0']);
  await expect(button(page, 'Угадали +1')).toHaveCount(0);
});

test('без анимаций · настройка сохраняется, в конце времени ход автоматически завершается', async ({
  page,
}) => {
  await page.getByLabel('Без анимаций').check();
  await page.clock.install();
  await page.reload();
  await expect(page.getByLabel('Без анимаций')).toBeChecked();
  await page.locator('[data-game=forbidden]').tap();
  await start(page);
  await page.locator('.pass').tap();
  await expect(button(page, 'Угадали +1')).toHaveCSS('transition-duration', '0s');
  await page.clock.fastForward(61000);
  await expect(page.locator('h1')).toHaveText('Ход окончен');
  await expect(page.locator('.board b')).toHaveText(['0', '0']);
});
