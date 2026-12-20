import { z } from "zod";

// ============================================================================
// 1. AI Job Classifier (/api/ai/classify-job)
// ============================================================================

export const ClassifyJobRequestSchema = z.object({
  job_id: z.string().min(1).optional(),
  title: z.string().min(2),
  company: z.string().min(1),
  location_raw: z.string().optional().default(""),
  description: z.string().min(20),
});

export const JobClassificationSchema = z.object({
  wfh_eligibility: z.enum([
    "global_india_eligible",
    "india_only",
    "country_restricted",
    "onsite_hybrid",
  ]),
  is_paid_internship: z.boolean(),
  visa_or_eor_status: z.enum([
    "visa_sponsored",
    "contractor_eor_ready",
    "local_only",
    "unclear",
  ]),
  timezone_overlap: z.string().min(2).max(80),
  extracted_salary_band: z.object({
    min: z.number().nullable(),
    max: z.number().nullable(),
    currency: z.string().min(3).max(5),
    period: z.enum(["year", "month", "hour", "stipend_month"]),
  }),
  scam_or_ghost_risk: z.enum(["low", "medium", "high"]),
  risk_reason: z.string().optional(),
});

export type ClassifyJobRequest = z.infer<typeof ClassifyJobRequestSchema>;
export type JobClassification = z.infer<typeof JobClassificationSchema>;

// ============================================================================
// 2. AI Resume Parser & Match Engine (/api/ai/match-resume)
// ============================================================================

export const MatchResumeRequestSchema = z.object({
  job_id: z.string().min(1),
  job_title: z.string().min(2),
  job_description: z.string().min(20),
  required_skills: z.array(z.string()).optional().default([]),
  resume_text: z.string().min(20),
  candidate_skills: z.array(z.string()).optional().default([]),
});

export const ResumeMatchSchema = z.object({
  match_score: z.number().int().min(0).max(100),
  matched_skills: z.array(z.string()),
  missing_skills: z.array(z.string()),
  bullet_rewrite_suggestions: z.array(z.string()).min(2).max(4),
  extracted_profile: z.object({
    skills: z.array(z.string()),
    experience_level: z.enum(["student_intern", "entry", "mid", "senior"]),
    highlighted_projects: z.array(z.string()),
  }),
});

export type MatchResumeRequest = z.infer<typeof MatchResumeRequestSchema>;
export type ResumeMatchResult = z.infer<typeof ResumeMatchSchema>;

// ============================================================================
// 3. AI Outreach & Smart Gate Assistant (/api/ai/generate-outreach)
// ============================================================================

export const GenerateOutreachRequestSchema = z.object({
  job_id: z.string().min(1),
  company: z.string().min(1),
  job_title: z.string().min(2),
  job_description: z.string().min(20),
  required_skills: z.array(z.string()).optional().default([]),
  smart_gate_prompt: z.string().optional(),
  candidate_name: z.string().min(1),
  candidate_headline: z.string().optional().default("Full-Stack Builder"),
  candidate_skills: z.array(z.string()).default([]),
  resume_text: z.string().optional(),
  proof_of_work_links: z
    .array(
      z.object({
        label: z.string(),
        url: z.string(),
        type: z.string(),
      })
    )
    .default([]),
});

export const OutreachGenerationSchema = z.object({
  match_score: z.number().int().min(0).max(100),
  smart_gate_answer: z.string().min(20).max(500),
  cover_letter: z.string().min(40).max(2000),
  linkedin_dm: z.string().min(20).max(300),
  cold_email: z.object({
    subject: z.string().min(5).max(140),
    body: z.string().min(30).max(1200),
  }),
});

export type GenerateOutreachRequest = z.infer<typeof GenerateOutreachRequestSchema>;
export type OutreachGeneration = z.infer<typeof OutreachGenerationSchema>;

// ============================================================================
// 4. AI Per-Job Interview Prep (/api/ai/interview-prep)
// ============================================================================

export const InterviewPrepRequestSchema = z.object({
  job_id: z.string().min(1),
  company: z.string().min(1),
  job_title: z.string().min(2),
  job_description: z.string().min(20),
});

export const InterviewPrepQuestionSchema = z.object({
  question: z.string().min(10),
  category: z.enum(["hr_screening", "technical", "system_design", "proof_of_work"]),
  answer_hint: z.string().min(10),
});

export const InterviewPrepSchema = z.object({
  questions: z.array(InterviewPrepQuestionSchema).length(5),
});

export type InterviewPrepRequest = z.infer<typeof InterviewPrepRequestSchema>;
export type InterviewPrepResult = z.infer<typeof InterviewPrepSchema>;

// ============================================================================
// Shared API Response Envelope
// ============================================================================

export interface AiResponseMeta {
  source: "cache" | "live_ai" | "mock_fallback";
  provider: "gemini" | "anthropic" | "mock";
  fallback_reason?: string;
}

export interface AiApiResponse<T> {
  data: T;
  meta: AiResponseMeta;
}
