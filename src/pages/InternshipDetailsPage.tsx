import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { ApplicationDraft, CompanyVerification, MatchScore } from '../types/internpilot.ts';

export function InternshipDetailsPage() {
  const {
    user,
    profile,
    uploadedResume,
    internships,
    selectedInternshipId,
    matches,
    saveMatch,
    applyVerificationUpdate,
    resumes,
    saveApplication,
    navigate,
    showToast,
  } = useApp();

  const internship = useMemo(
    () => internships.find((i) => i.id === selectedInternshipId) || internships[0] || null,
    [internships, selectedInternshipId],
  );

  const [matching, setMatching] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [companyReport, setCompanyReport] = useState<CompanyVerification | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [draft, setDraft] = useState<ApplicationDraft | null>(null);
  const [approved, setApproved] = useState(false);
  const [portalSubmitted, setPortalSubmitted] = useState(false);
  const [referenceId, setReferenceId] = useState('');
  const [submittingApp, setSubmittingApp] = useState(false);

  if (!internship) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('discover')}
          className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Discovery
        </button>
        <p className="text-sm text-slate-500">Select an internship from Discovery to inspect details.</p>
      </div>
    );
  }

  const match = matches[internship.id];
  const matchingTailoredResume = resumes.find((r) => r.targetInternshipId === internship.id);

  const handleRunMatch = async () => {
    if (!profile) return;
    setMatching(true);
    try {
      const resp = await authFetch('/api/agents/match', {
        method: 'POST',
        body: JSON.stringify({ profile, internship }),
      });
      const data = (await resp.json()) as { match?: MatchScore; error?: string };
      if (!resp.ok || !data.match) throw new Error(data.error || 'Matching failed');
      await saveMatch(data.match);
      showToast('Match analysis ready', `Compatibility: ${data.match.score}%`, 'success');
    } catch (error) {
      showToast('Match error', error instanceof Error ? error.message : 'Unable to score fit.', 'error');
    } finally {
      setMatching(false);
    }
  };

  const handleVerifyCompany = async () => {
    setVerifying(true);
    try {
      const resp = await authFetch('/api/agents/verify-company', {
        method: 'POST',
        body: JSON.stringify({
          company: internship.company,
          domain: internship.companyDomain,
          applyUrl: internship.applyUrl,
          stipendLabel: internship.stipendLabel,
          description: internship.description,
        }),
      });
      const data = (await resp.json()) as { verification?: CompanyVerification; error?: string };
      if (!resp.ok || !data.verification) throw new Error(data.error || 'Verification failed');
      setCompanyReport(data.verification);
      await applyVerificationUpdate(internship.id, data.verification);
      showToast('Verification complete', `${internship.company}: ${data.verification.verificationStatus}`, 'success');
    } catch (error) {
      showToast('Verification error', error instanceof Error ? error.message : 'Unable to verify company.', 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handlePrepareApplication = async () => {
    if (!profile) return;
    setPreparing(true);
    setApproved(false);
    setPortalSubmitted(false);
    setReferenceId('');
    try {
      const resp = await authFetch('/api/agents/prepare-application', {
        method: 'POST',
        body: JSON.stringify({
          profile,
          internship,
          tailoredResumeText: matchingTailoredResume?.tailoredText,
        }),
      });
      const data = (await resp.json()) as { draft?: ApplicationDraft; error?: string };
      if (!resp.ok || !data.draft) throw new Error(data.error || 'Failed to draft application');
      setDraft(data.draft);
    } catch (error) {
      showToast('Application assistant error', error instanceof Error ? error.message : 'Could not draft answers.', 'error');
    } finally {
      setPreparing(false);
    }
  };

  const handleRecordApplication = async () => {
    if (!user || !draft || !approved) return;
    setSubmittingApp(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const followUp = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
      const compiledAnswers = `Why This Role:\n${draft.whyThisRole}\n\nRelevant Project:\n${draft.relevantProjectPitch}\n\nAvailability:\n${draft.availabilityNote}`;

      const finalStatus = portalSubmitted
        ? 'Submitted Successfully'
        : draft.requiresUserIntervention
          ? 'Action Required'
          : 'Unconfirmed';

      await saveApplication({
        uid: user.uid,
        internshipId: internship.id,
        companyName: internship.company,
        roleTitle: internship.title,
        location: internship.location,
        stipendLabel: internship.stipendLabel,
        sourcePortal: internship.source,
        applyUrl: internship.applyUrl,
        referenceId: portalSubmitted ? referenceId.trim() : '',
        resumeUsed: matchingTailoredResume
          ? `Tailored (${matchingTailoredResume.fileName})`
          : uploadedResume?.fileName || profile?.resumeFileName || 'Original Uploaded Resume',
        tailoredResumeId: matchingTailoredResume?.id || '',
        coverLetter: draft.coverLetter,
        status: finalStatus,
        matchScore: match?.score ?? 0,
        draftAnswers: compiledAnswers,
        userApproved: true,
        portalConfirmed: portalSubmitted,
        actionRequiredReason: portalSubmitted ? '' : draft.interventionReason,
        appliedDate: portalSubmitted ? today : '',
        lastVerifiedUpdate: today,
        followUpDate: followUp,
        notes: portalSubmitted
          ? 'Submitted and confirmed by student on target portal.'
          : 'Draft approved; awaiting student portal login/submission confirmation.',
        history: [
          {
            status: finalStatus,
            timestamp: new Date().toISOString(),
            note: portalSubmitted
              ? `Confirmed submission on ${internship.source}${referenceId ? ` (Ref: ${referenceId.trim()})` : ''}.`
              : draft.interventionReason,
            source: internship.source,
          },
        ],
      });

      showToast(
        portalSubmitted ? 'Submission confirmed' : 'Saved as Action Required',
        portalSubmitted
          ? 'Recorded as Submitted Successfully in My Applications.'
          : 'Open the official portal to finish submission and confirm.',
        'success',
      );
      setDraft(null);
      navigate('applications');
    } catch (error) {
      showToast('Save error', error instanceof Error ? error.message : 'Failed to save application.', 'error');
    } finally {
      setSubmittingApp(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <button
        type="button"
        onClick={() => navigate('discover')}
        className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Discovery
      </button>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              {internship.company} · {internship.source}
            </p>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              {internship.title}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-400 pt-1">
              <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {internship.stipendLabel}
              </span>
              <span>·</span>
              <span>
                {internship.location} ({internship.workMode})
              </span>
              <span>·</span>
              <span>{internship.duration}</span>
              <span>·</span>
              <span className="font-mono tabular-nums">Deadline {internship.deadline}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('resume-studio', internship.id)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              Tailor Resume
            </button>
            <button
              type="button"
              onClick={() => void handlePrepareApplication()}
              disabled={preparing}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium whitespace-nowrap"
            >
              {preparing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>{preparing ? 'Drafting...' : 'Prepare Application'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-sm">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Eligibility</p>
            <p className="text-slate-900 dark:text-slate-100 mt-1">{internship.eligibility}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Required Skills</p>
            <p className="text-slate-900 dark:text-slate-100 mt-1">{internship.skillsRequired.join(' · ')}</p>
          </div>
        </div>

        <div className="pt-2 space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Role Description</p>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
            {internship.description}
          </p>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-slate-500 dark:text-slate-400">
            {internship.automationSupported
              ? 'Public application form compatible with assisted preparation (human confirmation required).'
              : 'Portal requires student sign-in, OTP, or CAPTCHA; official application link provided below.'}
          </span>
          <a
            href={internship.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-blue-700 dark:text-blue-400 hover:underline"
          >
            <span>Open Official Application Link</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                Internship Matching Agent
              </h3>
            </div>
            <button
              type="button"
              onClick={() => void handleRunMatch()}
              disabled={matching}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {matching ? 'Analyzing...' : match ? 'Re-evaluate Fit' : 'Compute Match'}
            </button>
          </div>

          {match ? (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Compatibility Score</span>
                  <p className={`text-xs font-semibold mt-0.5 ${match.eligible ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                    {match.eligible ? 'Eligible' : 'Eligibility Check Warning'}: {match.eligibilityReason}
                  </p>
                </div>
                <span className="font-mono text-2xl font-bold text-blue-700 dark:text-blue-400 tabular-nums shrink-0">
                  {match.score}/100
                </span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{match.explanation}</p>
              <div className="space-y-2 text-xs">
                <p>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">Matched Skills: </span>
                  <span className="text-slate-700 dark:text-slate-300">
                    {match.matchedSkills.length ? match.matchedSkills.join(', ') : 'None detected'}
                  </span>
                </p>
                <p>
                  <span className="font-semibold text-amber-700 dark:text-amber-400">Missing Skills: </span>
                  <span className="text-slate-700 dark:text-slate-300">
                    {match.missingSkills.length ? match.missingSkills.join(', ') : 'None'}
                  </span>
                </p>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                Transparency note: This score reflects uploaded resume alignment and is not an official ATS score.
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Run the Matching Agent to compare your uploaded resume, projects, branch, graduation year, and CGPA against this role.
            </p>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {internship.verificationStatus === 'Verified' ? (
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              )}
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                Company Verification Agent
              </h3>
            </div>
            <button
              type="button"
              onClick={() => void handleVerifyCompany()}
              disabled={verifying}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {verifying ? 'Auditing...' : 'Run Live Verification'}
            </button>
          </div>

          <div className="space-y-3 text-sm">
            <p className="font-medium text-slate-900 dark:text-slate-100">
              Status: {companyReport?.verificationStatus || internship.verificationStatus}
            </p>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              {companyReport?.summary || internship.verificationSummary}
            </p>

            {(companyReport?.trustSignals?.length ?? 0) > 0 && (
              <div className="text-xs space-y-1">
                <p className="font-semibold text-emerald-700 dark:text-emerald-400">Trust Signals</p>
                <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-400">
                  {companyReport!.trustSignals.map((sig) => (
                    <li key={sig}>{sig}</li>
                  ))}
                </ul>
              </div>
            )}

            {((companyReport?.redFlags?.length ?? 0) > 0 || internship.redFlags.length > 0) && (
              <div className="text-xs space-y-1">
                <p className="font-semibold text-rose-700 dark:text-rose-400">Caution Indicators</p>
                <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-400">
                  {(companyReport?.redFlags || internship.redFlags).map((flag) => (
                    <li key={flag}>{flag}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      </div>

      {draft && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="max-w-2xl w-full max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Review Drafted Application — {internship.company}
                </h3>
                <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">{draft.interventionReason}</p>
              </div>
              <button
                type="button"
                onClick={() => setDraft(null)}
                aria-label="Close application review"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <label className="block space-y-1">
                <span className="font-medium text-slate-700 dark:text-slate-300">Why this role & company?</span>
                <textarea
                  rows={3}
                  value={draft.whyThisRole}
                  onChange={(e) => setDraft({ ...draft, whyThisRole: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-slate-700 dark:text-slate-300">Relevant Project Pitch</span>
                <textarea
                  rows={3}
                  value={draft.relevantProjectPitch}
                  onChange={(e) => setDraft({ ...draft, relevantProjectPitch: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-slate-700 dark:text-slate-300">Availability & Stipend Alignment</span>
                <textarea
                  rows={2}
                  value={draft.availabilityNote}
                  onChange={(e) => setDraft({ ...draft, availabilityNote: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-slate-700 dark:text-slate-300">Job-Specific Cover Letter</span>
                <textarea
                  rows={4}
                  value={draft.coverLetter}
                  onChange={(e) => setDraft({ ...draft, coverLetter: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </label>
            </div>

            <div className="space-y-3 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs">
              <label className="flex items-start gap-2.5 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={approved}
                  onChange={(e) => setApproved(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I reviewed the drafted answers & cover letter above and confirm every claim matches my uploaded resume.
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer text-slate-700 dark:text-slate-300 pt-2 border-t border-slate-200 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={portalSubmitted}
                  onChange={(e) => setPortalSubmitted(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I have already submitted on the official portal and received confirmation (leave unchecked to save as Action Required first).
                </span>
              </label>

              {portalSubmitted && (
                <input
                  type="text"
                  placeholder="Optional Portal Reference / Application ID"
                  value={referenceId}
                  onChange={(e) => setReferenceId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <a
                href={internship.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                Open Official Portal <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!approved || submittingApp}
                  onClick={() => void handleRecordApplication()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {submittingApp
                      ? 'Saving...'
                      : portalSubmitted
                        ? 'Confirm Submitted Successfully'
                        : 'Save as Action Required'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
