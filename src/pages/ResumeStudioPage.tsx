import { useEffect, useState } from 'react';
import { Download, FileCheck2, Loader2, Lock, Sparkles, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { TailoringTone } from '../types/internpilot.ts';

export function ResumeStudioPage() {
  const {
    user,
    profile,
    uploadedResume,
    internships,
    selectedInternshipId,
    resumes,
    saveResume,
    settings,
    navigate,
    showToast,
  } = useApp();

  const fileName = uploadedResume?.fileName || profile?.resumeFileName || 'uploaded-resume.pdf';
  const originalText = uploadedResume?.rawText || profile?.resumeText || '';

  const [targetId, setTargetId] = useState(selectedInternshipId || internships[0]?.id || '');
  const [tone, setTone] = useState<TailoringTone>(settings?.tailoringTone || 'Impact-Driven');

  const [tailoredText, setTailoredText] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [highlightedSkills, setHighlightedSkills] = useState<string[]>([]);
  const [missingKeywords, setMissingKeywords] = useState<string[]>([]);
  const [improvements, setImprovements] = useState<string[]>([]);

  const [tailoring, setTailoring] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'docx' | null>(null);

  useEffect(() => {
    if (!targetId && internships.length) {
      setTargetId(internships[0].id);
    }
  }, [internships, targetId]);

  const selectedInternship = internships.find((i) => i.id === targetId) || internships[0] || null;

  const handleTailor = async () => {
    if (!user || !selectedInternship) return;
    if (!originalText.trim()) {
      showToast('Original resume required', 'Upload your PDF, DOCX, or DOC resume first.', 'info');
      navigate('upload-resume');
      return;
    }
    setTailoring(true);
    try {
      const resp = await authFetch('/api/agents/resume/tailor', {
        method: 'POST',
        body: JSON.stringify({
          originalText,
          profile,
          internship: selectedInternship,
          tone,
        }),
      });
      const data = (await resp.json()) as {
        tailoredText?: string;
        coverLetter?: string;
        highlightedSkills?: string[];
        missingKeywords?: string[];
        improvements?: string[];
        error?: string;
      };
      if (!resp.ok || !data.tailoredText) throw new Error(data.error || 'Tailoring failed');

      setTailoredText(data.tailoredText);
      setCoverLetter(data.coverLetter || '');
      setHighlightedSkills(data.highlightedSkills || []);
      setMissingKeywords(data.missingKeywords || []);
      setImprovements(data.improvements || []);

      await saveResume({
        uid: user.uid,
        sourceResumeId: 'primary',
        title: `${selectedInternship.company} — ${selectedInternship.title}`.slice(0, 150),
        fileName,
        originalText,
        tailoredText: data.tailoredText,
        coverLetter: data.coverLetter || '',
        targetInternshipId: selectedInternship.id,
        targetCompany: selectedInternship.company,
        targetRole: selectedInternship.title,
        highlightedSkills: data.highlightedSkills || [],
        missingKeywords: data.missingKeywords || [],
        improvements: data.improvements || [],
      });

      showToast('Tailored copy & cover letter saved', 'Original resume kept unchanged.', 'success');
    } catch (error) {
      showToast('Tailoring failed', error instanceof Error ? error.message : 'Could not tailor resume.', 'error');
    } finally {
      setTailoring(false);
    }
  };

  const handleExport = async (format: 'pdf' | 'docx') => {
    const contentToExport = tailoredText || originalText;
    if (!contentToExport.trim()) return;
    setExporting(format);
    try {
      const title = selectedInternship
        ? `${profile?.fullName || 'Resume'}_${selectedInternship.company}_${selectedInternship.title}`
        : `${profile?.fullName || 'InternPilot'}_Resume`;

      const resp = await authFetch('/api/agents/resume/export', {
        method: 'POST',
        body: JSON.stringify({
          format,
          title,
          content: contentToExport,
          meta: {
            fullName: profile?.fullName,
            email: profile?.email,
            phone: profile?.phone,
            targetRole: selectedInternship?.title,
            targetCompany: selectedInternship?.company,
          },
        }),
      });
      if (!resp.ok) {
        const err = (await resp.json()) as { error?: string };
        throw new Error(err.error || 'Export failed');
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `InternPilot_Tailored_Resume.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${format.toUpperCase()}`, 'Your formatted resume is ready.', 'success');
    } catch (error) {
      showToast('Export error', error instanceof Error ? error.message : 'Download failed.', 'error');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Resume Studio
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Your original uploaded resume stays immutable. Generate tailored copies and cover letters per internship without fabricating any details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('upload-resume')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>Manage Uploaded File</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExport('pdf')}
            disabled={(!tailoredText && !originalText) || exporting !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{exporting === 'pdf' ? 'Generating...' : 'Download PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExport('docx')}
            disabled={(!tailoredText && !originalText) || exporting !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{exporting === 'docx' ? 'Generating...' : 'Download DOCX'}</span>
          </button>
        </div>
      </div>

      {/* Target Role & Controls */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        <label className="md:col-span-6 space-y-1.5 text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-300">Target Discovered Internship</span>
          <select
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          >
            {internships.length === 0 ? (
              <option value="">Discover internships first to target a role</option>
            ) : (
              internships.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.company} — {item.title} ({item.stipendLabel})
                </option>
              ))
            )}
          </select>
        </label>

        <label className="md:col-span-3 space-y-1.5 text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-300">Tailoring Style</span>
          <select
            value={tone}
            onChange={(e) => setTone(e.target.value as TailoringTone)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          >
            <option value="Impact-Driven">Impact-Driven</option>
            <option value="Technical">Technical</option>
            <option value="Concise">Concise</option>
          </select>
        </label>

        <div className="md:col-span-3">
          <button
            type="button"
            onClick={() => void handleTailor()}
            disabled={tailoring || !selectedInternship}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium whitespace-nowrap"
          >
            {tailoring ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{tailoring ? 'Tailoring...' : 'Tailor Copy & Cover Letter'}</span>
          </button>
        </div>
      </section>

      {(highlightedSkills.length > 0 || missingKeywords.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Highlighted Verified Skills
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {highlightedSkills.join(' · ') || 'None'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              Missing Keywords (Not Fabricated)
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {missingKeywords.join(' · ') || 'All core keywords covered'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
              Improvements Applied
            </p>
            <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1 list-disc pl-4">
              {improvements.slice(0, 4).map((imp) => (
                <li key={imp}>{imp}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Original (Immutable) vs Tailored Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              Original Resume ({fileName} · Read-Only)
            </h3>
            <span className="text-xs text-slate-500 font-mono tabular-nums">{originalText.length} chars</span>
          </div>
          <textarea
            rows={16}
            readOnly
            value={originalText}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono leading-relaxed text-slate-700 dark:text-slate-300"
          />
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              Tailored Copy
            </h3>
            <span className="text-xs text-slate-500 font-mono tabular-nums">{tailoredText.length} chars</span>
          </div>
          <textarea
            rows={16}
            placeholder="Select a target internship above and click Tailor Copy & Cover Letter..."
            value={tailoredText}
            onChange={(e) => setTailoredText(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono leading-relaxed"
          />
        </section>
      </div>

      {/* Job-Specific Cover Letter */}
      {coverLetter && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            Generated Job-Specific Cover Letter
          </h3>
          <textarea
            rows={7}
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm leading-relaxed"
          />
        </section>
      )}

      {/* Saved Versions */}
      {resumes.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            Saved Tailored Copies ({resumes.length})
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {resumes.map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{r.title}</p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Highlighted: {r.highlightedSkills.slice(0, 4).join(', ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTailoredText(r.tailoredText);
                    setCoverLetter(r.coverLetter || '');
                    setHighlightedSkills(r.highlightedSkills);
                    setMissingKeywords(r.missingKeywords);
                    setImprovements(r.improvements);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-medium hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                >
                  Load Copy
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
