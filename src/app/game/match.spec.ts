import { afterEach, expect, it } from 'vitest';
import games from '../games.json';
import { Match } from './match';
import { Rules } from './rules';

const rulesFor = (id: string) => new Rules(games.find((game) => game.id === id)!);
afterEach(() => localStorage.clear());

it.each(['swap', 'forbidden', 'croc', 'time', 'choice', 'words'])(
  '%s раздаёт все карточки выбранной темы без повторов',
  (id) => {
    const rules = rulesFor(id);
    rules.toggle(rules.themes[0]);
    const pool = rules.pool;
    expect(pool.length).toBeGreaterThan(1);
    expect(pool.every((card) => card.theme === rules.themes[0])).toBe(true);
    const match = new Match(rules);
    const seen = new Set([match.card]);
    for (let i = 1; i < pool.length; i++) {
      match.next();
      seen.add(match.card);
    }
    expect(seen).toEqual(new Set(pool));
    const previous = match.card;
    match.next();
    expect(match.card).not.toBe(previous);
  },
);

it('меняет объясняющих и доигрывает раунд до ничьей', () => {
  const rules = rulesFor('words');
  rules.s.target = 2;
  const match = new Match(rules);
  const speakers = [];
  for (let turn = 0; turn < 4; turn++) {
    if (turn) match.next();
    speakers.push(match.player);
    match.add(1);
    expect(match.finished).toBe(turn === 3);
  }
  expect(speakers).toEqual([1, 2, 3, 4]);
  expect(match.leaders).toEqual([0, 1]);
});

it('втроём даёт всем объяснить по разу и считает общий результат', () => {
  const rules = rulesFor('forbidden');
  rules.changePlayers(3);
  const match = new Match(rules);
  expect(match.cooperative).toBe(true);
  for (const n of [1, 2, 3]) {
    expect(match.player).toBe(n);
    match.add(n === 1 ? -1 : 1);
    expect(match.finished).toBe(n === 3);
    if (n < 3) match.next();
  }
  expect(match.scores).toEqual([1]);
});

it('убирает вторую подмену при уменьшении компании и сбрасывает голоса перед новым раундом', () => {
  const rules = rulesFor('swap');
  rules.changePlayers(6);
  rules.s.swaps = 2;
  rules.changePlayers(5);
  expect(rules.s.swaps).toBe(1);
  expect(rules.notice).toContain('шести');
  const match = new Match(rules);
  match.suspect(match.changed[0]);
  expect(match.found).toBe(true);
  match.next();
  expect(match.suspects).toEqual([]);
  expect(match.found).toBe(false);
});

it('восстанавливает командный состав, сохраняет штрафы и сбрасывает только текущую игру', () => {
  const words = rulesFor('words');
  words.s.members = [1, 1, 0, 0];
  words.s.penalty = false;
  words.save();
  expect(rulesFor('words').s).toEqual(words.s);
  const other = rulesFor('forbidden');
  expect(other.s.penalty).toBe(false);
  other.s.penalty = true;
  other.save();
  words.reset();
  expect(rulesFor('words').s.penalty).toBe(true);
  expect(rulesFor('forbidden').s.penalty).toBe(true);
});

it('игнорирует повреждённые настройки и невозможный состав команд', () => {
  localStorage.setItem('lehoteka.croc', '{');
  const croc = rulesFor('croc');
  expect(croc.ready).toBe(true);
  localStorage.setItem(
    croc.key,
    JSON.stringify({
      players: 17,
      teams: 2,
      members: [1, 1, 1, 0],
      difficulty: 7,
      themes: ['???'],
      seconds: -10,
    }),
  );
  const restored = rulesFor('croc');
  expect(restored.s).toEqual({ ...croc.s, teams: 2, members: [0, 1, 0, 1] });
  expect(restored.ready).toBe(true);
});
