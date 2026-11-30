// Aliments de base, sans marque : un oignon, des tomates cerises, du riz, un blanc de poulet. Ils s'affichent tout de
// suite, même hors ligne et même quand Open Food Facts est en panne, avant les produits du commerce. La liste
// (foodDb.ts, table Ciqual 2025) est chargée à part, à l'ouverture de la nutrition : elle ne pèse pas sur le
// démarrage de l'app.
// Chaque aliment vient avec ses mesures de tous les jours : un oignon (ou un demi, un quart), une gousse d'ail, une
// tranche de pain, une cuillère d'huile, un mug de café au lait. On ne demande des grammes que pour ce qui se pèse.
import type { FoodHit, Measure } from '../../shared/food';
import { lang } from '../../shared/i18n';
import type { FoodRow } from './foodDb';
import { isMeasureKey, measure } from './portions';

const COLUMN = { fr: 0, en: 1, es: 2, pt: 3, de: 4, it: 5 } as const;

/** Sans accents ni majuscules, ligatures dépliées : « Œuf » se trouve en tapant « oeuf ». */
export function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/** Le pluriel ne compte pas : « tomates cerises » trouve la tomate cerise, « oignons » l'oignon (mots de 5 lettres et plus). */
const stem = (w: string) => (w.length >= 5 && /[sx]$/.test(w) ? w.slice(0, -1) : w);
const words = (s: string) =>
  fold(s)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map(stem);

/** Une ligne de foodDb.ts devenue un aliment, dans la langue de l'app. */
export function toFood([, names, kcal, protein, carbs, fat, m, , ml]: FoodRow, column: number): FoodHit {
  const all = names.split('|');
  const measures = m
    .split(' ')
    .map((x) => x.split(':'))
    .flatMap(([k, a]): Measure[] => (isMeasureKey(k) && Number(a) > 0 ? [measure(k, Number(a))] : []));
  return {
    code: '',
    name: all[column] || all[0],
    per100: { kcal, protein, carbs, fat },
    serving: measures[0]?.amount ?? 100,
    ...(ml ? { unit: 'ml' as const } : {}),
    ...(measures.length ? { measures } : {}),
    generic: true,
  };
}

let foods: FoodHit[] | null = null;
let index: string[][] = [];
let nameWords: string[][] = [];

function build(rows: FoodRow[]) {
  const column = COLUMN[lang()] ?? 0;
  const list = rows.map((r) => toFood(r, column));
  // On trouve un aliment par son nom dans la langue de l'app, en français, en anglais, ou par ses autres mots.
  index = rows.map((r, i) => {
    const [fr, en] = r[1].split('|');
    return [...new Set(words(`${list[i].name} ${fr} ${en} ${r[7] ?? ''}`))];
  });
  nameWords = list.map((f) => words(f.name));
  foods = list;
}

let loading: Promise<void> | null = null;

/** Charge la liste, une fois. Sans réseau au tout premier chargement, la recherche reste vide et on réessaiera. */
export function loadGenericFoods(): Promise<void> {
  loading ??= import('./foodDb').then(
    (m) => build(m.FOOD_ROWS),
    () => {
      loading = null;
    },
  );
  return loading;
}

export const genericReady = () => foods !== null;

/**
 * Chaque mot tapé doit commencer un mot du nom (ou d'un autre mot qui le désigne). Devant : le nom exact (« pomme »
 * donne la pomme avant la pomme de terre), puis ceux dont le nom commence par la recherche, puis ceux qui la
 * contiennent, puis ceux trouvés par un autre mot (« coca »). À égalité, l'ordre de la liste, qui met le plus
 * courant d'abord : le riz blanc avant le riz cantonais, le lait demi-écrémé avant le lait entier.
 */
export function searchGeneric(query: string, max = 8): FoodHit[] {
  const q = words(query);
  if (!foods || !q.length || q.join('').length < 2) return [];
  const found: { h: FoodHit; rank: number; i: number }[] = [];
  foods.forEach((h, i) => {
    const w = index[i];
    if (!q.every((x) => w.some((y) => y.startsWith(x)))) return;
    const name = nameWords[i];
    const byName = q.every((x) => name.some((y) => y.startsWith(x)));
    const rank = name.join(' ') === q.join(' ') ? 0 : byName && name[0].startsWith(q[0]) ? 1 : byName ? 2 : 3;
    found.push({ h, rank, i });
  });
  return found
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .slice(0, max)
    .map((f) => f.h);
}
