"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Mail, ShieldCheck, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { cn } from "@/lib/utils";

export default function LoginPage() {
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<"candidate" | "recruiter">("candidate");
  const [status, setStatus] = React.useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = React.useState("");
  const supabaseReady = isSupabaseConfigured();

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setStatus("error");
      setMessage(
        "Supabase keys are not configured yet in .env.local. Use Demo Mode below to explore Phase 1."
      );
      return;
    }

    setStatus("sending");
    setMessage("");

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: { role },
      },
    });

    if (error) {
      setStatus("error");
      setMessage(error.message);
      return;
    }

    setStatus("sent");
    setMessage(`Magic sign-in link sent to ${email}. Check your inbox.`);
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <Card className="p-6 sm:p-7">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Zap className="h-4 w-4 fill-current" />
          </span>
          <div>
            <h1 className="text-lg font-bold">Sign in to FirstNotice</h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Passwordless Supabase Auth for Candidates &amp; Recruiters
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-950">
          {(["candidate", "recruiter"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setRole(item)}
              className={cn(
                "cursor-pointer rounded-lg py-2 text-xs font-semibold capitalize transition-colors",
                role === item
                  ? "bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400"
              )}
            >
              {item === "candidate" ? "Job Seeker / Student" : "Recruiter / CEO"}
            </button>
          ))}
        </div>

        <form onSubmit={handleMagicLink} className="mt-5 space-y-4">
          <div>
            <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Work or Student Email
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="h-11 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
              />
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={status === "sending"}>
            {status === "sending" ? "Sending Magic Link..." : "Send Magic Sign-In Link"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        {message && (
          <div
            className={cn(
              "mt-4 flex items-start gap-2 rounded-xl border p-3 text-xs",
              status === "sent"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
            )}
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {!supabaseReady && (
          <div className="mt-5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950">
            <p className="flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-200">
              <ShieldCheck className="h-4 w-4 text-indigo-500" />
              Local Preview Mode Active
            </p>
            <p className="mt-1 text-zinc-500 dark:text-zinc-400">
              Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in <code>.env.local</code> to enable
              live Supabase authentication.
            </p>
            <Link href="/" className="mt-3 block">
              <Button variant="outline" size="sm" className="w-full">
                Continue to Job Radar
              </Button>
            </Link>
          </div>
        )}
      </Card>
    </div>
  );
}
