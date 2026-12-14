import { GoogleGenAI, Type } from '@google/genai';
import type {
  ApplicationDraft,
  ApplicationRecord,
  ApplicationStatus,
  AutoApplySettings,
  CompanyVerification,
  Internship,
  MatchScore,
  ParsedResumeData,
  SkillGapRecommendation,
  StudentProfile,
  TailoringTone,
} from '../types/internpilot.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function sanitizeExternalUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host === '169.254.169.254' ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function slugId(parts: string[]): string {
  return parts
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function computeEmbeddingSimilarity(textA: string, textB: string): Promise<number | null> {
  try {
    const ai = getGeminiClient();
    const res = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: [textA.slice(0, 4000), textB.slice(0, 4000)],
    });
    const embeddings = res.embeddings;
    if (embeddings && embeddings.length >= 2 && embeddings[0].values && embeddings[1].values) {
      const sim = cosineSimilarity(embeddings[0].values, embeddings[1].values);
      return Math.max(0, Math.min(100, Math.round(sim * 100)));
    }
    return null;
  } catch {
    return null;
  }
}

// ============================================================================
// AGENT 0: Strict Resume Extractor (Zero Fabrication Guarantee)
// ============================================================================
export async function parseResumeStructured(rawText: string): Promise<ParsedResumeData> {
  const ai = getGeminiClient();

  const resp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Extract information strictly from the uploaded student resume text below.
CRITICAL RULES:
- Extract ONLY facts explicitly present in the resume text.
- NEVER invent, guess, or assume missing details (skills, CGPA, college, projects, certifications, achievements, or URLs).
- If a field is not clearly stated, leave it as "" (string), null (number), or [] (array), and add the field name to "missingOrUnclearFields".

Resume text:
${rawText.slice(0, 22000)}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          email: { type: Type.STRING },
          phone: { type: Type.STRING },
          college: { type: Type.STRING },
          degree: { type: Type.STRING },
          branch: { type: Type.STRING },
          graduationYear: { type: Type.INTEGER, nullable: true },
          cgpa: { type: Type.NUMBER, nullable: true },
          technicalSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          programmingLanguages: { type: Type.ARRAY, items: { type: Type.STRING } },
          projects: { type: Type.ARRAY, items: { type: Type.STRING } },
          internshipExperience: { type: Type.ARRAY, items: { type: Type.STRING } },
          certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
          achievements: { type: Type.ARRAY, items: { type: Type.STRING } },
          githubUrl: { type: Type.STRING },
          linkedinUrl: { type: Type.STRING },
          missingOrUnclearFields: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'name',
          'email',
          'phone',
          'college',
          'degree',
          'branch',
          'technicalSkills',
          'programmingLanguages',
          'projects',
          'internshipExperience',
          'certifications',
          'achievements',
          'githubUrl',
          'linkedinUrl',
          'missingOrUnclearFields',
        ],
      },
    },
  });

  const parsed = JSON.parse((resp.text ?? '{}').trim()) as Partial<ParsedResumeData>;

  const missing: string[] = Array.isArray(parsed.missingOrUnclearFields)
    ? parsed.missingOrUnclearFields.map(String)
    : [];
  if (!parsed.name && !missing.includes('name')) missing.push('name');
  if (!parsed.email && !missing.includes('email')) missing.push('email');
  if (!parsed.college && !missing.includes('college')) missing.push('college');
  if (!parsed.branch && !missing.includes('branch')) missing.push('branch');
  if (!parsed.graduationYear && !missing.includes('graduationYear')) missing.push('graduationYear');
  if (parsed.cgpa === undefined || parsed.cgpa === null) {
    if (!missing.includes('cgpa')) missing.push('cgpa');
  }

  return {
    name: String(parsed.name || '').slice(0, 120),
    email: String(parsed.email || '').slice(0, 254),
    phone: String(parsed.phone || '').slice(0, 32),
    college: String(parsed.college || '').slice(0, 200),
    degree: String(parsed.degree || '').slice(0, 100),
    branch: String(parsed.branch || '').slice(0, 100),
    graduationYear:
      typeof parsed.graduationYear === 'number' && parsed.graduationYear >= 2020 && parsed.graduationYear <= 2035
        ? Math.round(parsed.graduationYear)
        : null,
    cgpa:
      typeof parsed.cgpa === 'number' && parsed.cgpa >= 0 && parsed.cgpa <= 10
        ? Number(parsed.cgpa.toFixed(2))
        : null,
    technicalSkills: Array.isArray(parsed.technicalSkills) ? parsed.technicalSkills.map(String).slice(0, 40) : [],
    programmingLanguages: Array.isArray(parsed.programmingLanguages)
      ? parsed.programmingLanguages.map(String).slice(0, 25)
      : [],
    projects: Array.isArray(parsed.projects) ? parsed.projects.map(String).slice(0, 20) : [],
    internshipExperience: Array.isArray(parsed.internshipExperience)
      ? parsed.internshipExperience.map(String).slice(0, 15)
      : [],
    certifications: Array.isArray(parsed.certifications) ? parsed.certifications.map(String).slice(0, 20) : [],
    achievements: Array.isArray(parsed.achievements) ? parsed.achievements.map(String).slice(0, 20) : [],
    githubUrl: String(parsed.githubUrl || '').slice(0, 300),
    linkedinUrl: String(parsed.linkedinUrl || '').slice(0, 300),
    missingOrUnclearFields: Array.from(new Set(missing)).slice(0, 20),
    rawText,
  };
}

// ============================================================================
// AGENT 1: Real Internship Discovery Agent (Live Search Grounding Across India)
// ============================================================================
export async function runDiscoveryAgent(params: {
  uid: string;
  roles: string[];
  locations: string[];
  branch: string;
  minStipend: number;
  workMode?: string;
  query?: string;
  sources?: string[];
}): Promise<{
  internships: Internship[];
  groundingSources: Array<{ title: string; uri: string }>;
}> {
  const ai = getGeminiClient();
  const rolesText = params.roles.length
    ? params.roles.join(', ')
    : 'Software Engineering, AI/ML, GenAI, Full Stack, Data Science';
  const locText = params.locations.length
    ? params.locations.join(', ')
    : 'Bengaluru, Hyderabad, Pune, Delhi NCR, Chennai, Remote India';
  const sourceList = params.sources?.length
    ? params.sources.join(', ')
    : 'Internshala, LinkedIn Jobs, AICTE Internship Portal, Wellfound, Indeed India, Naukri, Unstop, LetsIntern, official company career pages, government portals';
  const customQuery = params.query?.trim() ? `Specific search focus: ${params.query.trim()}.` : '';
  const todayStr = new Date().toISOString().slice(0, 10);

  const searchPrompt = `Search for real, currently open or active tech internships across India for B.Tech students (${params.branch || 'CSE / AIML / IT / ECE'}).
Target portals & company career pages: ${sourceList}.
Roles: ${rolesText}
Preferred locations: ${locText}
Work mode: ${params.workMode || 'Any'}
Minimum monthly stipend target: INR ${params.minStipend || 10000}
${customQuery}

STRICT GROUNDING RULES:
- Only include real internship opportunities found in Google Search results with genuine portal or company career URLs.
- Do NOT invent fake companies or fake job URLs.
- Prioritize paid internships in India. If stipend is unpaid or undisclosed in the source, state it explicitly as Unpaid or Unknown.`;

  const groundedResp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: searchPrompt,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const groundingChunks = groundedResp.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const groundingSources = groundingChunks
    .map((c) => c.web)
    .filter((w): w is { uri: string; title: string } => Boolean(w?.uri))
    .map((w) => ({ title: w.title || 'Verified Source', uri: sanitizeExternalUrl(w.uri) || '' }))
    .filter((w) => Boolean(w.uri))
    .slice(0, 15);

  const structureResp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Extract and normalize ONLY the real internships supported by the grounded search results and URLs below into structured JSON.
Rules:
1. Deduplicate by company + role.
2. Only use valid HTTPS URLs found in the search text or grounded source URLs list below. Never fabricate a URL.
3. Classify stipendType strictly as "Paid", "Unpaid", or "Unknown". For Paid, set stipendAmount in INR/month and stipendLabel like "₹25,000/mo". For Unpaid, set stipendAmount 0 and stipendLabel "Unpaid". For Unknown, set stipendAmount 0 and stipendLabel "Stipend Unknown".
4. Classify workMode strictly as "Remote", "Hybrid", or "Onsite".
5. Classify verificationStatus strictly as "Verified", "Needs Review", or "Suspicious".
6. Set discoveryDate to "${todayStr}".
7. Set automationSupported to false for portals requiring login, OTP, or CAPTCHA (LinkedIn, Internshala, Unstop, Workday, Naukri, Indeed) and true only for open standard web forms.

Search findings:
${groundedResp.text || ''}

Grounded source URLs:
${groundingSources.map((s) => `- ${s.title}: ${s.uri}`).join('\n')}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            company: { type: Type.STRING },
            companyDomain: { type: Type.STRING },
            location: { type: Type.STRING },
            workMode: { type: Type.STRING },
            domain: { type: Type.STRING },
            stipendAmount: { type: Type.INTEGER },
            stipendType: { type: Type.STRING },
            stipendLabel: { type: Type.STRING },
            duration: { type: Type.STRING },
            eligibility: { type: Type.STRING },
            branches: { type: Type.ARRAY, items: { type: Type.STRING } },
            graduationYears: { type: Type.ARRAY, items: { type: Type.INTEGER } },
            cgpaRequired: { type: Type.NUMBER, nullable: true },
            skillsRequired: { type: Type.ARRAY, items: { type: Type.STRING } },
            description: { type: Type.STRING },
            source: { type: Type.STRING },
            applyUrl: { type: Type.STRING },
            automationSupported: { type: Type.BOOLEAN },
            deadline: { type: Type.STRING },
            verificationStatus: { type: Type.STRING },
            verificationSummary: { type: Type.STRING },
            redFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'title',
            'company',
            'location',
            'workMode',
            'domain',
            'stipendAmount',
            'stipendType',
            'stipendLabel',
            'duration',
            'eligibility',
            'skillsRequired',
            'description',
            'source',
            'applyUrl',
            'deadline',
            'verificationStatus',
          ],
        },
      },
    },
  });

  const rawItems = JSON.parse((structureResp.text ?? '[]').trim()) as Array<Record<string, unknown>>;
  const seen = new Set<string>();
  const normalized: Internship[] = [];

  for (const item of rawItems) {
    const company = String(item.company || '').trim().slice(0, 120);
    const title = String(item.title || '').trim().slice(0, 160);
    const safeUrl = sanitizeExternalUrl(String(item.applyUrl || ''));
    if (!company || !title || !safeUrl) continue;

    const id = slugId([company, title]);
    if (!id || seen.has(id)) continue;
    seen.add(id);

    const rawWorkMode = String(item.workMode || 'Hybrid');
    const workMode =
      rawWorkMode === 'Remote' || rawWorkMode === 'Onsite' || rawWorkMode === 'Hybrid'
        ? rawWorkMode
        : 'Hybrid';

    const rawStipendType = String(item.stipendType || 'Unknown');
    const stipendType =
      rawStipendType === 'Paid' || rawStipendType === 'Unpaid' || rawStipendType === 'Unknown'
        ? rawStipendType
        : Number(item.stipendAmount) > 0
          ? 'Paid'
          : 'Unknown';

    const stipendAmount = stipendType === 'Paid' ? Math.max(0, Math.round(Number(item.stipendAmount) || 0)) : 0;
    const stipendLabel =
      stipendType === 'Paid'
        ? String(item.stipendLabel || `₹${stipendAmount.toLocaleString('en-IN')}/mo`).slice(0, 80)
        : stipendType === 'Unpaid'
          ? 'Unpaid'
          : 'Stipend Unknown';

    const rawVer = String(item.verificationStatus || 'Needs Review');
    const verificationStatus =
      rawVer === 'Verified' || rawVer === 'Needs Review' || rawVer === 'Suspicious'
        ? rawVer
        : 'Needs Review';

    normalized.push({
      id,
      title,
      company,
      companyDomain: String(item.companyDomain || '').slice(0, 160),
      location: String(item.location || 'India').slice(0, 120),
      workMode,
      domain: String(item.domain || 'Software Engineering').slice(0, 80),
      stipendAmount,
      stipendType,
      stipendLabel,
      duration: String(item.duration || 'Not specified').slice(0, 60),
      eligibility: String(item.eligibility || 'See official listing').slice(0, 240),
      branches: Array.isArray(item.branches) ? item.branches.map(String).slice(0, 10) : [],
      graduationYears: Array.isArray(item.graduationYears)
        ? item.graduationYears.map(Number).filter((y) => y >= 2020 && y <= 2035).slice(0, 8)
        : [],
      cgpaRequired:
        typeof item.cgpaRequired === 'number' && item.cgpaRequired >= 0 && item.cgpaRequired <= 10
          ? Number(item.cgpaRequired.toFixed(2))
          : null,
      skillsRequired: Array.isArray(item.skillsRequired)
        ? item.skillsRequired.map(String).slice(0, 20)
        : [],
      description: String(item.description || '').slice(0, 5000),
      source: String(item.source || 'Web Discovery').slice(0, 80),
      applyUrl: safeUrl,
      automationSupported: Boolean(item.automationSupported ?? false),
      deadline: String(item.deadline || 'Open').slice(0, 40),
      discoveryDate: todayStr,
      verificationStatus,
      verificationSummary: String(
        item.verificationSummary || 'Discovered from public search listing.',
      ).slice(0, 900),
      redFlags: Array.isArray(item.redFlags) ? item.redFlags.map(String).slice(0, 10) : [],
      discoveredByUid: params.uid,
    });
  }

  normalized.sort((a, b) => {
    const rank = (t: string) => (t === 'Paid' ? 2 : t === 'Unknown' ? 1 : 0);
    if (rank(b.stipendType) !== rank(a.stipendType)) return rank(b.stipendType) - rank(a.stipendType);
    return b.stipendAmount - a.stipendAmount;
  });

  return { internships: normalized, groundingSources };
}

// ============================================================================
// AGENT 2: Internship Matching Agent (Resume-Grounded + Eligibility Check)
// ============================================================================
export async function runMatchingAgent(
  profile: StudentProfile,
  internship: Internship,
): Promise<MatchScore> {
  const ai = getGeminiClient();

  const studentSummary = `Candidate: ${profile.fullName}
Education: ${profile.degree} in ${profile.branch}, ${profile.college}, Graduation Year: ${profile.graduationYear}, CGPA: ${profile.cgpa ?? 'Not specified'}
Technical Skills: ${profile.skills.join(', ')}
Programming Languages: ${(profile.programmingLanguages || []).join(', ')}
Projects: ${profile.projectsSummary}
Internship Experience: ${profile.experienceSummary}
Uploaded Resume Text: ${profile.resumeText.slice(0, 5000)}`;

  const jobSummary = `Internship: ${internship.title} at ${internship.company} (${internship.domain})
Location: ${internship.location} (${internship.workMode}) | Stipend: ${internship.stipendLabel}
Eligibility: ${internship.eligibility} | Branches: ${internship.branches.join(', ')} | Grad Years: ${internship.graduationYears.join(', ')} | Min CGPA: ${internship.cgpaRequired ?? 'Not specified'}
Required Skills: ${internship.skillsRequired.join(', ')}
Description: ${internship.description.slice(0, 2500)}`;

  const [embeddingScore, llmResp] = await Promise.all([
    computeEmbeddingSimilarity(studentSummary, jobSummary),
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Compare this student's uploaded resume & verified profile against the internship requirements.
Provide:
1. score (0-100) reflecting real overlap of technical skills, projects, education, branch, CGPA, graduation year, and experience.
2. eligible (boolean) and eligibilityReason (1 sentence checking branch, graduation year, and CGPA requirements strictly against the student's actual data).
3. matchedSkills (skills genuinely present in student's resume/profile).
4. missingSkills (required skills absent from student's resume/profile).
5. explanation (2-3 transparent sentences explaining why it matches or where gaps exist; explicitly note this is an AI compatibility assessment, not an official ATS score).

${studentSummary}

${jobSummary}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER },
            eligible: { type: Type.BOOLEAN },
            eligibilityReason: { type: Type.STRING },
            matchedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            explanation: { type: Type.STRING },
          },
          required: ['score', 'eligible', 'eligibilityReason', 'matchedSkills', 'missingSkills', 'explanation'],
        },
      },
    }),
  ]);

  const parsed = JSON.parse((llmResp.text ?? '{}').trim()) as Partial<MatchScore>;
  const llmScore = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 50)));
  const blendedScore =
    embeddingScore !== null
      ? Math.max(0, Math.min(100, Math.round(llmScore * 0.75 + embeddingScore * 0.25)))
      : llmScore;

  return {
    uid: profile.uid,
    internshipId: internship.id,
    score: blendedScore,
    eligible: Boolean(parsed.eligible ?? true),
    eligibilityReason: String(parsed.eligibilityReason || 'Eligibility evaluated against listed criteria.').slice(0, 480),
    matchedSkills: Array.isArray(parsed.matchedSkills) ? parsed.matchedSkills.slice(0, 25) : [],
    missingSkills: Array.isArray(parsed.missingSkills) ? parsed.missingSkills.slice(0, 25) : [],
    explanation: String(
      parsed.explanation || 'Evaluated from your uploaded resume and verified student profile.',
    ).slice(0, 1800),
  };
}

// ============================================================================
// AGENT 3: Company Verification Agent
// ============================================================================
export async function runVerificationAgent(params: {
  company: string;
  domain?: string;
  applyUrl?: string;
  stipendLabel?: string;
  description?: string;
}): Promise<CompanyVerification> {
  const ai = getGeminiClient();

  const searchResp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Verify the legitimacy and internship reputation of "${params.company}" (domain: ${params.domain || 'unknown'}, URL: ${params.applyUrl || 'unknown'}, stipend: ${params.stipendLabel || 'unknown'}).
Check official website presence, corporate registration/reputation in India, apply URL domain consistency, and scam red flags (upfront fees, WhatsApp-only/Gmail hiring, unrealistic stipend claims).`,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const groundingChunks = searchResp.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const sources = groundingChunks
    .map((c) => c.web)
    .filter((w): w is { uri: string; title: string } => Boolean(w?.uri))
    .map((w) => ({ title: w.title || 'Source', uri: sanitizeExternalUrl(w.uri) || '' }))
    .filter((w) => Boolean(w.uri))
    .slice(0, 6);

  const structured = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Summarize this company verification audit into JSON.
verificationStatus must be "Verified", "Needs Review", or "Suspicious".
Findings:
${searchResp.text || ''}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          domain: { type: Type.STRING },
          website: { type: Type.STRING },
          verificationStatus: { type: Type.STRING },
          trustSignals: { type: Type.ARRAY, items: { type: Type.STRING } },
          redFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
          summary: { type: Type.STRING },
        },
        required: ['verificationStatus', 'trustSignals', 'redFlags', 'summary'],
      },
    },
  });

  const data = JSON.parse((structured.text ?? '{}').trim()) as Partial<CompanyVerification>;
  const status =
    data.verificationStatus === 'Verified' ||
    data.verificationStatus === 'Needs Review' ||
    data.verificationStatus === 'Suspicious'
      ? data.verificationStatus
      : 'Needs Review';

  return {
    id: slugId([params.company]),
    name: params.company,
    domain: String(data.domain || params.domain || '').slice(0, 160),
    website: sanitizeExternalUrl(String(data.website || params.applyUrl || '')) || 'https://internship.aicte-india.org',
    verificationStatus: status,
    trustSignals: Array.isArray(data.trustSignals) ? data.trustSignals.map(String).slice(0, 10) : [],
    redFlags: Array.isArray(data.redFlags) ? data.redFlags.map(String).slice(0, 10) : [],
    summary: String(data.summary || 'Verification audit completed.').slice(0, 1400),
    sources,
  };
}

// ============================================================================
// AGENT 4: Resume Tailoring & Truthful Cover Letter Agent
// ============================================================================
export async function runResumeTailoringAgent(params: {
  originalText: string;
  profile: Partial<StudentProfile>;
  internship: Internship;
  tone: TailoringTone;
}): Promise<{
  tailoredText: string;
  coverLetter: string;
  highlightedSkills: string[];
  missingKeywords: string[];
  improvements: string[];
}> {
  const ai = getGeminiClient();

  const resp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `You are an ethical Resume Tailoring & Cover Letter Agent.
ABSOLUTE FACTUALITY RULES:
- Base EVERY word strictly on the Original Uploaded Resume and Verified Profile below.
- NEVER fabricate skills, tools, projects, internships, certifications, grades, or metrics.
- Put any target requirements not found in the student's uploaded resume inside "missingKeywords" — NEVER insert them into the tailored resume or cover letter.
- Reorder relevant sections and sharpen existing project/experience wording in a ${params.tone} tone without changing facts.
- Also write a concise, truthful, job-specific "coverLetter" addressed to ${params.internship.company} for ${params.internship.title}.

Target Internship:
Company: ${params.internship.company}
Role: ${params.internship.title}
Required Skills: ${params.internship.skillsRequired.join(', ')}
Description: ${params.internship.description.slice(0, 2200)}

Verified Profile:
Name: ${params.profile.fullName || ''}
Degree/Branch: ${params.profile.degree || ''} ${params.profile.branch || ''} (${params.profile.college || ''}, Grad ${params.profile.graduationYear || ''}, CGPA: ${params.profile.cgpa ?? 'Not specified'})
Skills: ${(params.profile.skills || []).join(', ')}

Original Uploaded Resume (Source of Truth):
${params.originalText.slice(0, 18000)}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          tailoredText: { type: Type.STRING },
          coverLetter: { type: Type.STRING },
          highlightedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['tailoredText', 'coverLetter', 'highlightedSkills', 'missingKeywords', 'improvements'],
      },
    },
  });

  const data = JSON.parse((resp.text ?? '{}').trim()) as {
    tailoredText?: string;
    coverLetter?: string;
    highlightedSkills?: string[];
    missingKeywords?: string[];
    improvements?: string[];
  };

  return {
    tailoredText: String(data.tailoredText || params.originalText).slice(0, 42000),
    coverLetter: String(data.coverLetter || '').slice(0, 8000),
    highlightedSkills: Array.isArray(data.highlightedSkills) ? data.highlightedSkills.map(String).slice(0, 25) : [],
    missingKeywords: Array.isArray(data.missingKeywords) ? data.missingKeywords.map(String).slice(0, 25) : [],
    improvements: Array.isArray(data.improvements) ? data.improvements.map(String).slice(0, 15) : [],
  };
}

// ============================================================================
// AGENT 5: Application Assistant & Auto-Apply Agent (Portal-Respecting)
// ============================================================================
async function inspectPortalRequirements(applyUrl: string): Promise<{
  requiresIntervention: boolean;
  reason: string;
}> {
  const safe = sanitizeExternalUrl(applyUrl);
  if (!safe) {
    return { requiresIntervention: true, reason: 'Invalid or blocked portal URL.' };
  }
  const host = new URL(safe).hostname.toLowerCase();
  const authWalledHosts = [
    'linkedin.com',
    'internshala.com',
    'unstop.com',
    'wellfound.com',
    'naukri.com',
    'indeed.com',
    'workday',
    'myworkdayjobs.com',
    'aicte-india.org',
  ];

  if (authWalledHosts.some((h) => host.includes(h))) {
    return {
      requiresIntervention: true,
      reason: `Portal (${host}) requires authenticated student login, OTP, or CAPTCHA verification. Prepared tailored resume and cover letter for your review & final submission.`,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(safe, {
      method: 'HEAD',
      signal: controller.signal,
      redirect: 'follow',
    });
    clearTimeout(timer);

    if (resp.status === 401 || resp.status === 403 || resp.status === 429) {
      return {
        requiresIntervention: true,
        reason: `Portal returned HTTP ${resp.status}. Open the official application link directly to submit manually.`,
      };
    }
    return {
      requiresIntervention: true,
      reason: 'External career portal requires final human review and direct submission on the official site.',
    };
  } catch {
    return {
      requiresIntervention: true,
      reason: 'Portal requires interactive browser confirmation; open the official link to complete submission.',
    };
  }
}

export async function runApplicationAssistantAgent(params: {
  profile: StudentProfile;
  internship: Internship;
  tailoredResumeText?: string;
}): Promise<ApplicationDraft> {
  const ai = getGeminiClient();

  const [portalCheck, resp] = await Promise.all([
    inspectPortalRequirements(params.internship.applyUrl),
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Draft truthful, concise internship application answers and a cover letter strictly from this student's uploaded resume & verified profile. Never fabricate experience or skills.

Student: ${params.profile.fullName}, ${params.profile.degree} ${params.profile.branch}, ${params.profile.college}, Grad ${params.profile.graduationYear}, CGPA ${params.profile.cgpa ?? 'Not listed'}
Skills: ${params.profile.skills.join(', ')}
Resume / Projects: ${(params.tailoredResumeText || params.profile.resumeText || params.profile.projectsSummary).slice(0, 4500)}

Target Internship: ${params.internship.title} at ${params.internship.company} (${params.internship.stipendLabel}, ${params.internship.duration})
Description: ${params.internship.description.slice(0, 1800)}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            whyThisRole: { type: Type.STRING },
            relevantProjectPitch: { type: Type.STRING },
            availabilityNote: { type: Type.STRING },
            coverLetter: { type: Type.STRING },
          },
          required: ['whyThisRole', 'relevantProjectPitch', 'availabilityNote', 'coverLetter'],
        },
      },
    }),
  ]);

  const data = JSON.parse((resp.text ?? '{}').trim()) as Partial<ApplicationDraft>;
  return {
    whyThisRole: String(data.whyThisRole || ''),
    relevantProjectPitch: String(data.relevantProjectPitch || ''),
    availabilityNote: String(data.availabilityNote || ''),
    coverLetter: String(data.coverLetter || ''),
    automationNotice: portalCheck.reason,
    portalMode: params.internship.automationSupported && !portalCheck.requiresIntervention ? 'prefill-ready' : 'manual',
    requiresUserIntervention: portalCheck.requiresIntervention,
    interventionReason: portalCheck.reason,
  };
}

export async function runAutoApplyPipeline(params: {
  uid: string;
  profile: StudentProfile;
  originalResumeText: string;
  originalResumeFileName: string;
  settings: AutoApplySettings;
  internships: Internship[];
  existingApplications: ApplicationRecord[];
}): Promise<{
  evaluatedCount: number;
  preparedApplications: Array<{
    internship: Internship;
    match: MatchScore;
    tailoredText: string;
    coverLetter: string;
    highlightedSkills: string[];
    missingKeywords: string[];
    improvements: string[];
    status: ApplicationStatus;
    actionRequiredReason: string;
  }>;
  skippedReasons: Array<{ company: string; role: string; reason: string }>;
}> {
  const alreadyAppliedIds = new Set(params.existingApplications.map((a) => a.internshipId));
  const today = new Date().toISOString().slice(0, 10);
  const appliedTodayCount = params.existingApplications.filter((a) => a.appliedDate === today).length;
  const remainingQuota = Math.max(0, params.settings.maxApplicationsPerDay - appliedTodayCount);

  const excludedSet = new Set(params.settings.excludedCompanies.map((c) => c.trim().toLowerCase()));
  const preparedApplications: Array<{
    internship: Internship;
    match: MatchScore;
    tailoredText: string;
    coverLetter: string;
    highlightedSkills: string[];
    missingKeywords: string[];
    improvements: string[];
    status: ApplicationStatus;
    actionRequiredReason: string;
  }> = [];
  const skippedReasons: Array<{ company: string; role: string; reason: string }> = [];

  let evaluatedCount = 0;

  for (const item of params.internships) {
    if (preparedApplications.length >= remainingQuota) {
      skippedReasons.push({
        company: item.company,
        role: item.title,
        reason: `Daily limit of ${params.settings.maxApplicationsPerDay} applications reached.`,
      });
      continue;
    }

    if (alreadyAppliedIds.has(item.id)) {
      skippedReasons.push({
        company: item.company,
        role: item.title,
        reason: 'Already in My Applications (duplicate skipped).',
      });
      continue;
    }

    if (excludedSet.has(item.company.trim().toLowerCase())) {
      skippedReasons.push({ company: item.company, role: item.title, reason: 'Excluded company.' });
      continue;
    }

    if (item.verificationStatus === 'Suspicious') {
      skippedReasons.push({ company: item.company, role: item.title, reason: 'Flagged as suspicious by verifier.' });
      continue;
    }

    if (params.settings.paidOnly && item.stipendType !== 'Paid') {
      skippedReasons.push({ company: item.company, role: item.title, reason: 'Skipped (Paid-Only preference active).' });
      continue;
    }

    if (item.stipendType === 'Paid' && item.stipendAmount < params.settings.minStipend) {
      skippedReasons.push({
        company: item.company,
        role: item.title,
        reason: `Stipend ${item.stipendLabel} below minimum INR ${params.settings.minStipend}.`,
      });
      continue;
    }

    if (
      params.settings.workModePreference !== 'Any' &&
      item.workMode !== params.settings.workModePreference
    ) {
      skippedReasons.push({
        company: item.company,
        role: item.title,
        reason: `Work mode ${item.workMode} differs from ${params.settings.workModePreference}.`,
      });
      continue;
    }

    evaluatedCount++;
    const match = await runMatchingAgent(params.profile, item);

    if (!match.eligible) {
      skippedReasons.push({
        company: item.company,
        role: item.title,
        reason: `Not eligible: ${match.eligibilityReason}`,
      });
      continue;
    }

    if (match.score < params.settings.minMatchScore) {
      skippedReasons.push({
        company: item.company,
        role: item.title,
        reason: `Match score ${match.score}% is below threshold (${params.settings.minMatchScore}%).`,
      });
      continue;
    }

    const [tailored, portalCheck] = await Promise.all([
      runResumeTailoringAgent({
        originalText: params.originalResumeText,
        profile: params.profile,
        internship: item,
        tone: 'Impact-Driven',
      }),
      inspectPortalRequirements(item.applyUrl),
    ]);

    preparedApplications.push({
      internship: item,
      match,
      tailoredText: tailored.tailoredText,
      coverLetter: tailored.coverLetter,
      highlightedSkills: tailored.highlightedSkills,
      missingKeywords: tailored.missingKeywords,
      improvements: tailored.improvements,
      status: 'Action Required',
      actionRequiredReason: portalCheck.reason,
    });
  }

  return { evaluatedCount, preparedApplications, skippedReasons };
}

// ============================================================================
// AGENT 6: Application Monitoring & Selection Detection Agent
// ============================================================================
export async function runApplicationMonitoringAgent(params: {
  messageOrEmailText: string;
  sourceLabel: string;
  applications: ApplicationRecord[];
}): Promise<{
  matchedApplicationId: string | null;
  companyName: string;
  roleTitle: string;
  detectedStatus: ApplicationStatus | null;
  verifiedDate: string;
  referenceId: string;
  sourceVerified: boolean;
  reasoning: string;
}> {
  const ai = getGeminiClient();

  const candidates = params.applications.map((a) => ({
    id: a.id,
    companyName: a.companyName,
    roleTitle: a.roleTitle,
    currentStatus: a.status,
    appliedDate: a.appliedDate,
  }));

  const resp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Analyze this recruitment email, portal status message, or official notification and match it to the student's tracked application.
STRICT TRUTHFULNESS RULES:
- Never predict, guess, or falsely claim selection or an offer unless the text explicitly confirms selection/offer.
- Allowed detectedStatus values: "Applied", "Submitted Successfully", "Under Review", "Shortlisted", "Assessment Received", "Interview Scheduled", "Selected", "Offer Received", "Rejected", "Action Required", "Unconfirmed".
- If no genuine status update is present or the message does not match any application, set matchedApplicationId to "" and sourceVerified to false.

Source label: ${params.sourceLabel}
Tracked applications: ${JSON.stringify(candidates)}

Message content:
${params.messageOrEmailText.slice(0, 8000)}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          matchedApplicationId: { type: Type.STRING },
          companyName: { type: Type.STRING },
          roleTitle: { type: Type.STRING },
          detectedStatus: { type: Type.STRING },
          verifiedDate: { type: Type.STRING },
          referenceId: { type: Type.STRING },
          sourceVerified: { type: Type.BOOLEAN },
          reasoning: { type: Type.STRING },
        },
        required: [
          'matchedApplicationId',
          'companyName',
          'roleTitle',
          'detectedStatus',
          'verifiedDate',
          'referenceId',
          'sourceVerified',
          'reasoning',
        ],
      },
    },
  });

  const parsed = JSON.parse((resp.text ?? '{}').trim()) as {
    matchedApplicationId?: string;
    companyName?: string;
    roleTitle?: string;
    detectedStatus?: string;
    verifiedDate?: string;
    referenceId?: string;
    sourceVerified?: boolean;
    reasoning?: string;
  };

  const validStatuses: ApplicationStatus[] = [
    'Applied',
    'Submitted Successfully',
    'Under Review',
    'Shortlisted',
    'Assessment Received',
    'Interview Scheduled',
    'Selected',
    'Offer Received',
    'Rejected',
    'Application Failed',
    'Action Required',
    'Unconfirmed',
  ];

  const detectedStatus = validStatuses.includes(parsed.detectedStatus as ApplicationStatus)
    ? (parsed.detectedStatus as ApplicationStatus)
    : null;

  return {
    matchedApplicationId: parsed.matchedApplicationId ? String(parsed.matchedApplicationId) : null,
    companyName: String(parsed.companyName || ''),
    roleTitle: String(parsed.roleTitle || ''),
    detectedStatus,
    verifiedDate: String(parsed.verifiedDate || new Date().toISOString().slice(0, 10)),
    referenceId: String(parsed.referenceId || ''),
    sourceVerified: Boolean(parsed.sourceVerified),
    reasoning: String(parsed.reasoning || ''),
  };
}

export async function runTrackingSummaryAgent(
  applications: ApplicationRecord[],
  profile: Partial<StudentProfile>,
): Promise<{
  summary: string;
  nextActions: string[];
}> {
  const ai = getGeminiClient();

  const compactApps = applications.slice(0, 30).map((a) => ({
    company: a.companyName,
    role: a.roleTitle,
    status: a.status,
    portalConfirmed: a.portalConfirmed,
    appliedDate: a.appliedDate,
    followUpDate: a.followUpDate,
    matchScore: a.matchScore,
  }));

  const resp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Analyze this student's tracked applications and summarize factual pipeline progress plus 3-5 concrete next actions (completing Action Required portals, confirming Unconfirmed submissions, preparing for assessments/interviews). Never predict selection.
Student branch: ${profile.branch || 'CSE/AIML'}, Grad year: ${profile.graduationYear || 2027}
Applications: ${JSON.stringify(compactApps)}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          nextActions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['summary', 'nextActions'],
      },
    },
  });

  const parsed = JSON.parse((resp.text ?? '{}').trim()) as { summary?: string; nextActions?: string[] };
  return {
    summary: String(parsed.summary || 'Review Action Required applications and confirm portal receipts.'),
    nextActions: Array.isArray(parsed.nextActions) ? parsed.nextActions.map(String).slice(0, 6) : [],
  };
}

export async function runSkillGapAgent(params: {
  profile: StudentProfile;
  internships: Internship[];
}): Promise<{
  overallReadiness: string;
  recommendations: SkillGapRecommendation[];
}> {
  const ai = getGeminiClient();

  const targetRoles = params.internships.slice(0, 15).map((i) => ({
    role: i.title,
    company: i.company,
    skills: i.skillsRequired,
  }));

  const resp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Perform a Skill Gap Analysis comparing the student's uploaded resume skills against discovered Indian internships.
Student skills: ${params.profile.skills.join(', ')}
Languages: ${(params.profile.programmingLanguages || []).join(', ')}
Branch: ${params.profile.branch}, Preferred roles: ${params.profile.preferredRoles.join(', ')}
Discovered internships: ${JSON.stringify(targetRoles)}

Identify 5-7 missing or underrepresented technical skills, priority (High/Medium/Low), demandCount, estimatedHours, and a concrete portfolio mini-project idea.`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallReadiness: { type: Type.STRING },
          recommendations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                skill: { type: Type.STRING },
                demandCount: { type: Type.INTEGER },
                priority: { type: Type.STRING },
                projectIdea: { type: Type.STRING },
                estimatedHours: { type: Type.STRING },
              },
              required: ['skill', 'demandCount', 'priority', 'projectIdea', 'estimatedHours'],
            },
          },
        },
        required: ['overallReadiness', 'recommendations'],
      },
    },
  });

  const parsed = JSON.parse((resp.text ?? '{}').trim()) as {
    overallReadiness?: string;
    recommendations?: SkillGapRecommendation[];
  };

  return {
    overallReadiness: String(parsed.overallReadiness || ''),
    recommendations: Array.isArray(parsed.recommendations)
      ? parsed.recommendations.slice(0, 8).map((r) => ({
          skill: String(r.skill || ''),
          demandCount: Math.max(1, Number(r.demandCount) || 1),
          priority: r.priority === 'High' || r.priority === 'Medium' || r.priority === 'Low' ? r.priority : 'Medium',
          projectIdea: String(r.projectIdea || ''),
          estimatedHours: String(r.estimatedHours || '12-16 hrs'),
        }))
      : [],
  };
}
