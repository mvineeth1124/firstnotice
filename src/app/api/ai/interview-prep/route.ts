import { NextRequest, NextResponse } from "next/server";
import { generateInterviewPrepWithAi } from "@/lib/ai/client";
import { InterviewPrepRequestSchema } from "@/lib/ai/schemas";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = InterviewPrepRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await generateInterviewPrepWithAi(parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to generate interview prep" },
      { status: 500 }
    );
  }
}
