import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  ExternalLink,
  Kanban,
  Loader2,
  RefreshCw,
  Search,
  Sliders,
  Sparkles,
  Table2,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { ApplicationRecord, ApplicationStatus } from '../types/internpilot.ts';

const ALL_STATUSES: ApplicationStatus[] = [
  'Action Required',
  'Unconfirmed',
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
];

function statusTone(status: ApplicationStatus): string {
  switch (status) {
    case 'Selected':
    case 'Offer Received':
    case 'Submitted Successfully':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'Shortlisted':
    case 'Interview Scheduled':
    case 'Assessment Received':
      return 'text-blue-700 dark:text-blue-400';
    case 'Action Required':
    case 'Unconfirmed':
      return 'text-amber-700 dark:text-amber-400';
    case 'Rejected':
    case 'Application Failed':
      return 'text-rose-700 dark:text-rose-400';
    default:
      return 'text-slate-700 dark:text-slate-300';
  }
}

export function MyApplicationsPage() {
  const {
    profile,
    uploadedResume,
    applications,
    moveApplicationStatus,
    saveAppNotes,
    removeApplication,
    navigate,
    showToast,
  } = useApp();

  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selectedApp, setSelectedApp] = useState<ApplicationRecord | null>(null);
  const [confirmApp, setConfirmApp] = useState<ApplicationRecord | null>(null);
  const [refIdInput, setRefIdInput] = useState('');
  const [confirmChecked, setConfirmChecked] = useState(false);

  const [notesInput, setNotesInput] = useState('');
  const [followUpInput, setFollowUpInput] = useState('');

  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryText, setSummaryText] = useState('');
  const [nextActions, setNextActions] = useState<string[]>([]);

  const stats = useMemo(() => {
    const total = applications.length;
    const submitted = applications.filter((a) => a.status === 'Submitted Successfully' && a.portalConfirmed).length;
    const activeReview = applications.filter((a) =>
      ['Under Review', 'Shortlisted', 'Assessment Received', 'Interview Scheduled'].includes(a.status),
    ).length;
    const selected = applications.filter((a) => ['Selected', 'Offer Received'].includes(a.status)).length;
    const actionNeeded = applications.filter((a) => ['Action Required', 'Unconfirmed'].includes(a.status)).length;
    return { total, submitted, activeReview, selected, actionNeeded };
  }, [applications]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      if (statusFilter !== 'All' && app.status !== statusFilter) return false;
      if (q) {
        const hay = `${app.companyName} ${app.roleTitle} ${app.sourcePortal} ${app.referenceId} ${app.location}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [applications, statusFilter, searchQuery]);

  const handleOpenInspect = (app: ApplicationRecord) => {
    setSelectedApp(app);
    setNotesInput(app.notes || '');
    setFollowUpInput(app.followUpDate || '');
  };

  const handleConfirmSubmission = async () => {
    if (!confirmApp || !confirmChecked) return;
    await moveApplicationStatus(
      confirmApp.id,
      'Submitted Successfully',
      confirmApp.history || [],
      refIdInput.trim()
        ? `Portal confirmation recorded (Ref: ${refIdInput.trim()}).`
        : 'User verified portal submission confirmation.',
      {
        portalConfirmed: true,
        referenceId: refIdInput.trim() || confirmApp.referenceId || `CONF-${Date.now().toString().slice(-6)}`,
        source: 'Portal Confirmation',
      },
    );
    setConfirmApp(null);
    setRefIdInput('');
    setConfirmChecked(false);
  };

  const handleGenerateSummary = async () => {
    setSummaryLoading(true);
    try {
      const resp = await authFetch('/api/agents/tracker-summary', {
        method: 'POST',
        body: JSON.stringify({ applications, profile }),
      });
      const data = (await resp.json()) as { summary?: string; nextActions?: string[]; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Summary failed');
      setSummaryText(data.summary || '');
      setNextActions(data.nextActions || []);
    } catch (error) {
      showToast('Summary error', error instanceof Error ? error.message : 'Unable to summarize tracker.', 'error');
    } finally {
      setSummaryLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            My Applications
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Active resume: <span className="font-medium text-slate-900 dark:text-slate-100">{uploadedResume?.fileName || profile?.resumeFileName || 'Not verified'}</span> · Applications are marked Submitted Successfully only after portal confirmation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleGenerateSummary()}
            disabled={summaryLoading || applications.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            {summaryLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />}
            <span>Pipeline Summary</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('auto-apply')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Auto Apply</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('discover')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Discover Internships</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Tracked</p>
          <p className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
            {stats.total}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Submitted Confirmed</p>
          <p className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
            {stats.submitted}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Review / Interviews</p>
          <p className="font-mono text-2xl font-bold text-blue-700 dark:text-blue-400 tabular-nums mt-1">
            {stats.activeReview}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Action Required</p>
          <p className="font-mono text-2xl font-bold text-amber-700 dark:text-amber-400 tabular-nums mt-1">
            {stats.actionNeeded}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 col-span-2 md:col-span-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Selected / Offers</p>
          <p className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
            {stats.selected}
          </p>
        </div>
      </div>

      {/* Optional AI Pipeline Summary */}
      {summaryText && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
              Application Pipeline Insights
            </h3>
            <button
              type="button"
              onClick={() => setSummaryText('')}
              className="text-xs text-slate-500 hover:text-slate-700"
            >
              Dismiss
            </button>
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{summaryText}</p>
          {nextActions.length > 0 && (
            <ul className="list-disc pl-5 text-xs text-slate-600 dark:text-slate-400 space-y-1">
              {nextActions.map((act, i) => (
                <li key={i}>{act}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Search, Status Filter & View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search company, role, portal, or reference ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          >
            <option value="All">All 12 Statuses ({applications.length})</option>
            {ALL_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st} ({applications.filter((a) => a.status === st).length})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 self-start">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
              viewMode === 'table'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
              viewMode === 'kanban'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            Kanban
          </button>
        </div>
      </div>

      {/* Empty State */}
      {applications.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            No internship applications recorded yet
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
            Discover real paid internships across India or run your Auto Apply pipeline using your verified resume. We only record real applications — zero placeholder records.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('discover')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium"
            >
              <Compass className="w-4 h-4" />
              Discover Real Internships
            </button>
            <button
              type="button"
              onClick={() => navigate('auto-apply')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RefreshCw className="w-4 h-4" />
              Configure Auto Apply
            </button>
          </div>
        </div>
      ) : viewMode === 'table' ? (
        /* TABLE VIEW */
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4 font-semibold">Company & Role</th>
                <th className="py-3.5 px-3 font-semibold">Stipend & Location</th>
                <th className="py-3.5 px-3 font-semibold">Source & Ref ID</th>
                <th className="py-3.5 px-3 font-semibold">Resume Used</th>
                <th className="py-3.5 px-3 font-semibold">Applied / Verified</th>
                <th className="py-3.5 px-3 font-semibold">Status</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredApps.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <div className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-mono text-xs font-bold text-slate-700 dark:text-slate-200 shrink-0">
                        {app.companyName.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {app.companyName}
                        </p>
                        <p className="text-slate-600 dark:text-slate-400 truncate">{app.roleTitle}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <p className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {app.stipendLabel || '—'}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">{app.location || 'India'}</p>
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <p className="text-slate-800 dark:text-slate-200">{app.sourcePortal || 'Official Portal'}</p>
                    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {app.referenceId ? `Ref: ${app.referenceId}` : 'Ref pending'}
                    </p>
                  </td>
                  <td className="py-3.5 px-3 max-w-[160px]">
                    <p className="text-slate-700 dark:text-slate-300 truncate" title={app.resumeUsed}>
                      {app.resumeUsed || 'Original Resume'}
                    </p>
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    <p>{app.appliedDate || 'Not submitted'}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Upd: {app.lastVerifiedUpdate || '—'}
                    </p>
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <div className="space-y-1">
                      <span className={`font-semibold ${statusTone(app.status)}`}>{app.status}</span>
                      {app.portalConfirmed ? (
                        <p className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Portal confirmed
                        </p>
                      ) : (
                        <p className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" /> Awaiting portal confirmation
                        </p>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      {!app.portalConfirmed && (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmApp(app);
                            setRefIdInput(app.referenceId || '');
                            setConfirmChecked(false);
                          }}
                          className="px-2.5 py-1 rounded-md bg-blue-700 hover:bg-blue-800 text-white font-medium"
                        >
                          Confirm Portal
                        </button>
                      )}
                      {app.applyUrl && (
                        <a
                          href={app.applyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open application link"
                          className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenInspect(app)}
                        className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Manage
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        /* KANBAN VIEW (All 12 Status Columns) */
        <div className="flex gap-4 overflow-x-auto pb-4">
          {ALL_STATUSES.map((col) => {
            const colApps = filteredApps.filter((a) => a.status === col);
            return (
              <div
                key={col}
                className="w-72 shrink-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/60 flex flex-col max-h-[70vh]"
              >
                <div className="px-3.5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className={`text-xs font-semibold truncate ${statusTone(col)}`}>{col}</span>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">{colApps.length}</span>
                </div>

                <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                  {colApps.length === 0 ? (
                    <p className="text-[11px] text-slate-400 text-center py-4">No applications</p>
                  ) : (
                    colApps.map((app) => (
                      <div
                        key={app.id}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {app.companyName}
                            </p>
                            <p className="text-slate-600 dark:text-slate-400 truncate">{app.roleTitle}</p>
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400 tabular-nums shrink-0">
                            {app.matchScore}%
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {app.stipendLabel} · {app.location}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {app.sourcePortal} {app.referenceId ? `· ${app.referenceId}` : ''}
                        </p>

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenInspect(app)}
                            className="text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline"
                          >
                            Update / Notes
                          </button>
                          {app.applyUrl && (
                            <a
                              href={app.applyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Portal Submission Confirmation Modal */}
      {confirmApp && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Confirm Portal Submission
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Only mark <span className="font-semibold">{confirmApp.companyName} — {confirmApp.roleTitle}</span> as Submitted Successfully if you received an official portal confirmation page or confirmation email.
            </p>

            {confirmApp.actionRequiredReason && (
              <p className="text-xs p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300">
                {confirmApp.actionRequiredReason}
              </p>
            )}

            <label className="block space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Portal Reference / Confirmation ID (if provided)
              </span>
              <input
                type="text"
                placeholder="e.g. INT-2026-84920"
                value={refIdInput}
                onChange={(e) => setRefIdInput(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </label>

            <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmChecked}
                onChange={(e) => setConfirmChecked(e.target.checked)}
                className="mt-0.5"
              />
              <span>I confirm the target portal accepted and confirmed this application submission.</span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmApp(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!confirmChecked}
                onClick={() => void handleConfirmSubmission()}
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold"
              >
                Mark Submitted Successfully
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manage / Inspect Application Modal */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="max-w-xl w-full max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  {selectedApp.companyName} — {selectedApp.roleTitle}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {selectedApp.sourcePortal} · Resume: {selectedApp.resumeUsed || 'Original'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-medium text-slate-700 dark:text-slate-300">Update Verified Status</span>
                <select
                  value={selectedApp.status}
                  onChange={(e) => {
                    const nextStatus = e.target.value as ApplicationStatus;
                    if (nextStatus === 'Submitted Successfully' && !selectedApp.portalConfirmed) {
                      setConfirmApp(selectedApp);
                      setSelectedApp(null);
                      return;
                    }
                    void moveApplicationStatus(
                      selectedApp.id,
                      nextStatus,
                      selectedApp.history || [],
                      `Status updated to ${nextStatus}.`,
                    );
                    setSelectedApp({ ...selectedApp, status: nextStatus });
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  {ALL_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Follow-up Date</span>
                  <input
                    type="date"
                    value={followUpInput}
                    onChange={(e) => setFollowUpInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </label>
                <div className="space-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Portal Link</span>
                  <div className="pt-1.5">
                    <a
                      href={selectedApp.applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline"
                    >
                      Open Official Portal <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="font-medium text-slate-700 dark:text-slate-300">Notes</span>
                <textarea
                  rows={3}
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </label>

              {selectedApp.history?.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="font-semibold text-slate-800 dark:text-slate-200">Verified Status History</p>
                  <div className="space-y-1 max-h-36 overflow-y-auto">
                    {selectedApp.history.map((h, i) => (
                      <div key={i} className="text-[11px] text-slate-600 dark:text-slate-400">
                        <span className="font-mono">{h.timestamp.slice(0, 10)}</span> ·{' '}
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{h.status}</span> — {h.note}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  void removeApplication(selectedApp.id);
                  setSelectedApp(null);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 dark:text-rose-400 hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Record
              </button>

              <button
                type="button"
                onClick={() => {
                  void saveAppNotes(selectedApp.id, notesInput, followUpInput);
                  setSelectedApp(null);
                }}
                className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold"
              >
                Save Notes & Follow-up
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
