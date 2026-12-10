---
name: seo-tecnica
description: Verifica di SEO tecnica di un sito WordPress secondo lo standard Simone Web. Usa quando chiedono un audit o check SEO tecnico, di verificare un documento di specifiche SEO su un sito, di preparare la messa online lato SEO, o di confrontare un nuovo documento di specifiche con lo standard.
---

# SEO tecnica

Standard di riferimento: [references/checklist.md](references/checklist.md) (requisiti, soglie e dove si sistemano). Nel tema DNA e nei temi derivati le regole di sviluppo sono in `agents/rules/seo.md`: se il progetto le ha, valgono quelle per il codice.

## Workflow

1. **Contesto.** Chiedi solo ciò che manca: URL del sito (sviluppo o produzione), repo del tema, profilo Novamira se c'è. Un sito di sviluppo è normalmente in `noindex` e senza cache: segnalalo, non è un errore.
2. **Controllo automatico.** Lancia lo script su home e su un campione di pagine per tipo (pagina, articolo, categoria, pagina 2 del blog, servizio o custom post type, ricerca):

   ```bash
   node <cartella della skill>/scripts/seo-check.mjs https://sito.it/ pagina/ blog/ blog/page/2/ blog/categoria/articolo/
   ```

   Il primo argomento è la home (anche in sottocartella), gli altri sono percorsi relativi alla home (senza `/` iniziale: Git Bash li trasformerebbe in percorsi Windows) o URL completi. La cartella della skill è quella indicata come "Base directory" quando la skill viene caricata; serve Node.js 18 o successivo. Lo script è di sola lettura (richieste GET) e stampa un report Markdown: controlli di sito (HTTPS, www, robots.txt, sitemap, feed, 404, header di sicurezza, link alla sitemap HTML) e per pagina (title e formato `Titolo | Nome sito`, description, robots, canonical, H1, heading, Open Graph, JSON-LD, ordine dell'head, logo in lazy load, immagini senza alt, `rel` dei link interni ed esterni), più title, description e H1 duplicati fra le pagine controllate. Ogni riga è `OK`, `KO` o `INFO`.

   Per i duplicati e la cannibalizzazione su tutto il sito aggiungi `--sitemap` (legge gli URL della sitemap XML; `--max=N` per limitarli, predefinito 300): controlla status, `noindex` e canonical degli URL in sitemap ed elenca title, description e H1 duplicati. Title simili ma non identici vanno valutati a occhio dall'elenco.

   Per un audit completo del sito, al posto di Screaming Frog, aggiungi `--crawl`: scansiona il sito seguendo i link interni dalla home (rispetta il robots.txt, salta file e URL con parametri) e segnala link interni rotti, link verso redirect e catene di redirect, profondità oltre 4 clic, pagine senza title, description o con H1 diversi da uno, pagine indicizzabili assenti dalla sitemap, pagine orfane (in sitemap ma non linkate), duplicati e link esterni rotti (i 403/429/999 sono spesso blocchi anti-bot: vanno verificati a mano). `--max=N` limita gli URL (predefinito 300); per siti molto grandi resta più adatto Screaming Frog.

   **Freni** (`--sitemap` e `--crawl`), per non appesantire il sito e non farsi bloccare dal firewall: 2 richieste in parallelo e almeno 300 ms fra una richiesta e l'altra (`--concurrency=N`, `--delay=ms`), Crawl-delay del robots.txt rispettato, rallentamento automatico se il server rallenta o risponde 503, pausa sui 429/503 secondo `Retry-After`, stop dopo 5 risposte di fila 403/429/5xx. Su un sito in produzione lancialo fuori dagli orari di punta; non alzare `--concurrency` sopra 2-3 su hosting condivisi. Se il controllo viene interrotto, non insistere e non camuffare lo user-agent: riferisci all'utente e proponi di riprovare più tardi con `--delay` più alto, o di mettere in whitelist il proprio IP o lo user-agent `seo-check` nel firewall (Wordfence, Cloudflare, SiteGround) per la durata dell'audit.
3. **Impostazioni WordPress** (se il sito è collegato a Novamira o c'è un altro accesso a WordPress, es. WP-CLI; solo lettura). Senza accesso, chiedi all'utente di verificarle dal pannello. Da Rank Math: nome del sito e del Knowledge Graph (non nomi rimasti dal tema di partenza), logo e social dell'Organization, "Auto Post Redirect" (`redirections_post_redirect`), robots dei post type e delle tassonomie, sitemap per tipo di contenuto, etichette delle breadcrumb in italiano, formato dei title (`%title% %sep% %sitename%` con separatore `|`), archivi per data e autore disattivati o in `noindex`, tag in `noindex` se non servono al progetto editoriale, `noindex` della ricerca. Da WordPress: `blog_public`, permalink (`/%postname%/` o `/%category%/%postname%/`, coerenti con la dimensione del sito), plugin di cache e di lazy load attivi.
4. **Codice del tema.** Confronta template e partial con `agents/rules/seo.md` (o con le sezioni [tema] della checklist): un H1, heading fuori da menu/footer/CTA, 404, archivi (H1, descrizione, paginazione), `<time>`, immagine LCP e logo senza lazy load, JSON-LD aggiunti col filtro `rank_math/json_ld`, card e archivi col riassunto e non col contenuto intero, `rel="sponsored"` su banner e pubblicità, pagina "Mappa del sito" linkata nel footer.
5. **Report.** In italiano, conciso: prima cosa è già a posto (in breve), poi gli errori divisi per dove si sistemano (tema, impostazioni, contenuti per la redazione, hosting/messa online). Per ogni errore: cosa, dove, perché lo chiede lo standard. Se il sito va online o è già in produzione, aggiungi le voci da spuntare a mano della sezione "Messa online" (Search Console, Google Business Profile) e il promemoria "Off-page" sui backlink per il cliente.
6. **Correzioni.** Mai in autonomia: chiedi l'ok dicendo cosa cambia e dove. Codice nel repo (non sul server, salvo richiesta); impostazioni via Novamira solo dopo l'ok; i contenuti sono della redazione. Dopo ogni correzione ripeti il controllo che la riguarda.

## Nuovo documento di specifiche

Se arriva un documento di specifiche (PDF): estrai il testo (`pdftotext -layout` se disponibile, altrimenti leggi il PDF direttamente), confrontalo con [references/checklist.md](references/checklist.md) e riporta solo le differenze (requisiti nuovi, tolti o con soglie diverse). Se una differenza va adottata come standard, proponi di aggiornare la checklist e `agents/rules/seo.md` del tema DNA.

## Note

- Rank Math gestisce meta, canonical, robots, sitemap, Open Graph, breadcrumb e schema di base: il tema non li duplica.
- Se il sito usa il plugin "Simone Web: Super Admin – Security & Performance", ha le opzioni Clean Head e Disable Feeds: i feed e i link superflui nell'head si risolvono lì, non nel tema.
- I controlli di hosting (TTFB, HSTS, www, robots.txt alla radice del dominio, backup) hanno senso sul dominio di produzione: su uno sviluppo in sottocartella riportali come "da verificare alla messa online".
