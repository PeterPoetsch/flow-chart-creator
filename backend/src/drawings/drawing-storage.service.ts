import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Drawing, DrawingPreview, DrawingSummary } from './interfaces/drawing.interface.js';

export const DATA_DIR = Symbol('DATA_DIR');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_PREVIEW_NODES = 150;

/**
 * Owns every filesystem access for drawings.
 *
 * Layout:
 *   {dataDir}/index.json            summaries for fast listing
 *   {dataDir}/drawings/{id}.json     full drawing
 *   {dataDir}/drawings/{id}.json.bak previous version of the drawing
 *
 * All mutations run through a single in-process queue so that the drawing file and
 * the index are never written concurrently.
 */
@Injectable()
export class DrawingStorageService {
  private readonly logger = new Logger(DrawingStorageService.name);
  private readonly drawingsDir: string;
  private readonly indexFile: string;
  private queue: Promise<unknown> = Promise.resolve();
  private ready: Promise<void> | null = null;

  constructor(@Inject(DATA_DIR) private readonly dataDir: string) {
    this.drawingsDir = path.join(dataDir, 'drawings');
    this.indexFile = path.join(dataDir, 'index.json');
  }

  /** Validates an id coming from a URL and returns it. */
  assertValidId(id: string): string {
    if (typeof id !== 'string' || id.includes('..') || /[\\/]/.test(id) || id.includes('\0')) {
      throw new BadRequestException('Invalid drawing id');
    }
    if (!UUID_RE.test(id)) {
      throw new NotFoundException(`Drawing ${id} not found`);
    }
    return id.toLowerCase();
  }

  newId(): string {
    return randomUUID();
  }

  async list(): Promise<DrawingSummary[]> {
    await this.ensureReady();
    const index = await this.readIndex();
    return [...index].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async read(id: string): Promise<Drawing> {
    await this.ensureReady();
    const file = this.drawingPath(id);
    let raw: string;
    try {
      raw = await fs.readFile(file, 'utf8');
    } catch (err) {
      if (isNotFound(err)) throw new NotFoundException(`Drawing ${id} not found`);
      throw err;
    }
    try {
      return JSON.parse(raw) as Drawing;
    } catch {
      // The main file is unreadable; fall back to the backup if there is one.
      this.logger.warn(`Drawing ${id} is corrupt, trying backup`);
      const backup = await fs.readFile(`${file}.bak`, 'utf8');
      return JSON.parse(backup) as Drawing;
    }
  }

  async exists(id: string): Promise<boolean> {
    await this.ensureReady();
    try {
      await fs.access(this.drawingPath(id));
      return true;
    } catch {
      return false;
    }
  }

  /** Writes a drawing atomically (keeping one backup) and updates the index. */
  write(drawing: Drawing): Promise<Drawing> {
    return this.enqueue(async () => {
      await this.ensureReady();
      const file = this.drawingPath(drawing.id);
      if (await pathExists(file)) {
        await fs.copyFile(file, `${file}.bak`);
      }
      await atomicWrite(file, JSON.stringify(drawing, null, 2) + '\n');

      const index = await this.readIndex();
      const summary = toSummary(drawing);
      const pos = index.findIndex((s) => s.id === drawing.id);
      if (pos === -1) index.push(summary);
      else index[pos] = summary;
      await this.writeIndex(index);
      return drawing;
    });
  }

  /** Deletes a drawing, its backup and its index entry. */
  delete(id: string): Promise<void> {
    return this.enqueue(async () => {
      await this.ensureReady();
      const file = this.drawingPath(id);
      if (!(await pathExists(file))) throw new NotFoundException(`Drawing ${id} not found`);
      await fs.rm(file, { force: true });
      await fs.rm(`${file}.bak`, { force: true });
      const index = await this.readIndex();
      await this.writeIndex(index.filter((s) => s.id !== id));
    });
  }

  // ---------------------------------------------------------------------------

  private drawingPath(id: string): string {
    const safeId = this.assertValidId(id);
    const file = path.join(this.drawingsDir, `${safeId}.json`);
    // Defence in depth: the resolved path must stay inside the drawings directory.
    if (path.dirname(path.resolve(file)) !== path.resolve(this.drawingsDir)) {
      throw new BadRequestException('Invalid drawing id');
    }
    return file;
  }

  private ensureReady(): Promise<void> {
    if (!this.ready) {
      this.ready = (async () => {
        await fs.mkdir(this.drawingsDir, { recursive: true });
        if (!(await pathExists(this.indexFile))) {
          await this.rebuildIndex();
        }
      })().catch((err) => {
        this.ready = null;
        throw err;
      });
    }
    return this.ready;
  }

  private async readIndex(): Promise<DrawingSummary[]> {
    try {
      const parsed = JSON.parse(await fs.readFile(this.indexFile, 'utf8'));
      if (Array.isArray(parsed)) return parsed as DrawingSummary[];
    } catch (err) {
      if (!isNotFound(err)) this.logger.warn(`index.json unreadable, rebuilding: ${String(err)}`);
    }
    return this.rebuildIndex();
  }

  private async writeIndex(index: DrawingSummary[]): Promise<void> {
    await atomicWrite(this.indexFile, JSON.stringify(index, null, 2) + '\n');
  }

  /** Recreates index.json by scanning the drawings directory. */
  private async rebuildIndex(): Promise<DrawingSummary[]> {
    const entries = await fs.readdir(this.drawingsDir).catch(() => [] as string[]);
    const summaries: DrawingSummary[] = [];
    for (const name of entries) {
      if (!name.endsWith('.json') || !UUID_RE.test(name.slice(0, -5))) continue;
      try {
        const drawing = JSON.parse(await fs.readFile(path.join(this.drawingsDir, name), 'utf8')) as Drawing;
        summaries.push(toSummary(drawing));
      } catch (err) {
        this.logger.warn(`Skipping unreadable drawing ${name}: ${String(err)}`);
      }
    }
    await this.writeIndex(summaries);
    return summaries;
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.catch(() => undefined);
    return run;
  }
}

export function toSummary(drawing: Drawing): DrawingSummary {
  return {
    id: drawing.id,
    name: drawing.name,
    description: drawing.description ?? '',
    createdAt: drawing.createdAt,
    updatedAt: drawing.updatedAt,
    nodeCount: drawing.nodes.length,
    edgeCount: drawing.edges.length,
    preview: toPreview(drawing),
  };
}

function toPreview(drawing: Drawing): DrawingPreview {
  const nodes = drawing.nodes.slice(0, MAX_PREVIEW_NODES);
  const indexById = new Map(nodes.map((n, i) => [n.id, i]));
  const edges: Array<[number, number]> = [];
  for (const e of drawing.edges) {
    const s = indexById.get(e.source);
    const t = indexById.get(e.target);
    if (s !== undefined && t !== undefined) edges.push([s, t]);
  }
  return {
    nodes: nodes.map((n) => ({
      x: Math.round(n.position.x),
      y: Math.round(n.position.y),
      type: n.type,
      ...(n.data.accent ? { accent: n.data.accent } : {}),
    })),
    edges,
  };
}

async function atomicWrite(file: string, content: string): Promise<void> {
  const tmp = `${file}.${process.pid}.${randomUUID()}.tmp`;
  const handle = await fs.open(tmp, 'w');
  try {
    await handle.writeFile(content, 'utf8');
    await handle.sync();
  } finally {
    await handle.close();
  }
  try {
    await fs.rename(tmp, file);
  } catch (err) {
    await fs.rm(tmp, { force: true });
    throw err;
  }
}

async function pathExists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

function isNotFound(err: unknown): boolean {
  return (err as NodeJS.ErrnoException)?.code === 'ENOENT';
}
