"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  KanbanSquare,
  Layers,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { ApplicationStatus } from "@/lib/applications-schemas";
import {
  readApplyQueue,
  readTrackedApplications,
  type TrackedApplication,
  updateTrackedApplicationStatus,
} from "@/lib/applications-store";
import { MOCK_JOBS } from "@/lib/mock-data";

const STAGES: Array<{
  key: ApplicationStatus;
  label: string;
  badgeVariant: "secondary" | "indigo" | "emerald" | "sky" | "rose";
}> = [
  { key: "saved", label: "Saved", badgeVariant: "secondary" },
  { key: "applied", label: "Applied", badgeVariant: "indigo" },
  { key: "shortlisted", label: "Shortlisted", badgeVariant: "emerald" },
  { key: "interview", label: "Interview", badgeVariant: "sky" },
  { key: "offer", label: "Offer", badgeVariant: "emerald" },
  { key: "rejected", label: "Rejected", badgeVariant: "rose" },
];

export default function TrackerPage() {
  const [savedIds, setSavedIds] = React.useState<string[]>([]);
  const [queueCount, setQueueCount] = React.useState(0);
  const [applications, setApplications] = React.useState<TrackedApplication[]>([]);
  const [updatingId, setUpdatingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem("fn-saved-jobs");
      if (raw) setSavedIds(JSON.parse(raw) as string[]);
      setQueueCount(readApplyQueue().length);
      setApplications(readTrackedApplications());
    } catch {
      setApplications(readTrackedApplications());
    }
  }, []);

  const appliedJobIds = new Set(applications.map((a) => a.jobId));
  const savedOnlyJobs = MOCK_JOBS.filter(
    (j) => savedIds.includes(j.id) && !appliedJobIds.has(j.id)
  );

  const handleStageChange = async (app: TrackedApplication, nextStatus: ApplicationStatus) => {
    setUpdatingId(app.id);
    try {
      await fetch("/api/applications/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          application_id: app.id,
          status: nextStatus,
          recruiter_note: app.recruiterNote ?? "",
          candidate_email: app.candidateEmail,
          candidate_name: app.candidateName,
          company: app.company,
          job_title: app.jobTitle,
        }),
      });
      setApplications(updateTrackedApplicationStatus(app.id, nextStatus));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant="indigo">Application Tracker • Live Status Sync</Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Application Tracker</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Track Saved, Applied, Shortlisted, Interview, Offer, and Rejected applications with
            recruiter notes &amp; Smart Gate answers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {queueCount > 0 && (
            <Link href="/apply-queue">
              <Button size="sm">
                <Layers className="h-4 w-4" />
                Multi-Apply Queue ({queueCount})
              </Button>
            </Link>
          )}
          <Link href="/recruiter">
            <Button variant="outline" size="sm">
              Recruiter View
            </Button>
          </Link>
          <Link href="/">
            <Button variant="outline" size="sm">
              Browse Jobs
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary Status Pills */}
      <div className="flex flex-wrap gap-2">
        {STAGES.map((stage) => {
          const count =
            stage.key === "saved"
              ? savedOnlyJobs.length + applications.filter((a) => a.status === "saved").length
              : applications.filter((a) => a.status === stage.key).length;
          return (
            <Badge key={stage.key} variant={stage.badgeVariant} className="px-3 py-1">
              {stage.label}: {count}
            </Badge>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {STAGES.map((stage) => {
          const stageApps = applications.filter((a) => a.status === stage.key);
          const itemCount =
            stage.key === "saved" ? stageApps.length + savedOnlyJobs.length : stageApps.length;

          return (
            <Card key={stage.key} className="p-4">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2.5 dark:border-zinc-800">
                <Badge variant={stage.badgeVariant}>{stage.label}</Badge>
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium dark:bg-zinc-800">
                  {itemCount}
                </span>
              </div>

              <div className="mt-3 space-y-2.5">
                {stage.key === "saved" &&
                  savedOnlyJobs.map((job) => (
                    <div
                      key={job.id}
                      className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{job.company}</span>
                        <Badge variant="secondary" className="text-[10px]">
                          Bookmarked
                        </Badge>
                      </div>
                      <p className="mt-1 line-clamp-2 text-zinc-600 dark:text-zinc-400">
                        {job.title}
                      </p>
                    </div>
                  ))}

                {stageApps.map((app) => (
                  <div
                    key={app.id}
                    className="space-y-2 rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {app.company}
                        </p>
                        <p className="mt-0.5 text-zinc-600 dark:text-zinc-400">
                          {app.jobTitle}
                        </p>
                      </div>
                      <Badge variant="indigo" className="shrink-0">
                        <Sparkles className="h-3 w-3" />
                        {app.matchScore}%
                      </Badge>
                    </div>

                    {app.recruiterNote && (
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-[11px] text-emerald-800 dark:text-emerald-200">
                        <p className="flex items-center gap-1 font-semibold">
                          <MessageSquare className="h-3 w-3" />
                          Recruiter Note
                        </p>
                        <p className="mt-0.5">{app.recruiterNote}</p>
                      </div>
                    )}

                    {app.proofOfWorkUsed && (
                      <a
                        href={app.proofOfWorkUsed}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        Proof-of-Work Link
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="inline-flex items-center gap-1 text-[10px] text-zinc-500">
                        <CheckCircle2 className="h-3 w-3" />
                        {app.source.toUpperCase()}
                      </span>
                      <select
                        aria-label={`Update status for ${app.jobTitle}`}
                        value={app.status}
                        disabled={updatingId === app.id}
                        onChange={(e) =>
                          handleStageChange(app, e.target.value as ApplicationStatus)
                        }
                        className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-zinc-800 dark:bg-zinc-900"
                      >
                        {STAGES.map((s) => (
                          <option key={s.key} value={s.key}>
                            Move → {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}

                {itemCount === 0 && (
                  <div className="flex items-center gap-1.5 py-5 text-[11px] text-zinc-400">
                    <KanbanSquare className="h-3.5 w-3.5" />
                    <span>
                      {stage.key === "saved"
                        ? "Bookmark jobs on Radar"
                        : `No ${stage.label.toLowerCase()} applications`}
                    </span>
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
