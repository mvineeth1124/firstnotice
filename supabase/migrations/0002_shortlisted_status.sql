-- Additive migration: support 'shortlisted' application status & recruiter_note
alter table public.applications
  drop constraint if exists applications_status_check;

alter table public.applications
  add constraint applications_status_check
  check (status in ('saved', 'applied', 'shortlisted', 'interview', 'offer', 'rejected'));

alter table public.applications
  add column if not exists recruiter_note text;
