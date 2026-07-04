import { NextRequest, NextResponse } from "next/server";
import { scoreJobs, ScrapedJob } from "@/app/lib/score";
import { MAX_JOBS_TO_SCORE } from "@/app/lib/constants";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const apifyToken = process.env.APIFY_TOKEN;
  const anthropicKey = process.env.ANTHROPIC_API_KEY;

  if (!apifyToken || !anthropicKey) {
    return NextResponse.json(
      { error: "Server is not configured with the required API keys." },
      { status: 500 },
    );
  }

  let body: { runId?: string; resume?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const runId = body.runId;
  const resume = (body.resume || "").trim().slice(0, 20000);
  if (!runId || resume.length < 50) {
    return NextResponse.json({ error: "Missing runId or resume." }, { status: 400 });
  }

  let runStatus: string;
  let datasetId: string;
  try {
    const runRes = await fetch(
      `https://api.apify.com/v2/actor-runs/${runId}?token=${apifyToken}`,
    );
    if (!runRes.ok) {
      throw new Error(`Apify run lookup returned ${runRes.status}`);
    }
    const runJson = await runRes.json();
    runStatus = runJson.data.status;
    datasetId = runJson.data.defaultDatasetId;
  } catch (err) {
    return NextResponse.json(
      { error: `Could not check scan status: ${(err as Error).message}` },
      { status: 502 },
    );
  }

  if (runStatus === "RUNNING" || runStatus === "READY") {
    return NextResponse.json({ status: "running" });
  }

  if (runStatus !== "SUCCEEDED") {
    return NextResponse.json({
      status: "error",
      error: `Job scan ended with status ${runStatus}.`,
    });
  }

  try {
    const datasetRes = await fetch(
      `https://api.apify.com/v2/datasets/${datasetId}/items?token=${apifyToken}&clean=true`,
    );
    if (!datasetRes.ok) {
      throw new Error(`Dataset fetch returned ${datasetRes.status}`);
    }
    const scraped = (await datasetRes.json()) as ScrapedJob[];
    const results = await scoreJobs(resume, scraped, anthropicKey);
    return NextResponse.json({
      status: "done",
      results,
      totalMatched: scraped.length,
      jobsTruncated: scraped.length > MAX_JOBS_TO_SCORE,
    });
  } catch (err) {
    return NextResponse.json(
      { status: "error", error: `Scoring failed: ${(err as Error).message}` },
      { status: 200 },
    );
  }
}
