import { Document, Packer, Paragraph, TextRun, HeadingLevel } from "docx";
import { TailoredResume } from "@/app/lib/tailor";

export async function buildResumeDocx(resume: TailoredResume): Promise<Buffer> {
  const children: Paragraph[] = [];

  // Only add a name heading if one was actually found in the original
  // resume — a placeholder "Resume" title looks auto-generated and
  // undercuts the "ready to send" goal.
  if (resume.candidateName) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.TITLE,
        children: [new TextRun({ text: resume.candidateName })],
      }),
    );
  }

  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      children: [new TextRun({ text: "Professional Summary" })],
    }),
  );
  children.push(new Paragraph({ children: [new TextRun({ text: resume.summary })] }));

  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      children: [new TextRun({ text: "Experience" })],
    }),
  );
  for (const exp of resume.experience) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: `${exp.title} — ${exp.company}`, bold: true })],
      }),
    );
    children.push(
      new Paragraph({
        children: [new TextRun({ text: exp.dates, italics: true })],
      }),
    );
    for (const bullet of exp.bullets) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          children: [new TextRun({ text: bullet })],
        }),
      );
    }
  }

  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      children: [new TextRun({ text: "Skills" })],
    }),
  );
  children.push(new Paragraph({ children: [new TextRun({ text: resume.skills.join(" · ") })] }));

  const doc = new Document({
    sections: [{ children }],
  });

  return Packer.toBuffer(doc);
}

export function safeFilename(name: string): string {
  return name.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "resume";
}
