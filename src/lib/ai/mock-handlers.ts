import {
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

const KNOWN_SKILLS = [
  "TypeScript",
  "JavaScript",
  "Next.js",
  "React",
  "Node.js",
  "PostgreSQL",
  "Supabase",
  "Python",
  "FastAPI",
  "Tailwind CSS",
  "Docker",
  "Kubernetes",
  "AWS",
  "GraphQL",
  "Redis",
  "Go",
  "Rust",
  "Figma",
  "SQL",
  "LLM",
  "AI Agents",
  "React Native",
  "Playwright",
];

function extractSkillsFromText(text: string): string[] {
  const lower = text.toLowerCase();
  return KNOWN_SKILLS.filter((skill) => {
    const token = skill.toLowerCase();
    if (token === "go") {
      return /\bgolang\b|\bgo\b/i.test(text);
    }
    return lower.includes(token);
  });
}

export function mockClassifyJob(input: ClassifyJobRequest): JobClassification {
  const corpus = `${input.title} ${input.location_raw} ${input.description}`.toLowerCase();

  let wfh_eligibility: JobClassification["wfh_eligibility"] = "onsite_hybrid";
  if (
    corpus.includes("anywhere") ||
    corpus.includes("worldwide") ||
    corpus.includes("global remote") ||
    corpus.includes("india eligible") ||
    corpus.includes("async") ||
    corpus.includes("deel")
  ) {
    wfh_eligibility = "global_india_eligible";
  } else if (
    corpus.includes("india remote") ||
    corpus.includes("remote (india)") ||
    corpus.includes("india wfh") ||
    corpus.includes("ist")
  ) {
    wfh_eligibility = "india_only";
  } else if (corpus.includes("us only") || corpus.includes("eu only")) {
    wfh_eligibility = "country_restricted";
  }

  const isIntern = corpus.includes("intern");
  const isUnpaid = corpus.includes("unpaid") || corpus.includes("without stipend");
  const is_paid_internship = isIntern && !isUnpaid;

  let visa_or_eor_status: JobClassification["visa_or_eor_status"] = "unclear";
  if (corpus.includes("visa sponsor") || corpus.includes("relocation")) {
    visa_or_eor_status = "visa_sponsored";
  } else if (
    corpus.includes("eor") ||
    corpus.includes("deel") ||
    corpus.includes("remote.com") ||
    corpus.includes("contractor")
  ) {
    visa_or_eor_status = "contractor_eor_ready";
  } else if (corpus.includes("local payroll") || corpus.includes("in-office")) {
    visa_or_eor_status = "local_only";
  }

  let timezone_overlap = "Async-friendly";
  if (corpus.includes("est")) timezone_overlap = "4 hrs overlap EST";
  else if (corpus.includes("pst")) timezone_overlap = "3 hrs overlap PST";
  else if (corpus.includes("cet") || corpus.includes("europe"))
    timezone_overlap = "4 hrs overlap CET";
  else if (corpus.includes("ist") || wfh_eligibility === "india_only")
    timezone_overlap = "IST Core Hours";

  let scam_or_ghost_risk: JobClassification["scam_or_ghost_risk"] = "low";
  let risk_reason: string | undefined;
  if (isUnpaid || corpus.includes("registration fee") || corpus.includes("whatsapp only")) {
    scam_or_ghost_risk = "high";
    risk_reason = "Unpaid or unverified off-platform application pattern detected.";
  } else if (!corpus.includes("$") && !corpus.includes("inr") && !corpus.includes("₹") && !corpus.includes("€")) {
    scam_or_ghost_risk = "medium";
    risk_reason = "Compensation band not explicitly disclosed in JD.";
  }

  return JobClassificationSchema.parse({
    wfh_eligibility,
    is_paid_internship,
    visa_or_eor_status,
    timezone_overlap,
    extracted_salary_band: {
      min: isIntern ? 35000 : 85000,
      max: isIntern ? 60000 : 130000,
      currency: wfh_eligibility === "india_only" ? "INR" : "USD",
      period: isIntern ? "stipend_month" : "year",
    },
    scam_or_ghost_risk,
    risk_reason,
  });
}

export function mockMatchResume(input: MatchResumeRequest): ResumeMatchResult {
  const resumeSkills = Array.from(
    new Set([...input.candidate_skills, ...extractSkillsFromText(input.resume_text)])
  );
  const jdSkills = Array.from(
    new Set([
      ...input.required_skills,
      ...extractSkillsFromText(`${input.job_title} ${input.job_description}`),
    ])
  );

  const resumeLower = new Set(resumeSkills.map((s) => s.toLowerCase()));
  const matched_skills = jdSkills.filter((skill) => resumeLower.has(skill.toLowerCase()));
  const missing_skills = jdSkills.filter((skill) => !resumeLower.has(skill.toLowerCase()));

  const ratio = jdSkills.length > 0 ? matched_skills.length / jdSkills.length : 0.72;
  const match_score = Math.min(96, Math.max(42, Math.round(48 + ratio * 46)));

  const topMissing = missing_skills.slice(0, 2);
  const suggestions = [
    `Lead your top project bullet with measurable impact (latency, users, or conversion) using ${
      matched_skills[0] ?? "your primary stack"
    } to align with "${input.job_title}".`,
    topMissing.length > 0
      ? `Add concrete hands-on evidence or a small weekend repo demonstrating ${topMissing.join(
          " & "
        )} to close the ATS keyword gap.`
      : `Highlight your async remote collaboration, PR velocity, and production debugging experience clearly near the top.`,
    `Include clickable live demo and GitHub repo links inline next to your project titles so reviewers verify proof-of-work in under 15 seconds.`,
  ];

  const resumeLowerText = input.resume_text.toLowerCase();
  const experience_level: ResumeMatchResult["extracted_profile"]["experience_level"] =
    resumeLowerText.includes("senior") || resumeLowerText.includes("5+ years")
      ? "senior"
      : resumeLowerText.includes("2 years") || resumeLowerText.includes("3 years")
        ? "mid"
        : resumeLowerText.includes("intern") || resumeLowerText.includes("b.tech")
          ? "student_intern"
          : "entry";

  return ResumeMatchSchema.parse({
    match_score,
    matched_skills: matched_skills.length > 0 ? matched_skills : resumeSkills.slice(0, 4),
    missing_skills,
    bullet_rewrite_suggestions: suggestions,
    extracted_profile: {
      skills: resumeSkills.length > 0 ? resumeSkills : ["TypeScript", "React", "Next.js"],
      experience_level,
      highlighted_projects: [
        "Production SaaS / Full-Stack Web App",
        "Real-time API & Database Architecture",
      ],
    },
  });
}

export function mockGenerateOutreach(input: GenerateOutreachRequest): OutreachGeneration {
  const candidatePool = Array.from(
    new Set([
      ...input.candidate_skills,
      ...(input.resume_text ? extractSkillsFromText(input.resume_text) : []),
    ])
  );
  const jdSkills = Array.from(
    new Set([
      ...input.required_skills,
      ...extractSkillsFromText(`${input.job_title} ${input.job_description}`),
    ])
  );
  const candidateLower = new Set(candidatePool.map((s) => s.toLowerCase()));
  const matched = jdSkills.filter((s) => candidateLower.has(s.toLowerCase()));
  const ratio = jdSkills.length > 0 ? matched.length / jdSkills.length : 0.74;
  const match_score = Math.min(96, Math.max(48, Math.round(50 + ratio * 45)));

  const topSkills =
    (matched.length > 0 ? matched : candidatePool).slice(0, 3).join(", ") ||
    "Next.js, TypeScript, and PostgreSQL";
  const primaryLink = input.proof_of_work_links[0]?.url ?? "https://github.com/candidate/shipped-project";
  const secondaryLink = input.proof_of_work_links[1]?.url;

  const smart_gate_answer = `I have shipped production systems using ${topSkills} directly aligned with ${input.company}'s ${input.job_title} stack, and I comfortably overlap core collaboration hours. You can verify my code quality and live execution in ${primaryLink}.`;

  const cover_letter = [
    `Dear ${input.company} Hiring Team,`,
    ``,
    `I am applying for the ${input.job_title} role. With hands-on experience building production applications in ${topSkills}, I focus on shipping clean, resilient features with minimal hand-holding and clear async communication.`,
    ``,
    `Rather than relying solely on a resume, here is verifiable proof-of-work:`,
    `• ${input.proof_of_work_links[0]?.label ?? "Primary Build"}: ${primaryLink}`,
    secondaryLink
      ? `• ${input.proof_of_work_links[1]?.label ?? "Live Demo"}: ${secondaryLink}`
      : null,
    ``,
    `I would welcome the opportunity to discuss how I can contribute immediately to ${input.company}.`,
    ``,
    `Best regards,`,
    input.candidate_name,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  let linkedin_dm = `Hi! Saw ${input.company}'s ${input.job_title} opening. I build with ${topSkills} and shipped a live project here: ${primaryLink}. Would love to share a 2-min walkthrough if you're reviewing candidates.`;
  if (linkedin_dm.length > 295) {
    linkedin_dm = `Hi! Applied for ${input.job_title} at ${input.company}. Built production apps in ${topSkills} (${primaryLink}). Happy to share a quick demo!`.slice(
      0,
      295
    );
  }

  const cold_email = {
    subject: `${input.job_title} @ ${input.company} — ${input.candidate_name} (Proof-of-Work)`,
    body: [
      `Hi ${input.company} Hiring Team,`,
      ``,
      `I noticed your ${input.job_title} opening and wanted to share concrete proof-of-work rather than a generic resume. Over recent builds using ${topSkills}, I focused on fast shipping, clean API design, and reliable production UX.`,
      ``,
      `• Primary build: ${primaryLink}`,
      secondaryLink ? `• Live demo / portfolio: ${secondaryLink}` : null,
      ``,
      `I am available for smooth timezone overlap and can jump into a short technical screen anytime this week.`,
      ``,
      `Best,`,
      input.candidate_name,
    ]
      .filter((line): line is string => line !== null)
      .join("\n"),
  };

  return OutreachGenerationSchema.parse({
    match_score,
    smart_gate_answer,
    cover_letter,
    linkedin_dm,
    cold_email,
  });
}

export function mockInterviewPrep(input: InterviewPrepRequest): InterviewPrepResult {
  const skills = extractSkillsFromText(`${input.job_title} ${input.job_description}`);
  const primarySkill = skills[0] ?? "TypeScript / Full-Stack Architecture";
  const secondarySkill = skills[1] ?? "PostgreSQL & API design";

  return InterviewPrepSchema.parse({
    questions: [
      {
        question: `Walk through one live project you shipped with ${primarySkill}—what bottleneck did you hit and how did you measure the fix?`,
        category: "proof_of_work",
        answer_hint:
          "Pick a specific metric (p95 latency, bundle size, or DB query time), explain the before/after state, and reference your live repo link.",
      },
      {
        question: `How does ${input.company} benefit from your experience with ${secondarySkill} in this ${input.job_title} role?`,
        category: "technical",
        answer_hint:
          "Connect schema/indexing or state-management choices directly to product reliability and developer velocity.",
      },
      {
        question: `If you had to ship an MVP feature in 48 hours for ${input.company} with minimal specs, how would you scope and validate it?`,
        category: "system_design",
        answer_hint:
          "Demonstrate ruthless prioritization: Zod validation at boundaries, clean data model, and zero premature abstractions.",
      },
      {
        question: `How do you keep async communication tight when working across timezones with ${input.company}'s team?`,
        category: "hr_screening",
        answer_hint:
          "Mention written RFCs, Loom walkthroughs for PRs, proactive end-of-day handoffs, and overlapping core hours.",
      },
      {
        question: `Tell me about a production bug or edge case you caught late—how did you prevent it from recurring?`,
        category: "technical",
        answer_hint:
          "Focus on root-cause ownership, adding regression tests or schema constraints, and calm post-mortem discipline.",
      },
    ],
  });
}
