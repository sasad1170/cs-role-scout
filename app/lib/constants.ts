export const DEFAULT_COMPANIES = [
  "Gainsight",
  "Pendo",
  "Intercom",
  "Planhat",
  "ChurnZero",
  "Asana",
  "Notion",
  "Airtable",
  "monday.com",
  "Webflow",
  "Figma",
  "Calendly",
];

export const SEARCH_TERMS = ["Customer Success", "Client Success", "CSM"];

export const LOCATION_FILTERS = ["Remote", "United States"];

export const MAX_COMPANIES = 20;
export const MAX_ITEMS_PER_COMPANY = 15;
export const MAX_JOBS_TO_SCORE = 60;
export const SCORE_THRESHOLD = 6;
export const DAILY_SCAN_LIMIT = 30;
export const DAILY_LINKEDIN_REVIEW_LIMIT = 50;
export const DAILY_RESUME_CRITIQUE_LIMIT = 50;
export const MAX_PROFILE_LENGTH = 12000;
export const FEEDBACK_EMAIL = "sasad0910@gmail.com";
export const RESUME_STORAGE_KEY = "cs-role-scout-resume";

export const NEW_ROLES_WINDOW_HOURS = 24;
export const MAX_JOBS_TO_TAILOR = 6;
export const DAILY_NEW_ROLES_LIMIT = 15;

// AI Deep Job Search (jobo.world) — broad multi-ATS keyword search, not tied
// to a curated company list. Its own relevance scoring is a loose pre-filter;
// our own scoreJobs() pass is still the real fit gate against the resume.
export const JOBO_SEARCH_QUERY =
  "Customer Success roles specifically: Customer Success Manager, Client Success Manager, Customer Success Operations, Renewals/Expansion Manager, at B2B SaaS or technology companies. Mid-to-senior level individual contributor or manager roles. Exclude generic Account Manager, sales, business development, and entry-level roles. Remote or US-based.";
export const JOBO_TARGET_MATCHES = 15;
