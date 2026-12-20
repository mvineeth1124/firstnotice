import { NextRequest, NextResponse } from "next/server";
import { classifyJobWithAi } from "@/lib/ai/client";
import { ClassifyJobRequestSchema } from "@/lib/ai/schemas";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ClassifyJobRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await classifyJobWithAi(parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to classify job posting" },
      { status: 500 }
    );
  }
}
