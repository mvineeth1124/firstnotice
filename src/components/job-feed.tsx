"use client";

import * as React from "react";
import {
  ArrowRight,
  BellRing,
  Filter,
  Globe2,
  Layers,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  MAX_QUEUE_SIZE,
  readApplyQueue,
  writeApplyQueue,
} from "@/lib/applications-store";
import type {
  CandidateProfile,
  JobListing,
  JobSource,
  VisaEorTag,
  WfhClassification,
} from "@/lib/types/job";
import { cn } from "@/lib/utils";
import { JobCard } from "./job-card";
import { JobDetailDrawer } from "./job-detail-drawer";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";

type QuickChip =
  | "all"
  | "global_india_eligible"
  | "india_wfh"
  | "paid_internship"
  | "visa_sponsored"
  | "ultra_fresh";

const QUICK_CHIPS: Array<{ id: QuickChip; label: string }> = [
  { id: "all", label: "All Verified" },
  { id: "global_india_eligible", label: "Global WFH (India)" },
  { id: "india_wfh", label: "India WFH" },
  { id: "paid_internship", label: "Paid Internships" },
  { id: "visa_sponsored", label: "Visa / Relocation" },
  { id: "ultra_fresh", label: "New (<1 hr)" },
];

const TIMEZONE_OPTIONS = [
  "All",
  "Async-friendly",
  "4 hrs overlap EST",
  "3 hrs overlap PST",
  "4 hrs overlap CET",
  "IST Core Hours",
];

const PAY_MODEL_OPTIONS: Array<{ value: VisaEorTag | "all"; label: string }> = [
  { value: "all", label: "Any Pay / Auth Model" },
  { value: "contractor_eor_ready", label: "Contractor / EOR (Deel/Remote)" },
  { value: "visa_sponsorship", label: "Visa Sponsorship" },
  { value: "local_payroll", label: "Local Payroll" },
];

const SOURCE_OPTIONS: Array<{ value: JobSource | "all"; label: string }> = [
  { value: "all", label: "All Sources" },
  { value: "ashby", label: "Ashby" },
  { value: "greenhouse", label: "Greenhouse" },
  { value: "lever", label: "Lever" },
  { value: "direct", label: "Direct Verified" },
  { value: "remotive", label: "Remotive" },
  { value: "adzuna", label: "Adzuna" },
];

export function JobFeed({
  initialJobs,
  profile,
}: {
  initialJobs: JobListing[];
  profile: CandidateProfile;
}) {
  const [query, setQuery] = React.useState("");
  const [quickChip, setQuickChip] = React.useState<QuickChip>("all");
  const [wfhFilter, setWfhFilter] = React.useState<WfhClassification | "all">("all");
  const [timezoneFilter, setTimezoneFilter] = React.useState("All");
  const [payModelFilter, setPayModelFilter] = React.useState<VisaEorTag | "all">("all");
  const [sourceFilter, setSourceFilter] = React.useState<JobSource | "all">("all");
  const [hideUnpaid, setHideUnpaid] = React.useState(true);

  const [mobileFiltersOpen, setMobileFiltersOpen] = React.useState(false);
  const [selectedJob, setSelectedJob] = React.useState<JobListing | null>(null);
  const [savedJobIds, setSavedJobIds] = React.useState<string[]>([]);
  const [queuedJobIds, setQueuedJobIds] = React.useState<string[]>([]);
  const [queueWarning, setQueueWarning] = React.useState<string | null>(null);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem("fn-saved-jobs");
      if (saved) setSavedJobIds(JSON.parse(saved) as string[]);
      setQueuedJobIds(readApplyQueue());
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleQueue = (jobId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setQueueWarning(null);
    setQueuedJobIds((prev) => {
      if (prev.includes(jobId)) {
        return writeApplyQueue(prev.filter((id) => id !== jobId));
      }
      if (prev.length >= MAX_QUEUE_SIZE) {
        setQueueWarning(`Batch limit is ${MAX_QUEUE_SIZE} jobs per Multi-Apply session.`);
        return prev;
      }
      return writeApplyQueue([...prev, jobId]);
    });
  };

  const clearQueue = () => {
    setQueueWarning(null);
    setQueuedJobIds(writeApplyQueue([]));
  };

  const toggleSave = (jobId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSavedJobIds((prev) => {
      const next = prev.includes(jobId)
        ? prev.filter((id) => id !== jobId)
        : [...prev, jobId];
      window.localStorage.setItem("fn-saved-jobs", JSON.stringify(next));
      return next;
    });
  };

  const handleApplySaved = (jobId: string) => {
    setSavedJobIds((prev) => {
      if (prev.includes(jobId)) return prev;
      const next = [...prev, jobId];
      window.localStorage.setItem("fn-saved-jobs", JSON.stringify(next));
      return next;
    });
  };

  const computeQuickScore = React.useCallback(
    (job: JobListing) => {
      if (typeof job.initialMatchScore === "number") return job.initialMatchScore;
      const candidateSet = new Set(profile.skills.map((s) => s.toLowerCase()));
      const hits = job.skillsRequired.filter((s) => candidateSet.has(s.toLowerCase())).length;
      const ratio = job.skillsRequired.length > 0 ? hits / job.skillsRequired.length : 0.7;
      return Math.min(96, Math.max(45, Math.round(50 + ratio * 45)));
    },
    [profile.skills]
  );

  const filteredJobs = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialJobs.filter((job) => {
      if (hideUnpaid && job.isInternship && job.isPaidInternship === false) {
        return false;
      }

      if (quickChip === "global_india_eligible" && job.wfhClassification !== "global_india_eligible") {
        return false;
      }
      if (quickChip === "india_wfh" && job.wfhClassification !== "india_wfh") {
        return false;
      }
      if (quickChip === "paid_internship" && !(job.isInternship && job.isPaidInternship === true)) {
        return false;
      }
      if (quickChip === "visa_sponsored" && job.wfhClassification !== "visa_sponsored") {
        return false;
      }
      if (quickChip === "ultra_fresh") {
        const ageMins = (Date.now() - new Date(job.postedAt).getTime()) / 60000;
        if (ageMins >= 60) return false;
      }

      if (wfhFilter !== "all" && job.wfhClassification !== wfhFilter) return false;
      if (timezoneFilter !== "All" && job.timezoneOverlap !== timezoneFilter) return false;
      if (payModelFilter !== "all" && job.visaEorTag !== payModelFilter) return false;
      if (sourceFilter !== "all" && job.source !== sourceFilter) return false;

      if (q) {
        const haystack = `${job.title} ${job.company} ${job.skillsRequired.join(" ")} ${
          job.locationRaw
        }`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    initialJobs,
    hideUnpaid,
    quickChip,
    wfhFilter,
    timezoneFilter,
    payModelFilter,
    sourceFilter,
    query,
  ]);

  const resetAllFilters = () => {
    setQuery("");
    setQuickChip("all");
    setWfhFilter("all");
    setTimezoneFilter("All");
    setPayModelFilter("all");
    setSourceFilter("all");
    setHideUnpaid(true);
  };

  const FilterControls = (
    <div className="space-y-5">
      <div>
        <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Strict WFH / Location Tag
        </label>
        <select
          value={wfhFilter}
          onChange={(e) => setWfhFilter(e.target.value as WfhClassification | "all")}
          className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <option value="all">All Classifications</option>
          <option value="global_india_eligible">Global WFH (India Eligible)</option>
          <option value="india_wfh">India WFH</option>
          <option value="visa_sponsored">Visa Sponsored / Relocation</option>
          <option value="hybrid_onsite">Hybrid / Onsite</option>
        </select>
      </div>

      <div>
        <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Timezone Overlap
        </label>
        <select
          value={timezoneFilter}
          onChange={(e) => setTimezoneFilter(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          {TIMEZONE_OPTIONS.map((tz) => (
            <option key={tz} value={tz}>
              {tz}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Work &amp; Pay Model
        </label>
        <select
          value={payModelFilter}
          onChange={(e) => setPayModelFilter(e.target.value as VisaEorTag | "all")}
          className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          {PAY_MODEL_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          ATS / Verified Source
        </label>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as JobSource | "all")}
          className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          {SOURCE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm dark:border-zinc-800 dark:bg-zinc-900/60">
        <span className="font-medium">Hide Unpaid Internships</span>
        <input
          type="checkbox"
          checked={hideUnpaid}
          onChange={(e) => setHideUnpaid(e.target.checked)}
          className="h-4 w-4 accent-indigo-600"
        />
      </label>

      <Button variant="ghost" size="sm" onClick={resetAllFilters} className="w-full">
        Reset all filters
      </Button>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Compact Hero / Value Strip */}
      <section className="rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-indigo-600/10 via-white to-emerald-500/5 p-4 dark:from-indigo-500/15 dark:via-zinc-900 dark:to-emerald-500/10 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="emerald">
                <Globe2 className="h-3 w-3" />
                Zero Fake &ldquo;Remote&rdquo; Tags
              </Badge>
              <Badge variant="indigo">
                <Sparkles className="h-3 w-3" />
                AI Match &amp; Proof-of-Work Ready
              </Badge>
            </div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              Apply within minutes of a role going live.
            </h1>
            <p className="max-w-2xl text-xs text-zinc-600 dark:text-zinc-400 sm:text-sm">
              Real-time ATS boards (Ashby, Greenhouse, Lever) + verified direct startup postings.
              Every role exposes India eligibility, EOR/Visa clarity, timezone overlap, and salary.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/alerts">
              <Button size="sm" variant="default">
                <BellRing className="h-4 w-4" />
                Configure 1st Notice Alerts
              </Button>
            </Link>
            <Link href="/profile">
              <Button size="sm" variant="outline">
                Proof-of-Work Profile
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Search + Mobile Filter Trigger */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search roles, skills (Next.js, Go, Supabase), or companies..."
            className="h-11 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-4 text-sm shadow-2xs focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900"
          />
        </div>
        <Button
          variant="outline"
          onClick={() => setMobileFiltersOpen(true)}
          className="h-11 shrink-0 lg:hidden"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filters
        </Button>
      </div>

      {/* Horizontal Filter Chip Rail */}
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {QUICK_CHIPS.map((chip) => {
          const active = quickChip === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => setQuickChip(chip.id)}
              className={cn(
                "shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              )}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Desktop Sidebar + Job Feed Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-20 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/75">
            <div className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <Filter className="h-4 w-4 text-indigo-500" />
              Strict Filters
            </div>
            {FilterControls}
          </div>
        </aside>

        <div className="space-y-3.5 lg:col-span-9">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>
              Showing <strong className="text-zinc-900 dark:text-zinc-100">{filteredJobs.length}</strong>{" "}
              verified openings • Auto-expire 21d
            </span>
            <span>
              Saved: <strong className="text-indigo-600 dark:text-indigo-400">{savedJobIds.length}</strong>
            </span>
          </div>

          {filteredJobs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-800">
              <p className="text-sm font-semibold">No roles match those strict filters.</p>
              <p className="mt-1 text-xs text-zinc-500">
                Try clearing timezone overlap or toggling unpaid internships visibility.
              </p>
              <Button variant="outline" size="sm" onClick={resetAllFilters} className="mt-4">
                Reset Filters
              </Button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredJobs.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  matchScore={computeQuickScore(job)}
                  isSaved={savedJobIds.includes(job.id)}
                  isQueued={queuedJobIds.includes(job.id)}
                  queueFull={queuedJobIds.length >= MAX_QUEUE_SIZE}
                  onToggleSave={toggleSave}
                  onToggleQueue={toggleQueue}
                  onSelect={setSelectedJob}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Drawer Filters */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/60 backdrop-blur-xs lg:hidden">
          <div className="w-full rounded-t-3xl border-t border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-base font-semibold">Strict Job Filters</span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            {FilterControls}
            <Button
              className="mt-4 w-full"
              onClick={() => setMobileFiltersOpen(false)}
            >
              Show {filteredJobs.length} Roles
            </Button>
          </div>
        </div>
      )}

      {/* Sticky Floating Multi-Apply Queue Bar */}
      {queuedJobIds.length > 0 && (
        <div className="fixed inset-x-3 bottom-20 z-40 mx-auto max-w-2xl md:bottom-5">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-indigo-500/40 bg-zinc-950/95 px-4 py-3 text-white shadow-xl backdrop-blur-md dark:border-indigo-400/40 dark:bg-zinc-900/95">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <Layers className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold sm:text-sm">
                  {queuedJobIds.length} {queuedJobIds.length === 1 ? "job" : "jobs"} selected
                  <span className="ml-1.5 text-[11px] font-normal text-zinc-400">
                    (max {MAX_QUEUE_SIZE})
                  </span>
                </p>
                {queueWarning ? (
                  <p className="truncate text-[11px] text-amber-400">{queueWarning}</p>
                ) : (
                  <p className="truncate text-[11px] text-zinc-400">
                    1-Resume → Tailored Smart Gate &amp; Cover Letters
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={clearQueue}
                className="cursor-pointer rounded-lg px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                Clear
              </button>
              <Link href="/apply-queue">
                <Button size="sm" className="bg-indigo-600 text-white hover:bg-indigo-500">
                  Review &amp; Multi-Apply
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Job Detail & AI Workbench Drawer */}
      <JobDetailDrawer
        job={selectedJob}
        profile={profile}
        onClose={() => setSelectedJob(null)}
        onApplySaved={handleApplySaved}
      />
    </div>
  );
}
