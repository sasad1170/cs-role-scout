import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_COMPANIES,
  SEARCH_TERMS,
  LOCATION_FILTERS,
  MAX_COMPANIES,
  MAX_ITEMS_PER_COMPANY,
  FEEDBACK_EMAIL,
  DAILY_SCAN_LIMIT,
} from "@/app/lib/constants";
import { checkAndIncrementDailyUsage } from "@/app/lib/usage";

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  const apifyToken = process.env.APIFY_TOKEN;
  const anthropicKey = process.env.ANTHROPIC_API_KEY;

  if (!apifyToken || !anthropicKey) {
    return NextResponse.json(
      { error: "Server is not configured with the required API keys." },
      { status: 500 },
    );
  }

  let body: { resume?: string; companies?: string[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const resume = (body.resume || "").trim().slice(0, 20000);
  if (resume.length < 50) {
    return NextResponse.json(
      { error: "Paste a fuller resume — that looked too short to score against." },
      { status: 400 },
    );
  }

  const companies = (body.companies && body.companies.length > 0
    ? body.companies
    : DEFAULT_COMPANIES
  )
    .map((c) => c.trim())
    .filter(Boolean)
    .slice(0, MAX_COMPANIES);

  const usage = await checkAndIncrementDailyUsage(apifyToken, "scan", DAILY_SCAN_LIMIT);
  if (!usage.allowed) {
    return NextResponse.json(
      {
        error: `This tool has hit its free daily scan limit. Try again tomorrow, or email ${FEEDBACK_EMAIL} if you'd like a scan sooner.`,
      },
      { status: 429 },
    );
  }

  try {
    // Async run start — returns immediately, the scrape continues on Apify's
    // infrastructure. Do NOT use run-sync-get-dataset-items here: with a full
    // company list it regularly exceeds Vercel's 60s function limit and the
    // request fails with a hard timeout instead of a usable error.
    const apifyRes = await fetch(
      `https://api.apify.com/v2/acts/scrapesage~multi-ats-job-scraper/runs?token=${apifyToken}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companies,
          searchTerms: SEARCH_TERMS,
          locationFilters: LOCATION_FILTERS,
          onlyNewItems: false,
          includeDescription: true,
          includeCompensation: true,
          maxItemsPerCompany: MAX_ITEMS_PER_COMPANY,
        }),
      },
    );
    if (!apifyRes.ok) {
      const text = await apifyRes.text();
      throw new Error(`Apify returned ${apifyRes.status}: ${text.slice(0, 300)}`);
    }
    const runData = await apifyRes.json();
    return NextResponse.json({ runId: runData.data.id });
  } catch (err) {
    return NextResponse.json(
      { error: `Could not start job scan: ${(err as Error).message}` },
      { status: 502 },
    );
  }
}
