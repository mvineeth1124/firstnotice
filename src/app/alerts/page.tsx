import Link from "next/link";
import { BellRing, Mail, Send, Smartphone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function AlertsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant="indigo">Phase 3 Ready • 1st Notice Engine</Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">
            Real-Time &ldquo;1st Notice&rdquo; Alerts
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Polls Greenhouse, Lever, and Ashby career boards every 15 minutes and dispatches
            deduplicated instant alerts via Web Push, Telegram, or Email.
          </p>
        </div>
        <Link href="/">
          <Button variant="outline" size="sm">
            Back to Job Radar
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <Smartphone className="h-5 w-5 text-indigo-500" />
          <h2 className="mt-2 text-sm font-semibold">Web Push (VAPID)</h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Instant mobile &amp; desktop browser push within seconds of ingestion.
          </p>
        </Card>
        <Card className="p-4">
          <Send className="h-5 w-5 text-sky-500" />
          <h2 className="mt-2 text-sm font-semibold">Telegram Bot</h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Zero-noise alerts with direct apply link + AI match score right in chat.
          </p>
        </Card>
        <Card className="p-4">
          <Mail className="h-5 w-5 text-emerald-500" />
          <h2 className="mt-2 text-sm font-semibold">Resend Email</h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Backed by <code>sent_alerts</code> unique constraint so you never get duplicates.
          </p>
        </Card>
      </div>

      <Card className="flex items-center gap-3 p-4 text-xs text-zinc-600 dark:text-zinc-400">
        <BellRing className="h-4 w-4 shrink-0 text-indigo-500" />
        <span>
          Database tables <code>alert_preferences</code> and <code>sent_alerts</code> are
          already defined in <code>supabase/migrations/0001_initial_schema.sql</code>.
          Interactive preference persistence wires up in Phase 3.
        </span>
      </Card>
    </div>
  );
}
