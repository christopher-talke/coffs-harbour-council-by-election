# Coffs Harbour council by-election 2026: candidate guide

Live site: https://coffs-by-election-2026.pages.dev/ (the GitHub Pages address redirects there).

A neutral, sourced guide to the five candidates in the City of Coffs Harbour council by-election (Saturday 12 December 2026), with a blind "find your match" quiz.

- Every claim links to a public source: NSW Electoral Commission candidate sheets, candidates' own websites and campaign pages, local media, and the Shire Bosses candidate questionnaire.
- Nothing is inferred from social media likes, follows or other people's comments. Family, addresses and private life are left out.
- The quiz shows candidates' statements without names; answers stay in the visitor's browser.

## Build

`dist/index.html` is generated and uploaded to Cloudflare Pages (project `coffs-by-election-2026`). The root `index.html` only redirects. Edit the data in `src/data/`, then:

```
python src/build_ballot.py
```

Styling: Campfire design system (`src/campfire/campfire.css`), inlined at build time.

## Corrections form (Cloudflare Worker)

`worker/` is a small Cloudflare Worker that turns a correction submitted on the page into a GitHub issue on this repo. It stores nothing and does not log requests.

```
cd worker
npx wrangler deploy
npx wrangler secret put GITHUB_TOKEN   # fine-grained token: this repo only, Issues read and write
```

Then set `CORRECTIONS_ENDPOINT` in `src/build_ballot.py` to the Worker URL and rebuild. Until it is set, the page shows a GitHub link instead of the form.
