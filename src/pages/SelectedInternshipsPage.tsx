import { Award, CheckCircle2, Compass, ExternalLink } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export function SelectedInternshipsPage() {
  const { applications, notifications, navigate } = useApp();

  const selectedApps = applications.filter(
    (app) => app.status === 'Selected' || app.status === 'Offer Received',
  );
  const selectionNotifications = notifications.filter((n) => n.type === 'selection');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Selected Internships & Offers
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Verified selections and official offer confirmations detected by the Monitoring Agent or confirmed by you.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('notifications')}
          className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 self-start"
        >
          Scan Offer Email / Portal Message
        </button>
      </div>

      {selectedApps.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
          <Award className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            No verified selections or offers yet
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            InternPilot AI never guesses or predicts selections. When a company sends a verified selection or offer email and you scan it in Notifications (or update the status), it appears here.
          </p>
          <button
            type="button"
            onClick={() => navigate('applications')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium"
          >
            <Compass className="w-4 h-4" />
            View My Applications
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {selectedApps.map((app) => (
            <article
              key={app.id}
              className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                    {app.companyName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                      {app.companyName}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 truncate">{app.roleTitle}</p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                  {app.status}
                </span>
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <p>
                  Stipend: <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">{app.stipendLabel}</span> · Location: {app.location}
                </p>
                <p>
                  Source: {app.sourcePortal} · Reference ID: <span className="font-mono">{app.referenceId || '—'}</span>
                </p>
                <p>
                  Resume used: {app.resumeUsed || 'Original'} · Last verified: <span className="font-mono">{app.lastVerifiedUpdate || app.appliedDate}</span>
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">Review offer terms & joining date</span>
                {app.applyUrl && (
                  <a
                    href={app.applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    Portal Link <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {selectionNotifications.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
            Selection Alerts ({selectionNotifications.length})
          </h3>
          <div className="space-y-2">
            {selectionNotifications.map((n) => (
              <div
                key={n.id}
                className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 text-xs space-y-1"
              >
                <p className="font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                <p className="text-slate-600 dark:text-slate-400">{n.message}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
