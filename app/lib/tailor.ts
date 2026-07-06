export interface TailoredResume {
  candidateName: string;
  summary: string;
  experience: {
    title: string;
    company: string;
    dates: string;
    bullets: string[];
  }[];
  skills: string[];
}

const TAILOR_SCHEMA = {
  type: "object",
  properties: {
    candidateName: { type: "string" },
    summary: { type: "string" },
    experience: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          company: { type: "string" },
          dates: { type: "string" },
          bullets: { type: "array", items: { type: "string" } },
        },
        required: ["title", "company", "dates", "bullets"],
        additionalProperties: false,
      },
    },
    skills: { type: "array", items: { type: "string" } },
  },
  required: ["candidateName", "summary", "experience", "skills"],
  additionalProperties: false,
};

export async function tailorResumeForJob(
  resumeText: string,
  job: { title: string; company: string; description: string },
  anthropicKey: string,
): Promise<TailoredResume> {
  const prompt = `You are a resume writer. Take the candidate's original resume below and restructure it into a tailored version for one specific job posting.

Rules:
- Do NOT invent employers, job titles, dates, or metrics that are not present in the original resume.
- You MAY rephrase, reorder, and re-emphasize existing bullets to foreground what's most relevant to this job.
- You MAY write a new 2-4 sentence professional summary that connects the candidate's real background to this specific role.
- Extract the candidate's name from the resume text if present; if it isn't, use an empty string.
- Keep bullets factual and specific — no generic filler.

ORIGINAL RESUME:
${resumeText}

TARGET JOB:
Title: ${job.title}
Company: ${job.company}
Description: ${job.description.slice(0, 1500)}`;

  const claudeRes = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": anthropicKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-opus-4-8",
      max_tokens: 3000,
      output_config: {
        effort: "low",
        format: { type: "json_schema", schema: TAILOR_SCHEMA },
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
  if (!textBlock) throw new Error("No tailored resume returned.");
  return JSON.parse(textBlock.text);
}
