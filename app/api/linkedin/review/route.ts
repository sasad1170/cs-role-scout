import { NextRequest, NextResponse } from "next/server";
import { DAILY_LINKEDIN_REVIEW_LIMIT, MAX_PROFILE_LENGTH, FEEDBACK_EMAIL } from "@/app/lib/constants";
import { checkAndIncrementDailyUsage } from "@/app/lib/usage";
import { reviewLinkedInProfile } from "@/app/lib/linkedin";

export const maxDuration = 45;

export async function POST(req: NextRequest) {
  const apifyToken = process.env.APIFY_TOKEN;
  const anthropicKey = process.env.ANTHROPIC_API_KEY;

  if (!apifyToken || !anthropicKey) {
    return NextResponse.json(
      { error: "Server is not configured with the required API keys." },
      { status: 500 },
    );
  }

  let body: { profile?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const profile = (body.profile || "").trim().slice(0, MAX_PROFILE_LENGTH);
  if (profile.length < 50) {
    return NextResponse.json(
      { error: "Paste more of your profile — that looked too short to review." },
      { status: 400 },
    );
  }

  const usage = await checkAndIncrementDailyUsage(
    apifyToken,
    "linkedin",
    DAILY_LINKEDIN_REVIEW_LIMIT,
  );
  if (!usage.allowed) {
    return NextResponse.json(
      {
        error: `This tool has hit its free daily review limit. Try again tomorrow, or email ${FEEDBACK_EMAIL} if you'd like a review sooner.`,
      },
      { status: 429 },
    );
  }

  try {
    const review = await reviewLinkedInProfile(profile, anthropicKey);
    return NextResponse.json(review);
  } catch (err) {
    return NextResponse.json(
      { error: `Review failed: ${(err as Error).message}` },
      { status: 502 },
    );
  }
}
