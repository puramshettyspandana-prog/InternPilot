import { useMemo, useState } from 'react';
import { Loader2, Sparkles, TrendingUp } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { SkillGapRecommendation } from '../types/internpilot.ts';

export function SkillGapPage() {
  const { profile, internships, theme, showToast } = useApp();
  const [loading, setLoading] = useState(false);
  const [readiness, setReadiness] = useState('');
  const [recommendations, setRecommendations] = useState<SkillGapRecommendation[]>([]);

  const marketDemand = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of internships) {
      for (const skill of item.skillsRequired) {
        counts[skill] = (counts[skill] || 0) + 1;
      }
    }
    const studentSkills = new Set((profile?.skills || []).map((s) => s.toLowerCase()));
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([skill, demand]) => ({
        skill,
        demand,
        covered: studentSkills.has(skill.toLowerCase()) ? demand : 0,
      }));
  }, [internships, profile]);

  const handleAnalyze = async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const resp = await authFetch('/api/agents/skill-gap', {
        method: 'POST',
        body: JSON.stringify({ profile, internships }),
      });
      const data = (await resp.json()) as {
        overallReadiness?: string;
        recommendations?: SkillGapRecommendation[];
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Skill gap analysis failed');
      setReadiness(data.overallReadiness || '');
      setRecommendations(data.recommendations || []);
    } catch (error) {
      showToast('Analysis failed', error instanceof Error ? error.message : 'Unable to run skill gap analysis.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const axisColor = theme === 'dark' ? '#94A3B8' : '#64748B';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Skill Gap Analysis
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Compare your current technical skills against active Indian paid internship requirements.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleAnalyze()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium whitespace-nowrap self-start"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>{loading ? 'Analyzing Market...' : 'Run Skill Gap Analysis'}</span>
        </button>
      </div>

      {/* Market Demand vs Coverage Chart */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-blue-700 dark:text-blue-400" />
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
            Top Requested Skills vs Your Profile Coverage
          </h3>
        </div>

        {marketDemand.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
            Run Real Internship Discovery first so we can chart requested market skills against your verified resume.
          </p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={marketDemand} margin={{ top: 10, right: 16, left: -16, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="skill" stroke={axisColor} fontSize={11} />
                <YAxis stroke={axisColor} fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#0F172A' : '#FFFFFF',
                    borderColor: theme === 'dark' ? '#1E293B' : '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="demand" name="Role Demand" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="covered" name="Your Coverage" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {readiness && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-2">
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
            Readiness Assessment
          </h3>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{readiness}</p>
        </section>
      )}

      {recommendations.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {recommendations.map((rec) => (
            <div
              key={rec.skill}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                  {rec.skill}
                </h4>
                <span className="text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                  {rec.priority} Priority · {rec.estimatedHours}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Appears in <span className="font-mono tabular-nums">{rec.demandCount}</span> target internships
              </p>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                Suggested mini-project: {rec.projectIdea}
              </p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
