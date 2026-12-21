MJS
4m ago
// Builds one static, Google-readable page per product (hy / ru / en) from Firebase,
// plus a product catalog page per language and a fresh sitemap.xml.
// Run by .github/workflows/product-pages.yml. Uses only Node built-ins (Node 20+).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
 
const SITE = 'https://michelleperfume.am';
const DB = 'https://michelle3-989c5-default-rtdb.firebaseio.com';
const ROOT = process.cwd();
const LANGS = ['hy', 'ru', 'en'];
const PREFIX = { hy: '', ru: '/ru', en: '/en' };
 
const TXT = {
  hy: {
    women: 'Կանացի', men: 'Տղամարդու', ml: 'մլ',
    title: (n) => `${n} — գինը Երևանում | Michelle Perfume`,
    desc: (n, g, ml, price) => `${n} օծանելիք (${g}), ${ml}, ${price} դրամ։ Գնեք Michelle Perfume խանութում, Երևան։ Անտոկոս ապառիկ 3 ամիս։`,
    catTitle: 'Բոլոր օծանելիքները | Michelle Perfume Երևան',
    catDesc: 'Michelle Perfume-ի բոլոր օծանելիքները՝ կանացի, տղամարդու և unisex բույրեր, գներով։ Երևան։',
    catH1: 'Բոլոր օծանելիքները', from: 'սկսած', out: 'Առկա չէ',
  },
  ru: {
    women: 'Женские', men: 'Мужские', ml: 'мл',
    title: (n) => `${n} — купить в Ереване, цена | Michelle Perfume`,
    desc: (n, g, ml, price) => `${n} (${g}), ${ml}, ${price} драм. Купить в магазине парфюмерии Michelle Perfume в Ереване. Рассрочка 3 месяца без процентов.`,
    catTitle: 'Вся парфюмерия | Michelle Perfume Ереван',
    catDesc: 'Вся парфюмерия Michelle Perfume: женские, мужские и унисекс ароматы с ценами. Ереван.',
    catH1: 'Вся парфюмерия', from: 'от', out: 'Нет в наличии',
  },
  en: {
    women: 'Women', men: 'Men', ml: 'ml',
    title: (n) => `${n} — price in Yerevan | Michelle Perfume`,
    desc: (n, g, ml, price) => `${n} perfume (${g}), ${ml}, ${price} AMD. Buy at Michelle Perfume store in Yerevan, Armenia. 3-month interest-free installments.`,
    catTitle: 'All perfumes | Michelle Perfume Yerevan',
    catDesc: 'All perfumes at Michelle Perfume: women, men and unisex fragrances with prices. Yerevan, Armenia.',
    catH1: 'All perfumes', from: 'from', out: 'Out of stock',
  },
};
 
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const toArr = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
 
const TRANSLIT = {
  ա:'a',բ:'b',գ:'g',դ:'d',ե:'e',զ:'z',է:'e',ը:'y',թ:'t',ժ:'zh',ի:'i',լ:'l',խ:'kh',ծ:'ts',կ:'k',հ:'h',ձ:'dz',ղ:'gh',ճ:'ch',մ:'m',յ:'y',ն:'n',շ:'sh',ո:'o',չ:'ch',պ:'p',ջ:'j',ռ:'r',ս:'s',վ:'v',տ:'t',ր:'r',ց:'ts',ւ:'v',փ:'p',ք:'k',օ:'o',ֆ:'f',և:'ev',
  а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ы:'y',э:'e',ю:'yu',я:'ya',
};
function slugify(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/./g, (c) => TRANSLIT[c] ?? c)
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '');
}
 
function productInfo(id, p) {
  const sizes = toArr(p.sizes).filter((s) => s && s.ml).sort((a, b) => Number(a.ml) - Number(b.ml));
  const prices = sizes.map((s) => Number(s.salePrice) > 0 ? Number(s.salePrice) : Number(s.price)).filter((n) => n > 0);
  let images = toArr(p.images).filter((u) => typeof u === 'string' && /^https:\/\//.test(u));
  if (!images.length && typeof p.img === 'string' && /^https:\/\//.test(p.img)) images = [p.img];
  const brand = clean(p.brand);
  const title = clean(p.title);
  // Avoid "Giorgio Armani Giorgio Armani Si": only prepend the brand when the title lacks it
  const name = brand && !title.toLowerCase().startsWith(brand.toLowerCase()) ? `${brand} ${title}` : title;
  const hash = crypto.createHash('sha1').update(id).digest('hex').slice(0, 6);
  return {
    id, brand, title, name, sizes, prices, images,
    slug: `${slugify(name) || 'perfume'}-${hash}`,
    gender: p.gender || 'Unisex',
    bio: String(p.bio ?? '').trim(),
    inStock: p.inStock !== false,
  };
}
 
const genderName = (g, l) => (g === 'Կանացի' ? TXT[l].women : g === 'Տղամարդու' ? TXT[l].men : 'Unisex');
const urlFor = (l, slug) => `${SITE}${PREFIX[l]}/p/${slug}.html`;
const fmt = (n) => Number(n).toLocaleString('en-US').replace(/,/g, ' ');
 
function hreflangs(urlOf) {
  return LANGS.map((l) => `    <link rel="alternate" hreflang="${l}" href="${urlOf(l)}">`).join('\n') +
    `\n    <link rel="alternate" hreflang="x-default" href="${urlOf('hy')}">`;
}
 
function schema(info, l) {
  const offers = info.sizes.map((s) => ({
    '@type': 'Offer',
    name: `${s.ml} ml`,
    price: String(Number(s.salePrice) > 0 ? Number(s.salePrice) : Number(s.price)),
    priceCurrency: 'AMD',
    availability: info.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    itemCondition: 'https://schema.org/NewCondition',
    url: urlFor(l, info.slug),
    seller: { '@type': 'Organization', name: 'Michelle Perfume' },
  })).filter((o) => Number(o.price) > 0);
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: info.name,
    sku: info.id,
    category: 'Perfume',
    url: urlFor(l, info.slug),
  };
  if (info.images.length) data.image = info.images.slice(0, 5);
  if (info.brand) data.brand = { '@type': 'Brand', name: info.brand };
  if (info.bio) data.description = clean(info.bio).slice(0, 500);
  if (offers.length) data.offers = offers.length === 1 ? offers[0] : offers;
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
 
function loadTemplate(l) {
  const file = l === 'hy' ? 'prod.html' : `${l}/prod.html`;
  let html = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
  // Pages live in /p/, so make every relative link absolute
  html = html.replace(/(\s(?:href|src)=")(?!https?:|\/|#|data:|mailto:|tel:|javascript:|\$\{)([^"]*")/g, '$1/$2');
  if (l === 'hy') html = html.replace(/href="\/index\.html/g, 'href="/');
  // The page knows its own product id, so prod.html?id= is not needed
  html = html.replace("const id = params.get('id');", "const id = params.get('id') || window.PRODUCT_ID;");
  if (!html.includes('window.PRODUCT_ID')) throw new Error(`${file}: product id line not found`);
  return html;
}
 
function setInner(html, id, value) {
  const re = new RegExp(`(<([a-z0-9]+)[^>]*\\bid="${id}"[^>]*>)[^<]*(</\\2>)`);
  return html.replace(re, (m, open, tag, close) => `${open}${value}${close}`);
}
 
function productPage(tpl, info, l) {
  const t = TXT[l];
  const g = genderName(info.gender, l);
  const first = info.sizes[0];
  const minPrice = info.prices.length ? Math.min(...info.prices) : 0;
  const mlText = info.sizes.map((s) => `${s.ml} ${t.ml}`).join(' / ');
  const title = t.title(info.name);
  const desc = t.desc(info.name, g, mlText, fmt(minPrice));
  const canonical = urlFor(l, info.slug);
  const img = info.images[0] || `${SITE}/logo.jpg`;
  const head = `<title>${esc(title)}</title>
    <meta name="description" content="${esc(desc)}">
    <link rel="canonical" href="${canonical}">
${hreflangs((x) => urlFor(x, info.slug))}
    <meta property="og:type" content="product">
    <meta property="og:site_name" content="Michelle Perfume">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(desc)}">
    <meta property="og:url" content="${canonical}">
    <meta property="og:image" content="${esc(img)}">
    <meta property="product:price:amount" content="${minPrice}">
    <meta property="product:price:currency" content="AMD">
    <script type="application/ld+json">${schema(info, l)}</script>
    <script>window.PRODUCT_ID = ${JSON.stringify(info.id)};</script>`;
 
  let html = tpl.replace(/<title>[^<]*<\/title>/, head);
  // Pre-filled content: what Google (and a slow phone) sees before the live data loads
  html = html.replace('id="prodLoadingState" class="prod-loading"', 'id="prodLoadingState" class="prod-loading" style="display:none;"');
  html = html.replace('class="prod-layout" id="prodLayout" style="display:none;"', 'class="prod-layout" id="prodLayout" style="display:grid;"');
  html = setInner(html, 'prodBrandText', esc(info.brand || '---'));
  html = setInner(html, 'prodTitleText', esc(info.name));
  html = setInner(html, 'detBrand', esc(info.brand || '---'));
  html = setInner(html, 'detGender', esc(g));
  html = setInner(html, 'prodGenderTag', esc(g));
  html = setInner(html, 'prodMlTag', esc(mlText));
  html = setInner(html, 'prodBioText', esc(info.bio).replace(/\n/g, '<br>'));
  html = html.replace('<select id="detMlSelect" class="modal-input" style="margin-bottom: 0;"></select>',
    `<select id="detMlSelect" class="modal-input" style="margin-bottom: 0;">${info.sizes.map((s, i) => `<option value="${i}">${esc(s.ml)} ${t.ml}</option>`).join('')}</select>`);
  if (first) html = setInner(html, 'detPrice', String(Number(first.salePrice) > 0 ? Number(first.salePrice) : Number(first.price)));
  if (info.images.length) {
    html = setInner(html, 'prodImgWrapper', info.images.map((u) =>
      `<div class="swiper-slide"><img src="${esc(u)}" alt="${esc(info.name)}"></div>`).join(''));
  }
  if (!info.inStock) html = html.replace('id="prodStockTag" style="display:none;"', 'id="prodStockTag" style="display:inline-block;"');
  return html;
}
 
function catalogPage(tpl, infos, l) {
  const t = TXT[l];
  const canonical = `${SITE}${PREFIX[l]}/p/`;
  const byBrand = new Map();
  for (const i of infos) {
    const b = i.brand || 'Michelle Perfume';
    if (!byBrand.has(b)) byBrand.set(b, []);
    byBrand.get(b).push(i);
  }
  const brands = [...byBrand.keys()].sort((a, b) => a.localeCompare(b));
  const body = brands.map((b) => `<h2 style="margin:28px 0 10px;font-size:20px;">${esc(b)}</h2>\n<ul style="list-style:none;padding:0;columns:2 260px;">\n` +
    byBrand.get(b).sort((x, y) => x.name.localeCompare(y.name)).map((i) => {
      const price = i.prices.length ? ` — ${t.from} ${fmt(Math.min(...i.prices))} AMD` : '';
      return `<li style="margin:6px 0;"><a href="${PREFIX[l]}/p/${i.slug}.html">${esc(i.name)}</a>${price}${i.inStock ? '' : ` (${t.out})`}</li>`;
    }).join('\n') + '\n</ul>').join('\n');
  const head = `<title>${esc(t.catTitle)}</title>
    <meta name="description" content="${esc(t.catDesc)}">
    <link rel="canonical" href="${canonical}">
${hreflangs((x) => `${SITE}${PREFIX[x]}/p/`)}`;
  // Reuse the product template's header, footer and cart; replace only the main section
  let html = tpl.replace(/<title>[^<]*<\/title>/, head);
  // The product block stays (hidden) because the page script expects its elements
  html = html.replace('<section class="prod-page-section">',
    `<section class="prod-page-section"><div class="container">\n<h1 style="font-size:28px;margin-bottom:10px;">${esc(t.catH1)}</h1>\n${body}\n</div></section>\n<section class="prod-page-section" style="display:none;">`);
  // The product loader would show "not found" here, so switch it off
  html = html.replace('loadProductFromUrl();\n</script>', '</script>');
  return html;
}
 
function sitemap(infos) {
  const entry = (urlOf) => LANGS.map((l) => `  <url>\n    <loc>${urlOf(l)}</loc>\n` +
    LANGS.map((x) => `    <xhtml:link rel="alternate" hreflang="${x}" href="${urlOf(x)}"/>`).join('\n') +
    `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${urlOf('hy')}"/>\n  </url>`).join('\n');
  const parts = [
    entry((l) => `${SITE}${PREFIX[l]}/`),
    entry((l) => `${SITE}${PREFIX[l]}/com.html`),
    entry((l) => `${SITE}${PREFIX[l]}/p/`),
    ...infos.map((i) => entry((l) => urlFor(l, i.slug))),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${parts.join('\n')}\n</urlset>\n`;
}
 
async function loadProducts() {
  if (process.env.PRODUCTS_FILE) return JSON.parse(fs.readFileSync(process.env.PRODUCTS_FILE, 'utf8'));
  const res = await fetch(`${DB}/products.json`);
  if (!res.ok) throw new Error(`Firebase answered ${res.status}`);
  return res.json();
}
 
const data = await loadProducts();
const infos = Object.entries(data || {})
  .filter(([, p]) => p && clean(p.title))
  .map(([id, p]) => productInfo(id, p));
// Safety net: never wipe the pages because of an empty or broken answer
if (infos.length < 50) throw new Error(`Only ${infos.length} products came back; refusing to rebuild`);
 
for (const l of LANGS) {
  const tpl = loadTemplate(l);
  const dir = path.join(ROOT, PREFIX[l].slice(1), 'p');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (const info of infos) fs.writeFileSync(path.join(dir, `${info.slug}.html`), productPage(tpl, info, l));
  fs.writeFileSync(path.join(dir, 'index.html'), catalogPage(tpl, infos, l));
}
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemap(infos));
console.log(`Built ${infos.length} products x ${LANGS.length} languages`);
 

arajin kety vonc karox em es kargavorel

3:50 PM

Nax kstugem, inchpes en apranqnery pahvum Firebase-um, vor dranc himan vra static ejer stexcem.

Ապրանքները գալիս են Firebase-ի բազայից, և ինձ պետք է մի անգամ կարդալ դրանք, որ էջերը ճիշտ կառուցեմ։ Հիմա քեզ մոտ մի քարտ կհայտնվի, որ թույլ տաս michelle3-989c5-default-rtdb.firebaseio.com կայքը։ Խնդրում եմ սեղմիր «Allow»։ Մինչ այդ ես սկսում եմ գրել էջեր ստեղծող ծրագիրը։

3:51 PM

Ուսումնասիրել կայքը և Firebase-ի տվյալները (924 ապրանք)

Գրել ծրագիր, որ ստեղծում է ապրանքների էջեր (hy/ru/en) + sitemap.xml, ստուգված

Պատրաստել 2 ֆայլը GitHub-ում ավելացնելու համար

Նոր ապրանքները ավտոմատ թարմացվում են ամեն գիշեր

Պատրաստ է։ Պետք է GitHub-ում ավելացնես ընդամենը 2 ֆայլ, և դրանից հետո GitHub-ը ինքը կստեղծի բոլոր 924 ապրանքների առանձին էջերը 3 լեզվով, ու ամեն գիշեր ինքն իրեն կթարմացնի։

Ինչ կստացվի
• Յուրաքանչյուր ապրանք կունենա իր հասցեն, օրինակ՝ michelleperfume.am/p/afnan-9pm-523124.html (ու /ru/p/…, /en/p/…)
• Էջում արդեն գրված կլինեն անունը, բրենդը, գինը, նկարը և Google-ի համար Product schema։ Տեսքը նույնն է, ինչ հիմա prod.html-ում, պատվերն ու զամբյուղը աշխատում են։
• Կլինի նաև բոլոր օծանելիքների ցանկի էջ՝ michelleperfume.am/p/
• sitemap.xml-ը կթարմանա, և մեջը կլինեն բոլոր ապրանքները։
• Admin-ում նոր ապրանք ավելացնելուց հետո էջը կհայտնվի հաջորդ գիշեր՝ ժամը 03:00-ին։ Եթե շտապ է, կարող ես Actions → Product pages → «Run workflow» սեղմել։

Ինչպես ավելացնել (կարևոր է հերթականությունը)

Բաց արա repo-ն GitHub-ում → Add file → Create new file
Անվան դաշտում գրիր՝ tools/build-product-pages.mjs (շեղ գիծը ինքը կստեղծի թղթապանակը)
Բաց արա կցված build-product-pages.mjs ֆայլը, պատճենիր ամբողջը, տեղադրիր, սեղմիր Commit changes
Նորից Add file → Create new file, անունը՝ .github/workflows/product-pages.yml, տեղադրիր կցված product-pages.yml-ի պարունակությունը, Commit changes

2-րդ ֆայլը պահելուց հետո Actions բաժնում կսկսի աշխատել «Product pages»-ը (1–2 րոպե), հետո ևս մի քանի րոպեում էջերը կհայտնվեն կայքում։ Դրանից հետո Search Console-ում նորից ուղարկիր sitemap.xml-ը։

Ես ստուգել եմ իրական տվյալներով, և էջերը ճիշտ են ստեղծվում։ Մի նկատառում. բազայում որոշ բրենդներ տարբեր ձևով են գրված (օր.՝ «Yves Saint Laurant» և «YvesSaintLaurent»), ու ավելի լավ կլինի admin-ում ուղղել։ Եթե գրես, թե ինչպես անցավ, կստուգեմ կայքում։

mjs

build-product-pages.mjs

yml

product-pages.yml

6m ago


