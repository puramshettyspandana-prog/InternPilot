import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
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

export async function ensureUserRootDoc(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}) {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: (user.email || '').slice(0, 254),
        displayName: (user.displayName || 'Student').slice(0, 120),
        photoUrl: (user.photoURL || '').slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email: (user.email || '').slice(0, 254),
        displayName: (user.displayName || 'Student').slice(0, 120),
        photoUrl: (user.photoURL || '').slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Uploaded Resumes (Immutable Original) & Extracted Data ---
export async function fetchUploadedResume(uid: string): Promise<UploadedResume | null> {
  const path = `users/${uid}/uploadedResumes/primary`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'uploadedResumes', 'primary'));
    return snap.exists() ? (snap.data() as UploadedResume) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUploadedResume(resume: Omit<UploadedResume, 'uploadedAt' | 'updatedAt'>): Promise<void> {
  const path = `users/${resume.uid}/uploadedResumes/primary`;
  try {
    const ref = doc(db, 'users', resume.uid, 'uploadedResumes', 'primary');
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await deleteDoc(ref);
    }
    await setDoc(ref, {
      id: 'primary',
      uid: resume.uid,
      fileName: resume.fileName.slice(0, 200),
      fileType: resume.fileType,
      fileSizeBytes: Math.max(1, Math.min(10485760, Math.round(resume.fileSizeBytes))),
      rawText: resume.rawText.slice(0, 45000),
      verifiedByUser: Boolean(resume.verifiedByUser),
      uploadedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function markUploadedResumeVerified(uid: string): Promise<void> {
  const path = `users/${uid}/uploadedResumes/primary`;
  try {
    await updateDoc(doc(db, 'users', uid, 'uploadedResumes', 'primary'), {
      verifiedByUser: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUploadedResumeAndData(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'uploadedResumes', 'primary'));
    await deleteDoc(doc(db, 'users', uid, 'extractedData', 'primary'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/uploadedResumes/primary`);
  }
}

export async function fetchExtractedData(uid: string): Promise<ResumeExtractedData | null> {
  const path = `users/${uid}/extractedData/primary`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'extractedData', 'primary'));
    return snap.exists() ? (snap.data() as ResumeExtractedData) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveExtractedData(data: ResumeExtractedData): Promise<void> {
  const path = `users/${data.uid}/extractedData/primary`;
  try {
    await setDoc(doc(db, 'users', data.uid, 'extractedData', 'primary'), {
      uid: data.uid,
      resumeId: 'primary',
      name: (data.name || '').slice(0, 120),
      email: (data.email || '').slice(0, 254),
      phone: (data.phone || '').slice(0, 32),
      college: (data.college || '').slice(0, 200),
      degree: (data.degree || '').slice(0, 100),
      branch: (data.branch || '').slice(0, 100),
      graduationYear:
        data.graduationYear !== null && data.graduationYear !== undefined
          ? Math.max(2020, Math.min(2035, Math.round(data.graduationYear)))
          : null,
      cgpa:
        data.cgpa !== null && data.cgpa !== undefined
          ? Math.max(0, Math.min(10, Number(data.cgpa)))
          : null,
      technicalSkills: (data.technicalSkills || []).slice(0, 40).map((s) => s.slice(0, 80)),
      programmingLanguages: (data.programmingLanguages || []).slice(0, 25).map((s) => s.slice(0, 60)),
      projects: (data.projects || []).slice(0, 20).map((s) => s.slice(0, 600)),
      internshipExperience: (data.internshipExperience || []).slice(0, 15).map((s) => s.slice(0, 600)),
      certifications: (data.certifications || []).slice(0, 20).map((s) => s.slice(0, 200)),
      achievements: (data.achievements || []).slice(0, 20).map((s) => s.slice(0, 300)),
      githubUrl: (data.githubUrl || '').slice(0, 300),
      linkedinUrl: (data.linkedinUrl || '').slice(0, 300),
      missingOrUnclearFields: (data.missingOrUnclearFields || []).slice(0, 20).map((s) => s.slice(0, 80)),
      confirmedByUser: Boolean(data.confirmedByUser),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Student Profile ---
export async function fetchStudentProfile(uid: string): Promise<StudentProfile | null> {
  const path = `users/${uid}/profile/main`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'profile', 'main'));
    return snap.exists() ? (snap.data() as StudentProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveStudentProfile(profile: StudentProfile): Promise<void> {
  const path = `users/${profile.uid}/profile/main`;
  const payload: Record<string, unknown> = {
    uid: profile.uid,
    fullName: (profile.fullName || 'Student').slice(0, 120),
    email: (profile.email || '').slice(0, 254),
    phone: (profile.phone || '').slice(0, 32),
    college: (profile.college || '').slice(0, 200),
    degree: (profile.degree || 'B.Tech').slice(0, 100),
    branch: (profile.branch || '').slice(0, 100),
    graduationYear: Math.max(2020, Math.min(2035, Math.round(Number(profile.graduationYear) || 2027))),
    cgpa:
      profile.cgpa !== null && profile.cgpa !== undefined
        ? Math.max(0, Math.min(10, Number(profile.cgpa)))
        : null,
    skills: (profile.skills || []).slice(0, 40).map((s) => s.slice(0, 80)),
    programmingLanguages: (profile.programmingLanguages || []).slice(0, 25).map((s) => s.slice(0, 60)),
    preferredRoles: (profile.preferredRoles || []).slice(0, 20).map((r) => r.slice(0, 100)),
    preferredLocations: (profile.preferredLocations || []).slice(0, 20).map((l) => l.slice(0, 100)),
    expectedStipend: Math.max(0, Math.min(500000, Math.round(Number(profile.expectedStipend) || 0))),
    githubUrl: (profile.githubUrl || '').slice(0, 300),
    linkedinUrl: (profile.linkedinUrl || '').slice(0, 300),
    resumeFileName: (profile.resumeFileName || '').slice(0, 200),
    resumeText: (profile.resumeText || '').slice(0, 45000),
    projectsSummary: (profile.projectsSummary || '').slice(0, 10000),
    certifications: (profile.certifications || []).slice(0, 20).map((s) => s.slice(0, 200)),
    achievements: (profile.achievements || []).slice(0, 20).map((s) => s.slice(0, 300)),
    experienceSummary: (profile.experienceSummary || '').slice(0, 8000),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', profile.uid, 'profile', 'main'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Auto Apply Settings ---
export async function fetchAutoApplySettings(uid: string): Promise<AutoApplySettings | null> {
  const path = `users/${uid}/autoApplySettings/default`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'autoApplySettings', 'default'));
    return snap.exists() ? (snap.data() as AutoApplySettings) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveAutoApplySettings(settings: AutoApplySettings): Promise<void> {
  const path = `users/${settings.uid}/autoApplySettings/default`;
  try {
    await setDoc(doc(db, 'users', settings.uid, 'autoApplySettings', 'default'), {
      uid: settings.uid,
      enabled: Boolean(settings.enabled),
      minMatchScore: Math.max(0, Math.min(100, Math.round(settings.minMatchScore))),
      minStipend: Math.max(0, Math.min(500000, Math.round(settings.minStipend))),
      preferredDomains: (settings.preferredDomains || []).slice(0, 20).map((d) => d.slice(0, 80)),
      preferredLocations: (settings.preferredLocations || []).slice(0, 20).map((l) => l.slice(0, 80)),
      maxApplicationsPerDay: Math.max(1, Math.min(25, Math.round(settings.maxApplicationsPerDay || 5))),
      excludedCompanies: (settings.excludedCompanies || []).slice(0, 30).map((c) => c.slice(0, 120)),
      workModePreference: settings.workModePreference,
      paidOnly: Boolean(settings.paidOnly),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Connected Accounts (Explicit Permission & Revocation) ---
export async function fetchConnectedAccounts(uid: string): Promise<ConnectedAccount[]> {
  const path = `users/${uid}/connectedAccounts`;
  try {
    const q = query(collection(db, 'users', uid, 'connectedAccounts'), where('uid', '==', uid), limit(15));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as ConnectedAccount);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveConnectedAccount(account: Omit<ConnectedAccount, 'connectedAt' | 'updatedAt'>): Promise<void> {
  const path = `users/${account.uid}/connectedAccounts/${account.id}`;
  try {
    const ref = doc(db, 'users', account.uid, 'connectedAccounts', account.id);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        permissionGranted: Boolean(account.permissionGranted),
        scopes: (account.scopes || []).slice(0, 10).map((s) => s.slice(0, 80)),
        status: account.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: account.id.slice(0, 128),
        uid: account.uid,
        provider: account.provider,
        label: account.label.slice(0, 120),
        accountIdentifier: (account.accountIdentifier || '').slice(0, 200),
        permissionGranted: Boolean(account.permissionGranted),
        scopes: (account.scopes || []).slice(0, 10).map((s) => s.slice(0, 80)),
        status: account.status,
        connectedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function revokeConnectedAccount(uid: string, accountId: string): Promise<void> {
  const path = `users/${uid}/connectedAccounts/${accountId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'connectedAccounts', accountId), {
      permissionGranted: false,
      status: 'Revoked',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Real Discovered Internships (Zero Hardcoded Sample Data) ---
export async function fetchInternshipsCatalog(): Promise<Internship[]> {
  const path = 'internships';
  try {
    const q = query(collection(db, 'internships'), orderBy('createdAt', 'desc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Internship);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveDiscoveredInternships(uid: string, items: Internship[]): Promise<void> {
  const path = 'internships';
  try {
    const batch = writeBatch(db);
    const bounded = items.slice(0, 12);
    for (const item of bounded) {
      const safeId = item.id.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 120);
      const ref = doc(db, 'internships', safeId);
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) continue;
      batch.set(ref, {
        id: safeId,
        title: item.title.slice(0, 160),
        company: item.company.slice(0, 120),
        companyDomain: (item.companyDomain || '').slice(0, 160),
        location: item.location.slice(0, 120),
        workMode: item.workMode,
        domain: (item.domain || 'Software Engineering').slice(0, 80),
        stipendAmount: Math.max(0, Math.round(item.stipendAmount || 0)),
        stipendType: item.stipendType,
        stipendLabel: item.stipendLabel.slice(0, 80),
        duration: item.duration.slice(0, 60),
        eligibility: (item.eligibility || '').slice(0, 240),
        branches: (item.branches || []).slice(0, 15).map((b) => b.slice(0, 60)),
        graduationYears: (item.graduationYears || []).slice(0, 10),
        cgpaRequired: item.cgpaRequired ?? null,
        skillsRequired: (item.skillsRequired || []).slice(0, 25).map((s) => s.slice(0, 80)),
        description: (item.description || '').slice(0, 6000),
        source: item.source.slice(0, 80),
        applyUrl: item.applyUrl.slice(0, 500),
        automationSupported: Boolean(item.automationSupported),
        deadline: (item.deadline || '').slice(0, 40),
        discoveryDate: (item.discoveryDate || new Date().toISOString().slice(0, 10)).slice(0, 40),
        verificationStatus: item.verificationStatus,
        verificationSummary: (item.verificationSummary || '').slice(0, 1000),
        redFlags: (item.redFlags || []).slice(0, 15).map((r) => r.slice(0, 300)),
        discoveredByUid: uid,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateInternshipVerification(
  internshipId: string,
  verification: CompanyVerification,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'internships', internshipId), {
      verificationStatus: verification.verificationStatus,
      verificationSummary: verification.summary.slice(0, 1000),
      redFlags: verification.redFlags.slice(0, 15).map((r) => r.slice(0, 300)),
    });
  } catch {
    // Non-creator stores company audit in /companies
  }

  const companyPath = `companies/${verification.id}`;
  try {
    await setDoc(doc(db, 'companies', verification.id), {
      id: verification.id.slice(0, 128),
      name: verification.name.slice(0, 120),
      domain: (verification.domain || '').slice(0, 160),
      website: (verification.website || '').slice(0, 300),
      verificationStatus: verification.verificationStatus,
      trustSignals: verification.trustSignals.slice(0, 15).map((s) => s.slice(0, 300)),
      redFlags: verification.redFlags.slice(0, 15).map((r) => r.slice(0, 300)),
      summary: verification.summary.slice(0, 1500),
      checkedByUid: verification.checkedByUid || '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, companyPath);
  }
}

export async function fetchMatchScores(uid: string): Promise<Record<string, MatchScore>> {
  const path = `users/${uid}/matches`;
  try {
    const q = query(collection(db, 'users', uid, 'matches'), where('uid', '==', uid), limit(60));
    const snap = await getDocs(q);
    const map: Record<string, MatchScore> = {};
    for (const d of snap.docs) {
      const m = d.data() as MatchScore;
      map[m.internshipId] = m;
    }
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveMatchScore(match: MatchScore): Promise<void> {
  const safeId = match.internshipId.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 120);
  const path = `users/${match.uid}/matches/${safeId}`;
  try {
    await setDoc(doc(db, 'users', match.uid, 'matches', safeId), {
      uid: match.uid,
      internshipId: safeId,
      score: Math.max(0, Math.min(100, Math.round(match.score))),
      eligible: Boolean(match.eligible),
      eligibilityReason: (match.eligibilityReason || '').slice(0, 500),
      matchedSkills: match.matchedSkills.slice(0, 30).map((s) => s.slice(0, 80)),
      missingSkills: match.missingSkills.slice(0, 30).map((s) => s.slice(0, 80)),
      explanation: match.explanation.slice(0, 2000),
      computedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchResumes(uid: string): Promise<TailoredResumeRecord[]> {
  const path = `users/${uid}/resumes`;
  try {
    const q = query(collection(db, 'users', uid, 'resumes'), where('uid', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as TailoredResumeRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveResumeRecord(
  record: Omit<TailoredResumeRecord, 'id'> & { id?: string },
): Promise<string> {
  const id = (record.id || `tailored-${Date.now()}`).replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 120);
  const path = `users/${record.uid}/resumes/${id}`;
  try {
    const existing = await getDoc(doc(db, 'users', record.uid, 'resumes', id));
    if (existing.exists()) {
      await updateDoc(doc(db, 'users', record.uid, 'resumes', id), {
        title: record.title.slice(0, 160),
        fileName: (record.fileName || '').slice(0, 200),
        originalText: record.originalText.slice(0, 45000),
        tailoredText: record.tailoredText.slice(0, 45000),
        coverLetter: (record.coverLetter || '').slice(0, 10000),
        targetInternshipId: (record.targetInternshipId || '').slice(0, 128),
        targetCompany: (record.targetCompany || '').slice(0, 120),
        targetRole: (record.targetRole || '').slice(0, 160),
        highlightedSkills: (record.highlightedSkills || []).slice(0, 30).map((s) => s.slice(0, 80)),
        missingKeywords: (record.missingKeywords || []).slice(0, 30).map((s) => s.slice(0, 80)),
        improvements: (record.improvements || []).slice(0, 20).map((s) => s.slice(0, 400)),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', record.uid, 'resumes', id), {
        uid: record.uid,
        sourceResumeId: (record.sourceResumeId || 'primary').slice(0, 128),
        title: record.title.slice(0, 160),
        fileName: (record.fileName || '').slice(0, 200),
        originalText: record.originalText.slice(0, 45000),
        tailoredText: record.tailoredText.slice(0, 45000),
        coverLetter: (record.coverLetter || '').slice(0, 10000),
        targetInternshipId: (record.targetInternshipId || '').slice(0, 128),
        targetCompany: (record.targetCompany || '').slice(0, 120),
        targetRole: (record.targetRole || '').slice(0, 160),
        highlightedSkills: (record.highlightedSkills || []).slice(0, 30).map((s) => s.slice(0, 80)),
        missingKeywords: (record.missingKeywords || []).slice(0, 30).map((s) => s.slice(0, 80)),
        improvements: (record.improvements || []).slice(0, 20).map((s) => s.slice(0, 400)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchApplications(uid: string): Promise<ApplicationRecord[]> {
  const path = `users/${uid}/applications`;
  try {
    const q = query(collection(db, 'users', uid, 'applications'), where('uid', '==', uid), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as ApplicationRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertApplication(
  appData: Omit<ApplicationRecord, 'id'> & { id?: string },
): Promise<string> {
  const id = (appData.id || appData.internshipId).replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 120);
  const path = `users/${appData.uid}/applications/${id}`;
  const ref = doc(db, 'users', appData.uid, 'applications', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        draftAnswers: (appData.draftAnswers || '').slice(0, 10000),
        coverLetter: (appData.coverLetter || '').slice(0, 10000),
        userApproved: Boolean(appData.userApproved),
        portalConfirmed: Boolean(appData.portalConfirmed),
        referenceId: (appData.referenceId || '').slice(0, 120),
        actionRequiredReason: (appData.actionRequiredReason || '').slice(0, 500),
        status: appData.status,
        appliedDate: (appData.appliedDate || '').slice(0, 40),
        lastVerifiedUpdate: (appData.lastVerifiedUpdate || '').slice(0, 40),
        history: (appData.history || []).slice(0, 40),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: appData.uid,
        internshipId: appData.internshipId.slice(0, 128),
        companyName: appData.companyName.slice(0, 120),
        roleTitle: appData.roleTitle.slice(0, 160),
        location: (appData.location || '').slice(0, 120),
        stipendLabel: (appData.stipendLabel || '').slice(0, 80),
        sourcePortal: (appData.sourcePortal || '').slice(0, 80),
        applyUrl: (appData.applyUrl || '').slice(0, 500),
        referenceId: (appData.referenceId || '').slice(0, 120),
        resumeUsed: (appData.resumeUsed || '').slice(0, 200),
        tailoredResumeId: (appData.tailoredResumeId || '').slice(0, 128),
        coverLetter: (appData.coverLetter || '').slice(0, 10000),
        status: appData.status,
        matchScore: Math.max(0, Math.min(100, Math.round(appData.matchScore || 0))),
        draftAnswers: (appData.draftAnswers || '').slice(0, 10000),
        userApproved: Boolean(appData.userApproved),
        portalConfirmed: Boolean(appData.portalConfirmed),
        actionRequiredReason: (appData.actionRequiredReason || '').slice(0, 500),
        appliedDate: (appData.appliedDate || '').slice(0, 40),
        lastVerifiedUpdate: (appData.lastVerifiedUpdate || '').slice(0, 40),
        followUpDate: (appData.followUpDate || '').slice(0, 40),
        notes: (appData.notes || '').slice(0, 2000),
        history: (appData.history || []).slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateApplicationStatus(
  uid: string,
  applicationId: string,
  newStatus: ApplicationStatus,
  currentHistory: ApplicationHistoryItem[],
  note: string,
  extra?: { portalConfirmed?: boolean; referenceId?: string; source?: string },
): Promise<void> {
  const path = `users/${uid}/applications/${applicationId}`;
  const today = new Date().toISOString().slice(0, 10);
  const nextHistory: ApplicationHistoryItem[] = [
    ...currentHistory.slice(-38),
    {
      status: newStatus,
      timestamp: new Date().toISOString(),
      note: note.slice(0, 200),
      source: extra?.source || 'User / Monitoring Agent',
    },
  ];
  try {
    await updateDoc(doc(db, 'users', uid, 'applications', applicationId), {
      status: newStatus,
      history: nextHistory,
      lastVerifiedUpdate: today,
      ...(extra?.portalConfirmed !== undefined ? { portalConfirmed: extra.portalConfirmed } : {}),
      ...(extra?.referenceId ? { referenceId: extra.referenceId.slice(0, 120) } : {}),
      ...(newStatus === 'Submitted Successfully' ? { portalConfirmed: true, actionRequiredReason: '' } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateApplicationNotes(
  uid: string,
  applicationId: string,
  notes: string,
  followUpDate: string,
): Promise<void> {
  const path = `users/${uid}/applications/${applicationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'applications', applicationId), {
      notes: notes.slice(0, 2000),
      followUpDate: followUpDate.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteApplication(uid: string, applicationId: string): Promise<void> {
  const path = `users/${uid}/applications/${applicationId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'applications', applicationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchNotifications(uid: string): Promise<NotificationItem[]> {
  const path = `users/${uid}/notifications`;
  try {
    const q = query(collection(db, 'users', uid, 'notifications'), where('uid', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as NotificationItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addNotification(
  uid: string,
  item: Omit<NotificationItem, 'id' | 'uid' | 'createdAt'>,
): Promise<void> {
  const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `users/${uid}/notifications/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'notifications', id), {
      uid,
      title: item.title.slice(0, 160),
      message: item.message.slice(0, 500),
      type: item.type,
      read: item.read,
      internshipId: (item.internshipId || '').slice(0, 128),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/notifications/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', id), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserSettings(uid: string): Promise<UserSettings | null> {
  const path = `users/${uid}/settings/preferences`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'settings', 'preferences'));
    return snap.exists() ? (snap.data() as UserSettings) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserSettings(settings: UserSettings): Promise<void> {
  const path = `users/${settings.uid}/settings/preferences`;
  try {
    await setDoc(doc(db, 'users', settings.uid, 'settings', 'preferences'), {
      uid: settings.uid,
      theme: settings.theme,
      paidOnlyDefault: Boolean(settings.paidOnlyDefault),
      deadlineReminderDays: Math.max(1, Math.min(30, Math.round(settings.deadlineReminderDays || 5))),
      tailoringTone: settings.tailoringTone,
      preferredSources: (settings.preferredSources || []).slice(0, 15).map((s) => s.slice(0, 80)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
