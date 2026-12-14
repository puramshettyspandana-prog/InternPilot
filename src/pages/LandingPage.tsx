import { ArrowRight, CheckCircle2, FileCheck2, ShieldCheck, Target } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export function LandingPage() {
  const { user, uploadedResume, navigate } = useApp();

  const handlePrimaryAction = () => {
    if (!user) {
      navigate('auth');
      return;
    }
    navigate(uploadedResume?.verifiedByUser ? 'applications' : 'upload-resume');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            InternPilot AI
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400">
            <a
              href="#capabilities"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#discovery"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Discovery
            </a>
            <a
              href="#resume-studio"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Resume Studio
            </a>
            <a
              href="#workflow"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Open Workspace' : 'Get Started'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-12 lg:py-20 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
              Built for Indian B.Tech Students · CSE · AIML · IT · ECE
            </p>
            <h1
              className="font-display font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.1] max-w-2xl"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
            >
              Discover verified paid internships and tailor every application with honesty.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
              InternPilot AI coordinates six specialized agents to surface paid Indian tech internships,
              verify company legitimacy, score your real skill fit, tailor PDF and DOCX resumes without
              fabricating credentials, and prepare applications for your final approval.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <span>{user ? 'Open My Applications' : 'Start with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#capabilities"
                className="inline-flex items-center px-4 py-3 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors whitespace-nowrap"
              >
                Explore 6 AI Agents
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-900">
              <img
                src="/src/assets/images/hero_student_workspace_1797260546220.jpg"
                alt="Indian engineering student working on software internship applications at a modern tech desk"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* 4-Column Proof Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-12 pt-8 border-t border-slate-200 dark:border-slate-800">
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              6 Agents
            </p>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-1">
              Coordinated Pipeline
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Discovery, matching, verification, resume tailoring, drafting, and tracking.
            </p>
          </div>
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              Paid-First
            </p>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-1">
              Transparent Stipends
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Paid INR roles ranked first; unpaid and undisclosed roles explicitly labeled.
            </p>
          </div>
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              0% Hallucination
            </p>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-1">
              Factual Resume Studio
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Never fabricates skills or projects; exports real PDF and DOCX resumes.
            </p>
          </div>
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              100% Consent
            </p>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-1">
              Human-in-the-Loop
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Every drafted response requires your review and approval before recording.
            </p>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section
        id="capabilities"
        className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 py-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
              Six specialized agents working from one student profile
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              No generic spam blasts or fake compatibility badges. Every recommendation shows the exact reasoning behind it.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div id="discovery" className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-3">
              <Target className="w-5 h-5 text-blue-700 dark:text-blue-400" />
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                01. Paid Internship Discovery
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Aggregates openings across company career pages, AICTE, Internshala, Wellfound, LinkedIn, and Naukri with deduplication and clear stipend labels.
              </p>
            </div>

            <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-3">
              <CheckCircle2 className="w-5 h-5 text-blue-700 dark:text-blue-400" />
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                02. Semantic Skill Matching
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Combines Gemini embeddings and structured reasoning to produce a 0–100 compatibility score, matched skills, and missing keywords without pretending to be an official ATS.
              </p>
            </div>

            <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-3">
              <ShieldCheck className="w-5 h-5 text-blue-700 dark:text-blue-400" />
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                03. Company Scam Screening
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Verifies corporate domains, flags registration-fee scams or unrealistic stipend claims, and surfaces trust signals before you spend time applying.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Resume Studio Showcase */}
      <section id="resume-studio" className="max-w-7xl mx-auto px-4 sm:px-8 py-16 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
            <img
              src="/src/assets/images/studio_resume_preview_1797260546163.jpg"
              alt="Minimalist technical resume layout prepared in InternPilot Resume Studio"
              referrerPolicy="no-referrer"
              className="w-full h-80 object-cover"
            />
          </div>

          <div className="lg:col-span-6 space-y-5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
              04. Resume Studio with side-by-side factual verification
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Upload your PDF or DOCX resume once. Pick any internship, highlight relevant projects and skills you genuinely have, inspect missing keywords separately, compare original vs tailored versions, and download clean PDF or DOCX files.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-sm">
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <FileCheck2 className="w-4 h-4 text-blue-700 dark:text-blue-400 mb-2" />
                <p className="font-medium text-slate-900 dark:text-slate-100">PDF & DOCX Export</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Clean single-column formatting ready for campus and company portals.
                </p>
              </div>
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400 mb-2" />
                <p className="font-medium text-slate-900 dark:text-slate-100">Strict Fact Guard</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Missing requirements move to Skill Gap Analysis instead of fake resume claims.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Workflow Section */}
      <section
        id="workflow"
        className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 py-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-col md:flex-row md:items-center md:justify-between gap-8">
          <div className="space-y-2 max-w-xl">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              Ready to organize your internship search?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Sign in with Google, set your branch and target stipend, and start tracking every application from Saved to Selected.
            </p>
          </div>
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            <span>{user ? 'Open Workspace' : 'Launch InternPilot AI'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-8 px-4 sm:px-8 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>InternPilot AI · Built for Indian Engineering Students</span>
          <span>Respects portal terms, human approval gates, and factual resume standards.</span>
        </div>
      </footer>
    </div>
  );
}
