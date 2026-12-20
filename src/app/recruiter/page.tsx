"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Mail,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { ApplicationStatus } from "@/lib/applications-schemas";
import {
  readTrackedApplications,
  type TrackedApplication,
  updateTrackedApplicationStatus,
} from "@/lib/applications-store";

interface StatusApiResponse {
  ok: boolean;
  application_id: string;
  status: ApplicationStatus;
  recruiter_note?: string;
  email_sent: boolean;
  meta: string;
  email_preview?: {
    to: string;
    from: string;
    subject: string;
    text: string;
  };
}

export default function RecruiterPage() {
  const [applications, setApplications] = React.useState<TrackedApplication[]>([]);
  const [notesById, setNotesById] = React.useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = React.useState<string | null>(null);
  const [lastNotification, setLastNotification] = React.useState<StatusApiResponse | null>(
    null
  );

  React.useEffect(() => {
    const list = readTrackedApplications();
    setApplications(list);
    const initialNotes: Record<string, string> = {};
    for (const app of list) {
      initialNotes[app.id] = app.recruiterNote ?? "";
    }
    setNotesById(initialNotes);
  }, []);

  const handleStatusUpdate = async (
    app: TrackedApplication,
    nextStatus: ApplicationStatus
  ) => {
    setLoadingId(app.id);
    const note = notesById[app.id]?.trim() ?? "";

    try {
      const res = await fetch("/api/applications/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          application_id: app.id,
          status: nextStatus,
          recruiter_note: note,
          candidate_email: app.candidateEmail,
          candidate_name: app.candidateName,
          company: app.company,
          job_title: app.jobTitle,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as StatusApiResponse;
        setLastNotification(data);
        setApplications(updateTrackedApplicationStatus(app.id, nextStatus, note));
      }
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant="sky">Recruiter &amp; CEO Portal • Proof-of-Work Review</Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">
            Hire Proof-of-Work Talent Without Spam
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Review Smart Gate applicants and shortlist in 1 click—automatically emailing candidates
            via Resend (with safe Demo Mode preview when unconfigured).
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/tracker">
            <Button variant="outline" size="sm">
              Candidate Tracker
            </Button>
          </Link>
          <Link href="/">
            <Button variant="outline" size="sm">
              View Live Feed
            </Button>
          </Link>
        </div>
      </div>

      {/* Portal Pillars */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <ShieldCheck className="h-5 w-5 text-emerald-500" />
          <h2 className="mt-2 text-sm font-semibold">Anti-Spam Smart Gate</h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Candidates must answer your 1–2 sentence prompt + attach 1 live proof-of-work URL.
          </p>
        </Card>
        <Card className="p-4">
          <Users className="h-5 w-5 text-indigo-500" />
          <h2 className="mt-2 text-sm font-semibold">Proof-of-Work Cards</h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Review GitHub repos, live demos, timezone overlap, and availability in one view.
          </p>
        </Card>
        <Card className="p-4">
          <Mail className="h-5 w-5 text-amber-500" />
          <h2 className="mt-2 text-sm font-semibold">1-Click Shortlist Email</h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Shortlisting triggers instant candidate email alerts via Resend with your next steps.
          </p>
        </Card>
      </div>

      {/* Notification Dispatch Banner */}
      {lastNotification && (
        <Card className="border-emerald-500/35 bg-emerald-500/5 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Status updated to &ldquo;{lastNotification.status}&rdquo; (
              {lastNotification.email_sent
                ? "Email sent via Resend"
                : `Mode: ${lastNotification.meta}`}
              )
            </span>
            <Badge variant={lastNotification.email_sent ? "emerald" : "amber"}>
              email_sent: {String(lastNotification.email_sent)}
            </Badge>
          </div>
          {lastNotification.email_preview && (
            <div className="mt-3 rounded-xl border border-zinc-200 bg-white/90 p-3 dark:border-zinc-800 dark:bg-zinc-950">
              <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                Email Preview → {lastNotification.email_preview.to}
              </p>
              <p className="mt-0.5 font-medium text-indigo-600 dark:text-indigo-400">
                Subject: {lastNotification.email_preview.subject}
              </p>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-zinc-600 dark:text-zinc-400">
                {lastNotification.email_preview.text}
              </pre>
            </div>
          )}
        </Card>
      )}

      {/* Candidate Proof-of-Work Review Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">
            Incoming Proof-of-Work Candidates ({applications.length})
          </h2>
          <span className="text-xs text-zinc-500">
            Includes direct submissions from Multi-Apply Queue
          </span>
        </div>

        {applications.map((app) => (
          <Card key={app.id} className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-semibold">{app.candidateName}</span>
                  <Badge variant="indigo">
                    <Sparkles className="h-3 w-3" />
                    {app.matchScore}% Match
                  </Badge>
                  <Badge
                    variant={
                      app.status === "shortlisted" || app.status === "offer"
                        ? "emerald"
                        : app.status === "interview"
                          ? "sky"
                          : app.status === "rejected"
                            ? "rose"
                            : "secondary"
                    }
                  >
                    {app.status}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {app.candidateHeadline}
                </p>
                <p className="mt-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                  Applied for: {app.jobTitle} @ {app.company}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                <Badge variant="outline">
                  <Clock className="h-3 w-3" />
                  {app.candidateAvailability}
                </Badge>
                <Badge variant="outline">{app.candidateTimezone}</Badge>
              </div>
            </div>

            {/* Smart Gate Answer + Proof Link */}
            <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
              <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                Smart Gate (&ldquo;Why I Fit&rdquo;):
              </p>
              <p className="mt-1 leading-relaxed text-zinc-700 dark:text-zinc-300">
                {app.smartGateAnswer || app.tailoredCoverLetter || "Submitted via Quick Apply."}
              </p>
              {app.proofOfWorkUsed && (
                <a
                  href={app.proofOfWorkUsed}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Inspect Proof-of-Work: {app.proofOfWorkUsed}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            {/* Recruiter Action Bar */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <input
                type="text"
                value={notesById[app.id] ?? ""}
                onChange={(e) =>
                  setNotesById((prev) => ({ ...prev, [app.id]: e.target.value }))
                }
                placeholder="Optional recruiter note / interview link for email..."
                className="h-9 flex-1 rounded-xl border border-zinc-200 bg-white px-3 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={loadingId === app.id}
                  onClick={() => handleStatusUpdate(app, "shortlisted")}
                >
                  {loadingId === app.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Shortlist &amp; Notify
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={loadingId === app.id}
                  onClick={() => handleStatusUpdate(app, "interview")}
                >
                  Move to Interview
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={loadingId === app.id}
                  onClick={() => handleStatusUpdate(app, "rejected")}
                >
                  <XCircle className="h-3.5 w-3.5 text-rose-500" />
                  Pass
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </section>
    </div>
  );
}
