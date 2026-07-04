# CS Role Scout

*Customer Success professionals can create their own ATS for their unique job search.*

A small tool for the Customer Success community: scan open CS roles across a list of companies and see them ranked by how well they fit your resume, get your LinkedIn profile critiqued for CS positioning, and get direct feedback on your resume itself.

**Live:** [cs-role-scout.vercel.app](https://cs-role-scout.vercel.app)

## What it does

Three tabs:

- **Job Scout** — paste your resume, pick companies to scan (by name or a full careers URL for Workday employers), and get back open Customer Success roles scored 1–10 for fit, with salary/equity info where published and a one-line rationale per role. Export results to CSV.
- **Resume Critique** — direct, specific feedback on your resume: bullet strength, quantified impact, ATS-friendliness, and what's missing for CS and adjacent roles. Shares the same resume text as the Job Scout tab.
- **LinkedIn Profile Review** — paste your headline/About/experience text and get the same style of critique, tailored to how a recruiter skims a LinkedIn profile.

Both critique tabs return: overall impression, strengths, gaps, and concrete suggestions.

## How it works

- **Job scraping** — [Apify](https://apify.com)'s `scrapesage/multi-ats-job-scraper` actor pulls postings from Greenhouse, Lever, Ashby, SmartRecruiters, and Workday (Workday requires a full careers URL; the others auto-detect by company name).
- **Scoring & critique** — [Claude](https://console.anthropic.com) (`claude-opus-4-8`) scores each posting against the resume, or critiques the resume/profile text directly. All calls request structured JSON output via `output_config.format`.
- **Async scan pattern** — scraping a full company list can take anywhere from ~30s to a few minutes depending on how fast the target ATS sites respond. To avoid hitting Vercel's serverless function timeout, `/api/scan/start` kicks off the Apify run and returns immediately; the browser polls `/api/scan/status` every 3 seconds (up to 5 minutes) until the run finishes, at which point that same request also does the Claude scoring and returns results. Only the LinkedIn/Resume critique routes are simple single-request calls, since those don't involve scraping.
- **Usage guardrails** — each of the three features has its own daily request cap (a cost/abuse guardrail, not a hard product limit), tracked via a fixed Apify key-value store record per (feature, UTC date). If the usage check itself fails for any reason (network blip, etc.), it fails open rather than blocking requests.
- **No database** — nothing is persisted server-side. The only thing that persists is the resume/profile text saved in the browser's `localStorage`, purely for convenience across visits.

## Project structure

```
app/
  page.tsx                    Tab shell (Job Scout / Resume Critique / LinkedIn Review)
  layout.tsx, globals.css     Root layout and design tokens
  components/
    JobScoutTab.tsx           Resume + company list form, results, CSV export
    ResumeCritiqueTab.tsx      Resume critique form
    LinkedInReviewTab.tsx      LinkedIn profile critique form
    CritiqueResults.tsx        Shared results rendering for the two critique tabs
  api/
    scan/start/route.ts        Kicks off the Apify scrape (async, returns a runId)
    scan/status/route.ts       Polled by the browser; scores once the scrape is done
    resume/critique/route.ts   Resume critique (single Claude call)
    linkedin/review/route.ts   LinkedIn profile critique (single Claude call)
  lib/
    constants.ts               Default companies, search terms, caps, thresholds
    score.ts                    Job-vs-resume scoring logic (Job Scout tab)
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

Deployed on [Vercel](https://vercel.com). The same three env vars above need to be set as Vercel project environment variables (Production). Deploy with:

```bash
vercel deploy --prod
```

## Known limitations

- **ATS coverage**: only Greenhouse, Lever, Ashby, SmartRecruiters, and Workday. Companies on other systems (iCIMS, Taleo, custom career pages) aren't covered.
- **Company list cap**: 20 companies per scan; job list cap: 60 scored postings per scan. Both are enforced server-side and surfaced in the UI when they truncate results.
- **Daily usage caps**: 30 job scans/day, 50 LinkedIn reviews/day, 50 resume critiques/day — shared across all users, not per-person. Adjustable in `app/lib/constants.ts`.
- **Scrape time varies**: it depends on how fast the target ATS sites respond, not on anything in this codebase. The scan will show elapsed time while it runs.

## Feedback

sasad0910@gmail.com
