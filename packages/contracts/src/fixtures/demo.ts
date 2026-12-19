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
  priceMinor: number; onHand: [number, number, number]; gtin13: string; art: string;
};

const s = (
  set: string, name: string, theme: string, pieces: number | null, age: number | null,
  priceMinor: number, onHand: [number, number, number], art: string,
): DemoSet => ({ set, name, theme, pieces, age, priceMinor, onHand, art, gtin13: makeEan13('2000000' + set) });

export const DEMO_SETS: DemoSet[] = [
  s('42227', 'Jeep Wrangler Rubicon', 'Technic', 723, 10, 7900, [4, 1, 0], 'jeep'),
  s('71847', 'The Guardian Dragon', 'NINJAGO', null, null, 16900, [2, 0, 1], 'dragon'),
  s('31215', 'Vincent van Gogh – Sunflowers', 'Art', null, null, 22900, [3, 1, 1], 'sunflowers'),
  s('76419', 'Hogwarts Castle and Grounds', 'Harry Potter', null, null, 19900, [1, 1, 0], 'castle'),
];
