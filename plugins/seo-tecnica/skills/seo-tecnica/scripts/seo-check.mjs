#!/usr/bin/env node
// Controllo di SEO tecnica di un sito (sola lettura, richieste GET).
// Uso: node seo-check.mjs <home> [percorso|URL ...] [--sitemap] [--max=N]
// Es.: node seo-check.mjs https://sito.it/ chi-siamo/ blog/ blog/page/2/ --sitemap
// --sitemap: controlla anche tutti gli URL della sitemap XML (status, noindex, canonical, duplicati); --max=N limita gli URL (300).
// Stampa un report Markdown con righe OK / KO / INFO.

const UA = 'Mozilla/5.0 (compatible; seo-check/1.0)';
const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const useSitemap = flags.includes('--sitemap');
const max = +(flags.find((f) => f.startsWith('--max='))?.split('=')[1]) || 300;

if (!args.length) {
    console.error('Uso: node seo-check.mjs <home> [percorso|URL ...] [--sitemap] [--max=N]');
    process.exit(1);
}

const home = new URL(args[0].endsWith('/') ? args[0] : args[0] + '/');
// Git Bash su Windows trasforma "/percorso/" in "C:/Program Files/Git/percorso/": recupero il percorso originale
const fixPath = (p) => p.replace(/^[a-z]:[\\/].*?[\\/]Git[\\/]/i, '').replace(/\\/g, '/').replace(/^\//, '');
const pages = [home.href, ...args.slice(1).map((p) => new URL(/^https?:\/\//.test(p) ? p : fixPath(p), home).href)];
const out = [];
const line = (status, label, detail = '') => out.push(`- **${status}** ${label}${detail ? ` — ${detail}` : ''}`);

async function get(url, { follow = true } = {}) {
    const start = performance.now();
    try {
        const res = await fetch(url, { redirect: follow ? 'follow' : 'manual', headers: { 'user-agent': UA } });
        const ttfb = Math.round(performance.now() - start);
        const body = follow ? await res.text() : '';
        return { res, body, ttfb, url: res.url || url };
    } catch (e) {
        return { error: e.cause?.code || e.message };
    }
}

const decode = (s) => s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
const attr = (tag, name) => {
    const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
    return m ? decode(m[1] ?? m[2] ?? m[3] ?? '') : null;
};
const tags = (html, name) => html.match(new RegExp(`<${name}\\b[^>]*>`, 'gi')) || [];
const meta = (head, key, val) => tags(head, 'meta').find((t) => (attr(t, key) || '').toLowerCase() === val);
const norm = (u) => { try { const x = new URL(u); x.hash = ''; return x.href; } catch { return u; } };
const len = (s, min, max) => (s.length >= min && s.length <= max ? 'OK' : 'KO');
const textOf = (h) => decode(h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
const sameHost = (a, b) => a.replace(/^www\./, '') === b.replace(/^www\./, '');
const isPaged = (u) => /\/page\/\d+\/?$/.test(new URL(u).pathname);
const seen = []; // title, description e H1 delle pagine controllate, per i duplicati
let sitemapUrl = '';

// Dati essenziali di una pagina
function basics(html) {
    const head = (html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i) || [, ''])[1];
    const body = (html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i) || [, html])[1];
    const canTag = tags(head, 'link').find((t) => (attr(t, 'rel') || '').toLowerCase() === 'canonical');
    return {
        title: decode((head.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [, ''])[1]),
        desc: attr(meta(head, 'name', 'description') || '', 'content') || '',
        h1: (body.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) || []).map(textOf),
        robots: attr(meta(head, 'name', 'robots') || '', 'content') || '',
        canonical: canTag ? attr(canTag, 'href') : '',
    };
}

// Title, description e H1 uguali fra pagine diverse (escluse le pagine /page/N/ della paginazione)
function duplicates(rows) {
    for (const [key, name] of [['title', 'Title'], ['desc', 'Description'], ['h1', 'H1']]) {
        const map = new Map();
        for (const r of rows) {
            if (!r[key] || isPaged(r.url)) continue;
            const k = r[key].toLowerCase();
            if (!map.has(k)) map.set(k, { text: r[key], urls: [] });
            map.get(k).urls.push(r.url);
        }
        const dup = [...map.values()].filter((d) => d.urls.length > 1);
        line(dup.length ? 'KO' : 'OK', `${name} duplicati`, dup.length ? `${dup.length} gruppi` : '');
        for (const d of dup.slice(0, 15)) out.push(`  - "${d.text}": ${d.urls.join(', ')}`);
    }
}

// ---------- Controlli di sito ----------
async function siteChecks() {
    out.push(`## Sito: ${home.href}`, '');

    const h = await get(home.href);
    if (h.error) {
        line('KO', 'Home non raggiungibile', h.error);
        return;
    }
    line(h.ttfb <= 500 ? 'OK' : 'KO', 'Tempo di risposta della home (circa TTFB)', `${h.ttfb} ms, obiettivo 200-500 ms (con cache)`);
    const hsts = h.res.headers.get('strict-transport-security');
    line(hsts ? 'OK' : 'KO', 'HSTS', hsts || 'header Strict-Transport-Security assente');
    const link = h.res.headers.get('link') || '';
    if (/rel=shortlink/i.test(link)) line('INFO', 'Header HTTP Link con lo shortlink', 'da togliere (es. Clean Head del plugin Simone Web)');
    if (h.res.headers.get('x-pingback')) line('INFO', 'Header X-Pingback presente');

    // http -> https
    const http = await get(home.href.replace(/^https:/, 'http:'), { follow: false });
    if (http.error) line('INFO', 'Versione http', `non raggiungibile (${http.error})`);
    else {
        const loc = http.res.headers.get('location') || '';
        const ok = http.res.status === 301 && loc.startsWith('https://');
        line(ok ? 'OK' : 'KO', 'http → https', `${http.res.status} ${loc}`);
    }

    // www / senza www (solo per siti alla radice del dominio)
    if (home.pathname === '/') {
        const alt = new URL(home.href);
        alt.hostname = alt.hostname.startsWith('www.') ? alt.hostname.slice(4) : 'www.' + alt.hostname;
        const w = await get(alt.href, { follow: false });
        if (w.error) line('INFO', `Versione ${alt.hostname}`, `non raggiungibile (${w.error})`);
        else {
            const loc = w.res.headers.get('location') || '';
            const ok = w.res.status === 301 && new URL(loc, alt).hostname === home.hostname;
            line(ok ? 'OK' : 'KO', `${alt.hostname} → ${home.hostname}`, `${w.res.status} ${loc}`);
        }
        if (!home.hostname.startsWith('www.')) line('INFO', 'Versione principale senza www', 'lo standard preferisce https con www');
    } else {
        line('INFO', 'Sito in sottocartella', 'www, robots.txt e HSTS vanno verificati sul dominio di produzione');
    }

    // robots.txt (alla radice del dominio)
    const r = await get(new URL('/robots.txt', home).href);
    if (r.error || r.res.status !== 200) line(home.pathname === '/' ? 'KO' : 'INFO', 'robots.txt', r.error || `status ${r.res.status}`);
    else {
        const sm = r.body.match(/^\s*sitemap:\s*(\S+)/gim);
        line(sm ? 'OK' : 'KO', 'robots.txt con la riga Sitemap', sm ? sm.join(', ') : 'manca');
        const bad = r.body.match(/^\s*disallow:\s*\S*(\/wp-content\/?$|\/wp-includes|\/js\/|\/css\/|\.css|\.js)\S*/gim);
        line(bad ? 'KO' : 'OK', 'robots.txt non blocca CSS, JS e immagini', bad ? bad.join(', ') : '');
    }

    // Sitemap
    let found = false;
    for (const name of ['sitemap_index.xml', 'wp-sitemap.xml', 'sitemap.xml']) {
        const s = await get(new URL(name, home).href);
        if (!s.error && s.res.status === 200 && /<(sitemapindex|urlset)/.test(s.body)) {
            const n = (s.body.match(/<loc>/g) || []).length;
            line('OK', 'Sitemap XML', `${name}, ${n} voci${/<sitemapindex/.test(s.body) ? ' (sitemap index)' : ''}`);
            sitemapUrl = new URL(name, home).href;
            found = true;
            break;
        }
    }
    if (!found) line('KO', 'Sitemap XML', 'nessuna fra sitemap_index.xml, wp-sitemap.xml, sitemap.xml');

    // Feed
    const f = await get(new URL('feed/', home).href, { follow: false });
    if (!f.error) {
        const on = f.res.status === 200;
        line(on ? 'KO' : 'OK', 'Feed RSS disattivati', on ? '/feed/ risponde 200 (da disattivare, es. Disable Feeds del plugin Simone Web)' : `/feed/ → ${f.res.status}`);
    }

    // 404
    const nf = await get(new URL(`seo-check-${Date.now()}/`, home).href, { follow: false });
    if (!nf.error) line(nf.res.status === 404 ? 'OK' : 'KO', 'URL inesistente risponde 404', `status ${nf.res.status}${nf.res.headers.get('location') ? ' → ' + nf.res.headers.get('location') : ''}`);

    // Sitemap HTML linkata dalla home (di solito nel footer)
    const map = (h.body.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || []).find((a) => /mappa del sito|site ?map/i.test(textOf(a)) && !/\.xml/i.test(attr(a, 'href') || ''));
    line(map ? 'OK' : 'KO', 'Link alla sitemap HTML ("Mappa del sito")', map ? attr(map, 'href') : 'nessun link nella home');

    out.push('');
}

// ---------- Controlli per pagina ----------
async function pageChecks(url) {
    out.push(`## ${url}`, '');
    const p = await get(url);
    if (p.error) {
        line('KO', 'Pagina non raggiungibile', p.error);
        out.push('');
        return;
    }
    const finalUrl = norm(p.url);
    line(p.res.status === 200 ? 'OK' : 'KO', 'Status', `${p.res.status}${finalUrl !== norm(url) ? ` (redirect a ${finalUrl})` : ''}`);

    const html = p.body;
    const head = (html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i) || [, ''])[1];
    const body = (html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i) || [, html])[1].replace(/<noscript\b[\s\S]*?<\/noscript>/gi, '');

    // Robots
    const robotsMeta = meta(head, 'name', 'robots');
    const robots = [attr(robotsMeta || '', 'content'), p.res.headers.get('x-robots-tag')].filter(Boolean).join(' | ');
    const noindex = /noindex/i.test(robots);
    line('INFO', 'Robots', robots || 'nessun meta robots (index)');

    // Title e description
    const title = decode((head.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [, ''])[1]);
    line(title ? len(title, 30, 60) : 'KO', `Title (${title.length} caratteri, 30-60)`, title || 'manca');
    const ogSite = attr(meta(head, 'property', 'og:site_name') || '', 'content') || '';
    if (title && ogSite) {
        if (!title.includes(ogSite)) line('KO', 'Formato del title', `manca il nome del sito ("Titolo | ${ogSite}")`);
        else if (finalUrl !== norm(home.href) && !title.endsWith(`| ${ogSite}`)) line('INFO', 'Formato del title', `lo standard è "Titolo | ${ogSite}"`);
        else line('OK', 'Formato del title', finalUrl === norm(home.href) ? 'home, con il nome del sito' : '"Titolo | Nome sito"');
    }
    const desc = attr(meta(head, 'name', 'description') || '', 'content') || '';
    line(desc ? len(desc, 70, 155) : 'KO', `Description (${desc.length} caratteri, 70-155)`, desc || 'manca');

    // Canonical
    const canTag = tags(head, 'link').find((t) => (attr(t, 'rel') || '').toLowerCase() === 'canonical');
    const can = canTag ? attr(canTag, 'href') : '';
    if (!can) line(noindex ? 'INFO' : 'KO', 'Canonical', noindex ? 'assente (pagina in noindex)' : 'manca');
    else if (!/^https?:\/\//.test(can)) line('KO', 'Canonical', `relativo: ${can}`);
    else line(norm(can) === finalUrl ? 'OK' : 'KO', 'Canonical', norm(can) === finalUrl ? 'self canonical' : `punta a ${can}`);

    // Paginazione
    if (/\/page\/\d+\/?$/.test(new URL(finalUrl).pathname)) {
        line(noindex ? 'KO' : 'OK', 'Paginazione indicizzabile', noindex ? 'in noindex' : '');
        const one = (body.match(/href="[^"]*\/page\/1\/?"/g) || []);
        line(one.length ? 'KO' : 'OK', 'Link a pagina 1 verso la radice', one.length ? one[0] : '');
    }

    // Hreflang
    const hreflang = tags(head, 'link').filter((t) => attr(t, 'hreflang'));
    if (hreflang.length) line('INFO', 'Hreflang', hreflang.map((t) => attr(t, 'hreflang')).join(', '));

    // Ordine dell'head
    const pos = (re) => { const m = head.search(re); return m < 0 ? Infinity : m; };
    const iTitle = pos(/<title\b/i);
    const iCharset = pos(/<meta[^>]+charset/i);
    const iViewport = pos(/<meta[^>]+name=["']?viewport/i);
    const iFirstRes = Math.min(pos(/<script\b/i), pos(/<link[^>]+rel=["']?stylesheet/i), pos(/<style\b/i));
    const iDesc = pos(/<meta[^>]+name=["']?description/i);
    const headIssues = [];
    if (iCharset > 1024) headIssues.push('meta charset non nei primi 1024 caratteri');
    if (iViewport > iTitle) headIssues.push('viewport dopo il title');
    if (iFirstRes < iTitle) {
        const what = head.slice(iFirstRes, iFirstRes + 80).replace(/\s+/g, ' ');
        headIssues.push(`script o stile prima del title (${what}…)`);
    }
    if (iDesc < iTitle) headIssues.push('description prima del title');
    line(headIssues.length ? 'KO' : 'OK', "Ordine dell'head", headIssues.join('; '));

    // Main e H1
    const mains = (body.match(/<main\b/gi) || []).length;
    line(mains === 1 ? 'OK' : 'KO', 'Un solo <main>', `${mains}`);
    const h1 = (body.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) || []).map((h) => decode(h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')));
    line(h1.length === 1 ? 'OK' : 'KO', `H1 (${h1.length})`, h1.join(' | '));
    seen.push({ url: finalUrl, title, desc, h1: h1[0] || '' });

    // Heading fuori dal contenuto (nav e footer del sito)
    const navs = body.match(/<nav\b[\s\S]*?<\/nav>/gi) || [];
    const lastFooter = body.lastIndexOf('<footer');
    const footer = lastFooter >= 0 ? body.slice(lastFooter) : '';
    const hOut = [...navs, footer].join('').match(/<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>/gi) || [];
    line(hOut.length ? 'KO' : 'OK', 'Nessun heading in menu e footer', hOut.slice(0, 5).map((h) => decode(h.replace(/<[^>]+>/g, ''))).join(' | '));

    // Salti di livello
    const levels = (body.match(/<h([1-6])\b/gi) || []).map((h) => +h[2]);
    const jumps = levels.filter((l, i) => i && l > levels[i - 1] + 1).length;
    line(jumps ? 'INFO' : 'OK', 'Heading senza salti di livello', jumps ? `${jumps} salti (es. h2 → h4)` : '');

    // Immagini
    // Escluse le img senza src (segnaposto riempiti via JS, es. lightbox di WordPress)
    const imgs = tags(body, 'img').filter((t) => attr(t, 'src') || attr(t, 'data-src'));
    const logo = imgs.find((t) => /custom-logo|site-logo|\blogo\b/i.test(attr(t, 'class') || '') || /logo/i.test(attr(t, 'src') || attr(t, 'data-src') || ''));
    if (logo) {
        const lazy = /lazy/i.test(attr(logo, 'loading') || '') || /lazyload/i.test(attr(logo, 'class') || '') || attr(logo, 'data-src');
        line(lazy ? 'KO' : 'OK', 'Logo senza lazy load', lazy ? 'in lazy load' : '');
    } else line('INFO', 'Logo', 'immagine del logo non riconosciuta');
    const mainHtml = (body.match(/<main\b[\s\S]*?<\/main>/i) || [''])[0];
    // Immagine LCP: quella con fetchpriority="high", altrimenti la prima del contenuto
    const mainImgs = tags(mainHtml, 'img').filter((t) => attr(t, 'src') || attr(t, 'data-src'));
    const lcp = mainImgs.find((t) => attr(t, 'fetchpriority') === 'high');
    const isLazy = (t) => /lazy/i.test(attr(t, 'loading') || '') || /lazyload/i.test(attr(t, 'class') || '') || attr(t, 'data-src');
    if (lcp) line(isLazy(lcp) ? 'KO' : 'OK', 'Immagine con fetchpriority="high" (LCP) senza lazy load', isLazy(lcp) ? 'in lazy load: le due cose si annullano' : '');
    else if (mainImgs[0]) line('INFO', 'Nessuna immagine con fetchpriority="high"', `prima immagine del contenuto ${isLazy(mainImgs[0]) ? 'in lazy load' : 'senza lazy load'}: se è sopra la piega va caricata subito`);
    const noAlt = imgs.filter((t) => attr(t, 'alt') === null).length;
    const emptyAlt = imgs.filter((t) => attr(t, 'alt') === '').length;
    line(noAlt ? 'KO' : 'OK', `Immagini con attributo alt (${imgs.length})`, `${noAlt} senza alt, ${emptyAlt} con alt vuoto (ok solo se decorative)`);
    const noSize = imgs.filter((t) => !attr(t, 'width') || !attr(t, 'height')).length;
    if (noSize) line('INFO', 'Immagini senza width/height', `${noSize} (rischio CLS)`);

    // Contenuti misti
    const mixed = (html.match(/(?:src|href)=["']http:\/\/[^"']+/gi) || []).filter((u) => !/http:\/\/(www\.)?w3\.org|schemas|ogp\.me/.test(u));
    if (home.protocol === 'https:') line(mixed.length ? 'KO' : 'OK', 'Nessun contenuto misto (http://)', mixed.slice(0, 3).join(', '));

    // Link: interni senza nofollow, esterni raggruppati per rel
    const internalNofollow = new Set();
    const ext = {};
    for (const a of tags(body, 'a')) {
        const href = attr(a, 'href') || '';
        if (!/^(https?:)?\/\//i.test(href) && !href.startsWith('/')) continue;
        let u;
        try { u = new URL(href, finalUrl); } catch { continue; }
        const rel = (attr(a, 'rel') || '').toLowerCase();
        if (sameHost(u.hostname, home.hostname)) {
            if (/nofollow/.test(rel)) internalNofollow.add(u.pathname);
        } else {
            const k = /sponsored/.test(rel) ? 'sponsored' : /ugc/.test(rel) ? 'ugc' : /nofollow/.test(rel) ? 'nofollow' : 'senza rel';
            (ext[k] ||= new Set()).add(u.hostname);
        }
    }
    line(internalNofollow.size ? 'KO' : 'OK', 'Link interni senza nofollow', [...internalNofollow].slice(0, 5).join(', '));
    const extList = Object.entries(ext).map(([k, v]) => `${k}: ${[...v].slice(0, 6).join(', ')}${v.size > 6 ? ` (+${v.size - 6})` : ''}`).join('; ');
    if (extList) line('INFO', 'Link esterni per rel (pubblicità e affiliazioni in sponsored)', extList);

    // Open Graph
    const og = ['og:title', 'og:description', 'og:image', 'og:url', 'og:type'];
    const missing = og.filter((k) => !meta(head, 'property', k));
    line(missing.length ? 'KO' : 'OK', 'Open Graph', missing.length ? `mancano ${missing.join(', ')}` : '');
    const siteName = attr(meta(head, 'property', 'og:site_name') || '', 'content');
    if (siteName) line('INFO', 'og:site_name', siteName);

    // JSON-LD
    const types = [];
    let orgName = '';
    for (const s of html.match(/<script[^>]+application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi) || []) {
        try {
            const j = JSON.parse(s.replace(/<[^>]+>/g, ''));
            const walk = (n) => {
                if (Array.isArray(n)) return n.forEach(walk);
                if (!n || typeof n !== 'object') return;
                if (n['@type']) types.push(...[].concat(n['@type']));
                if ([].concat(n['@type']).includes('Organization') && n.name) orgName = n.name;
                if (n['@graph']) walk(n['@graph']);
            };
            walk(j);
        } catch {
            line('KO', 'JSON-LD non valido', s.slice(0, 80));
        }
    }
    const top = [...new Set(types)].filter((t) => !['ListItem', 'ImageObject', 'SearchAction', 'Question', 'Answer', 'Place', 'PostalAddress', 'EntryPoint'].includes(t));
    line(top.length ? 'OK' : 'KO', 'Dati strutturati JSON-LD', top.join(', ') || 'nessuno');
    if (orgName) line('INFO', 'Nome dell\'Organization', orgName);
    if (finalUrl !== norm(home.href) && !types.includes('BreadcrumbList')) line('KO', 'BreadcrumbList', 'assente in una pagina interna');

    // Speculation rules
    const spec = (html.match(/<script[^>]+type=["']?speculationrules/gi) || []).length;
    if (spec > 1) line('INFO', 'Blocchi speculationrules', `${spec} (WordPress ne stampa già uno per i non loggati)`);

    out.push('');
}

// ---------- Tutti gli URL della sitemap (--sitemap) ----------
async function sitemapUrls() {
    const urls = [];
    const queue = [sitemapUrl];
    const done = new Set();
    while (queue.length && urls.length < max) {
        const sm = queue.shift();
        if (done.has(sm)) continue;
        done.add(sm);
        const r = await get(sm);
        if (r.error || r.res.status !== 200) continue;
        const locs = [...r.body.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/g)].map((m) => decode(m[1]));
        if (/<sitemapindex/.test(r.body)) queue.push(...locs);
        else urls.push(...locs);
    }
    return [...new Set(urls)].slice(0, max);
}

async function sitemapChecks() {
    const urls = sitemapUrl ? await sitemapUrls() : [];
    out.push(`## Sitemap XML: ${urls.length} URL${urls.length >= max ? ` (limite --max=${max})` : ''}`, '');
    if (!urls.length) {
        line('KO', 'URL della sitemap', 'nessuno letto');
        out.push('');
        return;
    }
    const rows = [];
    const bad = { status: [], noindex: [], canonical: [] };
    let i = 0;
    const worker = async () => {
        while (i < urls.length) {
            const u = urls[i++];
            const p = await get(u);
            if (p.error || p.res.status !== 200 || p.res.redirected) {
                bad.status.push(`${u} (${p.error || (p.res.redirected ? 'redirect a ' + p.url : p.res.status)})`);
                continue;
            }
            const b = basics(p.body);
            if (/noindex/i.test(b.robots + (p.res.headers.get('x-robots-tag') || ''))) bad.noindex.push(u);
            if (b.canonical && norm(b.canonical) !== norm(u)) bad.canonical.push(`${u} → ${b.canonical}`);
            rows.push({ url: u, title: b.title, desc: b.desc, h1: b.h1[0] || '' });
        }
    };
    await Promise.all(Array.from({ length: 4 }, worker));
    const list = (arr) => arr.slice(0, 10).join(', ') + (arr.length > 10 ? ` (+${arr.length - 10})` : '');
    line(bad.status.length ? 'KO' : 'OK', 'URL in sitemap con status 200, senza redirect', bad.status.length ? `${bad.status.length}: ${list(bad.status)}` : '');
    line(bad.noindex.length ? 'KO' : 'OK', 'URL in sitemap indicizzabili', bad.noindex.length ? `${bad.noindex.length} in noindex: ${list(bad.noindex)}` : '');
    line(bad.canonical.length ? 'KO' : 'OK', 'URL in sitemap con self canonical', bad.canonical.length ? `${bad.canonical.length}: ${list(bad.canonical)}` : '');
    duplicates(rows);
    out.push('');
}

await siteChecks();
for (const url of pages) await pageChecks(url);
if (seen.length > 1) {
    out.push('## Duplicati fra le pagine controllate', '');
    duplicates(seen);
    out.push('');
}
if (useSitemap) await sitemapChecks();

const ko = out.filter((l) => l.startsWith('- **KO**')).length;
console.log(`# Controllo SEO tecnico\n\n${ko} KO su ${out.filter((l) => l.startsWith('- **')).length} controlli.\n\n${out.join('\n')}`);
