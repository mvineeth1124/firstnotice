"use client";

import type { ApplicationStatus } from "./applications-schemas";
import { DEMO_CANDIDATE_PROFILE, MOCK_JOBS } from "./mock-data";

export interface TrackedApplication {
  id: string;
  jobId: string;
  company: string;
  jobTitle: string;
  source: string;
  isDirectPost: boolean;
  candidateName: string;
  candidateEmail: string;
  candidateHeadline: string;
  candidateAvailability: string;
  candidateTimezone: string;
  matchScore: number;
  smartGateAnswer: string;
  tailoredCoverLetter: string;
  proofOfWorkUsed: string;
  status: ApplicationStatus;
  recruiterNote?: string;
  appliedAt: string;
}

export const MAX_QUEUE_SIZE = 10;
const QUEUE_KEY = "fn-apply-queue";
const APPS_KEY = "fn-applications";

export const SEEDED_APPLICATIONS: TrackedApplication[] = [
  {
    id: "app-demo-kestrel-01",
    jobId: "job-direct-kestrel-02",
    company: "Kestrel AI",
    jobTitle: "Full-Stack Engineering Intern (Paid • Remote India)",
    source: "direct",
    isDirectPost: true,
    candidateName: DEMO_CANDIDATE_PROFILE.fullName,
    candidateEmail: "aarav.sharma@example.dev",
    candidateHeadline: DEMO_CANDIDATE_PROFILE.headline,
    candidateAvailability: DEMO_CANDIDATE_PROFILE.availability,
    candidateTimezone: DEMO_CANDIDATE_PROFILE.timezone,
    matchScore: 94,
    smartGateAnswer:
      "Built an open-source webhook retry queue processing 50k events/day in TypeScript + Postgres, and cut search p95 latency from 420ms to 68ms.",
    tailoredCoverLetter:
      "Hi Kestrel AI team — sharing my live Next.js + Supabase observability builds and ready for immediate IST overlap.",
    proofOfWorkUsed: DEMO_CANDIDATE_PROFILE.proofOfWorkLinks[0]?.url ?? "",
    status: "applied",
    appliedAt: new Date(Date.now() - 42 * 60 * 1000).toISOString(),
  },
  {
    id: "app-demo-finbridge-02",
    jobId: "job-direct-blr-06",
    company: "FinBridge India",
    jobTitle: "Frontend Engineer (React / Next.js) — Hybrid Bengaluru",
    source: "direct",
    isDirectPost: true,
    candidateName: "Diya Menon",
    candidateEmail: "diya.menon@example.dev",
    candidateHeadline: "Frontend Performance Engineer • React, Next.js, GraphQL",
    candidateAvailability: "15 days",
    candidateTimezone: "Asia/Kolkata (IST)",
    matchScore: 89,
    smartGateAnswer:
      "Reduced checkout LCP from 3.4s to 1.1s on mobile 4G using Next.js streaming RSC and zero-runtime CSS.",
    tailoredCoverLetter:
      "Excited to help FinBridge India scale fast mobile-first ONDC onboarding flows.",
    proofOfWorkUsed: "https://github.com/diya-ui/upi-checkout-bench",
    status: "shortlisted",
    recruiterNote:
      "Great LCP breakdown! Let's schedule a 25-min frontend architecture chat this Thursday.",
    appliedAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
  },
];

export function readApplyQueue(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_QUEUE_SIZE) : [];
  } catch {
    return [];
  }
}

export function writeApplyQueue(jobIds: string[]): string[] {
  const unique = Array.from(new Set(jobIds)).slice(0, MAX_QUEUE_SIZE);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(unique));
  }
  return unique;
}

export function readTrackedApplications(): TrackedApplication[] {
  if (typeof window === "undefined") return SEEDED_APPLICATIONS;
  try {
    const raw = window.localStorage.getItem(APPS_KEY);
    if (!raw) {
      window.localStorage.setItem(APPS_KEY, JSON.stringify(SEEDED_APPLICATIONS));
      return SEEDED_APPLICATIONS;
    }
    const parsed = JSON.parse(raw) as TrackedApplication[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEEDED_APPLICATIONS;
  } catch {
    return SEEDED_APPLICATIONS;
  }
}

export function upsertTrackedApplications(
  incoming: Array<Omit<TrackedApplication, "id"> & { id?: string }>
): TrackedApplication[] {
  const current = readTrackedApplications();
  const next = [...current];

  for (const item of incoming) {
    const existingIdx = next.findIndex(
      (a) =>
        (item.id && a.id === item.id) ||
        (a.jobId === item.jobId && a.candidateEmail === item.candidateEmail)
    );
    const jobMeta = MOCK_JOBS.find((j) => j.id === item.jobId);
    const record: TrackedApplication = {
      ...item,
      id: item.id ?? `app-${item.jobId}-${Date.now()}`,
      company: item.company || jobMeta?.company || "Company",
      jobTitle: item.jobTitle || jobMeta?.title || "Role",
      source: item.source || jobMeta?.source || "direct",
    };

    if (existingIdx >= 0) {
      next[existingIdx] = { ...next[existingIdx], ...record };
    } else {
      next.unshift(record);
    }
  }

  if (typeof window !== "undefined") {
    window.localStorage.setItem(APPS_KEY, JSON.stringify(next));
  }
  return next;
}

export function updateTrackedApplicationStatus(
  applicationId: string,
  status: ApplicationStatus,
  recruiterNote?: string
): TrackedApplication[] {
  const current = readTrackedApplications();
  const next = current.map((app) =>
    app.id === applicationId
      ? {
          ...app,
          status,
          recruiterNote: recruiterNote !== undefined ? recruiterNote : app.recruiterNote,
        }
      : app
  );
  if (typeof window !== "undefined") {
    window.localStorage.setItem(APPS_KEY, JSON.stringify(next));
  }
  return next;
}
