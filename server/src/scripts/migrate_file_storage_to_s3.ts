import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { storage } from '../services/storage.service';
import { storageKeys } from '../services/storageKeys.service';

type SourceKind = 'local-export' | 'template-asset' | 'document-asset';

type Candidate = {
  sourceKind: SourceKind;
  sourceId: string;
  filename: string;
  storageKey: string;
  contentType: string;
  byteLength: number;
  sha256: string;
  read: () => Promise<Buffer>;
};

type ReportItem = Omit<Candidate, 'read'> & {
  status: 'ready' | 'duplicate-source' | 'conflict' | 'uploaded' | 'already-verified' | 'failed';
  detail?: string;
};

const execute = process.argv.includes('--execute');
const reportsDir = path.resolve(process.cwd(), 'migration-reports');

function checksum(data: Buffer): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function contentTypeFor(filename: string): string {
  switch (path.extname(filename).toLowerCase()) {
    case '.pdf': return 'application/pdf';
    case '.docx': return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case '.txt': return 'text/plain; charset=utf-8';
    default: return 'application/octet-stream';
  }
}

function keyForExport(filename: string): string {
  let match = /^template_([0-9a-f-]{36})_master\.pdf$/i.exec(filename);
  if (match) return storageKeys.templateMaster(match[1]);
  match = /^template_([0-9a-f-]{36})_masked\.pdf$/i.exec(filename);
  if (match) return storageKeys.templateMasked(match[1]);
  match = /^document_([0-9a-f-]{36})_v(\d+)\.pdf$/i.exec(filename);
  if (match) return storageKeys.documentGenerated(match[1], Number(match[2]));
  match = /^doc_([0-9a-f-]{36})_sealed\.pdf$/i.exec(filename);
  if (match) return storageKeys.documentSealed(match[1]);
  return `legacy/exports/${filename}`;
}

async function localExportCandidates(): Promise<Candidate[]> {
  const exportsDir = path.resolve(process.cwd(), 'exports');
  if (!fs.existsSync(exportsDir)) return [];
  const entries = await fs.promises.readdir(exportsDir, { withFileTypes: true });
  const results: Candidate[] = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const filename = entry.name;
    const absolutePath = path.join(exportsDir, filename);
    const data = await fs.promises.readFile(absolutePath);
    results.push({
      sourceKind: 'local-export', sourceId: absolutePath, filename, storageKey: keyForExport(filename),
      contentType: contentTypeFor(filename), byteLength: data.length, sha256: checksum(data),
      read: async () => fs.promises.readFile(absolutePath),
    });
  }
  return results;
}

async function databaseCandidates(): Promise<Candidate[]> {
  const [templateAssets, documentAssets] = await Promise.all([
    prisma.templateAsset.findMany({ select: { id: true, templateId: true, filename: true, contentType: true, data: true } }),
    prisma.documentAsset.findMany({ select: { id: true, documentId: true, filename: true, contentType: true, data: true } }),
  ]);
  const results: Candidate[] = [];
  for (const asset of templateAssets) {
    if (!asset.data) continue;
    const data = Buffer.from(asset.data);
    const storageKey = /^template_[0-9a-f-]{36}_master\.pdf$/i.test(asset.filename)
      ? storageKeys.templateMaster(asset.templateId)
      : /^template_[0-9a-f-]{36}_masked\.pdf$/i.test(asset.filename)
        ? storageKeys.templateMasked(asset.templateId)
        : storageKeys.templateAsset(asset.templateId, asset.filename);
    results.push({ sourceKind: 'template-asset', sourceId: asset.id, filename: asset.filename, storageKey, contentType: asset.contentType, byteLength: data.length, sha256: checksum(data), read: async () => data });
  }
  for (const asset of documentAssets) {
    if (!asset.data) continue;
    const data = Buffer.from(asset.data);
    const versionMatch = new RegExp(`^document_${asset.documentId}_v(\\d+)\\.pdf$`).exec(asset.filename);
    const storageKey = versionMatch
      ? storageKeys.documentGenerated(asset.documentId, Number(versionMatch[1]))
      : storageKeys.documentAsset(asset.documentId, asset.filename);
    results.push({ sourceKind: 'document-asset', sourceId: asset.id, filename: asset.filename, storageKey, contentType: asset.contentType, byteLength: data.length, sha256: checksum(data), read: async () => data });
  }
  return results;
}

async function ensureStorageKeyColumns(): Promise<void> {
  const rows = await prisma.$queryRaw<Array<{ table_name: string }>>`
    SELECT table_name FROM information_schema.columns
    WHERE table_schema = 'public'
      AND column_name = 'storageKey'
      AND table_name IN ('TemplateAsset', 'DocumentAsset')
  `;
  if (rows.length !== 2) throw new Error('The additive storageKey database migration is not deployed. Run prisma migrate deploy before --execute.');
}

function reportItem(candidate: Candidate, status: ReportItem['status'], detail?: string): ReportItem {
  const { read: _read, ...rest } = candidate;
  return { ...rest, status, detail };
}

async function writeReport(items: ReportItem[]): Promise<string> {
  await fs.promises.mkdir(reportsDir, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const target = path.join(reportsDir, `s3-migration-${execute ? 'execute' : 'dry-run'}-${timestamp}.json`);
  const summary = items.reduce<Record<string, number>>((counts, item) => ({ ...counts, [item.status]: (counts[item.status] || 0) + 1 }), {});
  await fs.promises.writeFile(target, JSON.stringify({ mode: execute ? 'execute' : 'dry-run', createdAt: new Date().toISOString(), summary, items }, null, 2));
  return target;
}

async function run(): Promise<void> {
  if (env.STORAGE_DRIVER !== 's3') throw new Error('Refusing to run: STORAGE_DRIVER must be s3.');
  const candidates = [...await localExportCandidates(), ...await databaseCandidates()];
  const byKey = new Map<string, Candidate[]>();
  for (const candidate of candidates) byKey.set(candidate.storageKey, [...(byKey.get(candidate.storageKey) || []), candidate]);

  const items: ReportItem[] = [];
  const canonical: Candidate[] = [];
  for (const group of byKey.values()) {
    const [first, ...rest] = group;
    const conflicting = rest.find((candidate) => candidate.sha256 !== first.sha256);
    if (conflicting) {
      for (const candidate of group) items.push(reportItem(candidate, 'conflict', `Conflicting source content maps to ${candidate.storageKey}.`));
    } else {
      canonical.push(first);
      items.push(reportItem(first, 'ready'));
      for (const duplicate of rest) items.push(reportItem(duplicate, 'duplicate-source', `Identical source content maps to ${duplicate.storageKey}.`));
    }
  }

  if (!execute) {
    const reportPath = await writeReport(items);
    console.log(`S3 migration dry run complete: ${canonical.length} unique object(s), ${items.filter((item) => item.status === 'conflict').length} conflict(s).`);
    console.log(`Report: ${reportPath}`);
    return;
  }

  if (items.some((item) => item.status === 'conflict')) {
    const reportPath = await writeReport(items);
    throw new Error(`Refusing to upload because source conflicts exist. Report: ${reportPath}`);
  }
  await ensureStorageKeyColumns();

  for (const candidate of canonical) {
    const item = items.find((value) => value.sourceKind === candidate.sourceKind && value.sourceId === candidate.sourceId)!;
    try {
      if (await storage.fileExists(candidate.storageKey)) {
        const existing = await storage.getFile(candidate.storageKey);
        if (checksum(existing) !== candidate.sha256) throw new Error('Existing S3 object checksum differs; refusing overwrite.');
        item.status = 'already-verified';
      } else {
        await storage.saveFile(candidate.storageKey, await candidate.read());
        const verified = await storage.getFile(candidate.storageKey);
        if (checksum(verified) !== candidate.sha256) throw new Error('Post-upload checksum verification failed.');
        item.status = 'uploaded';
      }
      if (candidate.sourceKind === 'template-asset') await prisma.templateAsset.update({ where: { id: candidate.sourceId }, data: { storageKey: candidate.storageKey } });
      if (candidate.sourceKind === 'document-asset') await prisma.documentAsset.update({ where: { id: candidate.sourceId }, data: { storageKey: candidate.storageKey } });
    } catch (error) {
      item.status = 'failed';
      item.detail = error instanceof Error ? error.message : String(error);
    }
  }
  const reportPath = await writeReport(items);
  if (items.some((item) => item.status === 'failed')) throw new Error(`S3 migration completed with failures. Report: ${reportPath}`);
  console.log(`S3 migration execution complete. Report: ${reportPath}`);
}

run().catch(async (error) => {
  console.error('S3 migration failed:', error instanceof Error ? error.message : error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
