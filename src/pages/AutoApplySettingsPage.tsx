import React, { useEffect, useState } from 'react';
import { Loader2, Play, Plus, Save, ShieldAlert, X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import type {
  ApplicationStatus,
  AutoApplySettings,
  Internship,
  MatchScore,
  WorkMode,
} from '../types/internpilot.ts';

interface AutoApplyPrepared {
  internship: Internship;
  match: MatchScore;
  tailoredText: string;
  coverLetter: string;
  highlightedSkills: string[];
  missingKeywords: string[];
  improvements: string[];
  status: ApplicationStatus;
  actionRequiredReason: string;
}

export function AutoApplySettingsPage() {
  const {
    user,
    profile,
    uploadedResume,
    autoApplySettings,
    updateAutoApplySettings,
    internships,
    applications,
    saveMatch,
    saveResume,
    saveApplication,
    pushNotification,
    navigate,
    showToast,
  } = useApp();

  const [form, setForm] = useState<AutoApplySettings | null>(autoApplySettings);
  const [domainInput, setDomainInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [excludeInput, setExcludeInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [lastRunReport, setLastRunReport] = useState<{
    evaluatedCount: number;
    prepared: AutoApplyPrepared[];
    skipped: Array<{ company: string; role: string; reason: string }>;
  } | null>(null);

  useEffect(() => {
    if (autoApplySettings) {
      setForm(autoApplySettings);
    }
  }, [autoApplySettings]);

  if (!form || !user) return null;

  const addTag = (field: 'preferredDomains' | 'preferredLocations' | 'excludedCompanies', val: string, clear: () => void) => {
    const t = val.trim();
    if (!t) return;
    setForm((prev) => {
      if (!prev) return prev;
      if (prev[field].some((x) => x.toLowerCase() === t.toLowerCase())) return prev;
      return { ...prev, [field]: [...prev[field], t] };
    });
    clear();
  };

  const removeTag = (field: 'preferredDomains' | 'preferredLocations' | 'excludedCompanies', idx: number) => {
    setForm((prev) => (prev ? { ...prev, [field]: prev[field].filter((_, i) => i !== idx) } : prev));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateAutoApplySettings({ ...form, uid: user.uid });
    } catch (error) {
      showToast('Save error', error instanceof Error ? error.message : 'Unable to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRunAutoApply = async () => {
    if (!profile || !uploadedResume?.rawText) {
      showToast('Verified resume required', 'Upload and confirm your resume before running Auto Apply.', 'info');
      navigate('upload-resume');
      return;
    }
    if (internships.length === 0) {
      showToast('No discovered internships', 'Run Internship Discovery first to gather live roles.', 'info');
      navigate('discover');
      return;
    }

    setRunning(true);
    try {
      await updateAutoApplySettings({ ...form, uid: user.uid });

      const resp = await authFetch('/api/agents/auto-apply', {
        method: 'POST',
        body: JSON.stringify({
          profile,
          originalResumeText: uploadedResume.rawText,
          originalResumeFileName: uploadedResume.fileName,
          settings: form,
          internships,
          existingApplications: applications,
        }),
      });

      const data = (await resp.json()) as {
        evaluatedCount?: number;
        preparedApplications?: AutoApplyPrepared[];
        skippedReasons?: Array<{ company: string; role: string; reason: string }>;
        error?: string;
      };

      if (!resp.ok || !data.preparedApplications) {
        throw new Error(data.error || 'Auto Apply pipeline failed.');
      }

      const today = new Date().toISOString().slice(0, 10);
      for (const item of data.preparedApplications) {
        await saveMatch(item.match);
        const tailoredId = await saveResume({
          uid: user.uid,
          sourceResumeId: 'primary',
          title: `${item.internship.company} — ${item.internship.title}`.slice(0, 150),
          fileName: uploadedResume.fileName,
          originalText: uploadedResume.rawText,
          tailoredText: item.tailoredText,
          coverLetter: item.coverLetter,
          targetInternshipId: item.internship.id,
          targetCompany: item.internship.company,
          targetRole: item.internship.title,
          highlightedSkills: item.highlightedSkills,
          missingKeywords: item.missingKeywords,
          improvements: item.improvements,
        });

        await saveApplication({
          uid: user.uid,
          internshipId: item.internship.id,
          companyName: item.internship.company,
          roleTitle: item.internship.title,
          location: item.internship.location,
          stipendLabel: item.internship.stipendLabel,
          sourcePortal: item.internship.source,
          applyUrl: item.internship.applyUrl,
          referenceId: '',
          resumeUsed: `Tailored (${uploadedResume.fileName})`,
          tailoredResumeId: tailoredId,
          coverLetter: item.coverLetter,
          status: item.status,
          matchScore: item.match.score,
          draftAnswers: '',
          userApproved: false,
          portalConfirmed: false,
          actionRequiredReason: item.actionRequiredReason,
          appliedDate: today,
          lastVerifiedUpdate: today,
          followUpDate: '',
          notes: `Prepared by Auto Apply Agent (${item.match.score}% fit).`,
          history: [
            {
              status: item.status,
              timestamp: new Date().toISOString(),
              note: item.actionRequiredReason,
              source: 'Auto Apply Agent',
            },
          ],
        });

        await pushNotification({
          title: `Action Required: ${item.internship.company}`,
          message: `Tailored resume & cover letter prepared for ${item.internship.title}. Complete portal sign-in/OTP to confirm submission.`,
          type: 'application',
          read: false,
          internshipId: item.internship.id,
        });
      }

      setLastRunReport({
        evaluatedCount: data.evaluatedCount || 0,
        prepared: data.preparedApplications,
        skipped: data.skippedReasons || [],
      });

      showToast(
        'Auto Apply run complete',
        `Prepared ${data.preparedApplications.length} application(s) in My Applications.`,
        'success',
      );
    } catch (error) {
      showToast('Auto Apply failed', error instanceof Error ? error.message : 'Pipeline error.', 'error');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Auto Apply Settings
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Configure strict eligibility thresholds, daily limits, and portal safety guardrails. Never bypasses CAPTCHA, OTP, or login gates.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRunAutoApply()}
          disabled={running}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium whitespace-nowrap self-start"
        >
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          <span>{running ? 'Running Pipeline...' : 'Run Auto-Apply Batch'}</span>
        </button>
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 text-sm">
        <label className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 cursor-pointer">
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100">Enable Autonomous Auto-Apply Preparation</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Automatically match discovered roles, tailor resume copies, and queue Action Required portals within daily limits.
            </p>
          </div>
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
            className="w-4 h-4"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">Min Match Score (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={form.minMatchScore}
              onChange={(e) => setForm({ ...form, minMatchScore: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">Min Stipend (INR/mo)</span>
            <input
              type="number"
              min={0}
              step={1000}
              value={form.minStipend}
              onChange={(e) => setForm({ ...form, minStipend: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">Max Applications / Day</span>
            <input
              type="number"
              min={1}
              max={25}
              value={form.maxApplicationsPerDay}
              onChange={(e) => setForm({ ...form, maxApplicationsPerDay: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">Work Mode</span>
            <select
              value={form.workModePreference}
              onChange={(e) => setForm({ ...form, workModePreference: e.target.value as WorkMode })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="Any">Any Mode</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Onsite">Onsite</option>
            </select>
          </label>
        </div>

        <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={form.paidOnly}
            onChange={(e) => setForm({ ...form, paidOnly: e.target.checked })}
          />
          <span>Apply only to verified Paid internships (skip Unpaid and Unknown stipends)</span>
        </label>

        {/* Preferred Domains, Locations & Excluded Companies */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="space-y-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Preferred Domains</span>
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="e.g. AI/ML, SDE"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <button
                type="button"
                onClick={() => addTag('preferredDomains', domainInput, () => setDomainInput(''))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {form.preferredDomains.map((d, i) => (
                <span key={d} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs">
                  {d}
                  <button type="button" onClick={() => removeTag('preferredDomains', i)}>
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Preferred Locations</span>
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="e.g. Bengaluru"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <button
                type="button"
                onClick={() => addTag('preferredLocations', locationInput, () => setLocationInput(''))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {form.preferredLocations.map((l, i) => (
                <span key={l} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs">
                  {l}
                  <button type="button" onClick={() => removeTag('preferredLocations', i)}>
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Excluded Companies</span>
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="Company to skip"
                value={excludeInput}
                onChange={(e) => setExcludeInput(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <button
                type="button"
                onClick={() => addTag('excludedCompanies', excludeInput, () => setExcludeInput(''))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {form.excludedCompanies.map((c, i) => (
                <span key={c} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-400">
                  {c}
                  <button type="button" onClick={() => removeTag('excludedCompanies', i)}>
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-600" />
            Login, OTP, and CAPTCHA portals pause cleanly as Action Required.
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {lastRunReport && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 text-xs">
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
            Last Auto-Apply Batch Result
          </h3>
          <p className="text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            Evaluated: {lastRunReport.evaluatedCount} · Prepared: {lastRunReport.prepared.length} · Skipped: {lastRunReport.skipped.length}
          </p>

          {lastRunReport.prepared.length > 0 && (
            <div className="space-y-2">
              <p className="font-semibold text-emerald-700 dark:text-emerald-400">Prepared in My Applications</p>
              {lastRunReport.prepared.map((p) => (
                <div key={p.internship.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    {p.internship.company} — {p.internship.title} ({p.match.score}% fit)
                  </p>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">{p.actionRequiredReason}</p>
                </div>
              ))}
            </div>
          )}

          {lastRunReport.skipped.length > 0 && (
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-700 dark:text-slate-300">Skipped Internships</p>
              {lastRunReport.skipped.map((s, idx) => (
                <p key={idx} className="text-slate-500 dark:text-slate-400">
                  {s.company} ({s.role}): {s.reason}
                </p>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
