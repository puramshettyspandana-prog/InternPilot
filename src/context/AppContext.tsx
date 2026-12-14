import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, logOut, signInWithGoogle } from '../lib/firebase.ts';
import {
  addNotification,
  deleteApplication,
  deleteUploadedResumeAndData,
  ensureUserRootDoc,
  fetchApplications,
  fetchAutoApplySettings,
  fetchConnectedAccounts,
  fetchExtractedData,
  fetchInternshipsCatalog,
  fetchMatchScores,
  fetchNotifications,
  fetchResumes,
  fetchStudentProfile,
  fetchUploadedResume,
  fetchUserSettings,
  markNotificationRead,
  markUploadedResumeVerified,
  revokeConnectedAccount,
  saveAutoApplySettings,
  saveConnectedAccount,
  saveDiscoveredInternships,
  saveExtractedData,
  saveMatchScore,
  saveResumeRecord,
  saveStudentProfile,
  saveUploadedResume,
  saveUserSettings,
  updateApplicationNotes,
  updateApplicationStatus,
  updateInternshipVerification,
  upsertApplication,
} from '../lib/firestoreStore.ts';
import type {
  ApplicationHistoryItem,
  ApplicationRecord,
  ApplicationStatus,
  AutoApplySettings,
  CompanyVerification,
  ConnectedAccount,
  Internship,
  MatchScore,
  NotificationItem,
  ResumeExtractedData,
  StudentProfile,
  TailoredResumeRecord,
  UploadedResume,
  UserSettings,
} from '../types/internpilot.ts';

export type AppPage =
  | 'landing'
  | 'auth'
  | 'upload-resume'
  | 'applications'
  | 'discover'
  | 'details'
  | 'selected'
  | 'resume-studio'
  | 'auto-apply'
  | 'skills'
  | 'notifications'
  | 'profile'
  | 'settings';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'info';
}

interface AppContextValue {
  user: User | null;
  authReady: boolean;
  loadingData: boolean;
  page: AppPage;
  selectedInternshipId: string | null;
  navigate: (page: AppPage, internshipId?: string) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  signIn: () => Promise<void>;
  signOutUser: () => Promise<void>;
  uploadedResume: UploadedResume | null;
  extractedData: ResumeExtractedData | null;
  storeUploadedResume: (
    resume: Omit<UploadedResume, 'uploadedAt' | 'updatedAt'>,
    extracted: ResumeExtractedData,
  ) => Promise<void>;
  confirmResumeVerification: (
    verifiedExtracted: ResumeExtractedData,
    profileFromResume: StudentProfile,
  ) => Promise<void>;
  removeUploadedResume: () => Promise<void>;
  profile: StudentProfile | null;
  saveProfile: (next: StudentProfile) => Promise<void>;
  autoApplySettings: AutoApplySettings | null;
  updateAutoApplySettings: (next: AutoApplySettings) => Promise<void>;
  connectedAccounts: ConnectedAccount[];
  grantConnectedAccount: (account: Omit<ConnectedAccount, 'connectedAt' | 'updatedAt'>) => Promise<void>;
  revokeAccount: (accountId: string) => Promise<void>;
  internships: Internship[];
  addDiscoveredInternships: (items: Internship[]) => Promise<void>;
  applyVerificationUpdate: (internshipId: string, verification: CompanyVerification) => Promise<void>;
  matches: Record<string, MatchScore>;
  saveMatch: (match: MatchScore) => Promise<void>;
  resumes: TailoredResumeRecord[];
  saveResume: (record: Omit<TailoredResumeRecord, 'id'> & { id?: string }) => Promise<string>;
  applications: ApplicationRecord[];
  saveApplication: (appData: Omit<ApplicationRecord, 'id'> & { id?: string }) => Promise<string>;
  moveApplicationStatus: (
    applicationId: string,
    newStatus: ApplicationStatus,
    history: ApplicationHistoryItem[],
    note: string,
    extra?: { portalConfirmed?: boolean; referenceId?: string; source?: string },
  ) => Promise<void>;
  saveAppNotes: (applicationId: string, notes: string, followUpDate: string) => Promise<void>;
  removeApplication: (applicationId: string) => Promise<void>;
  notifications: NotificationItem[];
  pushNotification: (item: Omit<NotificationItem, 'id' | 'uid' | 'createdAt'>) => Promise<void>;
  readNotification: (id: string) => Promise<void>;
  settings: UserSettings | null;
  updateSettings: (next: UserSettings) => Promise<void>;
  toasts: ToastItem[];
  showToast: (title: string, description?: string, variant?: ToastItem['variant']) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [page, setPage] = useState<AppPage>('landing');
  const [selectedInternshipId, setSelectedInternshipId] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('internpilot_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [uploadedResume, setUploadedResume] = useState<UploadedResume | null>(null);
  const [extractedData, setExtractedData] = useState<ResumeExtractedData | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [autoApplySettings, setAutoApplySettings] = useState<AutoApplySettings | null>(null);
  const [connectedAccounts, setConnectedAccounts] = useState<ConnectedAccount[]>([]);
  const [internships, setInternships] = useState<Internship[]>([]);
  const [matches, setMatches] = useState<Record<string, MatchScore>>({});
  const [resumes, setResumes] = useState<TailoredResumeRecord[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('internpilot_theme', theme);
    } catch {
      // ignore storage failure
    }
  }, [theme]);

  const showToast = useCallback(
    (title: string, description?: string, variant: ToastItem['variant'] = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback((nextPage: AppPage, internshipId?: string) => {
    setPage(nextPage);
    if (internshipId) {
      setSelectedInternshipId(internshipId);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const loadWorkspaceData = useCallback(
    async (activeUser: User) => {
      setLoadingData(true);
      try {
        await ensureUserRootDoc({
          uid: activeUser.uid,
          email: activeUser.email,
          displayName: activeUser.displayName,
          photoURL: activeUser.photoURL,
        });

        const [
          loadedResume,
          loadedExtracted,
          loadedProfile,
          loadedAutoApply,
          loadedAccounts,
          loadedCatalog,
          loadedMatches,
          loadedTailored,
          loadedApps,
          loadedNotifs,
          loadedSettings,
        ] = await Promise.all([
          fetchUploadedResume(activeUser.uid),
          fetchExtractedData(activeUser.uid),
          fetchStudentProfile(activeUser.uid),
          fetchAutoApplySettings(activeUser.uid),
          fetchConnectedAccounts(activeUser.uid),
          fetchInternshipsCatalog(),
          fetchMatchScores(activeUser.uid),
          fetchResumes(activeUser.uid),
          fetchApplications(activeUser.uid),
          fetchNotifications(activeUser.uid),
          fetchUserSettings(activeUser.uid),
        ]);

        setUploadedResume(loadedResume);
        setExtractedData(loadedExtracted);
        setProfile(loadedProfile);
        setConnectedAccounts(loadedAccounts);
        setInternships(loadedCatalog);
        setMatches(loadedMatches);
        setResumes(loadedTailored);
        setApplications(loadedApps);
        setNotifications(loadedNotifs);

        if (!loadedAutoApply) {
          const defaultAuto: AutoApplySettings = {
            uid: activeUser.uid,
            enabled: false,
            minMatchScore: 70,
            minStipend: 15000,
            preferredDomains: ['Software Engineering', 'AI/ML', 'Full Stack'],
            preferredLocations: ['Bengaluru', 'Hyderabad', 'Remote'],
            maxApplicationsPerDay: 5,
            excludedCompanies: [],
            workModePreference: 'Any',
            paidOnly: true,
          };
          await saveAutoApplySettings(defaultAuto);
          setAutoApplySettings(defaultAuto);
        } else {
          setAutoApplySettings(loadedAutoApply);
        }

        if (!loadedSettings) {
          const defaultSettings: UserSettings = {
            uid: activeUser.uid,
            theme: 'light',
            paidOnlyDefault: true,
            deadlineReminderDays: 5,
            tailoringTone: 'Impact-Driven',
            preferredSources: [
              'Internshala',
              'LinkedIn Jobs',
              'AICTE Internship Portal',
              'Wellfound',
              'Indeed India',
              'Naukri',
              'Unstop',
              'Company Careers',
            ],
          };
          await saveUserSettings(defaultSettings);
          setSettings(defaultSettings);
        } else {
          setSettings(loadedSettings);
          setTheme(loadedSettings.theme);
        }

        // First page after login: mandatory Upload Your Resume onboarding if no verified resume yet, otherwise My Applications!
        if (!loadedResume || !loadedResume.verifiedByUser) {
          setPage((curr) => (curr === 'landing' ? 'landing' : 'upload-resume'));
        } else {
          setPage((curr) => (curr === 'auth' || curr === 'upload-resume' ? 'applications' : curr));
        }
      } catch (error) {
        console.error('Failed to load workspace data:', error);
        showToast(
          'Workspace sync issue',
          error instanceof Error ? error.message : 'Unable to load cloud workspace.',
          'error',
        );
      } finally {
        setLoadingData(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void loadWorkspaceData(nextUser);
      } else {
        setUploadedResume(null);
        setExtractedData(null);
        setProfile(null);
        setAutoApplySettings(null);
        setConnectedAccounts([]);
        setInternships([]);
        setMatches({});
        setResumes([]);
        setApplications([]);
        setNotifications([]);
        setSettings(null);
      }
    });
    return unsub;
  }, [loadWorkspaceData]);

  const signIn = useCallback(async () => {
    try {
      const cred = await signInWithGoogle();
      const existingResume = await fetchUploadedResume(cred.user.uid);
      if (!existingResume || !existingResume.verifiedByUser) {
        setPage('upload-resume');
      } else {
        setPage('applications');
      }
      showToast('Signed in to InternPilot AI', undefined, 'success');
    } catch (error) {
      showToast(
        'Sign-in failed',
        error instanceof Error ? error.message : 'Could not complete Google sign-in.',
        'error',
      );
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    await logOut();
    setPage('landing');
    showToast('Signed out', 'See you soon.', 'info');
  }, [showToast]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: 'light' | 'dark' = prev === 'light' ? 'dark' : 'light';
      if (settings && user) {
        const updated = { ...settings, theme: next };
        setSettings(updated);
        void saveUserSettings(updated);
      }
      return next;
    });
  }, [settings, user]);

  const storeUploadedResume = useCallback(
    async (
      resume: Omit<UploadedResume, 'uploadedAt' | 'updatedAt'>,
      extracted: ResumeExtractedData,
    ) => {
      await saveUploadedResume(resume);
      await saveExtractedData(extracted);
      setUploadedResume({ ...resume });
      setExtractedData(extracted);
      showToast('Resume uploaded & extracted', 'Review and confirm the extracted fields below.', 'success');
    },
    [showToast],
  );

  const confirmResumeVerification = useCallback(
    async (verifiedExtracted: ResumeExtractedData, profileFromResume: StudentProfile) => {
      await markUploadedResumeVerified(verifiedExtracted.uid);
      await saveExtractedData({ ...verifiedExtracted, confirmedByUser: true });
      await saveStudentProfile(profileFromResume);
      setUploadedResume((prev) => (prev ? { ...prev, verifiedByUser: true } : prev));
      setExtractedData({ ...verifiedExtracted, confirmedByUser: true });
      setProfile(profileFromResume);
      setPage('applications');
      showToast('Resume verified', 'Welcome to My Applications.', 'success');
    },
    [showToast],
  );

  const removeUploadedResume = useCallback(async () => {
    if (!user) return;
    await deleteUploadedResumeAndData(user.uid);
    setUploadedResume(null);
    setExtractedData(null);
    setPage('upload-resume');
    showToast('Resume deleted', 'Upload a new PDF, DOCX, or DOC resume to continue.', 'info');
  }, [user, showToast]);

  const saveProfile = useCallback(
    async (next: StudentProfile) => {
      await saveStudentProfile(next);
      setProfile(next);
      showToast('Profile updated', 'Verified student profile saved.', 'success');
    },
    [showToast],
  );

  const updateAutoApplySettings = useCallback(
    async (next: AutoApplySettings) => {
      await saveAutoApplySettings(next);
      setAutoApplySettings(next);
      showToast('Auto Apply settings saved', undefined, 'success');
    },
    [showToast],
  );

  const grantConnectedAccount = useCallback(
    async (account: Omit<ConnectedAccount, 'connectedAt' | 'updatedAt'>) => {
      await saveConnectedAccount(account);
      if (user) {
        const updated = await fetchConnectedAccounts(user.uid);
        setConnectedAccounts(updated);
      }
      showToast('Access granted', `${account.label} connected with explicit permission.`, 'success');
    },
    [user, showToast],
  );

  const revokeAccount = useCallback(
    async (accountId: string) => {
      if (!user) return;
      await revokeConnectedAccount(user.uid, accountId);
      const updated = await fetchConnectedAccounts(user.uid);
      setConnectedAccounts(updated);
      showToast('Access revoked', 'Integration disconnected immediately.', 'info');
    },
    [user, showToast],
  );

  const addDiscoveredInternships = useCallback(
    async (items: Internship[]) => {
      if (!user) return;
      await saveDiscoveredInternships(user.uid, items);
      const updated = await fetchInternshipsCatalog();
      setInternships(updated);
    },
    [user],
  );

  const applyVerificationUpdate = useCallback(
    async (internshipId: string, verification: CompanyVerification) => {
      if (!user) return;
      await updateInternshipVerification(internshipId, {
        ...verification,
        checkedByUid: user.uid,
      });
      setInternships((prev) =>
        prev.map((item) =>
          item.id === internshipId
            ? {
                ...item,
                verificationStatus: verification.verificationStatus,
                verificationSummary: verification.summary,
                redFlags: verification.redFlags,
              }
            : item,
        ),
      );
    },
    [user],
  );

  const saveMatch = useCallback(async (match: MatchScore) => {
    await saveMatchScore(match);
    setMatches((prev) => ({ ...prev, [match.internshipId]: match }));
  }, []);

  const saveResume = useCallback(
    async (record: Omit<TailoredResumeRecord, 'id'> & { id?: string }) => {
      const id = await saveResumeRecord(record);
      if (user) {
        const updated = await fetchResumes(user.uid);
        setResumes(updated);
      }
      return id;
    },
    [user],
  );

  const saveApplication = useCallback(
    async (appData: Omit<ApplicationRecord, 'id'> & { id?: string }) => {
      const id = await upsertApplication(appData);
      if (user) {
        const updated = await fetchApplications(user.uid);
        setApplications(updated);
      }
      return id;
    },
    [user],
  );

  const moveApplicationStatus = useCallback(
    async (
      applicationId: string,
      newStatus: ApplicationStatus,
      history: ApplicationHistoryItem[],
      note: string,
      extra?: { portalConfirmed?: boolean; referenceId?: string; source?: string },
    ) => {
      if (!user) return;
      await updateApplicationStatus(user.uid, applicationId, newStatus, history, note, extra);
      const updated = await fetchApplications(user.uid);
      setApplications(updated);
      showToast('Application status updated', `Status set to ${newStatus}.`, 'success');
    },
    [user, showToast],
  );

  const saveAppNotes = useCallback(
    async (applicationId: string, notes: string, followUpDate: string) => {
      if (!user) return;
      await updateApplicationNotes(user.uid, applicationId, notes, followUpDate);
      const updated = await fetchApplications(user.uid);
      setApplications(updated);
      showToast('Notes saved', undefined, 'success');
    },
    [user, showToast],
  );

  const removeApplication = useCallback(
    async (applicationId: string) => {
      if (!user) return;
      await deleteApplication(user.uid, applicationId);
      setApplications((prev) => prev.filter((a) => a.id !== applicationId));
      showToast('Application deleted', undefined, 'info');
    },
    [user, showToast],
  );

  const pushNotification = useCallback(
    async (item: Omit<NotificationItem, 'id' | 'uid' | 'createdAt'>) => {
      if (!user) return;
      await addNotification(user.uid, item);
      const updated = await fetchNotifications(user.uid);
      setNotifications(updated);
    },
    [user],
  );

  const readNotification = useCallback(
    async (id: string) => {
      if (!user) return;
      await markNotificationRead(user.uid, id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    },
    [user],
  );

  const updateSettings = useCallback(
    async (next: UserSettings) => {
      await saveUserSettings(next);
      setSettings(next);
      setTheme(next.theme);
      showToast('Settings saved', undefined, 'success');
    },
    [showToast],
  );

  return (
    <AppContext.Provider
      value={{
        user,
        authReady,
        loadingData,
        page,
        selectedInternshipId,
        navigate,
        theme,
        toggleTheme,
        signIn,
        signOutUser,
        uploadedResume,
        extractedData,
        storeUploadedResume,
        confirmResumeVerification,
        removeUploadedResume,
        profile,
        saveProfile,
        autoApplySettings,
        updateAutoApplySettings,
        connectedAccounts,
        grantConnectedAccount,
        revokeAccount,
        internships,
        addDiscoveredInternships,
        applyVerificationUpdate,
        matches,
        saveMatch,
        resumes,
        saveResume,
        applications,
        saveApplication,
        moveApplicationStatus,
        saveAppNotes,
        removeApplication,
        notifications,
        pushNotification,
        readNotification,
        settings,
        updateSettings,
        toasts,
        showToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
