import { Critique, runStructuredCritique } from "@/app/lib/critique";

export async function critiqueResume(
  resumeText: string,
  anthropicKey: string,
): Promise<Critique> {
  const prompt = `You are a resume coach specializing in Customer Success and adjacent roles (Account Management, Client Success, Renewals/Expansion, CS Operations, Customer Experience). Review the resume text below and give direct, specific, actionable feedback.

Focus on: whether experience bullets lead with quantified business outcomes (retention/GRR, expansion/NRR, CSAT, portfolio size, revenue) rather than just listing responsibilities, whether relevant CS tools and certifications are visible, whether seniority and scope are clear at a glance, ATS-friendliness (clean structure, standard section headers, no dense paragraphs), and overall clarity for a recruiter skimming in 10 seconds.

Give 3-5 items each for strengths, gaps, and suggestions. Suggestions should be concrete and specific enough to act on immediately — e.g. a rewritten bullet, not just "add more metrics."

RESUME TEXT:
${resumeText}`;

  return runStructuredCritique(prompt, anthropicKey);
}
