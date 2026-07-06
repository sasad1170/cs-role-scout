"use client";

import { useEffect, useState } from "react";
import { RESUME_STORAGE_KEY, NEW_ROLES_WINDOW_HOURS, MAX_JOBS_TO_TAILOR } from "@/app/lib/constants";

interface Match {
  title: string;
  company: string;
  location: string;
  remote: boolean | null;
  score: number;
  rationale: string;
  url: string;
  filename: string;
}

function downloadZip(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `tailored-resumes-${new Date().toISOString().slice(0, 10)}.zip`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function NewRolesTab() {
  const [resume, setResume] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [totalRecent, setTotalRecent] = useState(0);
  const [zipBase64, setZipBase64] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(RESUME_STORAGE_KEY);
    if (saved) setResume(saved);
  }, []);

  useEffect(() => {
    if (resume) window.localStorage.setItem(RESUME_STORAGE_KEY, resume);
    else window.localStorage.removeItem(RESUME_STORAGE_KEY);
  }, [resume]);

  function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function handleRun() {
    setLoading(true);
    setError(null);
    setMatches(null);
    setZipBase64(null);
    setTotalRecent(0);
    setStatusMessage("Starting search…");

    try {
      const startRes = await fetch("/api/newroles/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume }),
      });
      const startData = await startRes.json();
      if (!startRes.ok) throw new Error(startData.error || "Could not start the search.");

      const runId = startData.runId;
      const scanStart = Date.now();
      setStatusMessage("Searching ATS platforms for roles posted in the last 24 hours… 0s elapsed");

      const maxPolls = 100; // ~5 minutes at 3s intervals
      for (let i = 0; i < maxPolls; i++) {
        await sleep(3000);
        const statusRes = await fetch("/api/newroles/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ runId, resume }),
        });
        const statusData = await statusRes.json();
        if (!statusRes.ok) throw new Error(statusData.error || "Search status check failed.");

        if (statusData.status === "done") {
          setMatches(statusData.matches);
          setTotalRecent(statusData.totalRecent || 0);
          if (statusData.zipBase64) {
            setZipBase64(statusData.zipBase64);
            downloadZip(statusData.zipBase64);
          }
          return;
        }
        if (statusData.status === "error") {
          throw new Error(statusData.error || "The search failed.");
        }
        const elapsed = Math.round((Date.now() - scanStart) / 1000);
        setStatusMessage(
          `Searching ATS platforms for roles posted in the last 24 hours… ${elapsed}s elapsed`,
        );
      }
      throw new Error("This is taking longer than expected (5+ minutes). Try again shortly.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
      setStatusMessage("");
    }
  }

  return (
    <>
      <p className="subtitle">
        Searches broadly across ATS platforms — not limited to a fixed
        company list — for Customer Success roles posted in the last{" "}
        {NEW_ROLES_WINDOW_HOURS} hours, scores them against your resume, and
        generates a tailored .docx resume for each strong match (up to{" "}
        {MAX_JOBS_TO_TAILOR}) — bundled into one ZIP, ready to send.
      </p>

      <div className="card">
        <label className="field-label" htmlFor="newroles-resume">
          Your resume
        </label>
        <textarea
          id="newroles-resume"
          className="input"
          value={resume}
          onChange={(e) => setResume(e.target.value)}
          placeholder="Paste your resume text here..."
          rows={12}
        />
        <p className="hint hint-muted">
          Shares the same resume as the other tabs. Sent only to Claude to
          score and tailor — not stored anywhere.
        </p>

        <button
          className="btn-primary"
          onClick={handleRun}
          disabled={loading || resume.trim().length < 50}
        >
          {loading && <span className="spinner" />}
          {loading ? statusMessage || "Working…" : "Find today's new roles"}
        </button>
      </div>

      {error && <div className="banner banner-error">{error}</div>}

      {matches && (
        <div className="results-section">
          <h2 className="results-heading">
            {matches.length === 0
              ? totalRecent === 0
                ? `No new Customer Success postings in the last ${NEW_ROLES_WINDOW_HOURS} hours — check back later.`
                : `Found ${totalRecent} new posting${totalRecent === 1 ? "" : "s"}, but none were a strong fit.`
              : `${matches.length} tailored resume${matches.length === 1 ? "" : "s"} generated`}
          </h2>

          {matches.length > 0 && (
            <>
              <p className="hint hint-muted" style={{ marginBottom: 16 }}>
                Your download should have started automatically.{" "}
                {zipBase64 && (
                  <button
                    onClick={() => downloadZip(zipBase64)}
                    style={{
                      background: "none",
                      border: "none",
                      color: "var(--primary-dark)",
                      cursor: "pointer",
                      fontWeight: 600,
                      padding: 0,
                      font: "inherit",
                    }}
                  >
                    Download again
                  </button>
                )}
              </p>

              <div className="job-list">
                {matches.map((m, i) => (
                  <div className="job-card" key={i}>
                    <div className="job-header">
                      <a
                        href={m.url}
                        target="_blank"
                        rel="noreferrer"
                        className="job-title"
                      >
                        {m.title}
                      </a>
                      <span
                        className={`score-badge ${m.score >= 8 ? "score-high" : "score-mid"}`}
                      >
                        {m.score}/10
                      </span>
                    </div>
                    <div className="job-meta">
                      {m.company} · {m.location}
                      {m.remote ? " · Remote" : ""}
                    </div>
                    <p className="job-rationale">{m.rationale}</p>
                    <p className="job-meta" style={{ marginTop: 6 }}>
                      {m.filename}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
