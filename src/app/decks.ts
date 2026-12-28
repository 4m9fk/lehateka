import choice from './decks/choice.json';
import croc from './decks/croc.json';
import forbidden from './decks/forbidden.json';
import swap from './decks/swap.json';
import time from './decks/time.json';
import words from './decks/words.json';

export interface Card {
  theme: string;
  text: string;
  alternative?: string;
  banned?: string[];
  difficulty?: number;
  type?: string;
}

export const decks: Record<string, Card[]> = { choice, croc, forbidden, swap, time, words };
