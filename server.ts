import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/server/auth.ts';
import {
  parseResumeStructured,
  runApplicationAssistantAgent,
  runApplicationMonitoringAgent,
  runAutoApplyPipeline,
  runDiscoveryAgent,
  runMatchingAgent,
  runResumeTailoringAgent,
  runSkillGapAgent,
  runTrackingSummaryAgent,
  runVerificationAgent,
} from './src/server/agents.ts';
import { extractResumeText, generateResumeDocx, generateResumePdf } from './src/server/resumeFiles.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '2mb' }));

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a moment and try again.' },
  });

  app.use('/api', apiLimiter);

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'InternPilot AI' });
  });

  // Upload & Extract Resume (PDF, DOCX, DOC only)
  app.post('/api/agents/resume/parse', requireAuth, upload.single('file'), async (req: AuthRequest, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Please upload a PDF, DOCX, or DOC resume file.' });
        return;
      }

      const fileName = req.file.originalname.replace(/[^a-zA-Z0-9._\- ]/g, '_').slice(0, 180);
      const { rawText, fileType } = await extractResumeText(req.file.buffer, req.file.mimetype, fileName);
      const parsed = await parseResumeStructured(rawText);

      res.json({
        fileName,
        fileType,
        fileSizeBytes: req.file.size,
        parsed,
      });
    } catch (error) {
      console.error('Resume parse error:', error);
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Failed to extract resume content.',
      });
    }
  });

  // Agent 1: Real Internship Discovery Across India
  app.post('/api/agents/discover', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const body = req.body ?? {};
      const roles = Array.isArray(body.roles) ? body.roles.map(String).slice(0, 10) : [];
      const locations = Array.isArray(body.locations) ? body.locations.map(String).slice(0, 10) : [];
      const branch = typeof body.branch === 'string' ? body.branch.slice(0, 80) : 'CSE';
      const minStipend = Math.max(0, Math.min(500000, Number(body.minStipend) || 0));
      const workMode = typeof body.workMode === 'string' ? body.workMode.slice(0, 30) : 'Any';
      const query = typeof body.query === 'string' ? body.query.slice(0, 200) : '';
      const sources = Array.isArray(body.sources) ? body.sources.map(String).slice(0, 15) : undefined;

      const result = await runDiscoveryAgent({
        uid,
        roles,
        locations,
        branch,
        minStipend,
        workMode,
        query,
        sources,
      });

      res.json(result);
    } catch (error) {
      console.error('Discovery agent error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Discovery agent failed to fetch internships.',
      });
    }
  });

  // Agent 2: Internship Matching Agent
  app.post('/api/agents/match', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { profile, internship } = req.body ?? {};
      if (!profile || !internship) {
        res.status(400).json({ error: 'Verified profile and internship details are required.' });
        return;
      }
      const match = await runMatchingAgent({ ...profile, uid: req.user!.uid }, internship);
      res.json({ match });
    } catch (error) {
      console.error('Matching agent error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Matching agent failed.',
      });
    }
  });

  // Agent 3: Company Verification Agent
  app.post('/api/agents/verify-company', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { company, domain, applyUrl, stipendLabel, description } = req.body ?? {};
      if (!company || typeof company !== 'string') {
        res.status(400).json({ error: 'Company name is required.' });
        return;
      }
      const verification = await runVerificationAgent({
        company: company.slice(0, 120),
        domain: typeof domain === 'string' ? domain.slice(0, 160) : undefined,
        applyUrl: typeof applyUrl === 'string' ? applyUrl.slice(0, 500) : undefined,
        stipendLabel: typeof stipendLabel === 'string' ? stipendLabel.slice(0, 80) : undefined,
        description: typeof description === 'string' ? description.slice(0, 1000) : undefined,
      });
      res.json({ verification });
    } catch (error) {
      console.error('Verification agent error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Company verification failed.',
      });
    }
  });

  // Agent 4A: Tailor Resume + Generate Job-Specific Cover Letter
  app.post('/api/agents/resume/tailor', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { originalText, profile, internship, tone } = req.body ?? {};
      if (!originalText || !internship) {
        res.status(400).json({ error: 'Original uploaded resume text and target internship are required.' });
        return;
      }
      const validTone =
        tone === 'Concise' || tone === 'Technical' || tone === 'Impact-Driven' ? tone : 'Impact-Driven';
      const result = await runResumeTailoringAgent({
        originalText: String(originalText),
        profile: profile || {},
        internship,
        tone: validTone,
      });
      res.json(result);
    } catch (error) {
      console.error('Resume tailoring error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Resume tailoring agent failed.',
      });
    }
  });

  // Agent 4B: Export Tailored Resume as Real PDF or DOCX
  app.post('/api/agents/resume/export', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { format, title, content, meta } = req.body ?? {};
      if (!content || typeof content !== 'string') {
        res.status(400).json({ error: 'Resume content is required for export.' });
        return;
      }

      const safeTitle =
        String(title || 'InternPilot_Tailored_Resume')
          .replace(/[^a-zA-Z0-9_\- ]/g, '')
          .trim()
          .replace(/\s+/g, '_')
          .slice(0, 80) || 'Tailored_Resume';

      if (format === 'docx') {
        const buffer = await generateResumeDocx(safeTitle, content, meta);
        res.setHeader(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        );
        res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}.docx"`);
        res.send(buffer);
        return;
      }

      const buffer = await generateResumePdf(safeTitle, content, meta);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}.pdf"`);
      res.send(buffer);
    } catch (error) {
      console.error('Resume export error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to export resume file.',
      });
    }
  });

  // Agent 5A: Assisted Application Preparation
  app.post('/api/agents/prepare-application', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { profile, internship, tailoredResumeText } = req.body ?? {};
      if (!profile || !internship) {
        res.status(400).json({ error: 'Verified profile and internship are required.' });
        return;
      }
      const draft = await runApplicationAssistantAgent({
        profile: { ...profile, uid: req.user!.uid },
        internship,
        tailoredResumeText: typeof tailoredResumeText === 'string' ? tailoredResumeText : undefined,
      });
      res.json({ draft });
    } catch (error) {
      console.error('Application assistant error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Application assistant failed.',
      });
    }
  });

  // Agent 5B: Autonomous Auto-Apply Pipeline
  app.post('/api/agents/auto-apply', requireAuth, async (req: AuthRequest, res) => {
    try {
      const {
        profile,
        originalResumeText,
        originalResumeFileName,
        settings,
        internships,
        existingApplications,
      } = req.body ?? {};

      if (!profile || !originalResumeText || !settings || !Array.isArray(internships)) {
        res.status(400).json({
          error: 'Uploaded resume, verified profile, Auto Apply settings, and internships are required.',
        });
        return;
      }

      const result = await runAutoApplyPipeline({
        uid: req.user!.uid,
        profile: { ...profile, uid: req.user!.uid },
        originalResumeText: String(originalResumeText),
        originalResumeFileName: String(originalResumeFileName || 'Uploaded Resume'),
        settings,
        internships: internships.slice(0, 20),
        existingApplications: Array.isArray(existingApplications) ? existingApplications : [],
      });

      res.json(result);
    } catch (error) {
      console.error('Auto-apply pipeline error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Auto-apply pipeline failed.',
      });
    }
  });

  // Agent 6A: Application Monitoring & Selection Detection
  app.post('/api/agents/monitor-status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { messageOrEmailText, sourceLabel, applications } = req.body ?? {};
      if (!messageOrEmailText || typeof messageOrEmailText !== 'string') {
        res.status(400).json({ error: 'Confirmation email or portal update text is required.' });
        return;
      }
      const result = await runApplicationMonitoringAgent({
        messageOrEmailText: messageOrEmailText.slice(0, 10000),
        sourceLabel: typeof sourceLabel === 'string' ? sourceLabel.slice(0, 100) : 'Connected Email / Portal Update',
        applications: Array.isArray(applications) ? applications : [],
      });
      res.json(result);
    } catch (error) {
      console.error('Monitoring agent error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Application monitoring agent failed.',
      });
    }
  });

  // Agent 6B: Tracking Summary
  app.post('/api/agents/tracker-summary', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { applications, profile } = req.body ?? {};
      const result = await runTrackingSummaryAgent(
        Array.isArray(applications) ? applications : [],
        profile || {},
      );
      res.json(result);
    } catch (error) {
      console.error('Tracking summary error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Tracking summary failed.',
      });
    }
  });

  // Skill Gap Analysis Agent
  app.post('/api/agents/skill-gap', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { profile, internships } = req.body ?? {};
      if (!profile) {
        res.status(400).json({ error: 'Student profile is required.' });
        return;
      }
      const result = await runSkillGapAgent({
        profile: { ...profile, uid: req.user!.uid },
        internships: Array.isArray(internships) ? internships : [],
      });
      res.json(result);
    } catch (error) {
      console.error('Skill gap error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Skill gap analysis failed.',
      });
    }
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`InternPilot AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start InternPilot AI server:', err);
  process.exit(1);
});
