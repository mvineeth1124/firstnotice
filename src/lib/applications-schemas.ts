import { z } from "zod";

export const ApplicationStatusSchema = z.enum([
  "saved",
  "applied",
  "shortlisted",
  "interview",
  "offer",
  "rejected",
]);

export type ApplicationStatus = z.infer<typeof ApplicationStatusSchema>;

export const UpdateApplicationStatusSchema = z.object({
  application_id: z.string().min(1),
  status: ApplicationStatusSchema,
  recruiter_note: z.string().max(1000).optional().default(""),
  candidate_email: z.string().email().optional(),
  candidate_name: z.string().optional(),
  company: z.string().optional(),
  job_title: z.string().optional(),
});

export type UpdateApplicationStatusRequest = z.infer<
  typeof UpdateApplicationStatusSchema
>;

export const BatchApplicationItemSchema = z.object({
  job_id: z.string().min(1),
  match_score: z.number().int().min(0).max(100).optional(),
  tailored_cover_letter: z.string().optional(),
  smart_gate_answer: z.string().optional(),
  proof_of_work_used: z.string().optional(),
  status: ApplicationStatusSchema.default("applied"),
});

export const BatchSubmitApplicationsSchema = z.object({
  applications: z.array(BatchApplicationItemSchema).min(1).max(10),
});
