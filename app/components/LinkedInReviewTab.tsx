"use client";

import { useEffect, useState } from "react";
import CritiqueResults from "@/app/components/CritiqueResults";

interface ProfileReview {
  overallImpression: string;
  strengths: string[];
  gaps: string[];
  suggestions: string[];
}

const PROFILE_STORAGE_KEY = "cs-role-scout-linkedin-profile";

export default function LinkedInReviewTab() {
  const [profile, setProfile] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<ProfileReview | null>(null);

  // Remember the pasted profile across visits, same as the resume field.
  useEffect(() => {
    const saved = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (saved) setProfile(saved);
  }, []);

  useEffect(() => {
    if (profile) window.localStorage.setItem(PROFILE_STORAGE_KEY, profile);
    else window.localStorage.removeItem(PROFILE_STORAGE_KEY);
  }, [profile]);

  async function handleReview() {
    setLoading(true);
    setError(null);
    setReview(null);
    try {
      const res = await fetch("/api/linkedin/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not review the profile.");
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
        Paste your LinkedIn profile text — headline, About section, and a
        few experience bullets — and get direct feedback on how well it&apos;s
        positioned for Customer Success and adjacent roles.
      </p>

      <div className="card">
        <label className="field-label" htmlFor="profile">
          Your LinkedIn profile text
        </label>
        <textarea
          id="profile"
          className="input"
          value={profile}
          onChange={(e) => setProfile(e.target.value)}
          placeholder="Paste your headline, About section, and experience bullets here..."
          rows={14}
        />
        <p className="hint hint-muted">
          Copy this straight from your LinkedIn profile page. It&apos;s sent
          only to Claude to generate feedback — it isn&apos;t stored
          anywhere.
        </p>

        <button
          className="btn-primary"
          onClick={handleReview}
          disabled={loading || profile.trim().length < 50}
        >
          {loading && <span className="spinner" />}
          {loading ? "Reviewing…" : "Review my profile"}
        </button>
      </div>

      {error && <div className="banner banner-error">{error}</div>}

      {review && <CritiqueResults critique={review} />}
    </>
  );
}
