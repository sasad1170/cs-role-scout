# CS Role Scout

*Customer Success professionals can create their own ATS for their unique job search.*

A small tool for the Customer Success community: scan open CS roles across a list of companies (or broadly across ATS platforms) and see them ranked by how well they fit your resume, get tailored resumes generated automatically for today's best matches, get your LinkedIn profile critiqued for CS positioning, and get direct feedback on your resume itself.

**Live:** [cs-role-scout.vercel.app](https://cs-role-scout.vercel.app)

## What it does

Four tabs:

- **Job Scout** — paste your resume, pick companies to scan (by name or a full careers URL for Workday employers), and get back open Customer Success roles scored 1–10 for fit, with salary/equity info where published and a one-line rationale per role. Export results to CSV.
- **New Roles Today** — paste your resume and get a broad, keyword-based search across 75+ ATS platforms (not tied to a fixed company list) for Customer Success roles posted in the last 24 hours, restricted to US/remote postings. Matches are scored against your resume, and a tailored `.docx` resume is generated for each of the top matches (up to 6), bundled into one ZIP, ready to send.
- **Resume Critique** — direct, specific feedback on your resume: bullet strength, quantified impact, ATS-friendliness, and what's missing for CS and adjacent roles. Shares the same resume text as the other tabs.
- **LinkedIn Profile Review** — paste your headline/About/experience text and get the same style of critique, tailored to how a recruiter skims a LinkedIn profile.

Both critique tabs return: overall impression, strengths, gaps, and concrete suggestions.

## How it works

- **Job scraping (Job Scout)** — [Apify](https://apify.com)'s `scrapesage/multi-ats-job-scraper` actor pulls postings from Greenhouse, Lever, Ashby, SmartRecruiters, and Workday for a curated/user-supplied company list (Workday requires a full careers URL; the others auto-detect by company name).
- **Broad search (New Roles Today)** — Apify's `jobo.world/ai-deep-job-search` actor runs an AI-driven keyword search across 75+ ATS platforms for Customer Success roles posted in the last 24 hours, instead of being limited to a fixed company list.
- **US/remote location filter** — the search actor's own location input is only a soft hint, so every result is filtered server-side before scoring: kept only if the structured location field names the US, or if a free-text keyword scan of the location string finds no non-US country/demonym signal. Best-effort, not a full geo classifier.
- **Tailored resume generation (New Roles Today)** — for each of the top-scoring matches (up to 6), Claude rewrites the resume's summary/bullets/skills to fit that specific posting, and a real `.docx` is generated (via the `docx` package) and bundled into a downloadable ZIP (via `jszip`), delivered to the browser as base64 and decoded client-side into a Blob.
- **Scoring & critique** — [Claude](https://console.anthropic.com) (`claude-opus-4-8`) scores each posting against the resume, tailors resumes per-job, or critiques the resume/profile text directly. All calls request structured JSON output via `output_config.format`.
- **Async scan pattern** — scraping/searching can take anywhere from ~30s to a couple of minutes. To avoid hitting Vercel's serverless function timeout, `/api/scan/start` and `/api/newroles/start` kick off the Apify run and return immediately; the browser polls the matching `/status` route every 3 seconds (up to 5 minutes) until the run finishes, at which point that same request also does the Claude scoring (and, for New Roles Today, resume tailoring + zip generation) and returns results. Only the LinkedIn/Resume critique routes are simple single-request calls, since those don't involve scraping.
- **Usage guardrails** — each feature has its own daily request cap (a cost/abuse guardrail, not a hard product limit), tracked via a fixed Apify key-value store record per (feature, UTC date). If the usage check itself fails for any reason (network blip, etc.), it fails open rather than blocking requests.
- **No database** — nothing is persisted server-side. The only thing that persists is the resume/profile text saved in the browser's `localStorage`, shared across all tabs purely for convenience.

## Project structure

```
app/
  page.tsx                    Tab shell (Job Scout / New Roles Today / Resume Critique / LinkedIn Review)
  layout.tsx, globals.css     Root layout and design tokens
  components/
    JobScoutTab.tsx           Resume + company list form, results, CSV export
    NewRolesTab.tsx            Broad search form, matches, tailored-resume ZIP download
    ResumeCritiqueTab.tsx      Resume critique form
    LinkedInReviewTab.tsx      LinkedIn profile critique form
    CritiqueResults.tsx        Shared results rendering for the two critique tabs
  api/
    scan/start/route.ts        Kicks off the Apify company-scoped scrape (async, returns a runId)
    scan/status/route.ts       Polled by the browser; scores once the scrape is done
    newroles/start/route.ts    Kicks off the broad multi-ATS search (async, returns a runId)
    newroles/status/route.ts   Polled by the browser; filters by location, scores, tailors resumes, builds the zip
    resume/critique/route.ts   Resume critique (single Claude call)
    linkedin/review/route.ts   LinkedIn profile critique (single Claude call)
  lib/
    constants.ts               Default companies, search terms, caps, thresholds
    score.ts                    Job-vs-resume scoring logic (shared by Job Scout and New Roles Today)
    tailor.ts                   Per-job resume tailoring (Claude call)
    docx-builder.ts             Builds a .docx from a tailored resume
    critique.ts                 Shared structured-critique Claude call
    resume.ts, linkedin.ts      Resume/LinkedIn-specific critique prompts
    usage.ts                    Daily usage guardrail (Apify KV store-backed)
```

## Local development

Requires two API keys, each billed to your own account:

- **Apify API token** — [console.apify.com](https://console.apify.com) → Settings → Integrations
- **Anthropic API key** — [console.anthropic.com](https://console.anthropic.com) → API Keys

Create `.env.local` in the project root:

```
APIFY_TOKEN=your-apify-token
ANTHROPIC_API_KEY=your-anthropic-key
APIFY_USAGE_STORE_ID=your-kv-store-id   # optional — omit to disable daily caps
```

`APIFY_USAGE_STORE_ID` points at an Apify key-value store used purely as a usage counter. Create one with:

```bash
curl -X POST "https://api.apify.com/v2/key-value-stores?token=$APIFY_TOKEN&name=your-store-name"
```

Then install and run:

```bash
npm install
npm run dev
```

## Deployment

Deployed on [Vercel](https://vercel.com). The same env vars above need to be set as Vercel project environment variables (Production). Deploy with:

```bash
vercel deploy --prod
```

## Known limitations

- **ATS coverage (Job Scout)**: only Greenhouse, Lever, Ashby, SmartRecruiters, and Workday. Companies on other systems (iCIMS, Taleo, custom career pages) aren't covered.
- **Company list cap (Job Scout)**: 20 companies per scan; job list cap: 60 scored postings per scan. Both are enforced server-side and surfaced in the UI when they truncate results.
- **New Roles Today window**: only searches postings from the last 24 hours, and only tailors resumes for up to 6 top matches per run.
- **Location filtering is best-effort**: New Roles Today keeps US-based or location-unspecified postings using a keyword-based check against free-text location strings, not a true geo classifier — it can still misclassify unusual edge cases.
- **Daily usage caps**: shared across all users, not per-person — 30 job scans/day, 15 new-role searches/day, 50 LinkedIn reviews/day, 50 resume critiques/day. Adjustable in `app/lib/constants.ts`.
- **Scrape/search time varies**: it depends on how fast the target ATS sites and search actor respond, not on anything in this codebase. Both scanning tabs show elapsed time while running.

## Feedback

sasad0910@gmail.com
