import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { UpdateApplicationStatusSchema } from "@/lib/applications-schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function getServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || url.includes("your-project-ref")) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = UpdateApplicationStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid status update payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      application_id,
      status,
      recruiter_note,
      candidate_email,
      candidate_name,
      company,
      job_title,
    } = parsed.data;

    let resolvedCompany = company || "Hiring Team";
    let resolvedTitle = job_title || "Open Role";
    let resolvedEmail = candidate_email || "candidate@example.dev";
    let resolvedName = candidate_name || "Candidate";
    let dbUpdated = false;

    // Persist to Supabase when configured and application_id is a real UUID
    const adminClient = getServiceRoleClient();
    const sessionClient = await createSupabaseServerClient();
    const db = adminClient ?? sessionClient;

    if (db && isUuid(application_id)) {
      const { data: appRow } = await db
        .from("applications")
        .select(
          "id, user_id, job:jobs(company, title), candidate:profiles(email, full_name)"
        )
        .eq("id", application_id)
        .maybeSingle();

      if (appRow) {
        const jobData = Array.isArray(appRow.job) ? appRow.job[0] : appRow.job;
        const candData = Array.isArray(appRow.candidate)
          ? appRow.candidate[0]
          : appRow.candidate;
        if (jobData?.company) resolvedCompany = jobData.company;
        if (jobData?.title) resolvedTitle = jobData.title;
        if (candData?.email) resolvedEmail = candData.email;
        if (candData?.full_name) resolvedName = candData.full_name;
      }

      const { error: updateError } = await db
        .from("applications")
        .update({
          status,
          recruiter_note: recruiter_note || null,
        })
        .eq("id", application_id);

      if (!updateError) {
        dbUpdated = true;
      }
    }

    const shouldNotify = status === "shortlisted" || status === "interview";
    if (!shouldNotify) {
      return NextResponse.json({
        ok: true,
        application_id,
        status,
        recruiter_note,
        db_updated: dbUpdated,
        email_sent: false,
        meta: "status_updated_no_email",
      });
    }

    const subject =
      status === "interview"
        ? `Interview invitation from ${resolvedCompany} — ${resolvedTitle}`
        : `Your application was shortlisted by ${resolvedCompany}!`;

    const textBody = [
      `Hi ${resolvedName},`,
      ``,
      `Your application was shortlisted by ${resolvedCompany}! (${resolvedTitle})`,
      recruiter_note
        ? `\nRecruiter note / next steps:\n"${recruiter_note}"`
        : `\nThe hiring team is reviewing your Proof-of-Work links and will follow up with next steps shortly.`,
      ``,
      `— FirstNotice Proof-of-Work Hiring`,
    ].join("\n");

    const resendKey = process.env.RESEND_API_KEY;
    const fromEmail =
      process.env.RESEND_FROM_EMAIL || "FirstNotice Alerts <alerts@firstnotice.dev>";

    if (!resendKey) {
      return NextResponse.json({
        ok: true,
        application_id,
        status,
        recruiter_note,
        db_updated: dbUpdated,
        email_sent: false,
        meta: "mock_fallback",
        email_preview: {
          to: resolvedEmail,
          from: fromEmail,
          subject,
          text: textBody,
        },
      });
    }

    try {
      const resendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [resolvedEmail],
          subject,
          text: textBody,
        }),
      });

      if (!resendRes.ok) {
        const errText = await resendRes.text();
        return NextResponse.json({
          ok: true,
          application_id,
          status,
          recruiter_note,
          db_updated: dbUpdated,
          email_sent: false,
          meta: "mock_fallback",
          fallback_reason: `RESEND_HTTP_${resendRes.status}: ${errText.slice(0, 140)}`,
          email_preview: {
            to: resolvedEmail,
            from: fromEmail,
            subject,
            text: textBody,
          },
        });
      }

      const resendJson = (await resendRes.json()) as { id?: string };
      return NextResponse.json({
        ok: true,
        application_id,
        status,
        recruiter_note,
        db_updated: dbUpdated,
        email_sent: true,
        email_id: resendJson.id ?? null,
        meta: "resend",
      });
    } catch (err) {
      return NextResponse.json({
        ok: true,
        application_id,
        status,
        recruiter_note,
        db_updated: dbUpdated,
        email_sent: false,
        meta: "mock_fallback",
        fallback_reason: err instanceof Error ? err.message : "RESEND_NETWORK_ERROR",
        email_preview: {
          to: resolvedEmail,
          from: fromEmail,
          subject,
          text: textBody,
        },
      });
    }
  } catch {
    return NextResponse.json(
      { error: "Failed to update application status" },
      { status: 500 }
    );
  }
}
