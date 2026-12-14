import { ArrowLeft, Briefcase, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export function AuthPage() {
  const { signIn, navigate } = useApp();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center px-4 py-12">
      <div className="max-w-md w-full mx-auto space-y-6">
        <button
          type="button"
          onClick={() => navigate('landing')}
          className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </button>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
              <Briefcase className="w-5 h-5" />
              <span className="font-display font-bold text-lg text-slate-900 dark:text-slate-100">
                InternPilot AI
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              Sign in to your student workspace
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Use your Google or college account to sync your profile, discovered internships, tailored resumes, and application board.
            </p>
          </div>

          <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Resume-first onboarding from your real PDF, DOCX, or DOC file</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Live Indian internship discovery with company verification</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Auto-apply guardrails & selection tracking on My Applications</span>
            </li>
          </ul>

          <button
            type="button"
            onClick={() => void signIn()}
            className="w-full py-3 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
          >
            Continue with Google
          </button>

          <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
            Only verified Google accounts are permitted. Your resume data stays private to your workspace.
          </p>
        </div>
      </div>
    </div>
  );
}
