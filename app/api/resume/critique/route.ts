import { NextRequest, NextResponse } from "next/server";
import { DAILY_RESUME_CRITIQUE_LIMIT, FEEDBACK_EMAIL } from "@/app/lib/constants";
import { checkAndIncrementDailyUsage } from "@/app/lib/usage";
import { critiqueResume } from "@/app/lib/resume";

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

  let body: { resume?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const resume = (body.resume || "").trim().slice(0, 20000);
  if (resume.length < 50) {
    return NextResponse.json(
      { error: "Paste a fuller resume — that looked too short to critique." },
      { status: 400 },
    );
  }

  const usage = await checkAndIncrementDailyUsage(
    apifyToken,
    "resume-critique",
    DAILY_RESUME_CRITIQUE_LIMIT,
  );
  if (!usage.allowed) {
    return NextResponse.json(
      {
        error: `This tool has hit its free daily critique limit. Try again tomorrow, or email ${FEEDBACK_EMAIL} if you'd like a critique sooner.`,
      },
      { status: 429 },
    );
  }

  try {
    const critique = await critiqueResume(resume, anthropicKey);
    return NextResponse.json(critique);
  } catch (err) {
    return NextResponse.json(
      { error: `Critique failed: ${(err as Error).message}` },
      { status: 502 },
    );
  }
}
