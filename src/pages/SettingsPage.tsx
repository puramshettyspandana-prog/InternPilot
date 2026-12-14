import React, { useEffect, useState } from 'react';
import { Download, Link2, Loader2, Save, ShieldOff } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { TailoringTone, UserSettings } from '../types/internpilot.ts';

const AVAILABLE_SOURCES = [
  'Internshala',
  'LinkedIn Jobs',
  'AICTE Internship Portal',
  'Wellfound',
  'Indeed India',
  'Naukri',
  'Unstop',
  'LetsIntern',
  'Company Careers',
];

export function SettingsPage() {
  const {
    user,
    settings,
    updateSettings,
    profile,
    applications,
    autoApplySettings,
    connectedAccounts,
    grantConnectedAccount,
    revokeAccount,
    showToast,
  } = useApp();

  const [form, setForm] = useState<UserSettings | null>(settings);
  const [saving, setSaving] = useState(false);
  const [emailIdInput, setEmailIdInput] = useState(user?.email || '');
  const [portalIdInput, setPortalIdInput] = useState('Official Career Browser Session');

  useEffect(() => {
    if (settings) setForm(settings);
  }, [settings]);

  if (!form || !user) return null;

  const emailConn = connectedAccounts.find((a) => a.id === 'gmail-monitor');
  const browserConn = connectedAccounts.find((a) => a.id === 'browser-session');

  const toggleSource = (src: string) => {
    setForm((prev) => {
      if (!prev) return prev;
      const exists = prev.preferredSources.includes(src);
      return {
        ...prev,
        preferredSources: exists
          ? prev.preferredSources.filter((s) => s !== src)
          : [...prev.preferredSources, src],
      };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({ ...form, uid: user.uid });
    } catch (error) {
      showToast('Save error', error instanceof Error ? error.message : 'Unable to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportData = () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      profile,
      autoApplySettings,
      connectedAccounts,
      applications,
      settings: form,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'internpilot-workspace-export.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Workspace exported', 'Downloaded your profile, settings, and application records as JSON.', 'success');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Settings & Connected Accounts
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Manage appearance, preferred Indian portals, explicit integration permissions, and data export.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium whitespace-nowrap"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 text-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-slate-900 dark:text-slate-100">Appearance Theme</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Choose light or dark workspace mode</p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(['light', 'dark'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setForm({ ...form, theme: t })}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize ${
                    form.theme === t
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800 cursor-pointer">
            <div>
              <p className="font-medium text-slate-900 dark:text-slate-100">Prioritize Paid Internships by Default</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enable Paid Only filter automatically when opening Discovery
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.paidOnlyDefault}
              onChange={(e) => setForm({ ...form, paidOnlyDefault: e.target.checked })}
              className="w-4 h-4"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <label className="space-y-1.5">
              <span className="font-medium text-slate-700 dark:text-slate-300">Deadline Reminder Window (days)</span>
              <input
                type="number"
                min={1}
                max={30}
                value={form.deadlineReminderDays}
                onChange={(e) => setForm({ ...form, deadlineReminderDays: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
              />
            </label>

            <label className="space-y-1.5">
              <span className="font-medium text-slate-700 dark:text-slate-300">Default Resume Tailoring Tone</span>
              <select
                value={form.tailoringTone}
                onChange={(e) => setForm({ ...form, tailoringTone: e.target.value as TailoringTone })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="Impact-Driven">Impact-Driven</option>
                <option value="Technical">Technical</option>
                <option value="Concise">Concise</option>
              </select>
            </label>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <p className="font-medium text-slate-900 dark:text-slate-100">Preferred Discovery Portals</p>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_SOURCES.map((src) => {
                const active = form.preferredSources.includes(src);
                return (
                  <button
                    key={src}
                    type="button"
                    onClick={() => toggleSource(src)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {src}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </form>

      {/* Connected Accounts with Explicit Permission & Immediate Revocation */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div>
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
            Connected Accounts & Explicit Permissions
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Permissions are strictly opt-in, scoped to recruitment confirmation tracking, and revocable at any moment.
          </p>
        </div>

        <div className="space-y-3 text-xs">
          {/* Email Monitoring */}
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 flex-1">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                Email Status Monitoring (Confirmation, Interview & Offer Detection)
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Scope: Read-only verification of recruitment updates · Status:{' '}
                <span className={emailConn?.status === 'Connected' ? 'text-emerald-600 font-semibold' : 'text-slate-500'}>
                  {emailConn?.status || 'Not Connected'}
                </span>
              </p>
              {(!emailConn || emailConn.status !== 'Connected') && (
                <input
                  type="email"
                  value={emailIdInput}
                  onChange={(e) => setEmailIdInput(e.target.value)}
                  placeholder="Student email identifier"
                  className="mt-1 w-full max-w-xs px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              )}
            </div>

            {emailConn?.status === 'Connected' ? (
              <button
                type="button"
                onClick={() => void revokeAccount(emailConn.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 font-medium hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0"
              >
                <ShieldOff className="w-3.5 h-3.5" />
                Revoke Access
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  void grantConnectedAccount({
                    id: 'gmail-monitor',
                    uid: user.uid,
                    provider: 'gmail_imap',
                    label: 'Recruitment Email Monitoring',
                    accountIdentifier: emailIdInput || user.email || 'Student Email',
                    permissionGranted: true,
                    scopes: ['read_recruitment_confirmations'],
                    status: 'Connected',
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-medium shrink-0"
              >
                <Link2 className="w-3.5 h-3.5" />
                Grant Permission
              </button>
            )}
          </div>

          {/* Authorized Portal Session */}
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 flex-1">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                Authorized Career Portal Session (Permitted Form Prefill)
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Scope: Public non-CAPTCHA career forms with user approval · Status:{' '}
                <span className={browserConn?.status === 'Connected' ? 'text-emerald-600 font-semibold' : 'text-slate-500'}>
                  {browserConn?.status || 'Not Connected'}
                </span>
              </p>
              {(!browserConn || browserConn.status !== 'Connected') && (
                <input
                  type="text"
                  value={portalIdInput}
                  onChange={(e) => setPortalIdInput(e.target.value)}
                  className="mt-1 w-full max-w-xs px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              )}
            </div>

            {browserConn?.status === 'Connected' ? (
              <button
                type="button"
                onClick={() => void revokeAccount(browserConn.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 font-medium hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0"
              >
                <ShieldOff className="w-3.5 h-3.5" />
                Revoke Access
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  void grantConnectedAccount({
                    id: 'browser-session',
                    uid: user.uid,
                    provider: 'browser_session',
                    label: 'Authorized Career Portal Session',
                    accountIdentifier: portalIdInput || 'Browser Session',
                    permissionGranted: true,
                    scopes: ['prefill_permitted_forms'],
                    status: 'Connected',
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-medium shrink-0"
              >
                <Link2 className="w-3.5 h-3.5" />
                Grant Permission
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex items-center justify-between gap-4">
        <div>
          <p className="font-medium text-sm text-slate-900 dark:text-slate-100">Export Personal Data</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Download a JSON backup of your verified profile, Auto Apply rules, and tracked applications.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportData}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          Export JSON
        </button>
      </section>
    </div>
  );
}
