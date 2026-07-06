import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import { MAX_JOBS_TO_TAILOR } from "@/app/lib/constants";
import { scoreJobs, ScrapedJob } from "@/app/lib/score";
import { tailorResumeForJob } from "@/app/lib/tailor";
import { buildResumeDocx, safeFilename } from "@/app/lib/docx-builder";

export const maxDuration = 60;

interface JoboItem {
  title?: string;
  description?: string;
  listing_url?: string;
  apply_url?: string;
  workplace_type?: string;
  date_posted?: string;
  company?: { name?: string };
  compensation?: { min?: number; max?: number; currency?: string };
  locations?: { location?: string; country?: string }[];
}

const US_COUNTRY_NAMES = ["united states", "united states of america", "usa", "us"];

// The structured `country` field is often empty even when the free-text
// location clearly names a country (seen in testing: "Remote Poland" and
// "Deutschland, remote" both had country: null). So this checks the country
// field AND scans the free-text location string for common non-US
// country/demonym keywords. Best-effort, not exhaustive — but catches the
// large majority of real-world cases far better than the structured field
// alone did.
const NON_US_LOCATION_KEYWORDS = [
  "germany", "deutschland", "france", "poland", "polska", "netherlands", "nederland",
  "belgium", "belgique", "brazil", "brasil", "bulgaria", "china", "greece", "india",
  "indonesia", "mexico", "méxico", "philippines", "portugal", "singapore", "spain",
  "españa", "italy", "italia", "united kingdom", "england", "scotland", "wales",
  "ireland", "canada", "australia", "japan", "korea", "vietnam", "thailand",
  "malaysia", "pakistan", "bangladesh", "nigeria", "south africa", "egypt", "turkey",
  "türkiye", "ukraine", "romania", "hungary", "austria", "switzerland", "sweden",
  "norway", "denmark", "finland", "czech", "slovakia", "croatia", "serbia",
  "argentina", "chile", "colombia", "peru", "venezuela", "ecuador", "costa rica",
  "panama", "dominican republic",
];

// The actor's own `location` input is a soft hint, not a hard filter. This is
// the real gate: keep a job only if it's explicitly US-based, or has no
// identifiable non-US signal at all (ambiguous bare "Remote" listings).
function isUsOrUnspecified(item: JoboItem): boolean {
  const country = (item.locations?.[0]?.country || "").trim().toLowerCase();
  if (US_COUNTRY_NAMES.includes(country)) return true;

  const locationText = (item.locations?.[0]?.location || "").toLowerCase();
  const hasNonUsSignal =
    (country && !US_COUNTRY_NAMES.includes(country)) ||
    NON_US_LOCATION_KEYWORDS.some((kw) => locationText.includes(kw));

  return !hasNonUsSignal;
}

// Maps AI Deep Job Search's own item shape onto the ScrapedJob shape the
// rest of the pipeline (scoreJobs, tailoring) already expects — this actor
// returns nested objects (company.name, compensation.min, locations[0]),
// not the flat fields the ATS scraper used for the Job Scout tab.
function mapJoboItem(item: JoboItem): ScrapedJob {
  const workplaceType = (item.workplace_type || "").toLowerCase();
  const location = item.locations?.[0]?.location || "";
  return {
    title: item.title || "",
    companyName: item.company?.name || "",
    location: location || (workplaceType.includes("remote") ? "Remote" : ""),
    isRemote: workplaceType ? workplaceType.includes("remote") : null,
    department: "",
    url: item.listing_url || item.apply_url || "",
    descriptionText: item.description || "",
    postedAt: item.date_posted,
    salaryRaw: null,
    salaryMin: item.compensation?.min ?? null,
    salaryMax: item.compensation?.max ?? null,
    salaryCurrency: item.compensation?.currency ?? null,
    hasEquity: null,
  };
}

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
      { error: `Could not check search status: ${(err as Error).message}` },
      { status: 502 },
    );
  }

  if (runStatus === "RUNNING" || runStatus === "READY") {
    return NextResponse.json({ status: "running" });
  }

  if (runStatus !== "SUCCEEDED") {
    return NextResponse.json({
      status: "error",
      error: `Job search ended with status ${runStatus}.`,
    });
  }

  try {
    const datasetRes = await fetch(
      `https://api.apify.com/v2/datasets/${datasetId}/items?token=${apifyToken}&clean=true`,
    );
    if (!datasetRes.ok) {
      throw new Error(`Dataset fetch returned ${datasetRes.status}`);
    }
    const items = (await datasetRes.json()) as JoboItem[];
    // The actor's own posted_after input already restricted the search to
    // the last N hours — no separate client-side date filter needed here.
    // The US-or-unspecified location filter, however, is enforced by us —
    // see isUsOrUnspecified() above.
    const recent = items.filter(isUsOrUnspecified).map(mapJoboItem);

    if (recent.length === 0) {
      return NextResponse.json({ status: "done", matches: [], zipBase64: null, totalRecent: 0 });
    }

    const scored = await scoreJobs(resume, recent, anthropicKey);
    const toTailor = scored.slice(0, MAX_JOBS_TO_TAILOR);

    if (toTailor.length === 0) {
      return NextResponse.json({
        status: "done",
        matches: [],
        zipBase64: null,
        totalRecent: recent.length,
      });
    }

    // Precompute unique filenames up front (synchronously, before any awaits)
    // so two postings with the same company+title — e.g. the same role open
    // in two cities — can't collide and silently overwrite each other in the
    // zip the way JSZip's `.file()` would otherwise allow.
    const usedNames = new Set<string>();
    const filenames = toTailor.map((job) => {
      const base = `${safeFilename(job.company)}-${safeFilename(job.title)}`;
      let candidate = `${base}.docx`;
      let n = 2;
      while (usedNames.has(candidate)) {
        candidate = `${base}-${n}.docx`;
        n++;
      }
      usedNames.add(candidate);
      return candidate;
    });

    const zip = new JSZip();
    const matches = await Promise.all(
      toTailor.map(async (job, i) => {
        const tailored = await tailorResumeForJob(
          resume,
          { title: job.title, company: job.company, description: job.descriptionText },
          anthropicKey,
        );
        const docxBuffer = await buildResumeDocx(tailored);
        const filename = filenames[i];
        zip.file(filename, docxBuffer);
        return {
          title: job.title,
          company: job.company,
          location: job.location,
          remote: job.remote,
          score: job.score,
          rationale: job.rationale,
          url: job.url,
          filename,
        };
      }),
    );

    const zipBuffer = await zip.generateAsync({ type: "nodebuffer" });

    return NextResponse.json({
      status: "done",
      matches,
      zipBase64: zipBuffer.toString("base64"),
      totalRecent: recent.length,
    });
  } catch (err) {
    return NextResponse.json(
      { status: "error", error: `Matching/tailoring failed: ${(err as Error).message}` },
      { status: 200 },
    );
  }
}
