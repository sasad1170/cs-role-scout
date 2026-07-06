import { MAX_JOBS_TO_SCORE, SCORE_THRESHOLD } from "@/app/lib/constants";

export interface ScrapedJob {
  title?: string;
  companyName?: string;
  location?: string;
  isRemote?: boolean | null;
  department?: string;
  url?: string;
  descriptionText?: string;
  postedAt?: string;
  salaryRaw?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  hasEquity?: boolean | null;
}

export interface ScoredJob {
  title: string;
  company: string;
  location: string;
  remote: boolean | null;
  department: string;
  url: string;
  postedAt: string | null;
  score: number;
  rationale: string;
  salary: string | null;
  hasEquity: boolean;
  descriptionText: string;
}

function formatSalary(j: ScrapedJob): string | null {
  if (j.salaryRaw) return j.salaryRaw;
  if (j.salaryMin && j.salaryMax) {
    const currency = j.salaryCurrency || "";
    return `${currency} ${j.salaryMin.toLocaleString()}–${j.salaryMax.toLocaleString()}`.trim();
  }
  return null;
}

const SCORING_SCHEMA = {
  type: "object",
  properties: {
    results: {
      type: "array",
      items: {
        type: "object",
        properties: {
          index: { type: "integer" },
          score: { type: "integer" },
          rationale: { type: "string" },
        },
        required: ["index", "score", "rationale"],
        additionalProperties: false,
      },
    },
  },
  required: ["results"],
  additionalProperties: false,
};

export async function scoreJobs(
  resume: string,
  scraped: ScrapedJob[],
  anthropicKey: string,
): Promise<ScoredJob[]> {
  const jobs = scraped.slice(0, MAX_JOBS_TO_SCORE);
  if (jobs.length === 0) return [];

  const jobsForPrompt = jobs.map((j, i) => ({
    index: i,
    title: j.title || "",
    company: j.companyName || "",
    department: j.department || "",
    location: j.location || "",
    description: (j.descriptionText || "").slice(0, 700),
  }));

  const prompt = `You are scoring job postings for fit against a candidate's resume, on a scale of 1-10.

Score highly (7-10) only for genuine Customer Success roles matching the candidate's seniority and background. Score low (1-3) for roles in a different function (Sales, Account Executive, Engineering, etc.) even if "customer success" appears in the description. Score moderately (4-6) for adjacent CS-ish roles that are a partial fit.

RESUME:
${resume}

JOB POSTINGS (JSON array, score every one by its "index"):
${JSON.stringify(jobsForPrompt)}

Return a score and a one-sentence rationale for every posting.`;

  const claudeRes = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": anthropicKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-opus-4-8",
      max_tokens: 8000,
      output_config: {
        effort: "low",
        format: { type: "json_schema", schema: SCORING_SCHEMA },
      },
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!claudeRes.ok) {
    const text = await claudeRes.text();
    throw new Error(`Claude API returned ${claudeRes.status}: ${text.slice(0, 300)}`);
  }
  const claudeJson = await claudeRes.json();
  const textBlock = claudeJson.content?.find((b: { type: string }) => b.type === "text");
  if (!textBlock) throw new Error("No scoring output returned.");
  const parsed = JSON.parse(textBlock.text);
  const scores: { index: number; score: number; rationale: string }[] = parsed.results;
  const scoreByIndex = new Map(scores.map((s) => [s.index, s]));

  return jobs
    .map((j, i) => {
      const s = scoreByIndex.get(i);
      return {
        title: j.title || "(untitled)",
        company: j.companyName || "",
        location: j.location || "",
        remote: j.isRemote ?? null,
        department: j.department || "",
        url: j.url || "",
        postedAt: j.postedAt || null,
        score: s?.score ?? 0,
        rationale: s?.rationale ?? "",
        salary: formatSalary(j),
        hasEquity: !!j.hasEquity,
        descriptionText: j.descriptionText || "",
      };
    })
    .filter((r) => r.score >= SCORE_THRESHOLD)
    .sort((a, b) => b.score - a.score);
}
