import mammoth from 'mammoth';
import PDFDocument from 'pdfkit';
import { PDFParse } from 'pdf-parse';
import WordExtractor from 'word-extractor';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';

const MAX_EXTRACTED_CHARS = 42000;

export function detectResumeFileType(mimetype: string, filename: string): 'pdf' | 'docx' | 'doc' {
  const lower = filename.toLowerCase();
  if (mimetype === 'application/pdf' || lower.endsWith('.pdf')) return 'pdf';
  if (
    mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lower.endsWith('.docx')
  ) {
    return 'docx';
  }
  if (mimetype === 'application/msword' || lower.endsWith('.doc')) {
    return 'doc';
  }
  throw new Error('Unsupported file format. Please upload a PDF, DOCX, or DOC resume.');
}

export async function extractResumeText(
  buffer: Buffer,
  mimetype: string,
  filename: string,
): Promise<{ rawText: string; fileType: 'pdf' | 'docx' | 'doc' }> {
  const fileType = detectResumeFileType(mimetype, filename);
  let text = '';

  if (fileType === 'pdf') {
    const parser = new PDFParse({ data: buffer });
    try {
      const parsed = await parser.getText();
      text = parsed.text || '';
    } finally {
      await parser.destroy().catch(() => undefined);
    }
  } else if (fileType === 'docx') {
    const result = await mammoth.extractRawText({ buffer });
    text = result.value || '';
  } else if (fileType === 'doc') {
    const extractor = new WordExtractor();
    const doc = await extractor.extract(buffer);
    text = doc.getBody() || '';
  }

  const cleaned = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!cleaned || cleaned.length < 20) {
    throw new Error('No readable text could be extracted from this resume file. Please check the file and try again.');
  }

  return {
    rawText: cleaned.slice(0, MAX_EXTRACTED_CHARS),
    fileType,
  };
}

export async function generateResumePdf(
  title: string,
  content: string,
  meta?: { fullName?: string; email?: string; phone?: string; targetRole?: string; targetCompany?: string },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 48, bottom: 48, left: 52, right: 52 },
      info: {
        Title: title,
        Author: meta?.fullName || 'InternPilot AI',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    if (meta?.fullName) {
      doc.font('Helvetica-Bold').fontSize(18).fillColor('#0F172A').text(meta.fullName);
      const contactLine = [meta.email, meta.phone].filter(Boolean).join('  |  ');
      if (contactLine) {
        doc.moveDown(0.2);
        doc.font('Helvetica').fontSize(9.5).fillColor('#475569').text(contactLine);
      }
      if (meta.targetRole || meta.targetCompany) {
        doc.moveDown(0.25);
        doc
          .font('Helvetica-Oblique')
          .fontSize(9.5)
          .fillColor('#1E40AF')
          .text(`Tailored for: ${[meta.targetRole, meta.targetCompany].filter(Boolean).join(' at ')}`);
      }
      doc.moveDown(0.6);
      doc
        .strokeColor('#CBD5E1')
        .lineWidth(0.8)
        .moveTo(52, doc.y)
        .lineTo(543, doc.y)
        .stroke();
      doc.moveDown(0.8);
    }

    const lines = content.split('\n');
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        doc.moveDown(0.35);
        continue;
      }

      const isSectionHeading =
        /^(EDUCATION|SKILLS|TECHNICAL SKILLS|PROGRAMMING LANGUAGES|PROJECTS|EXPERIENCE|INTERNSHIPS|INTERNSHIP EXPERIENCE|ACHIEVEMENTS|CERTIFICATIONS|SUMMARY|PROFILE)$/i.test(
          line.replace(/[:#*\-_]/g, '').trim(),
        ) || /^#{1,3}\s+/.test(line);

      if (isSectionHeading) {
        const cleanHeading = line.replace(/^#{1,3}\s+/, '').replace(/[:*]/g, '').trim().toUpperCase();
        doc.moveDown(0.45);
        doc.font('Helvetica-Bold').fontSize(11).fillColor('#0F172A').text(cleanHeading);
        doc
          .strokeColor('#E2E8F0')
          .lineWidth(0.6)
          .moveTo(52, doc.y + 2)
          .lineTo(543, doc.y + 2)
          .stroke();
        doc.moveDown(0.35);
      } else if (/^[-•*]\s+/.test(line)) {
        const bulletText = line.replace(/^[-•*]\s+/, '').replace(/\*\*/g, '');
        doc.font('Helvetica').fontSize(10).fillColor('#1E293B').text(`•  ${bulletText}`, {
          indent: 10,
          lineGap: 2,
        });
      } else {
        const cleanText = line.replace(/\*\*/g, '');
        doc.font('Helvetica').fontSize(10).fillColor('#1E293B').text(cleanText, {
          lineGap: 2,
        });
      }
    }

    doc.end();
  });
}

export async function generateResumeDocx(
  title: string,
  content: string,
  meta?: { fullName?: string; email?: string; phone?: string; targetRole?: string; targetCompany?: string },
): Promise<Buffer> {
  const children: Paragraph[] = [];

  if (meta?.fullName) {
    children.push(
      new Paragraph({
        text: meta.fullName,
        heading: HeadingLevel.TITLE,
        spacing: { after: 80 },
      }),
    );
    const contactLine = [meta.email, meta.phone].filter(Boolean).join('  |  ');
    if (contactLine) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: contactLine, size: 20, color: '475569' })],
          spacing: { after: 120 },
        }),
      );
    }
    if (meta.targetRole || meta.targetCompany) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `Tailored for: ${[meta.targetRole, meta.targetCompany].filter(Boolean).join(' at ')}`,
              italics: true,
              size: 19,
              color: '1E40AF',
            }),
          ],
          spacing: { after: 200 },
        }),
      );
    }
  }

  for (const rawLine of content.split('\n')) {
    const line = rawLine.trim();
    if (!line) {
      children.push(new Paragraph({ text: '', spacing: { after: 80 } }));
      continue;
    }

    const isSectionHeading =
      /^(EDUCATION|SKILLS|TECHNICAL SKILLS|PROGRAMMING LANGUAGES|PROJECTS|EXPERIENCE|INTERNSHIPS|INTERNSHIP EXPERIENCE|ACHIEVEMENTS|CERTIFICATIONS|SUMMARY|PROFILE)$/i.test(
        line.replace(/[:#*\-_]/g, '').trim(),
      ) || /^#{1,3}\s+/.test(line);

    if (isSectionHeading) {
      const cleanHeading = line.replace(/^#{1,3}\s+/, '').replace(/[:*]/g, '').trim().toUpperCase();
      children.push(
        new Paragraph({
          text: cleanHeading,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 180, after: 80 },
        }),
      );
    } else if (/^[-•*]\s+/.test(line)) {
      const bulletText = line.replace(/^[-•*]\s+/, '').replace(/\*\*/g, '');
      children.push(
        new Paragraph({
          text: bulletText,
          bullet: { level: 0 },
          spacing: { after: 60 },
        }),
      );
    } else {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: line.replace(/\*\*/g, ''), size: 21 })],
          spacing: { after: 80 },
        }),
      );
    }
  }

  const doc = new Document({
    title,
    sections: [{ properties: {}, children }],
  });

  return Packer.toBuffer(doc);
}
