import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { Internship, MatchScore } from '../types/internpilot.ts';

export function DiscoverPage() {
  const {
    user,
    profile,
    uploadedResume,
    internships,
    addDiscoveredInternships,
    matches,
    saveMatch,
    applications,
    saveApplication,
    settings,
    navigate,
    showToast,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [workModeFilter, setWorkModeFilter] = useState('All');
  const [minStipend, setMinStipend] = useState(0);
  const [durationFilter, setDurationFilter] = useState('All');
  const [branchFilter, setBranchFilter] = useState('All');
  const [deadlineBefore, setDeadlineBefore] = useState('');
  const [minMatchScore, setMinMatchScore] = useState(0);
  const [paidOnly, setPaidOnly] = useState(settings?.paidOnlyDefault ?? false);
  const [discovering, setDiscovering] = useState(false);
  const [scoringId, setScoringId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const savedSet = useMemo(() => new Set(applications.map((a) => a.internshipId)), [applications]);

  const domains = useMemo(
    () => ['All', ...Array.from(new Set(internships.map((i) => i.domain).filter(Boolean)))],
    [internships],
  );
  const locations = useMemo(
    () => ['All', ...Array.from(new Set(internships.map((i) => i.location).filter(Boolean)))],
    [internships],
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return internships
      .filter((item) => {
        if (paidOnly && item.stipendType !== 'Paid') return false;
        if (minStipend > 0 && item.stipendAmount < minStipend) return false;
        if (workModeFilter !== 'All' && item.workMode !== workModeFilter) return false;
        if (roleFilter !== 'All' && item.domain !== roleFilter) return false;
        if (locationFilter !== 'All' && item.location !== locationFilter) return false;
        if (durationFilter !== 'All' && !item.duration.toLowerCase().includes(durationFilter.toLowerCase())) {
          return false;
        }
        if (
          branchFilter !== 'All' &&
          !item.branches.some((b) => b.toLowerCase().includes(branchFilter.toLowerCase())) &&
          !item.eligibility.toLowerCase().includes(branchFilter.toLowerCase())
        ) {
          return false;
        }
        if (deadlineBefore && item.deadline && item.deadline > deadlineBefore) return false;
        const score = matches[item.id]?.score ?? 0;
        if (minMatchScore > 0 && score < minMatchScore) return false;
        if (q) {
          const hay = `${item.title} ${item.company} ${item.location} ${item.skillsRequired.join(' ')} ${item.source}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const rank = (t: string) => (t === 'Paid' ? 2 : t === 'Unknown' ? 1 : 0);
        if (rank(b.stipendType) !== rank(a.stipendType)) return rank(b.stipendType) - rank(a.stipendType);
        const sA = matches[a.id]?.score ?? 0;
        const sB = matches[b.id]?.score ?? 0;
        if (sB !== sA) return sB - sA;
        return b.stipendAmount - a.stipendAmount;
      });
  }, [
    internships,
    paidOnly,
    minStipend,
    workModeFilter,
    roleFilter,
    locationFilter,
    durationFilter,
    branchFilter,
    deadlineBefore,
    minMatchScore,
    searchQuery,
    matches,
  ]);

  const handleRunDiscovery = async () => {
    if (!user) return;
    setDiscovering(true);
    try {
      const resp = await authFetch('/api/agents/discover', {
        method: 'POST',
        body: JSON.stringify({
          roles: profile?.preferredRoles || [],
          locations: profile?.preferredLocations || [],
          branch: profile?.branch || 'CSE',
          minStipend: minStipend || profile?.expectedStipend || 15000,
          workMode: workModeFilter === 'All' ? 'Any' : workModeFilter,
          query: searchQuery,
          sources: settings?.preferredSources,
        }),
      });
      const data = (await resp.json()) as { internships?: Internship[]; error?: string };
      if (!resp.ok || !data.internships) {
        throw new Error(data.error || 'Failed to discover internships.');
      }
      await addDiscoveredInternships(data.internships);
      showToast(
        'Discovery Agent complete',
        `Discovered and deduplicated ${data.internships.length} real internships across India.`,
        'success',
      );
    } catch (error) {
      showToast(
        'Discovery failed',
        error instanceof Error ? error.message : 'Unable to run discovery agent.',
        'error',
      );
    } finally {
      setDiscovering(false);
    }
  };

  const handleComputeMatch = async (item: Internship) => {
    if (!profile) {
      showToast('Complete profile first', 'Verify your uploaded resume before computing fit.', 'info');
      return;
    }
    setScoringId(item.id);
    try {
      const resp = await authFetch('/api/agents/match', {
        method: 'POST',
        body: JSON.stringify({ profile, internship: item }),
      });
      const data = (await resp.json()) as { match?: MatchScore; error?: string };
      if (!resp.ok || !data.match) {
        throw new Error(data.error || 'Match computation failed.');
      }
      await saveMatch(data.match);
      showToast('Match computed', `${item.company}: ${data.match.score}% compatibility`, 'success');
    } catch (error) {
      showToast(
        'Match error',
        error instanceof Error ? error.message : 'Could not compute match score.',
        'error',
      );
    } finally {
      setScoringId(null);
    }
  };

  const handleQueueInternship = async (item: Internship) => {
    if (!user) return;
    setSavingId(item.id);
    try {
      const today = new Date().toISOString().slice(0, 10);
      await saveApplication({
        uid: user.uid,
        internshipId: item.id,
        companyName: item.company,
        roleTitle: item.title,
        location: item.location,
        stipendLabel: item.stipendLabel,
        sourcePortal: item.source,
        applyUrl: item.applyUrl,
        referenceId: '',
        resumeUsed: uploadedResume?.fileName || profile?.resumeFileName || 'Original Uploaded Resume',
        tailoredResumeId: '',
        coverLetter: '',
        status: 'Action Required',
        matchScore: matches[item.id]?.score ?? 0,
        draftAnswers: '',
        userApproved: false,
        portalConfirmed: false,
        actionRequiredReason: 'Saved from Discovery — open details to tailor resume and submit on the portal.',
        appliedDate: '',
        lastVerifiedUpdate: today,
        followUpDate: '',
        notes: '',
        history: [
          {
            status: 'Action Required',
            timestamp: new Date().toISOString(),
            note: 'Queued from Internship Discovery',
            source: item.source,
          },
        ],
      });
      showToast('Added to My Applications', `${item.company} — ${item.title}`, 'success');
    } catch (error) {
      showToast('Save failed', error instanceof Error ? error.message : 'Could not queue internship.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Discover Real Internships Across India
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Live search across Internshala, LinkedIn Jobs, AICTE, Wellfound, Indeed India, Naukri, Unstop, and company career portals. Paid internships rank first.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRunDiscovery()}
          disabled={discovering}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap self-start"
        >
          {discovering ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          <span>{discovering ? 'Discovering Live Roles...' : 'Run Discovery Agent'}</span>
        </button>
      </div>

      {/* Search & Filter Panel */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search role, company, skill (e.g. GenAI, Python, React, Bengaluru)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0">
            {['All', 'Remote', 'Hybrid', 'Onsite'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setWorkModeFilter(mode)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  workModeFilter === mode
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPaidOnly((v) => !v)}
            className={`px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
              paidOnly
                ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            {paidOnly ? 'Paid Only: On' : 'Paid Only: Off'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
          <label className="space-y-1 text-xs">
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <SlidersHorizontal className="w-3 h-3" /> Domain
            </span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            >
              {domains.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-slate-500 dark:text-slate-400">Location</span>
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            >
              {locations.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-slate-500 dark:text-slate-400">Min Stipend (INR)</span>
            <input
              type="number"
              min={0}
              step={5000}
              value={minStipend}
              onChange={(e) => setMinStipend(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-slate-500 dark:text-slate-400">Duration</span>
            <select
              value={durationFilter}
              onChange={(e) => setDurationFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            >
              <option value="All">Any Duration</option>
              <option value="2">2–3 Months</option>
              <option value="4">4 Months</option>
              <option value="6">6 Months</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-slate-500 dark:text-slate-400">Branch</span>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            >
              <option value="All">All Branches</option>
              <option value="CSE">CSE</option>
              <option value="AIML">AIML</option>
              <option value="IT">IT</option>
              <option value="ECE">ECE</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-slate-500 dark:text-slate-400">Min Match % / Due</span>
            <div className="flex gap-1.5">
              <input
                type="number"
                min={0}
                max={100}
                placeholder="Match%"
                value={minMatchScore}
                onChange={(e) => setMinMatchScore(Number(e.target.value))}
                className="w-1/2 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums"
              />
              <input
                type="date"
                value={deadlineBefore}
                onChange={(e) => setDeadlineBefore(e.target.value)}
                className="w-1/2 px-1.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
          </label>
        </div>
      </section>

      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="tabular-nums">Showing {filtered.length} discovered internships</span>
        <span>Zero hardcoded listings · Real search grounding</span>
      </div>

      {internships.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            No internships discovered yet
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
            InternPilot AI does not preload fake sample listings. Click Run Discovery Agent to fetch live openings tailored to your branch, skills, and preferred locations across India.
          </p>
          <button
            type="button"
            onClick={() => void handleRunDiscovery()}
            disabled={discovering}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium"
          >
            {discovering ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            <span>{discovering ? 'Searching Live Portals...' : 'Run Real Internship Discovery'}</span>
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            No internships match your current filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setRoleFilter('All');
              setLocationFilter('All');
              setWorkModeFilter('All');
              setMinStipend(0);
              setDurationFilter('All');
              setBranchFilter('All');
              setMinMatchScore(0);
              setDeadlineBefore('');
              setPaidOnly(false);
            }}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const match = matches[item.id];
            const isQueued = savedSet.has(item.id);
            return (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {item.company} · {item.source}
                      </p>
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5 leading-snug">
                        {item.title}
                      </h3>
                    </div>

                    {match ? (
                      <div className="text-right shrink-0">
                        <span className="font-mono text-base font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                          {match.score}%
                        </span>
                        <p className={`text-[11px] font-medium ${match.eligible ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                          {match.eligible ? 'Eligible' : 'Eligibility Gap'}
                        </p>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleComputeMatch(item)}
                        disabled={scoringId === item.id}
                        className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                      >
                        {scoringId === item.id ? 'Scoring...' : 'Check Fit'}
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        item.stipendType === 'Paid'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : item.stipendType === 'Unpaid'
                            ? 'text-slate-600 dark:text-slate-400'
                            : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {item.stipendLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {item.location} ({item.workMode})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.duration}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Due {item.deadline}</span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Eligibility: {item.eligibility}
                  </p>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Skills: {item.skillsRequired.slice(0, 6).join(', ')}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 text-xs">
                    {item.verificationStatus === 'Verified' ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">Verified</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span className="text-amber-700 dark:text-amber-400 font-medium">
                          {item.verificationStatus}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleQueueInternship(item)}
                      disabled={isQueued || savingId === item.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                    >
                      {isQueued ? (
                        <>
                          <BookmarkCheck className="w-3.5 h-3.5 text-emerald-600" />
                          <span>In Applications</span>
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-3.5 h-3.5" />
                          <span>{savingId === item.id ? 'Saving...' : 'Queue'}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate('details', item.id)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium hover:opacity-90 whitespace-nowrap"
                    >
                      View Details
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
