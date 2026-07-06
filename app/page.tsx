"use client";

import { useState } from "react";
import { FEEDBACK_EMAIL } from "@/app/lib/constants";
import JobScoutTab from "@/app/components/JobScoutTab";
import LinkedInReviewTab from "@/app/components/LinkedInReviewTab";
import ResumeCritiqueTab from "@/app/components/ResumeCritiqueTab";
import NewRolesTab from "@/app/components/NewRolesTab";

type Tab = "jobs" | "newroles" | "resume" | "linkedin";

export default function Home() {
  const [tab, setTab] = useState<Tab>("jobs");

  return (
    <main className="page-wrap">
      <div className="hero">
        <div className="hero-icon">CS</div>
        <h1>Role Scout</h1>
      </div>

      <div className="tab-bar">
        <button
          className={`tab-button ${tab === "jobs" ? "active" : ""}`}
          onClick={() => setTab("jobs")}
        >
          Job Scout
        </button>
        <button
          className={`tab-button ${tab === "newroles" ? "active" : ""}`}
          onClick={() => setTab("newroles")}
        >
          New Roles Today
        </button>
        <button
          className={`tab-button ${tab === "resume" ? "active" : ""}`}
          onClick={() => setTab("resume")}
        >
          Resume Critique
        </button>
        <button
          className={`tab-button ${tab === "linkedin" ? "active" : ""}`}
          onClick={() => setTab("linkedin")}
        >
          LinkedIn Profile Review
        </button>
      </div>

      {tab === "jobs" && <JobScoutTab />}
      {tab === "newroles" && <NewRolesTab />}
      {tab === "resume" && <ResumeCritiqueTab />}
      {tab === "linkedin" && <LinkedInReviewTab />}

      <p
        style={{
          textAlign: "center",
          color: "var(--text-muted)",
          fontSize: 13,
          marginTop: 48,
        }}
      >
        Found a bug or have feedback?{" "}
        <a
          href={`mailto:${FEEDBACK_EMAIL}?subject=CS Role Scout feedback`}
          style={{ color: "var(--primary-dark)" }}
        >
          Let me know
        </a>
        .
      </p>
    </main>
  );
}
