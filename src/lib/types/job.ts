export type WfhClassification =
  | "global_india_eligible"
  | "india_wfh"
  | "visa_sponsored"
  | "hybrid_onsite"
  | "country_restricted";

export type VisaEorTag =
  | "contractor_eor_ready"
  | "visa_sponsorship"
  | "local_payroll"
  | "unclear";

export type JobSource =
  | "greenhouse"
  | "lever"
  | "ashby"
  | "adzuna"
  | "remotive"
  | "arbeitnow"
  | "direct";

export type JobStatus =
  | "active"
  | "actively_reviewing"
  | "paused"
  | "expired"
  | "closed";

export type SalaryPeriod = "year" | "month" | "hour" | "stipend_month";

export interface ProofOfWorkLink {
  label: string;
  url: string;
  type: "github" | "portfolio" | "demo" | "figma" | "case_study";
}

export interface CandidateProfile {
  id: string;
  fullName: string;
  headline: string;
  skills: string[];
  experienceLevel: "student_intern" | "entry" | "mid" | "senior";
  availability: string;
  timezone: string;
  preferredOverlaps: string[];
  workAuthorization: string;
  proofOfWorkLinks: ProofOfWorkLink[];
  introVideoUrl?: string;
  resumeSummaryText: string;
}

export interface JobListing {
  id: string;
  source: JobSource;
  externalId: string;
  company: string;
  companyDomain: string;
  companyTagline?: string;
  title: string;
  description: string;
  locationRaw: string;
  wfhClassification: WfhClassification;
  isInternship: boolean;
  isPaidInternship: boolean | null;
  visaEorTag: VisaEorTag;
  timezoneOverlap: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: "INR" | "USD" | "EUR" | "GBP";
  salaryPeriod: SalaryPeriod;
  skillsRequired: string[];
  applyUrl: string;
  isDirectPost: boolean;
  smartGatePrompt?: string;
  hiringManagerHint?: string;
  postedAt: string; // ISO string
  status: JobStatus;
  expiresAt: string; // ISO string
  initialMatchScore?: number;
}
