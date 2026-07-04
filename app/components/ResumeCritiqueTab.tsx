"use client";

import { useEffect, useState } from "react";
import { RESUME_STORAGE_KEY } from "@/app/lib/constants";
import CritiqueResults from "@/app/components/CritiqueResults";

interface ResumeReview {
  overallImpression: string;
  strengths: string[];
  gaps: string[];
  suggestions: string[];
}

export default function ResumeCritiqueTab() {
  const [resume, setResume] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<ResumeReview | null>(null);

  // Shares the same storage key as the Job Scout tab — paste your resume
  // once and it's available here too.
  useEffect(() => {
    const saved = window.localStorage.getItem(RESUME_STORAGE_KEY);
    if (saved) setResume(saved);
  }, []);

  useEffect(() => {
    if (resume) window.localStorage.setItem(RESUME_STORAGE_KEY, resume);
    else window.localStorage.removeItem(RESUME_STORAGE_KEY);
  }, [resume]);

  async function handleCritique() {
    setLoading(true);
    setError(null);
    setReview(null);
    try {
      const res = await fetch("/api/resume/critique", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not critique the resume.");
      setReview(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <p className="subtitle">
        Get direct, specific feedback on your resume — bullet strength,
        quantified impact, ATS-friendliness, and what&apos;s missing for
        Customer Success and adjacent roles.
      </p>

      <div className="card">
        <label className="field-label" htmlFor="resume-critique">
          Your resume
        </label>
        <textarea
          id="resume-critique"
          className="input"
          value={resume}
          onChange={(e) => setResume(e.target.value)}
          placeholder="Paste your resume text here..."
          rows={14}
        />
        <p className="hint hint-muted">
          Shares the same resume as the Job Scout tab — paste it once and
          it&apos;s here too. Sent only to Claude to generate feedback; not
          stored anywhere.
        </p>

        <button
          className="btn-primary"
          onClick={handleCritique}
          disabled={loading || resume.trim().length < 50}
        >
          {loading && <span className="spinner" />}
          {loading ? "Critiquing…" : "Critique my resume"}
        </button>
      </div>

      {error && <div className="banner banner-error">{error}</div>}

      {review && <CritiqueResults critique={review} />}
    </>
  );
}
