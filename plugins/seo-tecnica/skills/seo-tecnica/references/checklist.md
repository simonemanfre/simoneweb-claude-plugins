# Checklist SEO tecnica

Standard ricavato da documenti di specifiche SEO tecniche di agenzie SEO. Ogni voce dice cosa controllare e dove si sistema: **[tema]**, **[Rank Math]**, **[plugin]** (Simone Web: Super Admin), **[hosting]**, **[redazione]**.

## Hosting e sicurezza

- TTFB fra 200 e 500 ms (con cache attiva). [hosting] — tool: webpagetest.org, pagespeed.web.dev
- Uptime almeno 99,9%; server in Italia o UE; CDN per i file statici. [hosting]
- HTTPS su tutto il sito, niente contenuti misti (JS, CSS, immagini, link assoluti, canonical in https). [hosting]
- HTTP/2 attivo. [hosting]
- HSTS attivo (`Strict-Transport-Security`). [hosting] — tool: securityheaders.com
- Una sola versione del sito: http e senza/con www in 301 verso la principale (preferibilmente https con www). [hosting] — tool: httpstatus.io
- Backup giornalieri di file e database, conservati almeno 30 giorni. [hosting]
- Manutenzione con status 503 (la modalità manutenzione di WordPress lo fa già). [hosting]

## Struttura e markup [tema]

- Mobile first: sito completamente usabile da ogni dispositivo.
- Home: chiarisce cosa fa il sito nei primi 5 secondi e linka le sottopagine principali.
- Logo cliccabile verso la Home, non dentro l'H1, escluso dal lazy load.
- Menu: gerarchia chiara, poche voci principali, parole chiave nelle voci, responsive, link navigabili senza JavaScript.
- Profondità massima 3-4 clic.
- HTML semantico: header, nav, un solo main, article, section, aside, footer, figure/figcaption, time, mark, details/summary.
- Ordine dell'head: http-equiv → charset → viewport → base → title → preconnect → script async → CSS → script defer → description, social, favicon (riferimento: capo.js).
- Un solo H1; heading solo nel contenuto, non in menu, sidebar, CTA, footer.
- Footer con ragione sociale, sede legale, P.IVA, link a privacy policy; social e form di contatto se servono. (Alcune specifiche chiedono `rel="nofollow"` sui link a social, privacy e cookie: da confermare col cliente, privacy e cookie devono comunque restare indicizzabili.)
- Breadcrumb in tutte le pagine interne, con BreadcrumbList coerente.
- Anchor text descrittivi (niente "Qui", "Scopri di più" da soli); pagine linkate fra loro.
- Rendering lato server: contenuti presenti nell'HTML, non solo generati da JavaScript.
- Accessibilità: almeno WCAG 2.2 livello A. — tool: wave.webaim.org

## Pagine e template

- **404** [tema]: status 404, grafica del sito, messaggio, link utili, ultimi articoli/news.
- **Categorie del blog** [tema]: descrizione formattabile (WYSIWYG), link alle altre categorie, ultimi articoli, articoli in evidenza scelti a mano.
- **Paginazione** [tema][Rank Math]: sottopagine indicizzabili con self canonical; da pagina 2 il link a pagina 1 punta alla radice (`categoria/`). Errori: canonical sempre alla pagina 1, paginazione in noindex.
- **Thank you page** in noindex; privacy e cookie indicizzabili. [redazione][Rank Math]
- **Feed** e pagine generate dai plugin non indicizzabili; feed da togliere prima della messa online. [plugin: Disable Feeds]
- **Indice**: solo le pagine dell'alberatura navigabile.

## URL e redirect

- URL parlanti, al massimo 115 caratteri, solo ASCII minuscolo, trattini; niente underscore, parametri, maiuscole. [Rank Math][redazione]
- Slug generato dal titolo e modificabile; bozze prima della pubblicazione. [WordPress]
- Cambio di slug con 301 automatico. [Rank Math: Redirections → Auto Post Redirect]
- Redirect dei vecchi URL lato server (non JavaScript). [Rank Math: Redirections / hosting]

## Immagini [tema][redazione]

- Possibilmente originali, non stock.
- Peso sotto 100 KB quando possibile; WebP. [plugin di ottimizzazione immagini]
- Dimensioni vicine a quelle mostrate, `srcset`/`sizes`.
- `alt` descrittivo (con la parola chiave se pertinente), nome file descrittivo, didascalie dove utili.
- Lazy load sotto la piega; immagine LCP e logo esclusi.

## Indicizzazione [Rank Math]

- **Sitemap XML**: dinamica, sitemap index, solo URL 200 indicizzabili e canonici (niente 404, 301, canonicalizzate), max 50.000 URL e 50 MB per file; categorie e tag inclusi se hanno pagine utili.
- **robots.txt**: blocca admin, login, filtri, ricerca interna; non blocca JS, CSS, immagini; contiene `Sitemap:` con l'URL della sitemap index.
- **Title** 30-60 caratteri, **description** 70-155, su ogni pagina indicizzabile, con contatore nell'editor. — tool: SERP simulator di Mangools
- **Open Graph**: og:title, og:description, og:image, og:url (canonico), og:type, coerenti con title e description; link ai social nel footer. — tool: opengraph.xyz
- **Canonical**: self canonical su ogni pagina indicizzabile, URL assoluto, status 200, mai verso un redirect; campo per modificarlo nell'editor.
- **Hreflang** solo su siti multilingua con contenuti equivalenti: tutte le versioni, self-reference, reciprocità, x-default.

## Editor [WordPress]

- Formattazione, heading, tabelle responsive, indice dei contenuti (ToC), immagini con alt e title, video, link interni con ricerca, codice pulito (pulizia del copia-incolla), anteprima e revisioni.

## Performance [tema][hosting][plugin]

- PageSpeed sopra 90; caricamento entro 3 s; LCP sotto 2,5 s; INP sotto 200 ms; CLS sotto 0,1.
- Lazy load, immagini adattate al contenitore, WebP.
- Cache delle pagine e preload della cache; cache delle risorse di terze parti.
- Minificazione e combinazione di CSS/JS/HTML, niente query string sulle risorse statiche, JavaScript in defer.
- Pulizia del database (revisioni, bozze automatiche, commenti nel cestino).
- CDN; Google Fonts ridotti o in locale; compressione GZIP/Brotli; Heartbeat API limitata.

## Dati strutturati (JSON-LD) [Rank Math][tema]

| Tipo | Dove | Proprietà minime |
|---|---|---|
| Organization | Home (anche Chi siamo) | @id, name, url, logo; consigliate sameAs, description, knowsAbout, areaServed, contactPoint |
| WebSite | Home | @id, url, name, publisher → @id Organization |
| Article / BlogPosting | Articoli | headline, description, datePublished, dateModified, author, publisher con logo, mainEntityOfPage, image |
| BreadcrumbList | Pagine interne | itemListElement con position, name, item assoluto; uguale alle breadcrumb visibili |
| FAQPage | Pagine FAQ e blocchi FAQ | mainEntity → Question (name) → acceptedAnswer (text), FAQ visibili in pagina |
| Person | Autori, team, referenti | @id, name, url, jobTitle, worksFor → @id Organization; consigliate image, sameAs, description |
| Event | Pagine evento | @id, name, startDate, endDate (ISO 8601), eventStatus, eventAttendanceMode, location, image, description, organizer, url |
| VideoObject | Video principali | name, description, thumbnailUrl, uploadDate, contentUrl o embedUrl |
| ContactPoint | Contatti (o dentro Organization) | contactType, email e/o telephone |
| Service | Pagine servizio (solo in alcune specifiche) | — |
| LocalBusiness | Contatti, sedi (solo in alcune specifiche) | — |

Tool: Rich Results Test e Schema Markup Validator di Google.
