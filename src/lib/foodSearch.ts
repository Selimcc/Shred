// Recherche d'aliments par nom (comme MyFitnessPal), et repas récents à ressaisir d'un geste.
// Les aliments de base de l'app s'affichent tout de suite, même hors ligne (genericFoods.ts) ; les produits du
// commerce viennent d'Open Food Facts, par trois chemins en relais (firstUseful) : le serveur de l'app (avec un
// compte), puis Search-a-licious en direct, puis l'ancienne recherche. Une recherche qui a trouvé reste sur le
// téléphone : la même recherche s'affiche aussitôt, et même quand Open Food Facts est en panne.
import { api, DEMO } from './api';
import { addDays } from './date';
import { signedIn } from './session';
import type { AppState, MealEntry } from './store';
import { type Attempt, cleanHit, type FoodHit, fetchJson, firstUseful, foodQuery, hitsOf, legacyUrl, salUrl } from '../../shared/food';
import { lang, tr } from '../../shared/i18n';

export type { FoodHit };

const STORE = 'shred:food-search';
/** Recherches gardées sur le téléphone, les plus récentes. */
const KEEP = 40;
/** Au-delà, on redemande (les produits changent), mais on garde l'ancienne réponse si personne ne répond. */
const FRESH_MS = 7 * 86_400_000;
const STALE_MS = 60 * 86_400_000;
/** Un chemin qui n'a rien rendu au bout de ce délai : le suivant part. */
const RELAY_MS = 2500;

type Saved = { at: number; hits: FoodHit[] };

function readStore(): Record<string, Saved> {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

function save(key: string, hits: FoodHit[]) {
  try {
    const all = readStore();
    all[key] = { at: Date.now(), hits: hits.slice(0, 12) };
    const keys = Object.keys(all).sort((a, b) => all[b].at - all[a].at);
    for (const k of keys.slice(KEEP)) delete all[k];
    localStorage.setItem(STORE, JSON.stringify(all));
  } catch {
    // Mémoire pleine : la recherche sera simplement refaite.
  }
}

function saved(key: string, maxAge: number): FoodHit[] | null {
  const s = readStore()[key];
  if (!s || !Array.isArray(s.hits) || Date.now() - s.at > maxAge) return null;
  return s.hits.map(cleanHit).filter((h): h is FoodHit => h !== null);
}

const memory = new Map<string, FoodHit[]>();

/** Les chemins vers Open Food Facts, dans l'ordre où on les essaie. */
function attempts(q: string): Attempt[] {
  const l = lang();
  const out: Attempt[] = [];
  if (!DEMO && signedIn()) {
    out.push(() =>
      api<{ hits?: unknown[] }>(`/api/food/search?q=${encodeURIComponent(q)}`).then(
        (r) => (r.hits ?? []).map(cleanHit).filter((h): h is FoodHit => h !== null),
        // Serveur injoignable, limite du jour atteinte ou Open Food Facts muet côté serveur : chemin suivant.
        () => null,
      ),
    );
  }
  out.push(async () => hitsOf(await fetchJson(fetch, salUrl(q, l), 6000), l));
  out.push(async () => hitsOf(await fetchJson(fetch, legacyUrl(q, l), 6000), l));
  return out;
}

/** Produits d'Open Food Facts pour une recherche ; une erreur seulement si aucun chemin ne répond. */
export async function searchFoods(query: string): Promise<FoodHit[]> {
  const q = foodQuery(query);
  if (q.length < 2) return [];
  const key = `${lang()}:${q.toLowerCase()}`;
  const hit = memory.get(key) ?? saved(key, FRESH_MS);
  if (hit) {
    memory.set(key, hit);
    return hit;
  }
  const found = await firstUseful(attempts(q), RELAY_MS);
  if (found) {
    memory.set(key, found);
    if (found.length) save(key, found);
    return found;
  }
  const old = saved(key, STALE_MS);
  if (old) return old;
  throw new Error(tr('Open Food Facts ne répond pas pour l’instant. Les aliments de base restent là, et tu peux réessayer.'));
}

/** Macros pour une quantité en grammes. */
export function forGrams(h: FoodHit, grams: number) {
  const f = grams / 100;
  return {
    kcal: Math.round(h.per100.kcal * f),
    protein: Math.round(h.per100.protein * f),
    carbs: Math.round(h.per100.carbs * f),
    fat: Math.round(h.per100.fat * f),
  };
}

/** Les repas notés ces 45 derniers jours, les plus récents d'abord, un par nom. */
export function recentFoods(s: AppState, today: string, max = 8): MealEntry[] {
  const from = addDays(today, -45);
  const seen = new Set<string>();
  const out: MealEntry[] = [];
  const meals = Object.entries(s.days)
    .filter(([d]) => d >= from && d <= today)
    .flatMap(([, d]) => d.meals)
    .sort((a, b) => b.at - a.at);
  for (const m of meals) {
    const k = m.label.trim().toLowerCase();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(m);
    if (out.length >= max) break;
  }
  return out;
}
