import { createClient } from "@supabase/supabase-js";
import type { InterviewPrepResult, JobClassification } from "./schemas";

// In-memory cache keeps mock/local mode fast and prevents duplicate AI calls
// during a single server runtime when Supabase keys aren't configured yet.
const classificationMemoryCache = new Map<string, JobClassification>();
const interviewPrepMemoryCache = new Map<string, InterviewPrepResult>();

function getServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey || url.includes("your-project-ref")) {
    return null;
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getCachedJobClassification(
  jobId: string
): Promise<JobClassification | null> {
  if (classificationMemoryCache.has(jobId)) {
    return classificationMemoryCache.get(jobId) ?? null;
  }

  const supabase = getServiceRoleClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("jobs")
    .select("ai_classification")
    .eq("id", jobId)
    .maybeSingle();

  if (data?.ai_classification) {
    const parsed = data.ai_classification as JobClassification;
    classificationMemoryCache.set(jobId, parsed);
    return parsed;
  }
  return null;
}

export async function setCachedJobClassification(
  jobId: string,
  classification: JobClassification
): Promise<void> {
  classificationMemoryCache.set(jobId, classification);

  const supabase = getServiceRoleClient();
  if (!supabase) return;

  await supabase
    .from("jobs")
    .update({
      ai_classification: classification,
      scam_or_ghost_risk: classification.scam_or_ghost_risk,
      ai_processed_at: new Date().toISOString(),
    })
    .eq("id", jobId);
}

export async function getCachedInterviewPrep(
  jobId: string
): Promise<InterviewPrepResult | null> {
  if (interviewPrepMemoryCache.has(jobId)) {
    return interviewPrepMemoryCache.get(jobId) ?? null;
  }

  const supabase = getServiceRoleClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("jobs")
    .select("ai_interview_prep")
    .eq("id", jobId)
    .maybeSingle();

  if (data?.ai_interview_prep) {
    const parsed = data.ai_interview_prep as InterviewPrepResult;
    interviewPrepMemoryCache.set(jobId, parsed);
    return parsed;
  }
  return null;
}

export async function setCachedInterviewPrep(
  jobId: string,
  prep: InterviewPrepResult
): Promise<void> {
  interviewPrepMemoryCache.set(jobId, prep);

  const supabase = getServiceRoleClient();
  if (!supabase) return;

  await supabase
    .from("jobs")
    .update({
      ai_interview_prep: prep,
      ai_processed_at: new Date().toISOString(),
    })
    .eq("id", jobId);
}
