import { afterEach, expect, it, vi } from 'vitest';
import { Players } from './player-names';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.removeItem('lehoteka.players');
});

it('пропускает повреждённые имена и сохраняет номера остальных игроков', () => {
  localStorage.setItem('lehoteka.players', JSON.stringify([null, ' Оля ', 42]));
  const players = new Players();
  expect(players.label(1)).toBe('Игрок № 1');
  expect(players.label(2)).toBe('Оля · № 2');
  expect(players.label(3)).toBe('Игрок № 3');
});

it('сообщает об ошибке записи и оставляет имена доступными в памяти', () => {
  const players = new Players();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Нет места');
  });
  expect(players.save(['Саша'])).toBe(false);
  expect(players.label(1)).toBe('Саша · № 1');
});
