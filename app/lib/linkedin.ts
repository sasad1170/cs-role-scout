import { Critique, runStructuredCritique } from "@/app/lib/critique";

export async function reviewLinkedInProfile(
  profileText: string,
  anthropicKey: string,
): Promise<Critique> {
  const prompt = `You are a career coach specializing in Customer Success and adjacent roles (Account Management, Client Success, Renewals/Expansion, CS Operations, Customer Experience). Review the LinkedIn profile text below and give direct, specific, actionable feedback on how well it's positioned for those roles.

Focus on: whether the headline and About section clearly signal CS expertise and seniority, whether experience bullets show quantified outcomes (retention, expansion, NRR/GRR, CSAT, etc.) rather than just responsibilities, whether relevant tools/certifications are visible, and overall clarity for a recruiter skimming in 10 seconds.

Give 3-5 items each for strengths, gaps, and suggestions. Suggestions should be concrete and specific enough to act on immediately (e.g. a rewritten headline, not just "improve your headline").

LINKEDIN PROFILE TEXT:
${profileText}`;

  return runStructuredCritique(prompt, anthropicKey);
}
