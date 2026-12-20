import { JobFeed } from "@/components/job-feed";
import { DEMO_CANDIDATE_PROFILE, MOCK_JOBS } from "@/lib/mock-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { JobListing } from "@/lib/types/job";

interface SupabaseJobRow {
  id: string;
  source: JobListing["source"];
  external_id: string;
  company: string;
  company_domain: string | null;
  title: string;
  description: string;
  location_raw: string | null;
  wfh_classification: JobListing["wfhClassification"];
  is_internship: boolean;
  is_paid_internship: boolean | null;
  visa_eor_tag: JobListing["visaEorTag"];
  timezone_overlap: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: JobListing["salaryCurrency"] | null;
  salary_period: JobListing["salaryPeriod"] | null;
  skills_required: string[] | null;
  apply_url: string;
  is_direct_post: boolean;
  smart_gate_prompt: string | null;
  posted_at: string;
  status: JobListing["status"];
  expires_at: string;
}

function mapRowToJob(row: SupabaseJobRow): JobListing {
  return {
    id: row.id,
    source: row.source,
    externalId: row.external_id,
    company: row.company,
    companyDomain: row.company_domain ?? "",
    title: row.title,
    description: row.description,
    locationRaw: row.location_raw ?? "Remote",
    wfhClassification: row.wfh_classification,
    isInternship: row.is_internship,
    isPaidInternship: row.is_paid_internship,
    visaEorTag: row.visa_eor_tag,
    timezoneOverlap: row.timezone_overlap,
    salaryMin: row.salary_min,
    salaryMax: row.salary_max,
    salaryCurrency: row.salary_currency ?? "USD",
    salaryPeriod: row.salary_period ?? "year",
    skillsRequired: row.skills_required ?? [],
    applyUrl: row.apply_url,
    isDirectPost: row.is_direct_post,
    smartGatePrompt: row.smart_gate_prompt ?? undefined,
    postedAt: row.posted_at,
    status: row.status,
    expiresAt: row.expires_at,
  };
}

export default async function HomePage() {
  let jobs: JobListing[] = MOCK_JOBS;

  try {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("jobs")
        .select(
          "id,source,external_id,company,company_domain,title,description,location_raw,wfh_classification,is_internship,is_paid_internship,visa_eor_tag,timezone_overlap,salary_min,salary_max,salary_currency,salary_period,skills_required,apply_url,is_direct_post,smart_gate_prompt,posted_at,status,expires_at"
        )
        .in("status", ["active", "actively_reviewing"])
        .order("posted_at", { ascending: false })
        .limit(40);

      if (data && data.length > 0) {
        jobs = (data as SupabaseJobRow[]).map(mapRowToJob);
      }
    }
  } catch {
    jobs = MOCK_JOBS;
  }

  return <JobFeed initialJobs={jobs} profile={DEMO_CANDIDATE_PROFILE} />;
}
