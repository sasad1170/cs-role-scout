export interface Critique {
  overallImpression: string;
  strengths: string[];
  gaps: string[];
  suggestions: string[];
}

const CRITIQUE_SCHEMA = {
  type: "object",
  properties: {
    overallImpression: { type: "string" },
    strengths: { type: "array", items: { type: "string" } },
    gaps: { type: "array", items: { type: "string" } },
    suggestions: { type: "array", items: { type: "string" } },
  },
  required: ["overallImpression", "strengths", "gaps", "suggestions"],
  additionalProperties: false,
};

export async function runStructuredCritique(
  prompt: string,
  anthropicKey: string,
): Promise<Critique> {
  const claudeRes = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": anthropicKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-opus-4-8",
      max_tokens: 4000,
      output_config: {
        effort: "medium",
        format: { type: "json_schema", schema: CRITIQUE_SCHEMA },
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
  if (!textBlock) throw new Error("No critique output returned.");
  return JSON.parse(textBlock.text);
}
