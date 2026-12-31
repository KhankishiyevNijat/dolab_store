// Google və paylaşma (WhatsApp, Instagram) üçün: elan və kateqoriya səhifələrinə başlıq,
// təsvir və şəkil əlavə edir, sitemap.xml-i bazadan yaradır. Qalan hər şey statik fayldır.
// Baza cavab verməsə, səhifə olduğu kimi göstərilir.
const SITE = 'https://dolab.store';
const DB = 'https://xgmnwhwcselxiyfzfbtm.supabase.co';
// supabase-client.js-dəki eyni açıq (anon) açar: yalnız hamıya açıq məlumatı oxuyur
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhnbW53aHdjc2VseGl5ZnpmYnRtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU1MDE4MTEsImV4cCI6MjA5MTA3NzgxMX0._C6i5SgkqdnIMPT77-fyh14tgK_I-teLVOcAgk1B5Gk';

const PAGES = ['', 'category', 'paltar-satmaq', 'yeni-il', 'howtosell', 'tariflər', 'haqqimizda', 'blog', 'catdirilma', 'odenis', 'elaqe', 'privacy'];
const CATEGORIES = {
  'Qadın': 'Qadın geyimləri', 'Kişi': 'Kişi geyimləri', 'Uşaq': 'Uşaq geyimləri', 'Dizayner': 'Brend geyimlər',
  'Ayaqqabı': 'Ayaqqabılar', 'İdman': 'İdman geyimləri', 'Aksessuar': 'Aksessuarlar', 'Xüsusi gün geyimi': 'Ziyafət və xüsusi gün geyimləri',
  'Çantalar': 'Çantalar', 'Baxım': 'Baxım məhsulları', 'Ev əşyaları': 'Ev əşyaları', 'Parfüm': 'Parfümlər', 'Digər': 'Digər məhsullar'
};
const categoryUrl = name => `${SITE}/category?cat=${encodeURIComponent(name)}`;
const productUrl = id => `${SITE}/product?id=${encodeURIComponent(id)}`;

async function query(env, path, timeout = 2000) {
  const res = await fetch(`${env.DB_URL || DB}/rest/v1/${path}`, {
    headers: { apikey: KEY, authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(timeout)
  });
  if (!res.ok) throw new Error('baza ' + res.status);
  return res.json();
}

// toWellFormed: yarımçıq emoji HTMLRewriter-i dayandırıb səhifəni boş qoyur
const xml = s => String(s).toWellFormed().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function sitemap(env) {
  const urls = [...PAGES.map(p => [`${SITE}/${encodeURI(p)}`]), ...Object.keys(CATEGORIES).map(c => [categoryUrl(c)])];
  let complete = true;
  try {
    for (let from = 0; from < 20000; from += 1000) {
      const rows = await query(env, `products_with_seller?select=id,created_at,updated_at&is_sold=not.is.true&is_active=not.is.false&order=created_at.desc&limit=1000&offset=${from}`, 8000);
      urls.push(...rows.map(r => [productUrl(r.id), r.updated_at || r.created_at]));
      if (rows.length < 1000) break;
    }
    const posts = await query(env, 'blog_posts?select=id,created_at&is_verified=eq.true&limit=1000', 8000);
    urls.push(...posts.map(r => [`${SITE}/blog-post?id=${encodeURIComponent(r.id)}`, r.created_at]));
  } catch (e) { complete = false; }
  const body = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(([loc, date]) => `<url><loc>${xml(loc)}</loc>${date ? `<lastmod>${xml(String(date).slice(0, 10))}</lastmod>` : ''}</url>`).join('\n') + '\n</urlset>\n';
  return new Response(body, { headers: {
    'content-type': 'application/xml; charset=utf-8', 'cache-control': complete ? 'public, max-age=3600' : 'no-store'
  } });
}

// Səhifənin <head> hissəsinə başlıq, təsvir və digər etiketləri yazır
async function withHead(page, { title, description, url, image, type = 'website', data, index = true }, status = 200) {
  const tags = [
    `<meta name="description" content="${xml(description)}">`,
    index ? `<link rel="canonical" href="${xml(url)}">` : '<meta name="robots" content="noindex">',
    `<meta property="og:site_name" content="Dolab">`, `<meta property="og:locale" content="az_AZ">`,
    `<meta property="og:type" content="${type}">`, `<meta property="og:title" content="${xml(title)}">`,
    `<meta property="og:description" content="${xml(description)}">`, `<meta property="og:url" content="${xml(url)}">`,
    `<meta property="og:image" content="${xml(image || SITE + '/assets/og.jpg')}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    data ? `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>` : ''
  ].join('\n');
  const headers = new Headers(page.headers);
  headers.delete('etag');
  headers.delete('content-length');
  // Nəticə tam hazır olandan sonra göndərilir: xəta olsa, adi səhifə açılır
  const html = await new HTMLRewriter()
    .on('title', { element(el) { el.setInnerContent(title.toWellFormed()); } })
    .on('head', { element(el) { el.append(tags, { html: true }); } })
    .transform(new Response(page.html)).text();
  return new Response(html, { status, headers });
}

async function product(env, page, id) {
  const [p] = await query(env, `products_with_seller?select=*&id=eq.${encodeURIComponent(id)}&limit=1`);
  if (!p || p.is_active === false) {
    return withHead(page, { title: 'Elan tapılmadı | Dolab', description: 'Bu elan artıq mövcud deyil.', url: productUrl(id), index: false }, 404);
  }
  const path = (p.images || [])[0];
  const image = !path ? '' : path.startsWith('http') ? path : `${DB}/storage/v1/object/public/product-images/${path}`;
  const facts = [p.brand, p.size && 'Ölçü: ' + p.size, p.location].filter(Boolean).join(' · ');
  const text = String(p.description || '').replace(/\s+/g, ' ').trim();
  const full = [`${p.title} — ${p.price} AZN.`, facts && facts + '.', text].filter(Boolean).join(' ');
  const description = [...full].slice(0, 200).join('');
  return withHead(page, {
    title: `${p.title} — ${p.price} AZN | Dolab`, description, url: productUrl(p.id), image, type: 'product',
    data: {
      '@context': 'https://schema.org', '@type': 'Product', name: p.title, description: text || p.title,
      ...(image && { image: [image] }), ...(p.brand && { brand: { '@type': 'Brand', name: p.brand } }),
      offers: {
        '@type': 'Offer', url: productUrl(p.id), price: String(p.price), priceCurrency: 'AZN',
        availability: 'https://schema.org/' + (p.is_sold ? 'SoldOut' : 'InStock'),
        itemCondition: 'https://schema.org/' + (String(p.condition).startsWith('new') ? 'NewCondition' : 'UsedCondition')
      }
    }
  });
}

function category(page, params) {
  const raw = params.get('cat') || '', cat = raw === 'Brendlər' ? 'Dizayner' : raw, name = CATEGORIES[cat];
  const index = !params.get('q') && (!cat || !!name);
  return withHead(page, name ? {
    title: `${name} — ikinci əl və yeni, sərfəli qiymətə | Dolab`, url: categoryUrl(cat), index,
    description: `${name}: Bakıda və bütün Azərbaycanda ikinci əl və yeni elanlar. Şəkillərə bax, satıcı ilə birbaşa razılaş. Komissiya yoxdur.`
  } : {
    title: 'İkinci əl və yeni geyimlər — bütün elanlar | Dolab', url: `${SITE}/category`, index,
    description: 'Azərbaycanda ikinci əl və yeni geyim, ayaqqabı, çanta və aksessuar elanları. Satıcı ilə birbaşa razılaş, komissiya yoxdur.'
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const read = request.method === 'GET' || request.method === 'HEAD';
    if (read && url.pathname === '/sitemap.xml') return sitemap(env);
    const id = url.pathname === '/product' && url.searchParams.get('id');
    if (!read || !(id || url.pathname === '/category')) return env.ASSETS.fetch(request);
    // Şərti sorğu (304) göndərilmir: səhifənin başlığı bazadan asılıdır
    const res = await env.ASSETS.fetch(new Request(request.url));
    if (res.status !== 200) return res;
    const page = { html: await res.text(), headers: res.headers };
    try {
      return id ? await product(env, page, id) : await category(page, url.searchParams);
    } catch (e) {
      return new Response(page.html, res); // baza cavab vermədi: səhifə adi qaydada açılır
    }
  }
};
