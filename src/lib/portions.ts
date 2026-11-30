// Portions : combien on en mange, dans l'unité qui a du sens. Une boisson se compte en ml (une tasse, un mug),
// un oignon à la pièce (un, un demi, un quart), l'huile à la cuillère, le riz au gramme. Les valeurs restent pour
// 100 g ou 100 ml.
import type { FoodHit, Measure } from '../../shared/food';
import { PACK_MAX } from '../../shared/food';
import { formatNumber } from './date';
import { tn, tr } from '../../shared/i18n';

export type Portionable = Pick<FoodHit, 'per100' | 'serving' | 'unit' | 'pack' | 'measures'>;

/** `measure` : index de la mesure choisie, ou -1 pour une quantité en grammes (ou en ml). */
export interface Portion {
  measure: number;
  qty: number;
}

/** Les mots des mesures, accordés : « ½ pièce », « 2 tranches », « 3 cuillères à soupe ». */
const WORDS = {
  piece: (n: number) => tn(n, 'pièce', 'pièces'),
  'piece-s': (n: number) => tn(n, 'petite pièce', 'petites pièces'),
  'piece-l': (n: number) => tn(n, 'grosse pièce', 'grosses pièces'),
  slice: (n: number) => tn(n, 'tranche', 'tranches'),
  tbsp: (n: number) => tn(n, 'cuillère à soupe', 'cuillères à soupe'),
  tsp: (n: number) => tn(n, 'cuillère à café', 'cuillères à café'),
  cup: (n: number) => tn(n, 'tasse', 'tasses'),
  mug: (n: number) => tn(n, 'mug', 'mugs'),
  bowl: (n: number) => tn(n, 'bol', 'bols'),
  glass: (n: number) => tn(n, 'verre', 'verres'),
  handful: (n: number) => tn(n, 'poignée', 'poignées'),
  pot: (n: number) => tn(n, 'pot', 'pots'),
  can: (n: number) => tn(n, 'canette', 'canettes'),
  bottle: (n: number) => tn(n, 'bouteille', 'bouteilles'),
  tin: (n: number) => tn(n, 'boîte', 'boîtes'),
  tray: (n: number) => tn(n, 'barquette', 'barquettes'),
  portion: (n: number) => tn(n, 'portion', 'portions'),
  part: (n: number) => tn(n, 'part', 'parts'),
  bar: (n: number) => tn(n, 'barre', 'barres'),
  scoop: (n: number) => tn(n, 'dose', 'doses'),
  square: (n: number) => tn(n, 'carré', 'carrés'),
  ball: (n: number) => tn(n, 'boule', 'boules'),
  icescoop: (n: number) => tn(n, 'boule de glace', 'boules de glace'),
  knob: (n: number) => tn(n, 'noisette', 'noisettes'),
  lump: (n: number) => tn(n, 'morceau', 'morceaux'),
  pouch: (n: number) => tn(n, 'gourde', 'gourdes'),
  clove: (n: number) => tn(n, 'gousse', 'gousses'),
  leaf: (n: number) => tn(n, 'feuille', 'feuilles'),
  sprig: (n: number) => tn(n, 'brin', 'brins'),
  bunch: (n: number) => tn(n, 'botte', 'bottes'),
  head: (n: number) => tn(n, 'tête', 'têtes'),
  stalk: (n: number) => tn(n, 'branche', 'branches'),
  ear: (n: number) => tn(n, 'épi', 'épis'),
  cluster: (n: number) => tn(n, 'grappe', 'grappes'),
  floret: (n: number) => tn(n, 'bouquet', 'bouquets'),
  fillet: (n: number) => tn(n, 'filet', 'filets'),
  pave: (n: number) => tn(n, 'pavé', 'pavés'),
  steak: (n: number) => tn(n, 'steak', 'steaks'),
  patty: (n: number) => tn(n, 'steak haché', 'steaks hachés'),
  thigh: (n: number) => tn(n, 'cuisse', 'cuisses'),
  wing: (n: number) => tn(n, 'aile', 'ailes'),
  cutlet: (n: number) => tn(n, 'escalope', 'escalopes'),
  pinch: (n: number) => tn(n, 'pincée', 'pincées'),
  ladle: (n: number) => tn(n, 'louche', 'louches'),
  plate: (n: number) => tn(n, 'assiette', 'assiettes'),
  shot: (n: number) => tn(n, 'petit verre', 'petits verres'),
  half: (n: number) => tn(n, 'demi', 'demis'),
  pint: (n: number) => tn(n, 'pinte', 'pintes'),
  espresso: (n: number) => tn(n, 'expresso', 'expressos'),
  baguette: (n: number) => tn(n, 'baguette', 'baguettes'),
  pizza: (n: number) => tn(n, 'pizza entière', 'pizzas entières'),
  sachet: (n: number) => tn(n, 'sachet', 'sachets'),
  whole: (n: number) => tn(n, 'produit entier', 'produits entiers'),
} satisfies Record<string, (n: number) => string>;

export type MeasureKey = keyof typeof WORDS;

export const isMeasureKey = (k: unknown): k is MeasureKey => typeof k === 'string' && Object.hasOwn(WORDS, k);

/** Le mot d'une mesure pour une quantité, au singulier sous 1 : « ½ tranche », « 1 ½ tranche » en français. */
export function measureWord(key: MeasureKey, qty = 1): string {
  return WORDS[key](qty < 1 ? 1 : qty);
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Une mesure avec son mot : « Pièce », « Cuillère à soupe ». */
export const measure = (key: MeasureKey, amount: number): Measure => ({ name: cap(measureWord(key)), amount, key });

/** Le mot d'une mesure choisie, pour cette quantité. */
export function measureText(m: Measure, qty = 1): string {
  return isMeasureKey(m.key) ? measureWord(m.key, qty) : m.name;
}

export const unitOf = (f: Pick<FoodHit, 'unit'>): 'g' | 'ml' => (f.unit === 'ml' ? 'ml' : 'g');

/** Produit entier proposé pour un aliment solide jusqu'à ce poids (un pot, une barre, une pizza). */
const SOLID_PACK_MAX = 450;

/**
 * Les mesures d'un aliment : les siennes pour un aliment de base ; pour un produit, sa portion, le produit entier
 * s'il se mange en une fois, et pour une boisson un verre et un mug. Pas deux mesures presque égales.
 */
export function measuresOf(f: Portionable): Measure[] {
  if (f.measures?.length) return f.measures;
  const out: Measure[] = [];
  const add = (key: MeasureKey, amount: number | undefined) => {
    if (!amount || amount <= 0 || out.some((m) => Math.abs(m.amount - amount) <= amount * 0.08)) return;
    out.push(measure(key, amount));
  };
  add('portion', f.serving);
  if (f.pack && f.pack <= (f.unit === 'ml' ? PACK_MAX : SOLID_PACK_MAX)) add('whole', f.pack);
  if (f.unit === 'ml') {
    add('glass', 200);
    add('mug', 250);
  }
  return out;
}

/** Ce qu'on propose d'abord : la première mesure, sinon 100 g (ou 100 ml). */
export function defaultPortion(f: Portionable): Portion {
  return measuresOf(f).length ? { measure: 0, qty: 1 } : { measure: -1, qty: 100 };
}

/** Quantité totale en grammes (ou en ml). */
export function amountOf(f: Portionable, p: Portion): number {
  const m = p.measure >= 0 ? measuresOf(f)[p.measure] : undefined;
  return Math.round((m ? m.amount * p.qty : p.qty) * 10) / 10;
}

/** « 250 ml », « 4,5 g ». */
export function fmtAmount(n: number, unit: 'g' | 'ml'): string {
  return `${formatNumber(n, Number.isInteger(n) ? 0 : 1)} ${unit}`;
}

/* ---------- Quantités : un, un demi, un quart ---------- */

const GLYPHS: [number, string][] = [
  [0.25, '¼'],
  [0.5, '½'],
  [0.75, '¾'],
];

/** « ¼ », « ½ », « 1 ½ », « 2 », « 0,3 ». */
export function fmtQty(q: number): string {
  const whole = Math.floor(q + 1e-9);
  const glyph = GLYPHS.find(([v]) => Math.abs(q - whole - v) < 0.005)?.[1];
  if (glyph) return whole ? `${formatNumber(whole)} ${glyph}` : glyph;
  const exact = (d: number) => Math.abs(q * 10 ** d - Math.round(q * 10 ** d)) < 1e-6;
  return formatNumber(q, exact(0) ? 0 : exact(1) ? 1 : 2);
}

const GLYPH_VALUE: Record<string, number> = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

/** « ½ », « 1/2 », « 1 1/2 », « 1½ », « 0,5 », « 2 » : la quantité, ou undefined si ce n'en est pas une. */
export function parseQty(s: string): number | undefined {
  const t = s.trim().replace(',', '.');
  if (!t) return undefined;
  const g = t.match(/^(\d+)?\s*([¼½¾⅓⅔])$/);
  if (g) return (g[1] ? Number(g[1]) : 0) + GLYPH_VALUE[g[2]];
  const f = t.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);
  if (f) return Number(f[3]) > 0 ? (f[1] ? Number(f[1]) : 0) + Number(f[2]) / Number(f[3]) : undefined;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

/** Les quantités proposées d'un geste pour une mesure. */
export const QUICK_QTY = [0.25, 0.5, 0.75, 1, 2, 3];

/** Une de plus ou une de moins : par quarts sous 1 (un quart d'oignon), puis une à une. */
export function stepQty(q: number, dir: 1 | -1): number {
  if (dir > 0) return q < 1 ? Math.min(1, Math.floor(q * 4 + 1e-9) / 4 + 0.25) : Math.floor(q + 1e-9) + 1;
  if (q > 1) return Math.max(1, Math.ceil(q - 1e-9) - 1);
  return Math.max(0.25, Math.ceil(q * 4 - 1e-9) / 4 - 0.25);
}

/** La portion en clair : « ½ pièce, 55 g », « 2 tranches, 54 g », ou « 150 g ». */
export function portionText(f: Portionable, p: Portion): string {
  const total = fmtAmount(amountOf(f, p), unitOf(f));
  const m = p.measure >= 0 ? measuresOf(f)[p.measure] : undefined;
  if (!m) return total;
  return tr('{qty} {measure}, {total}', { qty: fmtQty(p.qty), measure: measureText(m, p.qty), total });
}
