// Recherche d'aliments : lecture des produits d'Open Food Facts (ancienne recherche et Search-a-licious), images,
// recherche relayée par le serveur (moteurs en relais, User-Agent), aliments de base (table Ciqual) et portions.
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'shred-food-'));
const entry = join(dir, 'entry.ts');
const cwd = process.cwd();
writeFileSync(
  entry,
  `export * from '${cwd}/shared/food.ts';
export { searchProducts } from '${cwd}/worker/food.ts';
export { searchGeneric, loadGenericFoods, fold, toFood } from '${cwd}/src/lib/genericFoods.ts';
export { FOOD_ROWS } from '${cwd}/src/lib/foodDb.ts';
export { amountOf, defaultPortion, fmtQty, isMeasureKey, measuresOf, parseQty, portionText, stepQty } from '${cwd}/src/lib/portions.ts';
`,
);
await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral', outfile: join(dir, 'f.mjs'), logLevel: 'error', loader: { '.json': 'json' } });
const f = await import(pathToFileURL(join(dir, 'f.mjs')).href);

let failures = 0;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra ? ` — ${extra}` : ''}`);
  if (!cond) failures++;
};

// Ancienne recherche (cgi/search.pl)
const nutella = {
  code: '3017620422003',
  product_name_fr: 'Nutella',
  product_name: 'Nutella hazelnut spread',
  brands: 'Ferrero,Nutella',
  nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9 },
  serving_quantity: '15',
  image_front_small_url: 'https://images.openfoodfacts.org/images/products/301/762/042/2003/front_fr.248.200.jpg',
};
let h = f.toFoodHit(nutella, 'fr');
check('produit lu : nom dans la langue, marque principale, macros, portion', h?.name === 'Nutella' && h.brand === 'Ferrero' && h.per100.kcal === 539 && h.per100.fat === 30.9 && h.serving === 15, JSON.stringify(h));
check('nom anglais pour une app en anglais (champ principal)', f.toFoodHit(nutella, 'en')?.name === 'Nutella hazelnut spread');
check('image d’Open Food Facts gardée', h?.image?.startsWith('https://images.openfoodfacts.org/'));

// Search-a-licious : nom par langue, marques en liste, image reconstruite depuis la photo de face choisie
const sal = { code: '3033490506629', product_name: { main: 'Skyr', fr: 'Skyr nature' }, brands: ['Siggi’s', 'Autre'], images: { front_fr: { rev: 12 } }, nutriments: { 'energy-kcal_100g': '63', proteins_100g: 11 } };
h = f.toFoodHit(sal, 'fr');
check('Search-a-licious : nom par langue, marque en liste', h?.name === 'Skyr nature' && h.brand === 'Siggi’s' && h.per100.kcal === 63, JSON.stringify(h));
check('Search-a-licious 2 : marque rangée en mots (« la-vache-qui-rit »)', f.productBrand({ brands: ['la-vache-qui-rit'] }) === 'La Vache Qui Rit' && f.productBrand({ brands: ['xx:ferrero'] }) === 'Ferrero');
check('image reconstruite depuis la photo de face', h?.image === 'https://images.openfoodfacts.org/images/products/303/349/050/6629/front_fr.12.200.jpg', h?.image);
check('une autre vignette si pas de face', f.toFoodHit({ ...nutella, image_front_small_url: undefined, image_small_url: 'https://images.openfoodfacts.org/x/small.jpg' }, 'fr')?.image === 'https://images.openfoodfacts.org/x/small.jpg');
check('image d’un autre site refusée', f.toFoodHit({ ...nutella, image_front_small_url: 'https://evil.example.com/a.jpg' }, 'fr')?.image === undefined);
check('calories en kJ seulement : converties', f.toFoodHit({ product_name: 'Riz', nutriments: { energy_100g: 1000 } }, 'fr')?.per100.kcal === 239);
check('sans calories ou sans nom : écarté', f.toFoodHit({ product_name: 'Eau', nutriments: {} }, 'fr') === null && f.toFoodHit({ nutriments: { 'energy-kcal_100g': 100 } }, 'fr') === null);
check('balises retirées du nom', f.toFoodHit({ product_name: '<b>Pain</b> complet', nutriments: { 'energy-kcal_100g': 240 } }, 'fr')?.name === 'bPain/b complet');
check('doublons (même nom, même marque) retirés', f.toFoodHits([nutella, { ...nutella, code: '1' }, sal], 'fr').length === 2);
check('dossier d’images : 8 chiffres sans découpe, 13 en quatre', f.productFolder('96385074') === '96385074' && f.productFolder('3017620422003') === '301/762/042/2003' && f.productFolder('abc') === null);
check('résultat du serveur revérifié', f.cleanHit({ code: '12a', name: 'X', image: 'https://evil.example.com/a.jpg', per100: { kcal: 5000, protein: 3 } })?.per100.kcal === 950 && f.cleanHit({ name: 'X', image: 'https://evil.example.com/a.jpg', per100: { kcal: 10 } }).image === undefined);

// La recherche telle que Search-a-licious la lit : plus de caractères qui lui faisaient répondre une erreur
check('recherche nettoyée pour Search-a-licious', f.luceneSafe('Coca-Cola (1,5 L)') === 'coca cola 1,5 l' && f.luceneSafe('steak 5/20 AND "x"') === 'steak 5 20 and x' && f.luceneSafe('jambon: blanc!') === 'jambon blanc');
const salAddr = new URL(f.salUrl('Coca-Cola', 'fr'));
check('Search-a-licious : français puis anglais, recherche nettoyée', salAddr.hostname === 'search.openfoodfacts.org' && salAddr.searchParams.get('langs') === 'fr,en' && salAddr.searchParams.get('q') === 'coca cola');
check('code-barres dans Search-a-licious', new URL(f.salCodeUrl('3017620422003', 'fr')).searchParams.get('q') === 'code:3017620422003');

// Moteurs en relais
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now();
let got = await f.firstUseful([async () => (await wait(400), [{ name: 'lent' }]), async () => [{ name: 'vite' }]], 50);
check('relais : le second part si le premier traîne, la première réponse gagne', got?.[0]?.name === 'vite' && Date.now() - t0 < 300, `${Date.now() - t0} ms`);
got = await f.firstUseful([async () => null, async () => [], async () => [{ name: 'trois' }]], 5000);
check('relais : panne ou rien trouvé, le suivant part aussitôt', got?.[0]?.name === 'trois');
check('relais : tous sans résultat, liste vide', (await f.firstUseful([async () => [], async () => []], 10))?.length === 0);
check('relais : aucun ne répond, null (une panne)', (await f.firstUseful([async () => null, async () => Promise.reject(new Error('x'))], 10)) === null);

// Recherche relayée par le serveur : Search-a-licious d'abord, l'ancienne recherche en secours, User-Agent de l'app
const calls = [];
const fetcher = (plan) => async (url, init) => {
  calls.push({ url: String(url), ua: init?.headers?.['user-agent'] });
  const step = plan.shift();
  if (step === 'down') throw new TypeError('Load failed');
  if (typeof step === 'number') return new Response('', { status: step });
  return new Response(JSON.stringify(step), { status: 200, headers: { 'content-type': 'application/json' } });
};
let hits = await f.searchProducts(fetcher([{ hits: [sal] }]), 'Shred/test', 'skyr', 'fr');
check('Search-a-licious répond : une seule requête', hits.length === 1 && calls.length === 1 && calls[0].url.startsWith('https://search.openfoodfacts.org/search?') && calls[0].ua === 'Shred/test', calls[0]?.url);
calls.length = 0;
hits = await f.searchProducts(fetcher([503, { products: [nutella] }]), 'Shred/test', 'nutella', 'fr');
check('Search-a-licious en panne : ancienne recherche, en français', hits[0]?.name === 'Nutella' && calls.length === 2 && /cgi\/search\.pl\?.*lc=fr/.test(calls[1].url), calls[1]?.url);
calls.length = 0;
hits = await f.searchProducts(fetcher([{ hits: [] }, { products: [] }]), 'Shred/test', 'zzzz', 'fr');
check('rien nulle part : liste vide', hits.length === 0 && calls.length === 2);
let err = null;
try {
  await f.searchProducts(fetcher(['down', 429]), 'Shred/test', 'pain', 'fr');
} catch (e) {
  err = e;
}
check('les deux moteurs muets : erreur 502 (jamais « rien trouvé »)', err?.status === 502, String(err?.message));

// Aliments de base (table Ciqual 2025)
check('avant chargement : aucun aliment de base, sans erreur', f.searchGeneric('oignon').length === 0);
await f.loadGenericFoods();
const names = (q) => f.searchGeneric(q).map((x) => x.name);
const onion = f.searchGeneric('oignon')[0];
check('« oignon » : l’oignon d’abord, à la pièce (moyen, petit, gros) ou à la cuillère', onion?.name === 'Oignon' && f.measuresOf(onion).map((m) => m.key).join(',') === 'piece,piece-s,piece-l,tbsp', JSON.stringify(onion?.measures));
check('un demi-oignon, un quart d’oignon', f.amountOf(onion, { measure: 0, qty: 0.5 }) === 55 && f.amountOf(onion, { measure: 0, qty: 0.25 }) === 27.5);
check('le pluriel ne compte pas : « oignons », « tomates cerises »', names('oignons')[0] === 'Oignon' && names('tomates cerises')[0] === 'Tomate cerise', names('tomates cerises').join(' | '));
check('tomate cerise à la pièce, à la poignée, à la barquette', f.measuresOf(f.searchGeneric('tomate cerise')[0]).map((m) => m.key).join(',') === 'piece,handful,tray');
check('« pomme » : la pomme avant la pomme de terre', names('pomme')[0] === 'Pomme' && names('pomme').includes('Pomme de terre, cuite à l’eau'), names('pomme').join(' | '));
check('« oeuf » trouve l’œuf, « boeuf » le bœuf', names('oeuf')[0] === 'Œuf' && names('boeuf').length >= 2);
check('plusieurs mots : « poulet cuit »', names('poulet cuit')[0] === 'Blanc de poulet, cuit', names('poulet cuit').join(' | '));
check('« riz » : le riz blanc cuit d’abord, puis les autres riz', names('riz')[0] === 'Riz blanc, cuit' && names('riz').filter((n) => n.startsWith('Riz')).length >= 4, names('riz').join(' | '));
check('« lait » : le demi-écrémé d’abord', names('lait')[0] === 'Lait demi-écrémé', names('lait').join(' | '));
check('« chocolat » : la tablette avant la poudre', names('chocolat')[0] === 'Chocolat noir 70 %', names('chocolat').join(' | '));
check('autres mots : « nutella », « coca »', names('nutella')[0] === 'Pâte à tartiner chocolat-noisette' && names('coca')[0] === 'Soda au cola');
check('un mot anglais suffit : « chicken »', names('chicken').includes('Blanc de poulet, cru'), names('chicken').join(' | '));
check('« pois » ne ramène ni poire ni poireau', !names('pois').some((n) => n.startsWith('Poire')), names('pois').join(' | '));
check('une lettre : rien', names('p').length === 0);
check('aliment de base : marqué comme tel, avec une portion', f.searchGeneric('banane')[0]?.generic === true && f.searchGeneric('banane')[0]?.serving === 120);
check('ail à la gousse', f.measuresOf(f.searchGeneric('ail')[0]).map((m) => `${m.key}:${m.amount}`)[0] === 'clove:5');

// La liste elle-même
const LANGS = 6;
const bad = [];
const seen = Array.from({ length: LANGS }, () => new Set());
for (const row of f.FOOD_ROWS) {
  const [code, all, kcal, p, c, fat, m] = row;
  const n = all.split('|');
  if (n.length !== LANGS || n.some((x) => !x.trim())) bad.push(`noms : ${all}`);
  n.forEach((x, i) => {
    if (seen[i].has(x.toLowerCase())) bad.push(`nom en double (${i}) : ${x}`);
    seen[i].add(x.toLowerCase());
  });
  if (!(kcal >= 0 && p >= 0 && c >= 0 && fat >= 0 && p + c + fat <= 101)) bad.push(`valeurs : ${n[0]}`);
  // Les calories suivent les macros (4, 4, 9), à l'alcool, aux fibres (2 kcal/g) et aux acides des agrumes près.
  const calc = 4 * p + 4 * c + 9 * fat;
  if (kcal > 60 && !/^1\d{3}$|^5\d{3}$/.test(code) && Math.abs(calc - kcal) > Math.max(30, kcal * 0.3)) bad.push(`kcal ${n[0]} : ${kcal} pour ${calc.toFixed(0)}`);
  const ms = m.split(' ').filter(Boolean);
  if (!ms.length || ms.some((x) => !f.isMeasureKey(x.split(':')[0]) || !(Number(x.split(':')[1]) > 0))) bad.push(`mesures : ${n[0]} (${m})`);
  if (code && !/^(\d{4,5})$/.test(code)) bad.push(`code Ciqual : ${n[0]} (${code})`);
}
check(`${f.FOOD_ROWS.length} aliments de base, noms dans les six langues, valeurs et mesures valides`, f.FOOD_ROWS.length >= 350 && bad.length === 0, bad.slice(0, 6).join(' ; '));
check('nom anglais pour une app en anglais', f.toFood(f.FOOD_ROWS.find((r) => r[1].startsWith('Oignon|')), 1).name === 'Onion');

// Portions : un, un demi, un quart
check('quantités écrites comme on les dit', f.fmtQty(0.5) === '½' && f.fmtQty(0.25) === '¼' && f.fmtQty(0.75) === '¾' && f.fmtQty(1.5) === '1 ½' && f.fmtQty(2) === '2', [0.5, 0.25, 1.5, 2].map(f.fmtQty).join(' '));
check('« 1/2 », « ½ », « 1 1/2 », « 0,5 » se lisent', f.parseQty('1/2') === 0.5 && f.parseQty('½') === 0.5 && f.parseQty('1 1/2') === 1.5 && f.parseQty('1½') === 1.5 && f.parseQty('0,5') === 0.5 && f.parseQty('abc') === undefined && f.parseQty('1/0') === undefined);
check('plus et moins : par quarts sous 1, puis un à un', f.stepQty(1, -1) === 0.75 && f.stepQty(0.25, -1) === 0.25 && f.stepQty(0.5, 1) === 0.75 && f.stepQty(0.75, 1) === 1 && f.stepQty(1, 1) === 2 && f.stepQty(1.5, 1) === 2 && f.stepQty(2, -1) === 1);
check('portion en clair : « ½ pièce, 55 g », « 2 tranches », « 150 g »', f.portionText(onion, { measure: 0, qty: 0.5 }) === '½ pièce, 55 g' && f.portionText(f.searchGeneric('pain de mie')[0], { measure: 0, qty: 2 }) === '2 tranches, 54 g' && f.portionText(onion, { measure: -1, qty: 150 }) === '150 g', f.portionText(onion, { measure: 0, qty: 0.5 }));
const product = f.toFoodHit({ ...nutella, product_quantity: 400 }, 'fr');
check('produit : sa portion, puis le produit entier s’il se mange en une fois', f.measuresOf(product).map((m) => `${m.name}:${m.amount}`).join(',') === 'Portion:15,Produit entier:400', f.measuresOf(product).map((m) => `${m.name}:${m.amount}`).join(','));

console.log(failures ? `\n${failures} échec(s)` : '\nTous les tests passent.');
process.exit(failures ? 1 : 0);
