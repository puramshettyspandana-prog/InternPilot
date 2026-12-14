import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { auth } from '../lib/firebase.ts';
import type { ParsedResumeData, ResumeExtractedData, StudentProfile } from '../types/internpilot.ts';

const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.doc'];
const MAX_BYTES = 5 * 1024 * 1024;

export function ResumeUploadOnboardingPage() {
  const {
    user,
    uploadedResume,
    extractedData,
    storeUploadedResume,
    confirmResumeVerification,
    removeUploadedResume,
    navigate,
    showToast,
  } = useApp();

  const [dragging, setDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const [draft, setDraft] = useState<ResumeExtractedData | null>(extractedData);

  useEffect(() => {
    if (extractedData) {
      setDraft(extractedData);
    }
  }, [extractedData]);

  const validateFile = (file: File): string | null => {
    const lower = file.name.toLowerCase();
    if (!ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
      return 'Only PDF, DOCX, and DOC resume files are accepted.';
    }
    if (file.size === 0) {
      return 'The selected file is empty.';
    }
    if (file.size > MAX_BYTES) {
      return 'File exceeds the 5 MB size limit.';
    }
    return null;
  };

  const uploadFileWithProgress = (file: File): Promise<{
    fileName: string;
    fileType: 'pdf' | 'docx' | 'doc';
    fileSizeBytes: number;
    parsed: ParsedResumeData;
  }> => {
    return new Promise((resolve, reject) => {
      void (async () => {
        try {
          const currentUser = auth.currentUser;
          if (!currentUser) {
            reject(new Error('Please sign in first.'));
            return;
          }
          const token = await currentUser.getIdToken();
          const formData = new FormData();
          formData.append('file', file);

          const xhr = new XMLHttpRequest();
          xhr.open('POST', '/api/agents/resume/parse');
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);

          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable) {
              const pct = Math.min(85, Math.round((ev.loaded / ev.total) * 85));
              setUploadProgress(pct);
            }
          };

          xhr.onload = () => {
            setUploadProgress(100);
            try {
              const json = JSON.parse(xhr.responseText);
              if (xhr.status >= 200 && xhr.status < 300) {
                resolve(json);
              } else {
                reject(new Error(json.error || 'Resume extraction failed.'));
              }
            } catch {
              reject(new Error('Unexpected response from server.'));
            }
          };

          xhr.onerror = () => reject(new Error('Network error during resume upload.'));
          xhr.send(formData);
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Upload failed'));
        }
      })();
    });
  };

  const processFile = async (file: File) => {
    if (!user) return;
    setErrorMsg('');
    const validationError = validateFile(file);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setUploadProgress(12);
    try {
      const result = await uploadFileWithProgress(file);
      const p = result.parsed;
      const extractedRecord: ResumeExtractedData = {
        uid: user.uid,
        resumeId: 'primary',
        name: p.name,
        email: p.email,
        phone: p.phone,
        college: p.college,
        degree: p.degree,
        branch: p.branch,
        graduationYear: p.graduationYear,
        cgpa: p.cgpa,
        technicalSkills: p.technicalSkills,
        programmingLanguages: p.programmingLanguages,
        projects: p.projects,
        internshipExperience: p.internshipExperience,
        certifications: p.certifications,
        achievements: p.achievements,
        githubUrl: p.githubUrl,
        linkedinUrl: p.linkedinUrl,
        missingOrUnclearFields: p.missingOrUnclearFields,
        confirmedByUser: false,
      };

      await storeUploadedResume(
        {
          id: 'primary',
          uid: user.uid,
          fileName: result.fileName,
          fileType: result.fileType,
          fileSizeBytes: result.fileSizeBytes,
          rawText: p.rawText,
          verifiedByUser: false,
        },
        extractedRecord,
      );
      setDraft(extractedRecord);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to parse resume.';
      setErrorMsg(msg);
      showToast('Upload failed', msg, 'error');
    } finally {
      setTimeout(() => setUploadProgress(null), 400);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !draft || !uploadedResume) return;

    if (!draft.name.trim() || !draft.email.trim() || !draft.branch.trim() || !draft.graduationYear) {
      setErrorMsg('Please confirm your Name, Email, Branch, and Graduation Year extracted from your resume.');
      return;
    }

    setConfirming(true);
    try {
      const allSkills = Array.from(new Set([...draft.technicalSkills, ...draft.programmingLanguages]));
      const profileFromResume: StudentProfile = {
        uid: user.uid,
        fullName: draft.name.trim(),
        email: draft.email.trim(),
        phone: draft.phone.trim(),
        college: draft.college.trim(),
        degree: draft.degree.trim() || 'B.Tech',
        branch: draft.branch.trim(),
        graduationYear: draft.graduationYear,
        cgpa: draft.cgpa,
        skills: allSkills,
        programmingLanguages: draft.programmingLanguages,
        preferredRoles: [],
        preferredLocations: [],
        expectedStipend: 15000,
        githubUrl: draft.githubUrl.trim(),
        linkedinUrl: draft.linkedinUrl.trim(),
        resumeFileName: uploadedResume.fileName,
        resumeText: uploadedResume.rawText,
        projectsSummary: draft.projects.join('\n'),
        certifications: draft.certifications,
        achievements: draft.achievements,
        experienceSummary: draft.internshipExperience.join('\n'),
      };

      await confirmResumeVerification(draft, profileFromResume);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Could not confirm extracted profile.');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-10 px-4 sm:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
              InternPilot AI · Mandatory Onboarding
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1">
              Upload Your Resume
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Your uploaded PDF, DOCX, or DOC resume is the sole source of truth for matching, tailoring, and applications. We never fabricate student details.
            </p>
          </div>

          {uploadedResume?.verifiedByUser && (
            <button
              type="button"
              onClick={() => navigate('applications')}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap self-start"
            >
              Go to My Applications
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 flex items-start gap-2.5 text-sm text-rose-800 dark:text-rose-200">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Drag and Drop Zone */}
        <section
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void processFile(file);
          }}
          className={`rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
            dragging
              ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
          }`}
        >
          <Upload className="w-8 h-8 text-blue-700 dark:text-blue-400 mx-auto mb-3" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {uploadedResume ? 'Replace Your Uploaded Resume' : 'Drag & drop your resume here'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Supports PDF, DOCX, and DOC files up to 5 MB. Your original file remains unmodified.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer transition-colors">
              <FileText className="w-4 h-4" />
              <span>{uploadedResume ? 'Replace Resume' : 'Browse Files'}</span>
              <input
                type="file"
                accept=".pdf,.docx,.doc,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void processFile(file);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>

            {uploadedResume && (
              <>
                <button
                  type="button"
                  onClick={() => setShowPreview((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Eye className="w-4 h-4" />
                  <span>{showPreview ? 'Hide Preview' : 'Resume Preview'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void removeUploadedResume()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 text-sm font-medium hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Resume</span>
                </button>
              </>
            )}
          </div>

          {uploadProgress !== null && (
            <div className="max-w-md mx-auto mt-5 space-y-1.5">
              <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                <span>{uploadProgress < 90 ? 'Uploading & reading file...' : 'Extracting structured fields...'}</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-700 transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {uploadedResume && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-4 font-mono tabular-nums">
              Stored file: {uploadedResume.fileName} ({uploadedResume.fileType.toUpperCase()} ·{' '}
              {(uploadedResume.fileSizeBytes / 1024).toFixed(1)} KB)
            </p>
          )}
        </section>

        {/* Extracted Resume Preview */}
        {showPreview && uploadedResume && (
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
            <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
              Original Uploaded Resume Preview (Immutable)
            </h3>
            <pre className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono whitespace-pre-wrap max-h-72 overflow-y-auto leading-relaxed">
              {uploadedResume.rawText}
            </pre>
          </section>
        )}

        {/* Extracted Data Verification Form */}
        {draft && (
          <form
            onSubmit={(e) => void handleConfirm(e)}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Verify Extracted Information
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Review fields parsed from your uploaded file. Confirm or clarify any missing details below before launching applications.
                </p>
              </div>
              {draft.missingOrUnclearFields.length > 0 && (
                <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Needs confirmation: {draft.missingOrUnclearFields.join(', ')}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Full Name *</span>
                <input
                  type="text"
                  required
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Email *</span>
                <input
                  type="email"
                  required
                  value={draft.email}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Phone</span>
                <input
                  type="text"
                  value={draft.phone}
                  onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">College / University</span>
                <input
                  type="text"
                  value={draft.college}
                  onChange={(e) => setDraft({ ...draft, college: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Degree</span>
                <input
                  type="text"
                  placeholder="e.g. B.Tech"
                  value={draft.degree}
                  onChange={(e) => setDraft({ ...draft, degree: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Branch *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. CSE, AIML, IT, ECE"
                  value={draft.branch}
                  onChange={(e) => setDraft({ ...draft, branch: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Graduation Year *</span>
                <input
                  type="number"
                  required
                  min={2020}
                  max={2035}
                  value={draft.graduationYear ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, graduationYear: e.target.value ? Number(e.target.value) : null })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">CGPA (leave blank if absent)</span>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={10}
                  value={draft.cgpa ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, cgpa: e.target.value ? Number(e.target.value) : null })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">GitHub URL</span>
                <input
                  type="url"
                  value={draft.githubUrl}
                  onChange={(e) => setDraft({ ...draft, githubUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1 sm:col-span-2 lg:col-span-3">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">LinkedIn URL</span>
                <input
                  type="url"
                  value={draft.linkedinUrl}
                  onChange={(e) => setDraft({ ...draft, linkedinUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">Technical Skills</p>
                <p className="text-slate-600 dark:text-slate-400">
                  {draft.technicalSkills.length ? draft.technicalSkills.join(' · ') : 'None extracted'}
                </p>
              </div>
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">Programming Languages</p>
                <p className="text-slate-600 dark:text-slate-400">
                  {draft.programmingLanguages.length ? draft.programmingLanguages.join(' · ') : 'None extracted'}
                </p>
              </div>
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Projects ({draft.projects.length})
                </p>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-400">
                  {draft.projects.length ? (
                    draft.projects.map((p, i) => <li key={i}>{p}</li>)
                  ) : (
                    <li>None extracted</li>
                  )}
                </ul>
              </div>
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Internships, Certifications & Achievements
                </p>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-400">
                  {[...draft.internshipExperience, ...draft.certifications, ...draft.achievements].length ? (
                    [...draft.internshipExperience, ...draft.certifications, ...draft.achievements].map((x, i) => (
                      <li key={i}>{x}</li>
                    ))
                  ) : (
                    <li>None extracted</li>
                  )}
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="submit"
                disabled={confirming}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap"
              >
                {confirming ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>{confirming ? 'Saving...' : 'Confirm & Continue to My Applications'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
