import { expect, it } from 'vitest';
import { decks } from './decks';
import games from './games.json';
import places from './spy/places.json';

it('содержит 150 разных карточек для каждой игры', () => {
  const locations = Object.values(places).flat();
  expect(locations).toHaveLength(150);
  expect(new Set(locations).size).toBe(150);
  for (const { id } of games) {
    if (id === 'spy') continue;
    const cards = decks[id];
    expect(cards, id).toHaveLength(150);
    expect(new Set(cards.map((card) => card.text)).size, id).toBe(150);
    const themes = new Set(cards.map((card) => card.theme));
    expect(themes.size, id).toBe(10);
    for (const theme of themes)
      expect(
        cards.filter((card) => card.theme === theme),
        theme,
      ).toHaveLength(15);
    if (id === 'choice') {
      const options = cards.flatMap((card) => [card.text, card.alternative!]);
      expect(new Set(options.map((option) => option.trim().toLowerCase())).size).toBe(300);
    }
    for (const card of cards) {
      expect(card.text.trim() && card.theme.trim()).toBeTruthy();
      if (id === 'choice' || id === 'swap') {
        expect(card.alternative?.trim()).toBeTruthy();
        expect(card.alternative).not.toBe(card.text);
      }
      if (id === 'swap') expect(['number', 'free']).toContain(card.type);
      if (id === 'forbidden') {
        expect(card.banned).toHaveLength(3);
        expect(new Set(card.banned).size).toBe(3);
        expect(card.banned).not.toContain(card.text.toLowerCase());
      }
      if (id === 'croc' || id === 'words') expect([1, 2, 3]).toContain(card.difficulty);
    }
  }
});
