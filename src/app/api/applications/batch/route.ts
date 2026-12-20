import { NextRequest, NextResponse } from "next/server";
import { BatchSubmitApplicationsSchema } from "@/lib/applications-schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = BatchSubmitApplicationsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid application batch payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({
        ok: true,
        count: parsed.data.applications.length,
        saved_to_db: false,
        meta: "mock_fallback",
      });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({
        ok: true,
        count: parsed.data.applications.length,
        saved_to_db: false,
        meta: "mock_fallback",
      });
    }

    const nowIso = new Date().toISOString();
    const rows = parsed.data.applications.map((item) => ({
      user_id: user.id,
      job_id: item.job_id,
      match_score: item.match_score ?? null,
      tailored_cover_letter: item.tailored_cover_letter ?? null,
      smart_gate_answer: item.smart_gate_answer ?? null,
      proof_of_work_used: item.proof_of_work_used ?? null,
      status: item.status,
      applied_at: item.status === "applied" ? nowIso : null,
    }));

    const { error } = await supabase
      .from("applications")
      .upsert(rows, { onConflict: "user_id,job_id" });

    if (error) {
      return NextResponse.json({
        ok: true,
        count: parsed.data.applications.length,
        saved_to_db: false,
        meta: "mock_fallback",
        reason: error.message,
      });
    }

    return NextResponse.json({
      ok: true,
      count: rows.length,
      saved_to_db: true,
      meta: "supabase",
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to submit application batch" },
      { status: 500 }
    );
  }
}
