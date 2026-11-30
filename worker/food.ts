// Recherche d'aliments par nom, relayée par le serveur. Deux moteurs d'Open Food Facts en relais (shared/food.ts) :
// Search-a-licious d'abord, l'ancienne recherche s'il ne répond pas vite. Celle-ci est limitée à 10 requêtes par
// seconde pour tout le monde à la fois et répond alors 503 sans en-têtes CORS (Safari affichait « Load failed »).
// Le serveur s'annonce comme Open Food Facts le demande (User-Agent). Une recherche qui trouve reste une semaine
// dans le cache de Cloudflare ; sur une adresse workers.dev ce cache ne garde rien, l'app garde donc aussi ses
// recherches de son côté (src/lib/foodSearch.ts).
import { type Env, HttpError, json } from './env';
import { cached } from './places';
import { capDaily } from './usage';
import { VERSION } from './version';
import type { Lang } from './i18n';
import { type FoodHit, fetchJson, firstUseful, foodQuery, hitsOf, legacyUrl, salUrl } from '../shared/food';

type Fetcher = typeof fetch;

/** L'ancienne recherche part si Search-a-licious n'a rien rendu d'utile au bout de ce délai. */
export const RELAY_MS = 1500;

/**
 * Les deux moteurs en relais : le premier qui trouve gagne. Sans réponse d'aucun, c'est une erreur (jamais gardée
 * en cache), pas un « rien trouvé ».
 */
export async function searchProducts(fetcher: Fetcher, ua: string, q: string, lang: Lang): Promise<FoodHit[]> {
  const headers = { 'user-agent': ua, accept: 'application/json' };
  const hits = await firstUseful(
    [async () => hitsOf(await fetchJson(fetcher, salUrl(q, lang), 6000, headers), lang), async () => hitsOf(await fetchJson(fetcher, legacyUrl(q, lang), 6000, headers), lang)],
    RELAY_MS,
  );
  if (!hits) throw new HttpError(502, 'Open Food Facts ne répond pas, réessaie dans un instant');
  return hits;
}

export async function foodRoutes(req: Request, env: Env, url: URL, userId: string, lang: Lang): Promise<Response | null> {
  if (url.pathname !== '/api/food/search' || req.method !== 'GET') return null;
  const q = foodQuery(url.searchParams.get('q'));
  if (q.length < 2) return json({ hits: [] });
  await capDaily(env, userId, 'food');
  const fetcher = (env as Env & { FETCH?: Fetcher }).FETCH ?? fetch;
  const ua = `Shred/${VERSION} (+${url.origin})`;
  // Une semaine pour une recherche qui trouve, un jour pour une recherche vide (la base grandit).
  const hits = await cached(`food2:${lang}:${q.toLowerCase()}`, (h: FoodHit[]) => (h.length ? 7 * 86_400 : 86_400), () => searchProducts(fetcher, ua, q, lang));
  return json({ hits });
}
