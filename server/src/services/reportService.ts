import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { env } from '../config/env';
import { prisma } from '../database/prisma';

export interface ReportGenerationInput {
  title: string;
  reportType: string;
  format: 'pdf' | 'csv';
  records: Record<string, unknown>[];
  summary?: Record<string, unknown>;
  userId: string;
  executionId?: string;
}

function ensureReportsDir(): string {
  const dir = path.resolve(process.cwd(), env.REPORTS_DIR);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) return '-';
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : value.toFixed(2);
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value);
}

async function buildPdfFile(
  filePath: string,
  title: string,
  records: Record<string, unknown>[],
  summary?: Record<string, unknown>
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const doc = new PDFDocument({ margin: 45, size: 'A4' });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    // Header
    doc.fillColor('#1e1b4b').rect(0, 0, doc.page.width, 82).fill();
    doc.fillColor('#ffffff').fontSize(20).font('Helvetica-Bold').text('IntentFlow AI', 45, 22);
    doc.fontSize(10).font('Helvetica').fillColor('#c7d2fe').text('WebIntentOS Operational Report', 45, 48);
    doc.fontSize(9).text(`Generated: ${new Date().toISOString()}`, 380, 34, { align: 'right' });

    doc.moveDown(3);
    doc.fillColor('#0f172a').fontSize(16).font('Helvetica-Bold').text(title, 45, 102);

    let y = 132;

    // Summary Box
    if (summary && Object.keys(summary).length > 0) {
      doc.fontSize(11).font('Helvetica-Bold').fillColor('#334155').text('Executive Summary', 45, y);
      y += 18;
      doc.fontSize(9.5).font('Helvetica').fillColor('#475569');
      for (const [k, v] of Object.entries(summary)) {
        const label = k.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());
        doc.text(`${label}: ${formatCellValue(v)}`, 52, y);
        y += 15;
      }
      y += 10;
    }

    // Table
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#334155').text(`Records (${records.length})`, 45, y);
    y += 20;

    if (records.length === 0) {
      doc.fontSize(10).font('Helvetica').fillColor('#64748b').text('No matching records found for this query.', 45, y);
    } else {
      const columns = Object.keys(records[0]).slice(0, 6);
      const colWidth = Math.floor((doc.page.width - 90) / columns.length);

      // Table Header
      doc.fillColor('#f1f5f9').rect(45, y, doc.page.width - 90, 22).fill();
      doc.fillColor('#1e293b').fontSize(8.5).font('Helvetica-Bold');
      columns.forEach((col, idx) => {
        const headerText = col.replace(/([A-Z])/g, ' $1').toUpperCase();
        doc.text(headerText.slice(0, 18), 49 + idx * colWidth, y + 6, { width: colWidth - 6, ellipsis: true });
      });
      y += 24;

      // Table Rows
      doc.font('Helvetica').fontSize(8.5).fillColor('#334155');
      for (const row of records.slice(0, 60)) {
        if (y > doc.page.height - 60) {
          doc.addPage();
          y = 45;
        }
        columns.forEach((col, idx) => {
          doc.text(formatCellValue(row[col]), 49 + idx * colWidth, y + 4, {
            width: colWidth - 6,
            ellipsis: true,
          });
        });
        doc.moveTo(45, y + 18).lineTo(doc.page.width - 45, y + 18).strokeColor('#e2e8f0').lineWidth(0.5).stroke();
        y += 20;
      }
    }

    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}

function buildCsvFile(filePath: string, records: Record<string, unknown>[]): void {
  if (records.length === 0) {
    fs.writeFileSync(filePath, 'No records\n', 'utf-8');
    return;
  }
  const headers = Object.keys(records[0]);
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...records.map((row) => headers.map((h) => escapeCsvCell(row[h])).join(',')),
  ];
  fs.writeFileSync(filePath, lines.join('\n'), 'utf-8');
}

export async function generateAndSaveReport(input: ReportGenerationInput) {
  const dir = ensureReportsDir();
  const safeSlug = input.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
  const fileName = `${safeSlug}-${Date.now()}.${input.format}`;
  const filePath = path.join(dir, fileName);

  if (input.format === 'pdf') {
    await buildPdfFile(filePath, input.title, input.records, input.summary);
  } else {
    buildCsvFile(filePath, input.records);
  }

  const stats = fs.statSync(filePath);

  const report = await prisma.generatedReport.create({
    data: {
      title: input.title,
      reportType: input.reportType,
      format: input.format,
      fileName,
      filePath,
      fileSize: stats.size,
      recordCount: input.records.length,
      metadata: (input.summary || {}) as any,
      executionId: input.executionId || null,
      createdById: input.userId,
    },
  });

  return report;
}
