# Survey Showdown

Personal project — **not a Clinekt project**. No Jira, no `CD-` ticket keys,
no Clinekt conventions (casing rules, release notes, Fix Versions do not apply).

**Read `docs/PLAN.md` first.** It is the source of truth for requirements, decisions,
game rules, architecture and the build checklist. Update it in the same commit as any
decision change, and tick checklist items as they land.

## Hard rules

- **Original identity only.** Never use the TV show's name, logo, board look, theme
  music, sound recordings or catchphrases — in code, assets, sample data or docs.
  Mechanics/rules are fine. (PLAN §9) One exception, the user's own choice: the
  host's bonus-turn script in `src/views/host/bonusIntro.ts` (D33). Don't reword it.
- **Never commit an API key.** The Anthropic key is entered in Settings and stored in
  `localStorage` only. This repo is public. (PLAN §7.4)
- AI model: `claude-haiku-5-5` via `@anthropic-ai/sdk`.
- TDD for the game engine, answer judging and survey validation.

## Repo

- `github.com/hootocol/survey-showdown` (public), branch `main` only.
- Commit as the GitHub no-reply address (set in this repo's local git config).
- Deployed to GitHub Pages by `.github/workflows/deploy.yml` on push to `main`.

## Commands

```bash
npm install
npm run dev       # local dev server
npm run build     # typecheck + production build
npm run lint
npm test          # Vitest watch mode; `npm run test:run` for a single run
npm run format    # Prettier (no semicolons, single quotes)
```
