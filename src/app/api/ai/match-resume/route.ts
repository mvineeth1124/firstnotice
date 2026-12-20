import { NextRequest, NextResponse } from "next/server";
import { matchResumeWithAi } from "@/lib/ai/client";
import { MatchResumeRequestSchema } from "@/lib/ai/schemas";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = MatchResumeRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await matchResumeWithAi(parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to evaluate resume match" },
      { status: 500 }
    );
  }
}
