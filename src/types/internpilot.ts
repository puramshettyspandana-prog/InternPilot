export type WorkMode = 'Remote' | 'Hybrid' | 'Onsite' | 'Any';
export type StipendType = 'Paid' | 'Unpaid' | 'Unknown';
export type VerificationStatus = 'Verified' | 'Needs Review' | 'Suspicious';

export type ApplicationStatus =
  | 'Applied'
  | 'Submitted Successfully'
  | 'Under Review'
  | 'Shortlisted'
  | 'Assessment Received'
  | 'Interview Scheduled'
  | 'Selected'
  | 'Offer Received'
  | 'Rejected'
  | 'Application Failed'
  | 'Action Required'
  | 'Unconfirmed';

export type TailoringTone = 'Concise' | 'Technical' | 'Impact-Driven';

export interface UploadedResume {
  id: string;
  uid: string;
  fileName: string;
  fileType: 'pdf' | 'docx' | 'doc';
  fileSizeBytes: number;
  rawText: string;
  verifiedByUser: boolean;
  uploadedAt?: unknown;
  updatedAt?: unknown;
}

export interface ResumeExtractedData {
  uid: string;
  resumeId: string;
  name: string;
  email: string;
  phone: string;
  college: string;
  degree: string;
  branch: string;
  graduationYear: number | null;
  cgpa: number | null;
  technicalSkills: string[];
  programmingLanguages: string[];
  projects: string[];
  internshipExperience: string[];
  certifications: string[];
  achievements: string[];
  githubUrl: string;
  linkedinUrl: string;
  missingOrUnclearFields: string[];
  confirmedByUser: boolean;
  updatedAt?: unknown;
}

export interface StudentProfile {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  college: string;
  degree: string;
  branch: string;
  graduationYear: number;
  cgpa: number | null;
  skills: string[];
  programmingLanguages: string[];
  preferredRoles: string[];
  preferredLocations: string[];
  expectedStipend: number;
  githubUrl: string;
  linkedinUrl: string;
  resumeFileName: string;
  resumeText: string;
  projectsSummary: string;
  certifications: string[];
  achievements: string[];
  experienceSummary: string;
  updatedAt?: unknown;
}

export interface AutoApplySettings {
  uid: string;
  enabled: boolean;
  minMatchScore: number;
  minStipend: number;
  preferredDomains: string[];
  preferredLocations: string[];
  maxApplicationsPerDay: number;
  excludedCompanies: string[];
  workModePreference: WorkMode;
  paidOnly: boolean;
  updatedAt?: unknown;
}

export interface ConnectedAccount {
  id: string;
  uid: string;
  provider: 'gmail_imap' | 'browser_session' | 'portal_api';
  label: string;
  accountIdentifier: string;
  permissionGranted: boolean;
  scopes: string[];
  status: 'Connected' | 'Revoked';
  connectedAt?: unknown;
  updatedAt?: unknown;
}

export interface Internship {
  id: string;
  title: string;
  company: string;
  companyDomain: string;
  location: string;
  workMode: 'Remote' | 'Hybrid' | 'Onsite';
  domain: string;
  stipendAmount: number;
  stipendType: StipendType;
  stipendLabel: string;
  duration: string;
  eligibility: string;
  branches: string[];
  graduationYears: number[];
  cgpaRequired: number | null;
  skillsRequired: string[];
  description: string;
  source: string;
  applyUrl: string;
  automationSupported: boolean;
  deadline: string;
  discoveryDate: string;
  verificationStatus: VerificationStatus;
  verificationSummary: string;
  redFlags: string[];
  discoveredByUid: string;
  createdAt?: unknown;
}

export interface CompanyVerification {
  id: string;
  name: string;
  domain: string;
  website: string;
  verificationStatus: VerificationStatus;
  trustSignals: string[];
  redFlags: string[];
  summary: string;
  sources?: Array<{ title: string; uri: string }>;
  checkedByUid?: string;
  updatedAt?: unknown;
}

export interface MatchScore {
  uid: string;
  internshipId: string;
  score: number;
  eligible: boolean;
  eligibilityReason: string;
  matchedSkills: string[];
  missingSkills: string[];
  explanation: string;
  computedAt?: unknown;
}

export interface TailoredResumeRecord {
  id: string;
  uid: string;
  sourceResumeId: string;
  title: string;
  fileName: string;
  originalText: string;
  tailoredText: string;
  coverLetter: string;
  targetInternshipId: string;
  targetCompany: string;
  targetRole: string;
  highlightedSkills: string[];
  missingKeywords: string[];
  improvements: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ApplicationHistoryItem {
  status: ApplicationStatus;
  timestamp: string;
  note: string;
  source?: string;
}

export interface ApplicationRecord {
  id: string;
  uid: string;
  internshipId: string;
  companyName: string;
  roleTitle: string;
  location: string;
  stipendLabel: string;
  sourcePortal: string;
  applyUrl: string;
  referenceId: string;
  resumeUsed: string;
  tailoredResumeId: string;
  coverLetter: string;
  status: ApplicationStatus;
  matchScore: number;
  draftAnswers: string;
  userApproved: boolean;
  portalConfirmed: boolean;
  actionRequiredReason: string;
  appliedDate: string;
  lastVerifiedUpdate: string;
  followUpDate: string;
  notes: string;
  history: ApplicationHistoryItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  uid: string;
  title: string;
  message: string;
  type: 'deadline' | 'followup' | 'discovery' | 'verification' | 'application' | 'selection';
  read: boolean;
  internshipId?: string;
  createdAt?: unknown;
}

export interface UserSettings {
  uid: string;
  theme: 'light' | 'dark';
  paidOnlyDefault: boolean;
  deadlineReminderDays: number;
  tailoringTone: TailoringTone;
  preferredSources: string[];
  updatedAt?: unknown;
}

export interface ParsedResumeData {
  name: string;
  email: string;
  phone: string;
  college: string;
  degree: string;
  branch: string;
  graduationYear: number | null;
  cgpa: number | null;
  technicalSkills: string[];
  programmingLanguages: string[];
  projects: string[];
  internshipExperience: string[];
  certifications: string[];
  achievements: string[];
  githubUrl: string;
  linkedinUrl: string;
  missingOrUnclearFields: string[];
  rawText: string;
}

export interface ApplicationDraft {
  whyThisRole: string;
  relevantProjectPitch: string;
  availabilityNote: string;
  coverLetter: string;
  automationNotice: string;
  portalMode: 'manual' | 'prefill-ready';
  requiresUserIntervention: boolean;
  interventionReason: string;
}

export interface SkillGapRecommendation {
  skill: string;
  demandCount: number;
  priority: 'High' | 'Medium' | 'Low';
  projectIdea: string;
  estimatedHours: string;
}
