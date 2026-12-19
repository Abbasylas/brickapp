import { makeEan13 } from '../gtin';

/** DEMO DATA ONLY. Never ship in production. Derived from design/demo.json.
 *  Missing facts are null: never invent them. */
export const DEMO_CURRENCY = 'USD';

export const DEMO_STORES = [
  { slug: 'dbayeh', name: 'ABC Dbayeh' },
  { slug: 'achrafieh', name: 'ABC Achrafieh' },
  { slug: 'verdun', name: 'ABC Verdun' },
] as const;

export type DemoSet = {
  set: string; name: string; theme: string; pieces: number | null; age: number | null;
  priceMinor: number | null; onHand: [number, number, number]; gtin13: string; art: string;
};

const s = (
  set: string, name: string, theme: string, pieces: number | null, age: number | null,
  priceMinor: number | null, onHand: [number, number, number], art: string,
): DemoSet => ({ set, name, theme, pieces, age, priceMinor, onHand, art, gtin13: makeEan13('2000000' + set) });

export const DEMO_SETS: DemoSet[] = [
  s('42227', 'Jeep Wrangler Rubicon', 'Technic', 723, 10, 7900, [4, 1, 0], 'jeep'),
  s('71847', 'The Guardian Dragon', 'NINJAGO', null, null, 16900, [2, 0, 1], 'dragon'),
  s('31215', 'Vincent van Gogh – Sunflowers', 'Art', null, null, 22900, [3, 1, 1], 'sunflowers'),
  s('76419', 'Hogwarts Castle and Grounds', 'Harry Potter', null, null, 19900, [1, 1, 0], 'castle'),
  // From the store's own Instagram posters. Price, pieces and age are not given there, so they stay unknown (null), never 0.
  s('42686', 'Fun Indoor Playground', 'Friends', null, null, null, [3, 2, 2], 'fun-indoor-playground'),
  s('42203', 'Tipping Dump Truck', 'Technic', null, null, null, [2, 3, 1], 'tipping-dump-truck'),
  s('60487', 'Yellow Taxi', 'City', null, null, null, [4, 2, 3], 'yellow-taxi'),
  s('72152', 'Pikachu and Poké Ball', 'Pokémon', null, null, null, [1, 2, 1], 'pikachu'),
  s('42685', 'Heartlake City Fashion Show', 'Friends', null, null, null, [3, 1, 2], 'heartlake-fashion-show'),
  s('42219', 'Monster Jam Grave Digger Fire and Ice', 'Technic', null, null, null, [2, 2, 1], 'monster-jam'),
  s('42684', 'Unicorn Dream Café', 'Friends', null, null, null, [3, 3, 2], 'unicorn-cafe'),
  s('43304', 'Blaze\'s Horse Ranch', 'Disney', null, null, null, [2, 1, 2], 'blazes-horse-ranch'),
  s('21275', 'The TNT Jungle House', 'Minecraft', null, null, null, [3, 2, 2], 'tnt-jungle-house'),
];
