interface Critique {
  overallImpression: string;
  strengths: string[];
  gaps: string[];
  suggestions: string[];
}

export default function CritiqueResults({ critique }: { critique: Critique }) {
  return (
    <div className="results-section">
      <h2 className="results-heading">Overall impression</h2>
      <p className="job-rationale" style={{ marginTop: 8, marginBottom: 24 }}>
        {critique.overallImpression}
      </p>

      <ReviewList title="Strengths" items={critique.strengths} tone="high" />
      <ReviewList title="Gaps" items={critique.gaps} tone="mid" />
      <ReviewList title="Suggestions" items={critique.suggestions} tone="mid" />
    </div>
  );
}

function ReviewList({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "high" | "mid";
}) {
  if (!items || items.length === 0) return null;
  return (
    <div style={{ marginBottom: 24 }}>
      <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>{title}</h3>
      <div className="job-list">
        {items.map((item, i) => (
          <div className="job-card review-item" key={i}>
            <span className={`score-badge score-${tone}`}>
              {title === "Strengths" ? "✓" : "→"}
            </span>
            <p className="job-rationale">{item}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
