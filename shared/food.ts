// Produits d'Open Food Facts (base modifiable par tous) ramenés à ce que l'app affiche : nom, marque, image et
// macros pour 100 g. Le même code sert au serveur (recherche relayée, mise en cache) et à l'app (recherche directe,
// code-barres). Textes nettoyés et bornés, images acceptées seulement depuis Open Food Facts.

/** Une mesure de tous les jours : une tasse, un verre, une tranche, un pot. */
export interface Measure {
  name: string;
  /** En grammes, ou en ml pour une boisson. */
  amount: number;
  /** Le mot de la mesure (src/lib/portions.ts), pour l'accorder : « ½ pièce », « 2 tranches ». */
  key?: string;
}

export interface FoodHit {
  code: string;
  name: string;
  brand?: string;
  image?: string;
  /** Pour 100 g, ou pour 100 ml quand c'est une boisson (comme sur l'étiquette). */
  per100: { kcal: number; protein: number; carbs: number; fat: number };
  serving?: number;
  /** Boisson : les quantités se comptent en ml. */
  unit?: 'ml';
  /** Contenance du produit entier quand elle tient en une fois (un pot, une canette, une barre). */
  pack?: number;
  /** Mesures proposées, la première d'abord. */
  measures?: Measure[];
  /** Aliment de base de l'app (valeurs moyennes), pas un produit d'Open Food Facts. */
  generic?: boolean;
}

/** Produit entier proposé comme mesure en dessous de cette contenance (g ou ml). */
export const PACK_MAX = 750;

/** Texte d'Open Food Facts : sans caractères de contrôle ni balises, longueur bornée. */
export function offText(v: unknown, max: number): string {
  return String(v ?? '')
    .replace(/[\u0000-\u001F\u007F​-‏‪-‮⁦-⁩]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Seules les images servies par Open Food Facts lui-même. */
export function offImage(v: unknown): string | undefined {
  try {
    const u = new URL(String(v ?? ''));
    return u.protocol === 'https:' && /(^|\.)openfoodfacts\.(org|net)$/.test(u.hostname) ? u.href : undefined;
  } catch {
    return undefined;
  }
}

const num = (v: unknown, max: number) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(max, Math.round(n * 10) / 10)) : 0;
};

const text = (v: unknown) => (typeof v === 'string' ? v : '');
const record = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/**
 * Le nom dans la langue demandée. L'ancienne recherche donne product_name_xx ; Search-a-licious peut donner un
 * objet par langue ({ fr: …, main: … }). À défaut, le nom principal, puis l'anglais.
 */
export function productName(p: Record<string, unknown>, lang: string): string {
  const byLang = record(p.product_name);
  const first = byLang ? Object.values(byLang).find((x) => typeof x === 'string' && x.trim()) : undefined;
  return offText(
    text(p[`product_name_${lang}`]) || text(byLang?.[lang]) || text(byLang?.main) || text(p.product_name) || text(p.product_name_en) || text(first) || text(p.generic_name),
    80,
  );
}

/**
 * La marque principale : « Danone, Activia » ou [« Danone », « Activia »] donnent « Danone ». Search-a-licious 2
 * rend les marques comme Open Food Facts les range (« la-vache-qui-rit », « xx:ferrero ») : remises en mots.
 */
export function productBrand(p: Record<string, unknown>): string {
  let b = Array.isArray(p.brands) ? text(p.brands[0]) : text(p.brands).split(',')[0];
  if (/^([a-z]{2}:)?[\p{Ll}\d-]+$/u.test(b)) {
    b = b
      .replace(/^[a-z]{2}:/, '')
      .split('-')
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }
  return offText(b, 40);
}

/** Dossier d'un produit sur le serveur d'images : 3017620422003 donne 301/762/042/2003. */
export function productFolder(code: string): string | null {
  if (/^\d{1,8}$/.test(code)) return code;
  const m = code.match(/^(\d{3})(\d{3})(\d{3})(\d{1,5})$/);
  return m ? `${m[1]}/${m[2]}/${m[3]}/${m[4]}` : null;
}

const IMAGE_FIELDS = ['image_front_small_url', 'image_small_url', 'image_front_thumb_url', 'image_thumb_url', 'image_front_url', 'image_url'];

/**
 * La photo du produit : la vignette de face, sinon n'importe quelle autre vignette, sinon l'adresse reconstruite
 * depuis la photo de face choisie (images.front_xx.rev), comme le site d'Open Food Facts la construit.
 */
export function productImage(p: Record<string, unknown>, code: string, lang: string): string | undefined {
  for (const f of IMAGE_FIELDS) {
    const u = offImage(p[f]);
    if (u) return u;
  }
  const images = record(p.images);
  const folder = productFolder(code);
  if (!images || !folder) return undefined;
  const keys = [`front_${lang}`, 'front_en', 'front_fr', ...Object.keys(images).filter((k) => /^front_[a-z]{2}$/.test(k))];
  for (const k of keys) {
    const rev = String(record(images[k])?.rev ?? '').replace(/\D/g, '');
    if (rev && /^front_[a-z]{2}$/.test(k)) return `https://images.openfoodfacts.org/images/products/${folder}/${k}.${rev}.200.jpg`;
  }
  return undefined;
}

/**
 * Une boisson se compte en ml : l'unité de la portion ou du produit quand Open Food Facts la donne, sinon celle
 * écrite sur l'emballage (« 33 cl », « 1 L », « 6 x 25 cl »).
 */
export function offUnit(p: Record<string, unknown>): 'ml' | undefined {
  const units = [p.serving_quantity_unit, p.product_quantity_unit].map((v) => text(v).trim().toLowerCase());
  if (units.includes('ml')) return 'ml';
  if (units.includes('g')) return undefined;
  const q = `${text(p.quantity)} ${text(p.serving_size)}`.toLowerCase();
  return /\d\s*(ml|cl|dl|l|litres?|liters?)\b/.test(q) && !/\d\s*(g|kg|mg|gr)\b/.test(q) ? 'ml' : undefined;
}

/** Calories pour 100 g : en kcal, sinon converties depuis les kJ. */
export function kcalPer100(n: Record<string, unknown>): number {
  const kcal = num(n['energy-kcal_100g'], 950);
  return kcal || num((num(n['energy_100g'], 4000) || num(n['energy-kj_100g'], 4000)) / 4.184, 950);
}

/** Un produit d'Open Food Facts (ancienne recherche ou Search-a-licious) ; null sans nom ou sans calories. */
export function toFoodHit(p: unknown, lang: string): FoodHit | null {
  const r = record(p);
  if (!r) return null;
  const n = record(r.nutriments) ?? {};
  const kcal = kcalPer100(n);
  const name = productName(r, lang);
  if (!name || !kcal) return null;
  const code = offText(r.code, 20).replace(/\D/g, '');
  const brand = productBrand(r);
  const image = productImage(r, code, lang);
  const serving = num(r.serving_quantity, 5000);
  const unit = offUnit(r);
  const pack = num(r.product_quantity, 5000);
  return {
    code,
    name,
    ...(brand ? { brand } : {}),
    ...(image ? { image } : {}),
    per100: { kcal, protein: num(n.proteins_100g, 100), carbs: num(n.carbohydrates_100g, 100), fat: num(n.fat_100g, 100) },
    ...(serving ? { serving } : {}),
    ...(unit ? { unit } : {}),
    ...(pack >= 5 && pack <= PACK_MAX ? { pack } : {}),
  };
}

/** Liste de produits : les inutilisables écartés, un seul par code et par nom de marque, 16 au plus. */
export function toFoodHits(products: unknown[], lang: string, max = 16): FoodHit[] {
  const out: FoodHit[] = [];
  const seen = new Set<string>();
  for (const p of products) {
    const h = toFoodHit(p, lang);
    if (!h) continue;
    const k = `${h.name}|${h.brand ?? ''}`.toLowerCase();
    if (seen.has(k) || (h.code && seen.has(h.code))) continue;
    seen.add(k);
    if (h.code) seen.add(h.code);
    out.push(h);
    if (out.length >= max) break;
  }
  return out;
}

/** Un résultat reçu du serveur, revérifié avant d'être affiché. */
export function cleanHit(v: unknown): FoodHit | null {
  const h = record(v);
  const per100 = record(h?.per100);
  if (!h || !per100) return null;
  const name = offText(h.name, 80);
  const kcal = num(per100.kcal, 950);
  if (!name || !kcal) return null;
  const brand = offText(h.brand, 40);
  const image = offImage(h.image);
  const serving = num(h.serving, 5000);
  const pack = num(h.pack, PACK_MAX);
  return {
    code: offText(h.code, 20).replace(/\D/g, ''),
    name,
    ...(brand ? { brand } : {}),
    ...(image ? { image } : {}),
    per100: { kcal, protein: num(per100.protein, 100), carbs: num(per100.carbs, 100), fat: num(per100.fat, 100) },
    ...(serving ? { serving } : {}),
    ...(h.unit === 'ml' ? { unit: 'ml' as const } : {}),
    ...(pack >= 5 ? { pack } : {}),
  };
}

/** Requête nettoyée : espaces simples, 60 caractères au plus. */
export function foodQuery(q: unknown): string {
  return offText(q, 60);
}

/* ---------- Les deux moteurs de recherche d'Open Food Facts ---------- */

/** Les champs demandés à Open Food Facts (recherche et code-barres). */
export const offFields = (lang: string) => [
  'code',
  'product_name',
  `product_name_${lang}`,
  'product_name_en',
  'brands',
  'nutriments',
  'serving_quantity',
  'serving_quantity_unit',
  'serving_size',
  'quantity',
  'product_quantity',
  'product_quantity_unit',
  'image_front_small_url',
  'image_small_url',
];

/**
 * La recherche telle que Search-a-licious la lit (syntaxe Lucene) : sans ses caractères spéciaux ni ses opérateurs,
 * en minuscules. « coca-cola », « steak 5/20 » ou une parenthèse seule lui faisaient répondre une erreur.
 */
export function luceneSafe(q: string): string {
  return q
    .toLowerCase()
    .replace(/[+\-!(){}[\]^"~*?:\\/&|<>=]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Search-a-licious, le moteur récent d'Open Food Facts : rapide, sans limite de débit, ouvert aux navigateurs
 * (CORS). La langue de l'app d'abord, l'anglais ensuite (bien des produits n'ont qu'un nom anglais).
 */
export function salUrl(q: string, lang: string): string {
  const params = new URLSearchParams({
    q: luceneSafe(q),
    langs: lang === 'en' ? 'en' : `${lang},en`,
    page_size: '30',
    fields: offFields(lang).join(','),
    boost_phrase: 'true',
  });
  return `https://search.openfoodfacts.org/search?${params}`;
}

/** Un produit par son code-barres dans Search-a-licious, quand l'API produit d'Open Food Facts ne répond pas. */
export function salCodeUrl(code: string, lang: string): string {
  const params = new URLSearchParams({ q: `code:${code.replace(/\D/g, '')}`, langs: lang, page_size: '1', fields: offFields(lang).join(',') });
  return `https://search.openfoodfacts.org/search?${params}`;
}

/**
 * L'ancienne recherche (cgi/search.pl), triée par nombre de scans. Open Food Facts la limite à 10 requêtes par
 * seconde pour tout le monde à la fois : au-delà, elle répond 503 sans en-têtes CORS. Elle ne sert qu'en secours.
 */
export function legacyUrl(q: string, lang: string): string {
  const params = new URLSearchParams({
    search_terms: q,
    search_simple: '1',
    action: 'process',
    json: '1',
    page_size: '30',
    lc: lang,
    sort_by: 'unique_scans_n',
    fields: offFields(lang).join(','),
  });
  return `https://world.openfoodfacts.org/cgi/search.pl?${params}`;
}

/** Une recherche : des produits, une liste vide (rien trouvé), ou null (pas de réponse utilisable). */
export type Attempt = () => Promise<FoodHit[] | null>;

/**
 * Plusieurs moteurs pour une même recherche, en relais : le suivant part après `delay` ms sans réponse utile du
 * précédent, ou tout de suite s'il échoue ou ne trouve rien. La première liste non vide gagne ; si tous répondent
 * sans rien trouver, c'est une liste vide ; si aucun ne répond, null (une panne, pas un « rien trouvé »).
 */
export function firstUseful(attempts: Attempt[], delay: number): Promise<FoodHit[] | null> {
  return new Promise((resolve) => {
    let next = 0;
    let running = 0;
    let empty = false;
    let done = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const stop = () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };
    const finish = (v: FoodHit[] | null) => {
      if (done) return;
      done = true;
      stop();
      resolve(v);
    };
    const launch = () => {
      stop();
      if (done || next >= attempts.length) return;
      const run = attempts[next++];
      running++;
      run()
        .catch(() => null)
        .then((hits) => {
          running--;
          if (hits?.length) return finish(hits);
          if (hits) empty = true;
          if (next < attempts.length) launch();
          else if (!running) finish(empty ? [] : null);
        });
      if (next < attempts.length) timer = setTimeout(launch, delay);
    };
    launch();
  });
}

/** Une requête qui abandonne au bout de `ms` millisecondes ; null si elle échoue ou ne répond pas à temps. */
export async function fetchJson(fetcher: typeof fetch, url: string, ms: number, headers?: Record<string, string>): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetcher(url, { signal: ctl.signal, ...(headers ? { headers } : {}) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Les produits d'une réponse de Search-a-licious (hits) ou de l'ancienne recherche (products), null sinon. */
export function hitsOf(data: unknown, lang: string): FoodHit[] | null {
  const r = record(data);
  const list = Array.isArray(r?.hits) ? r.hits : Array.isArray(r?.products) ? r.products : null;
  return list ? toFoodHits(list, lang) : null;
}
