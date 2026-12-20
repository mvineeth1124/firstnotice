"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Layers,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { AiApiResponse, OutreachGeneration } from "@/lib/ai/schemas";
import {
  readApplyQueue,
  readTrackedApplications,
  upsertTrackedApplications,
  writeApplyQueue,
} from "@/lib/applications-store";
import { DEMO_CANDIDATE_PROFILE, MOCK_JOBS } from "@/lib/mock-data";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { CandidateProfile, JobListing } from "@/lib/types/job";
import { cn } from "@/lib/utils";

interface QueueDraftState {
  loading: boolean;
  matchScore: number;
  smartGateAnswer: string;
  coverLetter: string;
  proofUrl: string;
  providerMeta?: string;
  applied: boolean;
}

export default function ApplyQueuePage() {
  const [profile, setProfile] = React.useState<CandidateProfile>(DEMO_CANDIDATE_PROFILE);
  const [profileSource, setProfileSource] = React.useState<"demo" | "supabase">("demo");
  const [queuedJobs, setQueuedJobs] = React.useState<JobListing[]>([]);
  const [drafts, setDrafts] = React.useState<Record<string, QueueDraftState>>({});
  const [submittingDirect, setSubmittingDirect] = React.useState(false);
  const [batchMessage, setBatchMessage] = React.useState<string | null>(null);

  // Load candidate profile (Supabase if signed in, fallback to DEMO_CANDIDATE_PROFILE)
  React.useEffect(() => {
    let active = true;
    const loadProfileAndQueue = async () => {
      let resolvedProfile = DEMO_CANDIDATE_PROFILE;
      const supabase = createSupabaseBrowserClient();

      if (supabase) {
        try {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (user) {
            const { data } = await supabase
              .from("profiles")
              .select(
                "id, full_name, headline, extracted_skills, availability, timezone, preferred_overlaps, work_authorization, proof_of_work_links, intro_video_url, resume_parsed_json"
              )
              .eq("id", user.id)
              .maybeSingle();

            if (data && active) {
              const links = Array.isArray(data.proof_of_work_links)
                ? data.proof_of_work_links
                : DEMO_CANDIDATE_PROFILE.proofOfWorkLinks;
              resolvedProfile = {
                ...DEMO_CANDIDATE_PROFILE,
                id: data.id,
                fullName: data.full_name || user.email || DEMO_CANDIDATE_PROFILE.fullName,
                headline: data.headline || DEMO_CANDIDATE_PROFILE.headline,
                skills:
                  Array.isArray(data.extracted_skills) && data.extracted_skills.length > 0
                    ? data.extracted_skills
                    : DEMO_CANDIDATE_PROFILE.skills,
                availability: data.availability || DEMO_CANDIDATE_PROFILE.availability,
                timezone: data.timezone || DEMO_CANDIDATE_PROFILE.timezone,
                preferredOverlaps:
                  Array.isArray(data.preferred_overlaps) && data.preferred_overlaps.length > 0
                    ? data.preferred_overlaps
                    : DEMO_CANDIDATE_PROFILE.preferredOverlaps,
                workAuthorization:
                  data.work_authorization || DEMO_CANDIDATE_PROFILE.workAuthorization,
                proofOfWorkLinks: links,
                introVideoUrl: data.intro_video_url || DEMO_CANDIDATE_PROFILE.introVideoUrl,
              };
              setProfileSource("supabase");
            }
          }
        } catch {
          // keep demo profile fallback
        }
      }

      if (!active) return;
      setProfile(resolvedProfile);

      const ids = readApplyQueue();
      const jobs = MOCK_JOBS.filter((j) => ids.includes(j.id));
      setQueuedJobs(jobs);

      const existingApps = readTrackedApplications();
      const initialDrafts: Record<string, QueueDraftState> = {};
      for (const job of jobs) {
        const alreadyApplied = existingApps.some(
          (a) => a.jobId === job.id && a.status !== "saved"
        );
        initialDrafts[job.id] = {
          loading: true,
          matchScore: job.initialMatchScore ?? 80,
          smartGateAnswer: "",
          coverLetter: "",
          proofUrl: resolvedProfile.proofOfWorkLinks[0]?.url ?? "",
          applied: alreadyApplied,
        };
      }
      setDrafts(initialDrafts);

      // Generate tailored Match Score, Smart Gate answer, and Cover Letter per queued job
      await Promise.all(
        jobs.map(async (job) => {
          try {
            const res = await fetch("/api/ai/generate-outreach", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                job_id: job.id,
                company: job.company,
                job_title: job.title,
                job_description: job.description,
                required_skills: job.skillsRequired,
                smart_gate_prompt: job.smartGatePrompt,
                candidate_name: resolvedProfile.fullName,
                candidate_headline: resolvedProfile.headline,
                candidate_skills: resolvedProfile.skills,
                resume_text: resolvedProfile.resumeSummaryText,
                proof_of_work_links: resolvedProfile.proofOfWorkLinks,
              }),
            });

            if (!res.ok || !active) {
              setDrafts((prev) => ({
                ...prev,
                [job.id]: { ...prev[job.id], loading: false },
              }));
              return;
            }

            const payload = (await res.json()) as AiApiResponse<OutreachGeneration>;
            if (!active) return;

            setDrafts((prev) => ({
              ...prev,
              [job.id]: {
                ...prev[job.id],
                loading: false,
                matchScore: payload.data.match_score,
                smartGateAnswer: payload.data.smart_gate_answer,
                coverLetter: payload.data.cover_letter,
                providerMeta: `${payload.meta.provider} (${payload.meta.source})`,
              },
            }));
          } catch {
            if (!active) return;
            setDrafts((prev) => ({
              ...prev,
              [job.id]: { ...prev[job.id], loading: false },
            }));
          }
        })
      );
    };

    loadProfileAndQueue();
    return () => {
      active = false;
    };
  }, []);

  const updateDraft = (jobId: string, patch: Partial<QueueDraftState>) => {
    setDrafts((prev) => ({
      ...prev,
      [jobId]: { ...prev[jobId], ...patch },
    }));
  };

  const removeFromQueue = (jobId: string) => {
    const nextIds = writeApplyQueue(queuedJobs.filter((j) => j.id !== jobId).map((j) => j.id));
    setQueuedJobs((prev) => prev.filter((j) => nextIds.includes(j.id)));
  };

  const directJobs = queuedJobs.filter((j) => j.isDirectPost);
  const externalJobs = queuedJobs.filter((j) => !j.isDirectPost);
  const unsubmittedDirectJobs = directJobs.filter((j) => !drafts[j.id]?.applied);

  const handleSubmitAllDirect = async () => {
    if (unsubmittedDirectJobs.length === 0) return;
    setSubmittingDirect(true);
    setBatchMessage(null);

    const payloadItems = unsubmittedDirectJobs.map((job) => {
      const d = drafts[job.id];
      return {
        job_id: job.id,
        match_score: d?.matchScore ?? job.initialMatchScore ?? 85,
        tailored_cover_letter: d?.coverLetter ?? "",
        smart_gate_answer: d?.smartGateAnswer ?? "",
        proof_of_work_used: d?.proofUrl ?? profile.proofOfWorkLinks[0]?.url ?? "",
        status: "applied" as const,
      };
    });

    try {
      const res = await fetch("/api/applications/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applications: payloadItems }),
      });
      const json = (await res.json()) as { saved_to_db?: boolean };

      const nowIso = new Date().toISOString();
      upsertTrackedApplications(
        unsubmittedDirectJobs.map((job) => {
          const d = drafts[job.id];
          return {
            jobId: job.id,
            company: job.company,
            jobTitle: job.title,
            source: job.source,
            isDirectPost: true,
            candidateName: profile.fullName,
            candidateEmail: "aarav.sharma@example.dev",
            candidateHeadline: profile.headline,
            candidateAvailability: profile.availability,
            candidateTimezone: profile.timezone,
            matchScore: d?.matchScore ?? 85,
            smartGateAnswer: d?.smartGateAnswer ?? "",
            tailoredCoverLetter: d?.coverLetter ?? "",
            proofOfWorkUsed: d?.proofUrl ?? profile.proofOfWorkLinks[0]?.url ?? "",
            status: "applied",
            appliedAt: nowIso,
          };
        })
      );

      setDrafts((prev) => {
        const next = { ...prev };
        for (const job of unsubmittedDirectJobs) {
          next[job.id] = { ...next[job.id], applied: true };
        }
        return next;
      });

      setBatchMessage(
        `Submitted ${unsubmittedDirectJobs.length} direct application(s) to Tracker (${
          json.saved_to_db ? "Supabase DB" : "Local Demo Store"
        }).`
      );
    } finally {
      setSubmittingDirect(false);
    }
  };

  const handleToggleExternalApplied = async (job: JobListing) => {
    const d = drafts[job.id];
    const nextApplied = !d?.applied;

    updateDraft(job.id, { applied: nextApplied });

    if (nextApplied) {
      await fetch("/api/applications/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applications: [
            {
              job_id: job.id,
              match_score: d?.matchScore ?? job.initialMatchScore ?? 80,
              tailored_cover_letter: d?.coverLetter ?? "",
              smart_gate_answer: d?.smartGateAnswer ?? "",
              proof_of_work_used: d?.proofUrl ?? "",
              status: "applied",
            },
          ],
        }),
      });

      upsertTrackedApplications([
        {
          jobId: job.id,
          company: job.company,
          jobTitle: job.title,
          source: job.source,
          isDirectPost: false,
          candidateName: profile.fullName,
          candidateEmail: "aarav.sharma@example.dev",
          candidateHeadline: profile.headline,
          candidateAvailability: profile.availability,
          candidateTimezone: profile.timezone,
          matchScore: d?.matchScore ?? 80,
          smartGateAnswer: d?.smartGateAnswer ?? "",
          tailoredCoverLetter: d?.coverLetter ?? "",
          proofOfWorkUsed: d?.proofUrl ?? "",
          status: "applied",
          appliedAt: new Date().toISOString(),
        },
      ]);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Radar
            </Link>
            <Badge variant="emerald">Human-in-the-Loop</Badge>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">
            Assisted Multi-Apply Queue
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 sm:text-sm">
            1 Proof-of-Work Resume → tailored Match Score, 2-sentence Smart Gate &amp; Cover Letter
            for each role. Review &amp; edit before submitting.
          </p>
        </div>

        <Link href="/tracker">
          <Button variant="outline" size="sm">
            Open Application Tracker
          </Button>
        </Link>
      </div>

      {/* Saved Profile Summary */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">{profile.fullName}</span>
              <Badge variant={profileSource === "supabase" ? "emerald" : "indigo"}>
                {profileSource === "supabase" ? "Supabase Profile" : "Demo Profile"}
              </Badge>
              <Badge variant="secondary">{profile.availability}</Badge>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{profile.headline}</p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {profile.proofOfWorkLinks.slice(0, 2).map((link) => (
              <a
                key={link.url}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-medium hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
              >
                {link.label}
                <ExternalLink className="h-3 w-3 text-indigo-500" />
              </a>
            ))}
          </div>
        </div>
      </Card>

      {batchMessage && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{batchMessage}</span>
        </div>
      )}

      {queuedJobs.length === 0 ? (
        <Card className="p-8 text-center">
          <Layers className="mx-auto h-8 w-8 text-zinc-400" />
          <h2 className="mt-3 text-base font-semibold">Your Multi-Apply Queue is empty</h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Select up to 10 roles on the Job Radar using &ldquo;Add to Queue&rdquo; to batch-tailor
            your applications.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link href="/">
              <Button size="sm">Browse Job Radar</Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Section A: Direct Platform Jobs */}
          {directJobs.length > 0 && (
            <section className="space-y-3">
              <div className="flex flex-col gap-3 rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-indigo-500" />
                    <h2 className="text-sm font-semibold">
                      Direct Platform Jobs ({directJobs.length})
                    </h2>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Review your tailored 2-sentence Smart Gate answers below, then submit in 1 click.
                  </p>
                </div>
                <Button
                  onClick={handleSubmitAllDirect}
                  disabled={submittingDirect || unsubmittedDirectJobs.length === 0}
                >
                  {submittingDirect ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {unsubmittedDirectJobs.length === 0
                    ? "All Direct Submitted"
                    : `Submit All Direct Applications (${unsubmittedDirectJobs.length})`}
                </Button>
              </div>

              {directJobs.map((job) => (
                <QueuedJobCard
                  key={job.id}
                  job={job}
                  draft={drafts[job.id]}
                  onChange={(patch) => updateDraft(job.id, patch)}
                  onRemove={() => removeFromQueue(job.id)}
                />
              ))}
            </section>
          )}

          {/* Section B: External ATS Jobs (Step-by-step Human-in-the-Loop Launcher) */}
          {externalJobs.length > 0 && (
            <section className="space-y-3">
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                <h2 className="text-sm font-semibold">
                  External ATS Launchers ({externalJobs.length})
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Zero blind auto-apply bots: copy your tailored cover letter, open the official
                  ATS link, submit in 30 seconds, and mark as applied.
                </p>
              </div>

              {externalJobs.map((job) => (
                <QueuedJobCard
                  key={job.id}
                  job={job}
                  draft={drafts[job.id]}
                  onChange={(patch) => updateDraft(job.id, patch)}
                  onRemove={() => removeFromQueue(job.id)}
                  onToggleExternalApplied={() => handleToggleExternalApplied(job)}
                />
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function QueuedJobCard({
  job,
  draft,
  onChange,
  onRemove,
  onToggleExternalApplied,
}: {
  job: JobListing;
  draft?: QueueDraftState;
  onChange: (patch: Partial<QueueDraftState>) => void;
  onRemove: () => void;
  onToggleExternalApplied?: () => void;
}) {
  const [copiedCover, setCopiedCover] = React.useState(false);

  const copyCoverLetter = async () => {
    if (!draft?.coverLetter) return;
    await navigator.clipboard.writeText(draft.coverLetter);
    setCopiedCover(true);
    setTimeout(() => setCopiedCover(false), 1800);
  };

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">{job.company}</span>
            <Badge variant={job.isDirectPost ? "indigo" : "secondary"}>
              {job.isDirectPost ? "Direct Smart Gate" : `${job.source.toUpperCase()} ATS`}
            </Badge>
            {draft && (
              <Badge variant={draft.matchScore >= 85 ? "emerald" : "indigo"}>
                <Sparkles className="h-3 w-3" />
                {draft.matchScore}% Match
              </Badge>
            )}
            {draft?.applied && (
              <Badge variant="emerald">
                <CheckCircle2 className="h-3 w-3" />
                Applied
              </Badge>
            )}
          </div>
          <h3 className="mt-1 text-base font-semibold">{job.title}</h3>
          {draft?.providerMeta && (
            <p className="text-[11px] text-zinc-500">AI Draft: {draft.providerMeta}</p>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onRemove}
          aria-label={`Remove ${job.title} from queue`}
        >
          <Trash2 className="h-4 w-4 text-zinc-400" />
        </Button>
      </div>

      {!draft || draft.loading ? (
        <div className="mt-4 flex items-center gap-2 text-xs text-zinc-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Tailoring Match Score, Smart Gate &amp; Cover Letter via /api/ai/generate-outreach...
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <div>
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {job.isDirectPost
                ? `Smart Gate ("Why I Fit"): ${job.smartGatePrompt ?? ""}`
                : '2-Sentence "Why I Fit" Pitch'}
            </label>
            <textarea
              value={draft.smartGateAnswer}
              onChange={(e) => onChange({ smartGateAnswer: e.target.value })}
              rows={2}
              className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                <FileText className="h-3.5 w-3.5 text-indigo-500" />
                Tailored Cover Letter (Editable)
              </label>
              <Button type="button" variant="outline" size="sm" onClick={copyCoverLetter}>
                {copiedCover ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Cover Letter
                  </>
                )}
              </Button>
            </div>
            <textarea
              value={draft.coverLetter}
              onChange={(e) => onChange({ coverLetter: e.target.value })}
              rows={5}
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 text-xs leading-relaxed focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
            />
          </div>

          {!job.isDirectPost && onToggleExternalApplied && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
              <a href={job.applyUrl} target="_blank" rel="noreferrer">
                <Button type="button" size="sm" variant="default">
                  1. Open {job.company} ATS
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </a>

              <button
                type="button"
                onClick={onToggleExternalApplied}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors",
                  draft.applied
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                )}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {draft.applied ? "2. Marked as Applied" : "2. Mark as Applied"}
              </button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
