import { NextRequest, NextResponse } from "next/server";
import {
  FEEDBACK_EMAIL,
  DAILY_NEW_ROLES_LIMIT,
  NEW_ROLES_WINDOW_HOURS,
  JOBO_SEARCH_QUERY,
  JOBO_TARGET_MATCHES,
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

  let body: { resume?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const resume = (body.resume || "").trim().slice(0, 20000);
  if (resume.length < 50) {
    return NextResponse.json(
      { error: "Paste a fuller resume — that looked too short to match against." },
      { status: 400 },
    );
  }

  const usage = await checkAndIncrementDailyUsage(apifyToken, "newroles", DAILY_NEW_ROLES_LIMIT);
  if (!usage.allowed) {
    return NextResponse.json(
      {
        error: `This tool has hit its free daily limit for new-role matching. Try again tomorrow, or email ${FEEDBACK_EMAIL} if you'd like to run it sooner.`,
      },
      { status: 429 },
    );
  }

  try {
    // Broad multi-ATS keyword search (not tied to a curated company list) —
    // same async-run pattern as the other tabs: kick off the search and
    // return immediately, since this actor's iterative search can take a
    // couple of minutes.
    const postedAfter = new Date(
      Date.now() - NEW_ROLES_WINDOW_HOURS * 60 * 60 * 1000,
    ).toISOString();

    const apifyRes = await fetch(
      `https://api.apify.com/v2/acts/jobo.world~ai-deep-job-search/runs?token=${apifyToken}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: JOBO_SEARCH_QUERY,
          location: "Remote",
          posted_after: postedAfter,
          target_matches: JOBO_TARGET_MATCHES,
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
      { error: `Could not start job search: ${(err as Error).message}` },
      { status: 502 },
    );
  }
}
