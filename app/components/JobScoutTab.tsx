"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_COMPANIES,
  MAX_COMPANIES,
  MAX_JOBS_TO_SCORE,
  RESUME_STORAGE_KEY,
} from "@/app/lib/constants";

interface ScoredJob {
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
}

function downloadCsv(results: ScoredJob[]) {
  const header = [
    "Score",
    "Title",
    "Company",
    "Location",
    "Remote",
    "Salary",
    "Posted",
    "Rationale",
    "URL",
  ];
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = results.map((r) =>
    [
      String(r.score),
      r.title,
      r.company,
      r.location,
      r.remote ? "Yes" : "",
      r.salary || "",
      r.postedAt ? new Date(r.postedAt).toLocaleDateString() : "",
      r.rationale,
      r.url,
    ]
      .map(escape)
      .join(","),
  );
  const csv = [header.map(escape).join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `cs-role-scout-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function JobScoutTab() {
  const [resume, setResume] = useState("");
  const [companies, setCompanies] = useState(DEFAULT_COMPANIES.join(", "));
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ScoredJob[] | null>(null);
  const [jobsTruncated, setJobsTruncated] = useState(false);
  const [totalMatched, setTotalMatched] = useState(0);

  // Remember the resume across visits so it doesn't need to be re-pasted.
  useEffect(() => {
    const saved = window.localStorage.getItem(RESUME_STORAGE_KEY);
    if (saved) setResume(saved);
  }, []);

  useEffect(() => {
    if (resume) window.localStorage.setItem(RESUME_STORAGE_KEY, resume);
    else window.localStorage.removeItem(RESUME_STORAGE_KEY);
  }, [resume]);

  const companiesList = companies
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);
  const companiesTruncated = companiesList.length > MAX_COMPANIES;

  function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function handleScan() {
    setLoading(true);
    setError(null);
    setResults(null);
    setJobsTruncated(false);
    setTotalMatched(0);
    setStatusMessage("Starting scan…");

    try {
      const startRes = await fetch("/api/scan/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume,
          companies: companiesList.slice(0, MAX_COMPANIES),
        }),
      });
      const startData = await startRes.json();
      if (!startRes.ok) throw new Error(startData.error || "Could not start the scan.");

      const runId = startData.runId;
      const scanStart = Date.now();
      setStatusMessage("Scanning company job boards… 0s elapsed");

      // Poll for completion. Each poll is a fast, short-lived request, so a
      // large company list just means more polls — never a single long
      // request that can hit a serverless function timeout. Job-board scrape
      // times vary a lot (target ATS response times, not our code), so this
      // budget is generous — 5 minutes — rather than tuned to the typical case.
      const maxPolls = 100; // ~5 minutes at 3s intervals
      for (let i = 0; i < maxPolls; i++) {
        await sleep(3000);
        const statusRes = await fetch("/api/scan/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ runId, resume }),
        });
        const statusData = await statusRes.json();
        if (!statusRes.ok) throw new Error(statusData.error || "Scan status check failed.");

        if (statusData.status === "done") {
          setResults(statusData.results);
          setJobsTruncated(!!statusData.jobsTruncated);
          setTotalMatched(statusData.totalMatched || 0);
          return;
        }
        if (statusData.status === "error") {
          throw new Error(statusData.error || "The scan failed.");
        }
        const elapsed = Math.round((Date.now() - scanStart) / 1000);
        setStatusMessage(`Scanning company job boards… ${elapsed}s elapsed`);
      }
      throw new Error("The scan is taking longer than expected (5+ minutes). Try fewer companies.");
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
        Paste your resume, pick companies to scan, and see today&apos;s open
        Customer Success roles ranked by how well they fit your background.
      </p>

      <div className="card">
        <label className="field-label" htmlFor="resume">
          Your resume
        </label>
        <textarea
          id="resume"
          className="input"
          value={resume}
          onChange={(e) => setResume(e.target.value)}
          placeholder="Paste your resume text here..."
          rows={12}
        />
        <p className="hint hint-muted">
          Your resume is sent only to Claude to score each posting — it
          isn&apos;t stored anywhere.
        </p>

        <label className="field-label" htmlFor="companies">
          Companies to scan (comma-separated)
        </label>
        <textarea
          id="companies"
          className="input"
          value={companies}
          onChange={(e) => setCompanies(e.target.value)}
          rows={2}
          placeholder="Gainsight, Pendo, https://yourcompany.wd12.myworkdayjobs.com/External_Career_Site"
        />
        <p className="hint hint-muted">
          Add a company by name to auto-detect it on Greenhouse, Lever,
          Ashby, or SmartRecruiters. For Workday-based employers, paste
          their full careers URL instead — Workday can&apos;t be
          auto-detected by name.
        </p>
        {companiesTruncated && (
          <p className="hint hint-warning">
            You&apos;ve listed {companiesList.length} companies — only the
            first {MAX_COMPANIES} will be scanned:{" "}
            {companiesList.slice(0, MAX_COMPANIES).join(", ")}
          </p>
        )}

        <button
          className="btn-primary"
          onClick={handleScan}
          disabled={loading || resume.trim().length < 50}
        >
          {loading && <span className="spinner" />}
          {loading ? statusMessage || "Scanning…" : "Scan for matches"}
        </button>
      </div>

      {error && <div className="banner banner-error">{error}</div>}

      {results && (
        <div className="results-section">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <h2 className="results-heading">
              {results.length === 0
                ? "No strong matches today — try again tomorrow or widen the company list."
                : `${results.length} matching role${results.length === 1 ? "" : "s"}, best fit first`}
            </h2>
            {results.length > 0 && (
              <button
                onClick={() => downloadCsv(results)}
                style={{
                  background: "none",
                  border: "1px solid var(--border)",
                  borderRadius: 7,
                  padding: "6px 12px",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "var(--primary-dark)",
                  cursor: "pointer",
                }}
              >
                Export to CSV
              </button>
            )}
          </div>
          {jobsTruncated && (
            <p className="hint hint-warning" style={{ marginBottom: 4 }}>
              Found {totalMatched} postings across these companies — only the
              first {MAX_JOBS_TO_SCORE} were scored. Narrow your company list
              for full coverage.
            </p>
          )}

          <div className="job-list">
            {results.map((r, i) => (
              <div className="job-card" key={i}>
                <div className="job-header">
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                    className="job-title"
                  >
                    {r.title}
                  </a>
                  <span
                    className={`score-badge ${r.score >= 8 ? "score-high" : "score-mid"}`}
                  >
                    {r.score}/10
                  </span>
                </div>
                <div className="job-meta">
                  {r.company} · {r.location}
                  {r.remote ? " · Remote" : ""}
                  {r.salary ? ` · ${r.salary}` : ""}
                  {r.hasEquity ? " · Equity" : ""}
                </div>
                <p className="job-rationale">{r.rationale}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
