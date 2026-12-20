-- FirstNotice / ProofHire Database Schema (PostgreSQL / Supabase)
-- Run via Supabase SQL Editor or `supabase db push`

create extension if not exists "pgcrypto";
create extension if not exists "pg_trgm";

-- ============================================================================
-- 1. HELPER FUNCTIONS & TRIGGERS
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 2. PROFILES TABLE (Candidates, Recruiters, Admins)
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  headline text,
  role text not null default 'candidate'
    check (role in ('candidate', 'recruiter', 'admin')),
  avatar_url text,
  resume_url text,
  resume_parsed_json jsonb,
  extracted_skills text[] not null default '{}',
  proof_of_work_links jsonb not null default '[]'::jsonb,
  intro_video_url text,
  availability text default 'Immediate',
  timezone text not null default 'Asia/Kolkata',
  preferred_overlaps text[] not null default '{}',
  work_authorization text,
  company_name text,
  company_website text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_profiles_skills on public.profiles using gin (extracted_skills);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-provision profile row when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
begin
  requested_role := coalesce(new.raw_user_meta_data ->> 'role', 'candidate');
  if requested_role not in ('candidate', 'recruiter') then
    requested_role := 'candidate';
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    requested_role
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 3. JOBS TABLE (Unified ATS + Direct Postings + Cached AI Insights)
-- ============================================================================

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  source text not null
    check (source in ('greenhouse', 'lever', 'ashby', 'adzuna', 'remotive', 'arbeitnow', 'direct')),
  external_id text not null,
  company text not null,
  company_logo_url text,
  company_domain text,
  title text not null,
  description text not null,
  location_raw text,
  wfh_classification text not null
    check (wfh_classification in (
      'global_india_eligible',
      'india_wfh',
      'visa_sponsored',
      'hybrid_onsite',
      'country_restricted'
    )),
  is_internship boolean not null default false,
  is_paid_internship boolean,
  visa_eor_tag text not null default 'unclear'
    check (visa_eor_tag in ('contractor_eor_ready', 'visa_sponsorship', 'local_payroll', 'unclear')),
  timezone_overlap text not null default 'Async-friendly',
  salary_min integer,
  salary_max integer,
  salary_currency text default 'USD',
  salary_period text default 'year'
    check (salary_period in ('year', 'month', 'hour', 'stipend_month')),
  skills_required text[] not null default '{}',
  apply_url text not null,
  is_direct_post boolean not null default false,
  smart_gate_prompt text,
  recruiter_id uuid references public.profiles(id) on delete set null,

  -- Cached AI outputs (computed ONCE per job_id, never per user)
  ai_classification jsonb,
  ai_interview_prep jsonb,
  ai_processed_at timestamptz,
  scam_or_ghost_risk text not null default 'low'
    check (scam_or_ghost_risk in ('low', 'medium', 'high')),

  posted_at timestamptz not null default now(),
  status text not null default 'active'
    check (status in ('active', 'actively_reviewing', 'paused', 'expired', 'closed')),
  expires_at timestamptz not null default (now() + interval '21 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint jobs_unique_source_key unique (company, external_id, source)
);

create index if not exists idx_jobs_feed_active
  on public.jobs (status, posted_at desc)
  where status in ('active', 'actively_reviewing');
create index if not exists idx_jobs_wfh_classification on public.jobs (wfh_classification);
create index if not exists idx_jobs_is_internship on public.jobs (is_internship, is_paid_internship);
create index if not exists idx_jobs_visa_eor_tag on public.jobs (visa_eor_tag);
create index if not exists idx_jobs_expires_at on public.jobs (expires_at);
create index if not exists idx_jobs_skills on public.jobs using gin (skills_required);
create index if not exists idx_jobs_title_trgm on public.jobs using gin (title gin_trgm_ops);
create index if not exists idx_jobs_company_trgm on public.jobs using gin (company gin_trgm_ops);

create trigger trg_jobs_updated_at
  before update on public.jobs
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 4. ALERT PREFERENCES TABLE ("1st Notice" Engine)
-- ============================================================================

create table if not exists public.alert_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null default 'Primary Alert',
  keywords text[] not null default '{}',
  skills text[] not null default '{}',
  wfh_types text[] not null default '{}',
  internship_only boolean not null default false,
  paid_only boolean not null default true,
  countries_or_timezones text[] not null default '{}',
  channels text[] not null default '{email}'
    check (channels <@ array['web_push', 'telegram', 'email']::text[]),
  web_push_subscription jsonb,
  telegram_chat_id text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_alert_prefs_user on public.alert_preferences (user_id);
create index if not exists idx_alert_prefs_active on public.alert_preferences (active) where active = true;

create trigger trg_alert_prefs_updated_at
  before update on public.alert_preferences
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 5. SENT ALERTS TABLE (Deduplication Log)
-- ============================================================================

create table if not exists public.sent_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  preference_id uuid references public.alert_preferences(id) on delete set null,
  channel text not null check (channel in ('web_push', 'telegram', 'email')),
  delivery_status text not null default 'sent' check (delivery_status in ('queued', 'sent', 'failed')),
  sent_at timestamptz not null default now(),

  constraint sent_alerts_dedup unique (user_id, job_id, channel)
);

create index if not exists idx_sent_alerts_user_sent on public.sent_alerts (user_id, sent_at desc);

-- ============================================================================
-- 6. APPLICATIONS TABLE (Anti-Spam Smart Gate + Tracker)
-- ============================================================================

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  match_score integer check (match_score >= 0 and match_score <= 100),
  match_analysis jsonb,
  tailored_cover_letter text,
  smart_gate_answer text,
  proof_of_work_used text,
  status text not null default 'saved'
    check (status in ('saved', 'applied', 'shortlisted', 'interview', 'offer', 'rejected')),
  recruiter_note text,
  notes text,
  follow_up_at timestamptz,
  applied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint applications_unique_user_job unique (user_id, job_id)
);

create index if not exists idx_applications_user_status on public.applications (user_id, status);
create index if not exists idx_applications_job on public.applications (job_id);

create trigger trg_applications_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 7. RECRUITER POSTS TABLE (Direct HR / CEO Verified Postings & Shortlists)
-- ============================================================================

create table if not exists public.recruiter_posts (
  id uuid primary key default gen_random_uuid(),
  recruiter_id uuid not null references public.profiles(id) on delete cascade,
  job_id uuid unique references public.jobs(id) on delete cascade,
  company_name text not null,
  company_domain text not null,
  poster_role text not null default 'Hiring Manager'
    check (poster_role in ('CEO', 'Founder', 'HR', 'Recruiter', 'Hiring Manager')),
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'flagged', 'rejected')),
  verification_notes text,
  anti_spam_question text not null default 'In 1-2 sentences, why do you fit this role and which proof-of-work link best shows it?',
  require_proof_of_work boolean not null default true,
  shortlist_candidate_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_recruiter_posts_recruiter on public.recruiter_posts (recruiter_id);
create index if not exists idx_recruiter_posts_verification on public.recruiter_posts (verification_status);

create trigger trg_recruiter_posts_updated_at
  before update on public.recruiter_posts
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 8. AUTO-EXPIRY FUNCTION (21-Day Clean Slate)
-- ============================================================================

create or replace function public.expire_stale_jobs()
returns integer
language plpgsql
security definer
as $$
declare
  affected integer;
begin
  update public.jobs
  set status = 'expired'
  where status in ('active', 'actively_reviewing')
    and expires_at <= now();

  get diagnostics affected = row_count;
  return affected;
end;
$$;

-- ============================================================================
-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.jobs enable row level security;
alter table public.alert_preferences enable row level security;
alter table public.sent_alerts enable row level security;
alter table public.applications enable row level security;
alter table public.recruiter_posts enable row level security;

-- Helper to check admin role
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- PROFILES POLICIES
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

create policy "Recruiters can view applicant profiles for their jobs"
  on public.profiles for select
  using (
    exists (
      select 1
      from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.user_id = profiles.id
        and j.recruiter_id = auth.uid()
    )
  );

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and (
      role = (select role from public.profiles where id = auth.uid())
      or public.is_admin()
    )
  );

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id and role in ('candidate', 'recruiter'));

-- JOBS POLICIES
create policy "Public can read active jobs"
  on public.jobs for select
  using (
    status in ('active', 'actively_reviewing')
    or recruiter_id = auth.uid()
    or public.is_admin()
  );

create policy "Verified recruiters can insert direct jobs"
  on public.jobs for insert
  with check (
    is_direct_post = true
    and source = 'direct'
    and recruiter_id = auth.uid()
    and exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('recruiter', 'admin')
    )
  );

create policy "Recruiters can update own direct jobs"
  on public.jobs for update
  using (recruiter_id = auth.uid() or public.is_admin())
  with check (recruiter_id = auth.uid() or public.is_admin());

create policy "Admins can delete jobs"
  on public.jobs for delete
  using (public.is_admin());

-- ALERT PREFERENCES POLICIES
create policy "Users manage own alert preferences"
  on public.alert_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- SENT ALERTS POLICIES (Users read own; service role writes)
create policy "Users read own sent alerts"
  on public.sent_alerts for select
  using (auth.uid() = user_id or public.is_admin());

-- APPLICATIONS POLICIES
create policy "Candidates manage own applications"
  on public.applications for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Recruiters view applications to their own direct jobs"
  on public.applications for select
  using (
    exists (
      select 1 from public.jobs j
      where j.id = applications.job_id
        and j.recruiter_id = auth.uid()
    )
  );

-- RECRUITER POSTS POLICIES
create policy "Recruiters manage own posts"
  on public.recruiter_posts for all
  using (auth.uid() = recruiter_id or public.is_admin())
  with check (auth.uid() = recruiter_id or public.is_admin());

create policy "Public can read verified recruiter posts metadata"
  on public.recruiter_posts for select
  using (verification_status = 'verified');

-- ============================================================================
-- 10. STORAGE BUCKET FOR RESUMES
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'resumes',
  'resumes',
  false,
  5242880,
  array['application/pdf']
)
on conflict (id) do nothing;

create policy "Users upload own resume PDF"
  on storage.objects for insert
  with check (
    bucket_id = 'resumes'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users read own resume PDF"
  on storage.objects for select
  using (
    bucket_id = 'resumes'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users delete own resume PDF"
  on storage.objects for delete
  using (
    bucket_id = 'resumes'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
