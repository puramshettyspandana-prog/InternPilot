import React, { useEffect, useState } from 'react';
import { Eye, FileText, Loader2, Plus, RefreshCw, Save, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { StudentProfile } from '../types/internpilot.ts';

export function ProfilePage() {
  const {
    user,
    profile,
    uploadedResume,
    saveProfile,
    removeUploadedResume,
    navigate,
    showToast,
  } = useApp();
  const [form, setForm] = useState<StudentProfile | null>(profile);
  const [skillInput, setSkillInput] = useState('');
  const [langInput, setLangInput] = useState('');
  const [roleInput, setRoleInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [certInput, setCertInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [showRawPreview, setShowRawPreview] = useState(false);

  useEffect(() => {
    if (profile) {
      setForm(profile);
    }
  }, [profile]);

  if (!form || !user) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
          Verified Resume Required
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Your student profile is populated strictly from your uploaded PDF, DOCX, or DOC resume.
        </p>
        <button
          type="button"
          onClick={() => navigate('upload-resume')}
          className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium"
        >
          Upload & Verify Resume
        </button>
      </div>
    );
  }

  const addItem = (
    field: 'skills' | 'programmingLanguages' | 'preferredRoles' | 'preferredLocations' | 'certifications',
    value: string,
    clear: () => void,
  ) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setForm((prev) => {
      if (!prev) return prev;
      const list = prev[field] || [];
      if (list.some((v) => v.toLowerCase() === trimmed.toLowerCase())) return prev;
      return { ...prev, [field]: [...list, trimmed] };
    });
    clear();
  };

  const removeItem = (
    field: 'skills' | 'programmingLanguages' | 'preferredRoles' | 'preferredLocations' | 'certifications',
    index: number,
  ) => {
    setForm((prev) => {
      if (!prev) return prev;
      const list = prev[field] || [];
      return { ...prev, [field]: list.filter((_, idx) => idx !== index) };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveProfile({ ...form, uid: user.uid });
    } catch (error) {
      showToast(
        'Save failed',
        error instanceof Error ? error.message : 'Could not update profile.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            My Profile
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Verified directly from your uploaded resume. Every match score, tailored copy, and application relies on these facts.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap self-start"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? 'Saving...' : 'Save Profile'}</span>
        </button>
      </div>

      {/* Immutable Uploaded Resume Card */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <FileText className="w-5 h-5 text-blue-700 dark:text-blue-400 mt-0.5 shrink-0" />
            <div>
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                Original Uploaded Resume (Source of Truth)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                {uploadedResume
                  ? `${uploadedResume.fileName} · ${uploadedResume.fileType.toUpperCase()} · ${(uploadedResume.fileSizeBytes / 1024).toFixed(1)} KB`
                  : form.resumeFileName || 'No file on record'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {uploadedResume && (
              <button
                type="button"
                onClick={() => setShowRawPreview((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{showRawPreview ? 'Hide Preview' : 'Preview'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('upload-resume')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Replace Resume</span>
            </button>
            {uploadedResume && (
              <button
                type="button"
                onClick={() => void removeUploadedResume()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 text-xs font-medium hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Resume</span>
              </button>
            )}
          </div>
        </div>

        {showRawPreview && uploadedResume && (
          <pre className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono whitespace-pre-wrap max-h-64 overflow-y-auto leading-relaxed">
            {uploadedResume.rawText}
          </pre>
        )}
      </section>

      {/* Personal & Academic */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
          Academic & Contact Details
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">Full Name</span>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">Email</span>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">Phone Number</span>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">College / University</span>
            <input
              type="text"
              value={form.college}
              onChange={(e) => setForm({ ...form, college: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">Degree</span>
            <input
              type="text"
              value={form.degree}
              onChange={(e) => setForm({ ...form, degree: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">Branch</span>
            <input
              type="text"
              value={form.branch}
              onChange={(e) => setForm({ ...form, branch: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">Graduation Year</span>
            <input
              type="number"
              min={2020}
              max={2035}
              value={form.graduationYear}
              onChange={(e) => setForm({ ...form, graduationYear: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">CGPA (blank if not present)</span>
            <input
              type="number"
              step="0.01"
              min={0}
              max={10}
              value={form.cgpa ?? ''}
              onChange={(e) => setForm({ ...form, cgpa: e.target.value ? Number(e.target.value) : null })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
            />
          </label>
        </div>
      </section>

      {/* Skills, Languages & Preferences */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
          Verified Skills & Targets
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Technical Skills */}
          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Technical Skills</span>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Add skill"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addItem('skills', skillInput, () => setSkillInput(''));
                  }
                }}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <button
                type="button"
                onClick={() => addItem('skills', skillInput, () => setSkillInput(''))}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {form.skills.map((skill, idx) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
                >
                  {skill}
                  <button type="button" onClick={() => removeItem('skills', idx)} className="text-slate-400 hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Programming Languages */}
          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Programming Languages</span>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Add language (e.g. Python, TypeScript)"
                value={langInput}
                onChange={(e) => setLangInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addItem('programmingLanguages', langInput, () => setLangInput(''));
                  }
                }}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <button
                type="button"
                onClick={() => addItem('programmingLanguages', langInput, () => setLangInput(''))}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {(form.programmingLanguages || []).map((lang, idx) => (
                <span
                  key={lang}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
                >
                  {lang}
                  <button
                    type="button"
                    onClick={() => removeItem('programmingLanguages', idx)}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Preferred Roles */}
          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Preferred Roles</span>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="e.g. AI/ML Intern, SDE Intern"
                value={roleInput}
                onChange={(e) => setRoleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addItem('preferredRoles', roleInput, () => setRoleInput(''));
                  }
                }}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <button
                type="button"
                onClick={() => addItem('preferredRoles', roleInput, () => setRoleInput(''))}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium"
              >
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {form.preferredRoles.map((role, idx) => (
                <span
                  key={role}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
                >
                  {role}
                  <button type="button" onClick={() => removeItem('preferredRoles', idx)} className="text-slate-400 hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Preferred Locations */}
          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Preferred Locations</span>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="e.g. Bengaluru, Hyderabad, Remote"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addItem('preferredLocations', locationInput, () => setLocationInput(''));
                  }
                }}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <button
                type="button"
                onClick={() => addItem('preferredLocations', locationInput, () => setLocationInput(''))}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium"
              >
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {form.preferredLocations.map((loc, idx) => (
                <span
                  key={loc}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
                >
                  {loc}
                  <button type="button" onClick={() => removeItem('preferredLocations', idx)} className="text-slate-400 hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-sm">
          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">Min Stipend (INR/mo)</span>
            <input
              type="number"
              min={0}
              step={1000}
              value={form.expectedStipend}
              onChange={(e) => setForm({ ...form, expectedStipend: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
            />
          </label>
          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">GitHub URL</span>
            <input
              type="url"
              value={form.githubUrl}
              onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">LinkedIn URL</span>
            <input
              type="url"
              value={form.linkedinUrl}
              onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
        </div>
      </section>

      {/* Projects, Experience & Certifications */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 text-sm">
        <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
          Projects, Experience & Certifications
        </h3>

        <label className="block space-y-1.5">
          <span className="font-medium text-slate-700 dark:text-slate-300">Projects Summary (from Resume)</span>
          <textarea
            rows={4}
            value={form.projectsSummary}
            onChange={(e) => setForm({ ...form, projectsSummary: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="font-medium text-slate-700 dark:text-slate-300">Internship Experience</span>
          <textarea
            rows={3}
            value={form.experienceSummary || ''}
            onChange={(e) => setForm({ ...form, experienceSummary: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </label>

        <div className="space-y-2">
          <span className="font-medium text-slate-700 dark:text-slate-300">Certifications</span>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Add certification"
              value={certInput}
              onChange={(e) => setCertInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addItem('certifications', certInput, () => setCertInput(''));
                }
              }}
              className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <button
              type="button"
              onClick={() => addItem('certifications', certInput, () => setCertInput(''))}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium"
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(form.certifications || []).map((cert, idx) => (
              <span
                key={cert}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
              >
                {cert}
                <button type="button" onClick={() => removeItem('certifications', idx)} className="text-slate-400 hover:text-rose-600">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      </section>
    </form>
  );
}
