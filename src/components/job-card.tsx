"use client";

import * as React from "react";
import {
  Bookmark,
  CheckSquare,
  Clock,
  Globe2,
  MapPin,
  ShieldCheck,
  Sparkles,
  Square,
  Wallet,
} from "lucide-react";
import type { JobListing } from "@/lib/types/job";
import { cn, formatCompensation, formatRelativePosted } from "@/lib/utils";
import { Badge } from "./ui/badge";
import { Card } from "./ui/card";

export function getWfhBadge(job: JobListing): {
  label: string;
  variant: "emerald" | "indigo" | "sky" | "secondary";
} {
  switch (job.wfhClassification) {
    case "global_india_eligible":
      return { label: "Global WFH (India Eligible)", variant: "emerald" };
    case "india_wfh":
      return { label: "India WFH", variant: "indigo" };
    case "visa_sponsored":
      return { label: "Visa Sponsored / Relocation", variant: "sky" };
    case "hybrid_onsite":
      return { label: "Hybrid / Onsite", variant: "secondary" };
    default:
      return { label: "Country Restricted", variant: "secondary" };
  }
}

export function getWorkPayModelLabel(tag: JobListing["visaEorTag"]): string {
  switch (tag) {
    case "contractor_eor_ready":
      return "Contractor / EOR Ready (Deel/Remote)";
    case "visa_sponsorship":
      return "Visa Sponsorship";
    case "local_payroll":
      return "Local Payroll";
    default:
      return "Pay Model Unclear";
  }
}

export function JobCard({
  job,
  matchScore,
  isSaved,
  isQueued,
  queueFull,
  onToggleSave,
  onToggleQueue,
  onSelect,
}: {
  job: JobListing;
  matchScore: number;
  isSaved: boolean;
  isQueued: boolean;
  queueFull: boolean;
  onToggleSave: (jobId: string, e: React.MouseEvent) => void;
  onToggleQueue: (jobId: string, e: React.MouseEvent) => void;
  onSelect: (job: JobListing) => void;
}) {
  const wfh = getWfhBadge(job);
  const posted = formatRelativePosted(job.postedAt);
  const compText = formatCompensation(
    job.salaryMin,
    job.salaryMax,
    job.salaryCurrency,
    job.salaryPeriod
  );

  const scoreTone =
    matchScore >= 85
      ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
      : matchScore >= 70
        ? "border-indigo-500/35 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
        : "border-zinc-300 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300";

  return (
    <Card
      onClick={() => onSelect(job)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(job);
        }
      }}
      className="group relative cursor-pointer p-4 transition-all hover:border-indigo-500/50 hover:shadow-md sm:p-5"
    >
      {/* Top Row: Company + Status + Match Score + Save */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-100 text-sm font-bold text-indigo-600 dark:border-zinc-800 dark:bg-zinc-800/80 dark:text-indigo-400">
            {job.company.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {job.company}
              </span>
              <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                {job.source}
              </span>
              {job.isDirectPost && (
                <Badge variant="indigo" className="px-2 py-0 text-[10px]">
                  <ShieldCheck className="h-3 w-3" />
                  Smart Gate
                </Badge>
              )}
            </div>
            <h3 className="mt-0.5 text-base font-semibold leading-snug text-zinc-950 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
              {job.title}
            </h3>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div
            className={cn(
              "inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-semibold",
              scoreTone
            )}
            title="AI Match Score against your Proof-of-Work profile"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{matchScore}%</span>
          </div>

          <button
            type="button"
            onClick={(e) => onToggleQueue(job.id, e)}
            disabled={!isQueued && queueFull}
            title={
              isQueued
                ? "Remove from Multi-Apply Queue"
                : queueFull
                  ? "Batch limit reached (max 10 jobs)"
                  : "Add to Multi-Apply Queue"
            }
            aria-label={isQueued ? "Remove from Multi-Apply Queue" : "Add to Multi-Apply Queue"}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
              isQueued
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            )}
          >
            {isQueued ? (
              <CheckSquare className="h-3.5 w-3.5" />
            ) : (
              <Square className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{isQueued ? "Queued" : "Add to Queue"}</span>
          </button>

          <button
            type="button"
            onClick={(e) => onToggleSave(job.id, e)}
            aria-label={isSaved ? "Remove from saved jobs" : "Save job to tracker"}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-xl border transition-colors",
              isSaved
                ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-600 dark:text-indigo-400"
                : "border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
            )}
          >
            <Bookmark className={cn("h-4 w-4", isSaved && "fill-current")} />
          </button>
        </div>
      </div>

      {/* Classification Badges */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Badge variant={wfh.variant}>
          <Globe2 className="h-3 w-3" />
          {wfh.label}
        </Badge>

        {job.isInternship && (
          <Badge variant={job.isPaidInternship === false ? "rose" : "amber"}>
            {job.isPaidInternship === false ? "Unpaid Internship" : "Paid Internship"}
          </Badge>
        )}

        {posted.isUltraFresh && (
          <Badge variant="emerald">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
            New (&lt;1 hr)
          </Badge>
        )}

        {job.status === "actively_reviewing" && (
          <Badge variant="sky">Actively Reviewing</Badge>
        )}
      </div>

      {/* High-Signal Metadata Grid */}
      <div className="mt-3.5 grid grid-cols-1 gap-2 rounded-xl border border-zinc-200/70 bg-zinc-50/80 p-3 text-xs text-zinc-700 dark:border-zinc-800/80 dark:bg-zinc-950/60 dark:text-zinc-300 sm:grid-cols-3">
        <div className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
          <span className="truncate font-medium">{job.timezoneOverlap}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Wallet className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
          <span className="truncate font-medium">{compText}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-500" />
          <span className="truncate">{getWorkPayModelLabel(job.visaEorTag)}</span>
        </div>
      </div>

      {/* Skills & Freshness Footer */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {job.skillsRequired.slice(0, 4).map((skill) => (
            <span
              key={skill}
              className="rounded-lg bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800/90 dark:text-zinc-300"
            >
              {skill}
            </span>
          ))}
          {job.skillsRequired.length > 4 && (
            <span className="rounded-lg px-1.5 py-0.5 text-[11px] text-zinc-500">
              +{job.skillsRequired.length - 4}
            </span>
          )}
        </div>

        <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
          {posted.label}
        </span>
      </div>
    </Card>
  );
}
