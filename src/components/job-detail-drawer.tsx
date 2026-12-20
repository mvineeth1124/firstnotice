"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Linkedin,
  Loader2,
  Mail,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import type {
  AiApiResponse,
  InterviewPrepResult,
  JobClassification,
  OutreachGeneration,
  ResumeMatchResult,
} from "@/lib/ai/schemas";
import type { CandidateProfile, JobListing } from "@/lib/types/job";
import { upsertTrackedApplications } from "@/lib/applications-store";
import { formatCompensation, formatRelativePosted } from "@/lib/utils";
import { getWfhBadge, getWorkPayModelLabel } from "./job-card";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-500" />
          Copied
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          {label}
        </>
      )}
    </Button>
  );
}

export function JobDetailDrawer({
  job,
  profile,
  onClose,
  onApplySaved,
}: {
  job: JobListing | null;
  profile: CandidateProfile;
  onClose: () => void;
  onApplySaved?: (jobId: string, score: number, smartGateAnswer?: string) => void;
}) {
  const [matchResult, setMatchResult] = React.useState<AiApiResponse<ResumeMatchResult> | null>(null);
  const [classification, setClassification] = React.useState<AiApiResponse<JobClassification> | null>(null);
  const [outreach, setOutreach] = React.useState<AiApiResponse<OutreachGeneration> | null>(null);
  const [interviewPrep, setInterviewPrep] = React.useState<AiApiResponse<InterviewPrepResult> | null>(null);

  const [loadingMatch, setLoadingMatch] = React.useState(false);
  const [loadingClassify, setLoadingClassify] = React.useState(false);
  const [loadingOutreach, setLoadingOutreach] = React.useState(false);
  const [loadingPrep, setLoadingPrep] = React.useState(false);

  const [smartGateText, setSmartGateText] = React.useState("");
  const [smartGateLink, setSmartGateLink] = React.useState(
    profile.proofOfWorkLinks[0]?.url ?? ""
  );
  const [submittedSmartGate, setSubmittedSmartGate] = React.useState(false);

  React.useEffect(() => {
    if (!job) return;
    setMatchResult(null);
    setClassification(null);
    setOutreach(null);
    setInterviewPrep(null);
    setSmartGateText("");
    setSubmittedSmartGate(false);

    let cancelled = false;
    const runMatch = async () => {
      setLoadingMatch(true);
      try {
        const res = await fetch("/api/ai/match-resume", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            job_id: job.id,
            job_title: job.title,
            job_description: job.description,
            required_skills: job.skillsRequired,
            resume_text: profile.resumeSummaryText,
            candidate_skills: profile.skills,
          }),
        });
        if (res.ok && !cancelled) {
          const json = (await res.json()) as AiApiResponse<ResumeMatchResult>;
          setMatchResult(json);
        }
      } finally {
        if (!cancelled) setLoadingMatch(false);
      }
    };
    runMatch();

    return () => {
      cancelled = true;
    };
  }, [job, profile]);

  if (!job) return null;

  const wfh = getWfhBadge(job);
  const posted = formatRelativePosted(job.postedAt);
  const compText = formatCompensation(
    job.salaryMin,
    job.salaryMax,
    job.salaryCurrency,
    job.salaryPeriod
  );

  const linkedinSearchUrl = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
    `"hiring" OR "recruiter" ${job.company} ${job.title.split("(")[0].trim()}`
  )}`;
  const xSearchUrl = `https://x.com/search?q=${encodeURIComponent(
    `("hiring" OR "recruiter") "${job.company}"`
  )}&f=live`;

  const handleClassifyAudit = async () => {
    setLoadingClassify(true);
    try {
      const res = await fetch("/api/ai/classify-job", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: job.id,
          title: job.title,
          company: job.company,
          location_raw: job.locationRaw,
          description: job.description,
        }),
      });
      if (res.ok) {
        setClassification((await res.json()) as AiApiResponse<JobClassification>);
      }
    } finally {
      setLoadingClassify(false);
    }
  };

  const handleGenerateOutreach = async () => {
    setLoadingOutreach(true);
    try {
      const res = await fetch("/api/ai/generate-outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: job.id,
          company: job.company,
          job_title: job.title,
          job_description: job.description,
          smart_gate_prompt: job.smartGatePrompt,
          candidate_name: profile.fullName,
          candidate_headline: profile.headline,
          candidate_skills: profile.skills,
          proof_of_work_links: profile.proofOfWorkLinks,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as AiApiResponse<OutreachGeneration>;
        setOutreach(data);
        if (!smartGateText) {
          setSmartGateText(data.data.smart_gate_answer);
        }
      }
    } finally {
      setLoadingOutreach(false);
    }
  };

  const handleInterviewPrep = async () => {
    setLoadingPrep(true);
    try {
      const res = await fetch("/api/ai/interview-prep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: job.id,
          company: job.company,
          job_title: job.title,
          job_description: job.description,
        }),
      });
      if (res.ok) {
        setInterviewPrep((await res.json()) as AiApiResponse<InterviewPrepResult>);
      }
    } finally {
      setLoadingPrep(false);
    }
  };

  const handleSmartGateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (smartGateText.trim().length < 15 || !smartGateLink.trim()) return;
    const score = matchResult?.data.match_score ?? job.initialMatchScore ?? 80;
    upsertTrackedApplications([
      {
        jobId: job.id,
        company: job.company,
        jobTitle: job.title,
        source: job.source,
        isDirectPost: job.isDirectPost,
        candidateName: profile.fullName,
        candidateEmail: "aarav.sharma@example.dev",
        candidateHeadline: profile.headline,
        candidateAvailability: profile.availability,
        candidateTimezone: profile.timezone,
        matchScore: score,
        smartGateAnswer: smartGateText.trim(),
        tailoredCoverLetter: outreach?.data.cover_letter ?? "",
        proofOfWorkUsed: smartGateLink.trim(),
        status: "applied",
        appliedAt: new Date().toISOString(),
      },
    ]);
    setSubmittedSmartGate(true);
    onApplySaved?.(job.id, score, smartGateText);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="relative flex h-full w-full max-w-2xl flex-col overflow-y-auto border-l border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        {/* Sticky Drawer Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-200 bg-white/95 px-4 py-3.5 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/95 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              {job.company} • {job.source}
            </p>
            <h2 className="truncate text-base font-semibold text-zinc-950 dark:text-white sm:text-lg">
              {job.title}
            </h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close job panel">
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="space-y-6 p-4 sm:p-6">
          {/* Badges & Key Stats */}
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <Badge variant={wfh.variant}>{wfh.label}</Badge>
              {job.isInternship && (
                <Badge variant={job.isPaidInternship === false ? "rose" : "amber"}>
                  {job.isPaidInternship === false ? "Unpaid Internship" : "Paid Internship"}
                </Badge>
              )}
              <Badge variant="outline">{posted.label}</Badge>
              <Badge variant="outline">{job.timezoneOverlap}</Badge>
              <Badge variant="outline">{compText}</Badge>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Pay &amp; Auth Model:{" "}
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                {getWorkPayModelLabel(job.visaEorTag)}
              </span>{" "}
              • Location label: <span className="font-medium">{job.locationRaw}</span>
            </p>
          </div>

          {/* Job Description */}
          <section className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Role Overview</h3>
              <Button
                variant="outline"
                size="sm"
                onClick={handleClassifyAudit}
                disabled={loadingClassify}
              >
                {loadingClassify ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                )}
                Verify Eligibility AI
              </Button>
            </div>
            <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              {job.description}
            </p>

            {classification && (
              <div className="mt-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    AI Classification Audit ({classification.meta.source})
                  </span>
                  <Badge
                    variant={
                      classification.data.scam_or_ghost_risk === "low"
                        ? "emerald"
                        : classification.data.scam_or_ghost_risk === "medium"
                          ? "amber"
                          : "rose"
                    }
                  >
                    Ghost/Scam Risk: {classification.data.scam_or_ghost_risk}
                  </Badge>
                </div>
                <p className="mt-1.5 text-zinc-600 dark:text-zinc-400">
                  Eligibility: <code>{classification.data.wfh_eligibility}</code> • EOR/Visa:{" "}
                  <code>{classification.data.visa_or_eor_status}</code> • Overlap:{" "}
                  {classification.data.timezone_overlap}
                </p>
                {classification.data.risk_reason && (
                  <p className="mt-1 flex items-center gap-1 text-amber-600 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    {classification.data.risk_reason}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* AI Resume Match & Gap Analysis */}
          <section className="rounded-2xl border border-indigo-500/25 bg-indigo-500/5 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-500" />
                <h3 className="text-sm font-semibold">AI Match Score &amp; Skill Gap</h3>
              </div>
              {matchResult && (
                <span className="rounded-full bg-indigo-600 px-3 py-0.5 text-xs font-bold text-white">
                  {matchResult.data.match_score}% Match
                </span>
              )}
            </div>

            {loadingMatch ? (
              <div className="mt-3 flex items-center gap-2 text-xs text-zinc-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                Scoring your Proof-of-Work resume against this JD...
              </div>
            ) : matchResult ? (
              <div className="mt-3 space-y-3 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {matchResult.data.matched_skills.map((s) => (
                    <Badge key={s} variant="emerald">
                      <CheckCircle2 className="h-3 w-3" />
                      {s}
                    </Badge>
                  ))}
                  {matchResult.data.missing_skills.map((s) => (
                    <Badge key={s} variant="amber">
                      Missing: {s}
                    </Badge>
                  ))}
                </div>
                <div className="space-y-1.5 rounded-xl bg-white/80 p-3 dark:bg-zinc-900/80">
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Quick Fix Bullet Rewrites:
                  </p>
                  <ul className="list-disc space-y-1 pl-4 text-zinc-700 dark:text-zinc-300">
                    {matchResult.data.bullet_rewrite_suggestions.map((tip, idx) => (
                      <li key={idx}>{tip}</li>
                    ))}
                  </ul>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Engine: {matchResult.meta.provider} ({matchResult.meta.source})
                </p>
              </div>
            ) : null}
          </section>

          {/* Smart Recruiter Connect Panel (No Spam Bots) */}
          <section className="rounded-2xl border border-zinc-200/80 p-4 dark:border-zinc-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">Smart Recruiter Connect (Human-in-the-Loop)</h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Find the {job.hiringManagerHint ?? "Hiring Manager"} manually &amp; send 1 high-signal note.
                </p>
              </div>
              <Button
                size="sm"
                onClick={handleGenerateOutreach}
                disabled={loadingOutreach}
              >
                {loadingOutreach ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <MessageSquareText className="h-3.5 w-3.5" />
                )}
                Draft Tailored Outreach
              </Button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <a href={linkedinSearchUrl} target="_blank" rel="noreferrer">
                <Button variant="outline" size="sm" type="button">
                  <Linkedin className="h-3.5 w-3.5 text-sky-500" />
                  Locate Recruiter on LinkedIn
                  <ExternalLink className="h-3 w-3" />
                </Button>
              </a>
              <a href={xSearchUrl} target="_blank" rel="noreferrer">
                <Button variant="outline" size="sm" type="button">
                  Search Hiring Posts on X
                  <ExternalLink className="h-3 w-3" />
                </Button>
              </a>
            </div>

            {outreach && (
              <div className="mt-4 space-y-3">
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-semibold">
                      LinkedIn DM ({outreach.data.linkedin_dm.length}/300 chars)
                    </span>
                    <CopyButton text={outreach.data.linkedin_dm} />
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                    {outreach.data.linkedin_dm}
                  </p>
                </div>

                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      <Mail className="h-3.5 w-3.5 text-indigo-500" />
                      Cold Email Draft
                    </span>
                    <CopyButton
                      text={`Subject: ${outreach.data.cold_email.subject}\n\n${outreach.data.cold_email.body}`}
                    />
                  </div>
                  <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    Subject: {outreach.data.cold_email.subject}
                  </p>
                  <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                    {outreach.data.cold_email.body}
                  </pre>
                </div>
              </div>
            )}
          </section>

          {/* AI Per-Job Interview Prep (Cached once per job_id) */}
          <section className="rounded-2xl border border-zinc-200/80 p-4 dark:border-zinc-800">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">Per-Job AI Interview Prep</h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Top 5 likely screening questions cached per job.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleInterviewPrep}
                disabled={loadingPrep}
              >
                {loadingPrep ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                Load 5 Questions
              </Button>
            </div>

            {interviewPrep && (
              <div className="mt-3 space-y-2.5">
                {interviewPrep.data.questions.map((q, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {idx + 1}. {q.question}
                      </span>
                    </div>
                    <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                      <span className="font-medium text-indigo-600 dark:text-indigo-400">
                        Hint:
                      </span>{" "}
                      {q.answer_hint}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Apply / Anti-Spam Smart Gate */}
          <section className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
            {job.isDirectPost ? (
              <form onSubmit={handleSmartGateSubmit} className="space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-indigo-500" />
                  <h3 className="text-sm font-semibold">
                    Anti-Spam Smart Gate (Direct Company Post)
                  </h3>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  {job.smartGatePrompt}
                </p>
                <textarea
                  value={smartGateText}
                  onChange={(e) => setSmartGateText(e.target.value)}
                  rows={3}
                  required
                  placeholder="Write 1–2 crisp sentences explaining why you fit (or click 'Draft Tailored Outreach' above)..."
                  className="w-full rounded-xl border border-zinc-300 bg-white p-3 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950"
                />
                <input
                  type="url"
                  value={smartGateLink}
                  onChange={(e) => setSmartGateLink(e.target.value)}
                  required
                  placeholder="Proof-of-work URL (GitHub, live demo, Figma, case study)"
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950"
                />
                {submittedSmartGate ? (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    Submitted via Smart Gate &amp; logged to your Application Tracker!
                  </div>
                ) : (
                  <Button type="submit" className="w-full">
                    Submit Proof-of-Work Application
                  </Button>
                )}
              </form>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold">Apply Directly on Official ATS</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Human-in-the-loop: opens the verified {job.source} application page.
                  </p>
                </div>
                <a href={job.applyUrl} target="_blank" rel="noreferrer">
                  <Button className="w-full sm:w-auto">
                    Apply on {job.company}
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </a>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
