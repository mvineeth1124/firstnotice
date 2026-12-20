import type { z } from "zod";
import {
  getCachedInterviewPrep,
  getCachedJobClassification,
  setCachedInterviewPrep,
  setCachedJobClassification,
} from "./cache";
import {
  mockClassifyJob,
  mockGenerateOutreach,
  mockInterviewPrep,
  mockMatchResume,
} from "./mock-handlers";
import {
  type AiApiResponse,
  type ClassifyJobRequest,
  type GenerateOutreachRequest,
  type InterviewPrepRequest,
  type InterviewPrepResult,
  type JobClassification,
  type MatchResumeRequest,
  type OutreachGeneration,
  type ResumeMatchResult,
  InterviewPrepSchema,
  JobClassificationSchema,
  OutreachGenerationSchema,
  ResumeMatchSchema,
} from "./schemas";

type ActiveProvider = "gemini" | "anthropic" | "mock";

function resolveAiProvider(): ActiveProvider {
  const configured = process.env.AI_PROVIDER?.toLowerCase();
  if (configured === "mock") return "mock";
  if (configured === "gemini" && process.env.GEMINI_API_KEY) return "gemini";
  if (configured === "anthropic" && process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return "mock";
}

function stripMarkdownFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

async function callGeminiJson(systemPrompt: string, userPrompt: string): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY missing");

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    }),
  });

  if (response.status === 429) {
    throw new Error("RATE_LIMITED");
  }
  if (!response.ok) {
    throw new Error(`GEMINI_HTTP_${response.status}`);
  }

  const json = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("EMPTY_AI_RESPONSE");

  return JSON.parse(stripMarkdownFences(text));
}

async function callAnthropicJson(systemPrompt: string, userPrompt: string): Promise<unknown> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY missing");

  const model = process.env.ANTHROPIC_MODEL || "claude-3-5-haiku-latest";
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 1400,
      temperature: 0.2,
      system: `${systemPrompt}\nReturn ONLY valid JSON with no markdown fences.`,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });

  if (response.status === 429) {
    throw new Error("RATE_LIMITED");
  }
  if (!response.ok) {
    throw new Error(`ANTHROPIC_HTTP_${response.status}`);
  }

  const json = (await response.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  const text = json.content?.find((c) => c.type === "text")?.text;
  if (!text) throw new Error("EMPTY_AI_RESPONSE");

  return JSON.parse(stripMarkdownFences(text));
}

async function executeStructuredPrompt<T>(
  schema: z.ZodType<T>,
  systemPrompt: string,
  userPrompt: string,
  fallbackFn: () => T
): Promise<AiApiResponse<T>> {
  const provider = resolveAiProvider();
  if (provider === "mock") {
    return {
      data: schema.parse(fallbackFn()),
      meta: {
        source: "mock_fallback",
        provider: "mock",
        fallback_reason: "AI_PROVIDER=mock or API key not configured",
      },
    };
  }

  try {
    const raw =
      provider === "gemini"
        ? await callGeminiJson(systemPrompt, userPrompt)
        : await callAnthropicJson(systemPrompt, userPrompt);

    const validated = schema.parse(raw);
    return {
      data: validated,
      meta: { source: "live_ai", provider },
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : "UNKNOWN_AI_ERROR";
    return {
      data: schema.parse(fallbackFn()),
      meta: {
        source: "mock_fallback",
        provider,
        fallback_reason: reason,
      },
    };
  }
}

export async function classifyJobWithAi(
  input: ClassifyJobRequest
): Promise<AiApiResponse<JobClassification>> {
  if (input.job_id) {
    const cached = await getCachedJobClassification(input.job_id);
    if (cached) {
      return {
        data: cached,
        meta: { source: "cache", provider: resolveAiProvider() },
      };
    }
  }

  const systemPrompt = `You are a strict remote job eligibility classifier for Indian and global candidates.
Analyze the job posting and output strict JSON matching this shape:
{
  "wfh_eligibility": "global_india_eligible" | "india_only" | "country_restricted" | "onsite_hybrid",
  "is_paid_internship": boolean,
  "visa_or_eor_status": "visa_sponsored" | "contractor_eor_ready" | "local_only" | "unclear",
  "timezone_overlap": string,
  "extracted_salary_band": { "min": number|null, "max": number|null, "currency": string, "period": "year"|"month"|"hour"|"stipend_month" },
  "scam_or_ghost_risk": "low" | "medium" | "high",
  "risk_reason": string (optional)
}
Be conservative: never mark US-only or EU-only remote as global_india_eligible.`;

  const userPrompt = JSON.stringify({
    title: input.title,
    company: input.company,
    location_raw: input.location_raw,
    description: input.description.slice(0, 6000),
  });

  const result = await executeStructuredPrompt(
    JobClassificationSchema,
    systemPrompt,
    userPrompt,
    () => mockClassifyJob(input)
  );

  if (input.job_id) {
    await setCachedJobClassification(input.job_id, result.data);
  }

  return result;
}

export async function matchResumeWithAi(
  input: MatchResumeRequest
): Promise<AiApiResponse<ResumeMatchResult>> {
  const systemPrompt = `You are an ATS and Proof-of-Work resume match engine.
Return strict JSON:
{
  "match_score": integer 0-100,
  "matched_skills": string[],
  "missing_skills": string[],
  "bullet_rewrite_suggestions": string[] (2-4 concrete, non-generic suggestions),
  "extracted_profile": {
    "skills": string[],
    "experience_level": "student_intern" | "entry" | "mid" | "senior",
    "highlighted_projects": string[]
  }
}`;

  const userPrompt = JSON.stringify({
    job_title: input.job_title,
    required_skills: input.required_skills,
    job_description: input.job_description.slice(0, 4500),
    candidate_skills: input.candidate_skills,
    resume_text: input.resume_text.slice(0, 4500),
  });

  return executeStructuredPrompt(
    ResumeMatchSchema,
    systemPrompt,
    userPrompt,
    () => mockMatchResume(input)
  );
}

export async function generateOutreachWithAi(
  input: GenerateOutreachRequest
): Promise<AiApiResponse<OutreachGeneration>> {
  const systemPrompt = `You write high-signal, zero-fluff, human-sounding job outreach anchored in proof-of-work links.
Return strict JSON:
{
  "match_score": integer 0-100,
  "smart_gate_answer": string (crisp 2-sentence answer to the Smart Gate prompt),
  "cover_letter": string (concise, tailored 2-3 paragraph cover letter referencing proof-of-work URLs),
  "linkedin_dm": string (MUST be <= 300 characters, no buzzwords),
  "cold_email": {
    "subject": string,
    "body": string (4-5 concise lines referencing the candidate's live project URLs)
  }
}`;

  const userPrompt = JSON.stringify({
    company: input.company,
    job_title: input.job_title,
    required_skills: input.required_skills,
    smart_gate_prompt: input.smart_gate_prompt,
    job_description: input.job_description.slice(0, 3500),
    candidate_name: input.candidate_name,
    candidate_headline: input.candidate_headline,
    candidate_skills: input.candidate_skills,
    resume_text: input.resume_text?.slice(0, 2000),
    proof_of_work_links: input.proof_of_work_links,
  });

  return executeStructuredPrompt(
    OutreachGenerationSchema,
    systemPrompt,
    userPrompt,
    () => mockGenerateOutreach(input)
  );
}

export async function generateInterviewPrepWithAi(
  input: InterviewPrepRequest
): Promise<AiApiResponse<InterviewPrepResult>> {
  const cached = await getCachedInterviewPrep(input.job_id);
  if (cached) {
    return {
      data: cached,
      meta: { source: "cache", provider: resolveAiProvider() },
    };
  }

  const systemPrompt = `You generate the top 5 most likely screening/technical interview questions tailored to a specific job description.
Return strict JSON:
{
  "questions": [
    {
      "question": string,
      "category": "hr_screening" | "technical" | "system_design" | "proof_of_work",
      "answer_hint": string
    }
  ] (exactly 5 items)
}`;

  const userPrompt = JSON.stringify({
    company: input.company,
    job_title: input.job_title,
    job_description: input.job_description.slice(0, 5000),
  });

  const result = await executeStructuredPrompt(
    InterviewPrepSchema,
    systemPrompt,
    userPrompt,
    () => mockInterviewPrep(input)
  );

  await setCachedInterviewPrep(input.job_id, result.data);
  return result;
}
