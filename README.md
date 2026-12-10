# Simone Web: plugin per Claude Code

Marketplace di plugin per [Claude Code](https://code.claude.com) di Simone Web.

## Installazione

In Claude Code (CLI o app desktop, scheda Code):

```
/plugin marketplace add <url-del-repo-git>
/plugin install seo-tecnica@simoneweb
```

Per gli aggiornamenti: `/plugin marketplace update simoneweb`.

## Plugin

### seo-tecnica

Verifica di SEO tecnica dei siti WordPress secondo lo standard Simone Web.

- **Skill `seo-tecnica`**: si attiva chiedendo un audit o check SEO tecnico, la verifica di un documento di specifiche SEO o la preparazione della messa online. Anche con `/seo-tecnica https://sito.it/`.
- **Script** `skills/seo-tecnica/scripts/seo-check.mjs` (Node.js 18+, nessuna dipendenza, sola lettura): controlli di sito e per pagina, report Markdown con righe OK/KO/INFO. Si può lanciare anche a mano:

  ```
  node plugins/seo-tecnica/skills/seo-tecnica/scripts/seo-check.mjs https://sito.it/ chi-siamo/ blog/ blog/page/2/
  ```

  Con `--sitemap` controlla anche tutti gli URL della sitemap XML (status, noindex, canonical, title/description/H1 duplicati). Con `--crawl` scansiona il sito seguendo i link interni, come Screaming Frog: link rotti, redirect e catene, profondità, pagine orfane o assenti dalla sitemap, duplicati, link esterni rotti. `--max=N` limita il numero di URL (300).

  Per non appesantire il sito e non farsi bloccare dal firewall, `--sitemap` e `--crawl` vanno piano: 2 richieste in parallelo e 300 ms di pausa (`--concurrency=N`, `--delay=ms`), Crawl-delay del robots.txt rispettato, rallentamento automatico, pausa sui 429/503 e stop dopo 5 errori di fila.

- **Checklist** `skills/seo-tecnica/references/checklist.md`: lo standard completo, con soglie e dove si sistema ogni punto.

Le regole di sviluppo corrispondenti per i temi sono nel tema DNA, in `agents/rules/seo.md`.

## Aggiungere o aggiornare un plugin

1. Cartella in `plugins/<nome>/` con `.claude-plugin/plugin.json` e le skill in `skills/<nome-skill>/SKILL.md`.
2. Voce in `.claude-plugin/marketplace.json`.
3. A ogni modifica alza `version` in entrambi i file, altrimenti chi l'ha installato non riceve l'aggiornamento.
