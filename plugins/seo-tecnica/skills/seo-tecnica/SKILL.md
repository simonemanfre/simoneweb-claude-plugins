---
name: seo-tecnica
description: Verifica di SEO tecnica di un sito WordPress secondo lo standard Simone Web (best practice dei documenti di specifiche SEO tecniche delle agenzie). Usa quando chiedono un audit o check SEO tecnico, di verificare un documento di specifiche SEO su un sito, di preparare la messa online lato SEO, o di confrontare un nuovo documento di specifiche con lo standard.
---

# SEO tecnica

Standard di riferimento: [references/checklist.md](references/checklist.md) (requisiti, soglie e dove si sistemano). Nel tema DNA e nei temi derivati le regole di sviluppo sono in `agents/rules/seo.md`: se il progetto le ha, valgono quelle per il codice.

## Workflow

1. **Contesto.** Chiedi solo ciò che manca: URL del sito (sviluppo o produzione), repo del tema, profilo Novamira se c'è. Un sito di sviluppo è normalmente in `noindex` e senza cache: segnalalo, non è un errore.
2. **Controllo automatico.** Lancia lo script su home e su un campione di pagine per tipo (pagina, articolo, categoria, pagina 2 del blog, servizio o custom post type, ricerca):

   ```bash
   node <cartella della skill>/scripts/seo-check.mjs https://sito.it/ pagina/ blog/ blog/page/2/ blog/categoria/articolo/
   ```

   Il primo argomento è la home (anche in sottocartella), gli altri sono percorsi relativi alla home (senza `/` iniziale: Git Bash li trasformerebbe in percorsi Windows) o URL completi. La cartella della skill è quella indicata come "Base directory" quando la skill viene caricata; serve Node.js 18 o successivo. Lo script è di sola lettura (richieste GET) e stampa un report Markdown: controlli di sito (HTTPS, www, robots.txt, sitemap, feed, 404, header di sicurezza) e per pagina (title, description, robots, canonical, H1, heading, Open Graph, JSON-LD, ordine dell'head, logo in lazy load, immagini senza alt). Ogni riga è `OK`, `KO` o `INFO`.
3. **Impostazioni WordPress** (se il sito è collegato a Novamira o c'è un altro accesso a WordPress, es. WP-CLI; solo lettura). Senza accesso, chiedi all'utente di verificarle dal pannello. Da Rank Math: nome del sito e del Knowledge Graph (non nomi rimasti dal tema di partenza), logo e social dell'Organization, "Auto Post Redirect" (`redirections_post_redirect`), robots dei post type e delle tassonomie, sitemap per tipo di contenuto, etichette delle breadcrumb in italiano, `noindex` di ricerca e archivi autore/data. Da WordPress: `blog_public`, permalink, plugin di cache e di lazy load attivi.
4. **Codice del tema.** Confronta template e partial con `agents/rules/seo.md` (o con la sezione "Tema" della checklist): un H1, heading fuori da menu/footer/CTA, 404, archivi (H1, descrizione, paginazione), `<time>`, immagine LCP e logo senza lazy load, JSON-LD aggiunti col filtro `rank_math/json_ld`.
5. **Report.** In italiano, conciso: prima cosa è già a posto (in breve), poi gli errori divisi per dove si sistemano (tema, impostazioni, contenuti per la redazione, hosting/messa online). Per ogni errore: cosa, dove, perché lo chiede lo standard.
6. **Correzioni.** Mai in autonomia: chiedi l'ok dicendo cosa cambia e dove. Codice nel repo (non sul server, salvo richiesta); impostazioni via Novamira solo dopo l'ok; i contenuti sono della redazione. Dopo ogni correzione ripeti il controllo che la riguarda.

## Nuovo documento di specifiche

Se arriva un documento di specifiche (PDF): estrai il testo (`pdftotext -layout` se disponibile, altrimenti leggi il PDF direttamente), confrontalo con [references/checklist.md](references/checklist.md) e riporta solo le differenze (requisiti nuovi, tolti o con soglie diverse). Se una differenza va adottata come standard, proponi di aggiornare la checklist e `agents/rules/seo.md` del tema DNA.

## Note

- Rank Math gestisce meta, canonical, robots, sitemap, Open Graph, breadcrumb e schema di base: il tema non li duplica.
- Se il sito usa il plugin "Simone Web: Super Admin – Security & Performance", ha le opzioni Clean Head e Disable Feeds: i feed e i link superflui nell'head si risolvono lì, non nel tema.
- I controlli di hosting (TTFB, HSTS, www, robots.txt alla radice del dominio, backup) hanno senso sul dominio di produzione: su uno sviluppo in sottocartella riportali come "da verificare alla messa online".
