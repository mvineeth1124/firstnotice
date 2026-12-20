import Link from "next/link";
import { Clock, ExternalLink, FileText, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DEMO_CANDIDATE_PROFILE } from "@/lib/mock-data";

export default function ProfilePage() {
  const p = DEMO_CANDIDATE_PROFILE;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant="emerald">Proof-of-Work Mini Profile (Demo Preview)</Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">{p.fullName}</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{p.headline}</p>
        </div>
        <Link href="/">
          <Button size="sm">Test AI Match on Radar</Button>
        </Link>
      </div>

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge variant="indigo">
            <Clock className="h-3 w-3" />
            Availability: {p.availability}
          </Badge>
          <Badge variant="secondary">{p.timezone}</Badge>
          <Badge variant="secondary">{p.workAuthorization}</Badge>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Extracted Skills
          </h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {p.skills.map((skill) => (
              <Badge key={skill} variant="outline">
                {skill}
              </Badge>
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Live Proof-of-Work Links
          </h2>
          <div className="mt-2 space-y-2">
            {p.proofOfWorkLinks.map((item) => (
              <a
                key={item.url}
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-xl border border-zinc-200 px-3.5 py-2.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
              >
                <span>{item.label}</span>
                <ExternalLink className="h-3.5 w-3.5 text-indigo-500" />
              </a>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-zinc-200 p-3 text-xs dark:border-zinc-800">
            <p className="flex items-center gap-1.5 font-semibold">
              <FileText className="h-4 w-4 text-indigo-500" />
              Resume PDF Storage
            </p>
            <p className="mt-1 text-zinc-500">
              Phase 4 wires Supabase Storage <code>resumes</code> bucket upload + live PDF parsing.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 p-3 text-xs dark:border-zinc-800">
            <p className="flex items-center gap-1.5 font-semibold">
              <Video className="h-4 w-4 text-emerald-500" />
              60-Sec Video Intro
            </p>
            <p className="mt-1 truncate text-zinc-500">{p.introVideoUrl}</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
