import React, { useState } from 'react';
import { Bell, Check, Loader2, MailCheck, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { ApplicationStatus } from '../types/internpilot.ts';

interface MonitorResult {
  matchedApplicationId: string | null;
  companyName: string;
  roleTitle: string;
  detectedStatus: ApplicationStatus | null;
  verifiedDate: string;
  referenceId: string;
  sourceVerified: boolean;
  reasoning: string;
}

export function NotificationsPage() {
  const {
    notifications,
    readNotification,
    applications,
    connectedAccounts,
    moveApplicationStatus,
    pushNotification,
    navigate,
    showToast,
  } = useApp();

  const [filter, setFilter] = useState<'all' | 'unread' | 'selection' | 'application'>('all');
  const [messageText, setMessageText] = useState('');
  const [sourceLabel, setSourceLabel] = useState('Official Recruitment Email / Portal');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<MonitorResult | null>(null);

  const emailIntegration = connectedAccounts.find(
    (a) => a.provider === 'gmail_imap' && a.permissionGranted && a.status === 'Connected',
  );

  const filtered = notifications.filter((n) => {
    if (filter === 'unread') return !n.read;
    if (filter === 'selection') return n.type === 'selection';
    if (filter === 'application') return n.type === 'application';
    return true;
  });

  const handleScanMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    setScanning(true);
    setScanResult(null);
    try {
      const resp = await authFetch('/api/agents/monitor-status', {
        method: 'POST',
        body: JSON.stringify({
          messageOrEmailText: messageText,
          sourceLabel: emailIntegration
            ? `${sourceLabel} (${emailIntegration.accountIdentifier})`
            : sourceLabel,
          applications,
        }),
      });
      const data = (await resp.json()) as MonitorResult & { error?: string };
      if (!resp.ok) throw new Error(data.error || 'Monitoring scan failed.');
      setScanResult(data);

      if (data.matchedApplicationId && data.detectedStatus) {
        const matchedApp = applications.find((a) => a.id === data.matchedApplicationId);
        if (matchedApp) {
          await moveApplicationStatus(
            matchedApp.id,
            data.detectedStatus,
            matchedApp.history || [],
            `${data.reasoning}${data.referenceId ? ` (Ref: ${data.referenceId})` : ''}`,
            {
              portalConfirmed:
                data.detectedStatus === 'Submitted Successfully' ||
                data.detectedStatus === 'Selected' ||
                data.detectedStatus === 'Offer Received',
              referenceId: data.referenceId || matchedApp.referenceId,
              source: sourceLabel,
            },
          );

          await pushNotification({
            title: `${matchedApp.companyName}: ${data.detectedStatus}`,
            message: `Verified status update for ${matchedApp.roleTitle} (${data.verifiedDate}). ${data.reasoning}`,
            type:
              data.detectedStatus === 'Selected' || data.detectedStatus === 'Offer Received'
                ? 'selection'
                : 'application',
            read: false,
            internshipId: matchedApp.internshipId,
          });
        }
      }
    } catch (error) {
      showToast('Monitoring failed', error instanceof Error ? error.message : 'Unable to scan update.', 'error');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Notifications & Application Monitoring
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Verify confirmation emails, shortlists, interview invites, and offer letters against your tracked applications.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('settings')}
          className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 self-start"
        >
          {emailIntegration ? `Email Connected: ${emailIntegration.accountIdentifier}` : 'Manage Connected Accounts'}
        </button>
      </div>

      {/* Monitoring Agent Scanner */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <MailCheck className="w-5 h-5 text-blue-700 dark:text-blue-400" />
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
            Application Monitoring & Selection Detection Agent
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Paste an official confirmation email, HackerRank/assessment invite, interview schedule, or offer message. The agent matches it to your tracked application and updates status only when verified.
        </p>

        <form onSubmit={(e) => void handleScanMessage(e)} className="space-y-3 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="sm:col-span-2 space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Source Label</span>
              <input
                type="text"
                value={sourceLabel}
                onChange={(e) => setSourceLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>
          </div>

          <textarea
            rows={4}
            required
            placeholder="Paste confirmation email, interview invitation, or offer message text here..."
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={scanning || applications.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold"
            >
              {scanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              <span>{scanning ? 'Verifying Update...' : 'Analyze & Sync Application Status'}</span>
            </button>
          </div>
        </form>

        {scanResult && (
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs space-y-1">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              {scanResult.matchedApplicationId
                ? `Matched: ${scanResult.companyName} — ${scanResult.roleTitle} -> ${scanResult.detectedStatus}`
                : 'No matching tracked application or verified status detected'}
            </p>
            <p className="text-slate-600 dark:text-slate-400">{scanResult.reasoning}</p>
            {scanResult.referenceId && (
              <p className="font-mono text-slate-500">Reference ID: {scanResult.referenceId}</p>
            )}
          </div>
        )}
      </section>

      {/* Notification Feed */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-slate-600 dark:text-slate-400" />
            <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
              Alert Feed ({filtered.length})
            </h3>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
            {(['all', 'unread', 'selection', 'application'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1 rounded-md font-medium capitalize ${
                  filter === tab
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
            No notifications in this filter.
          </p>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-lg border text-sm flex items-start justify-between gap-4 ${
                  n.read
                    ? 'border-slate-100 dark:border-slate-800 opacity-75'
                    : 'border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/25'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{n.title}</span>
                    <span className="text-[11px] font-mono uppercase text-slate-500">{n.type}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{n.message}</p>
                </div>

                {!n.read && (
                  <button
                    type="button"
                    onClick={() => void readNotification(n.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-blue-700 dark:text-blue-400 hover:bg-white dark:hover:bg-slate-900 shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
