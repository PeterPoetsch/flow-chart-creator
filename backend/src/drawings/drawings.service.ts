import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DrawingStorageService } from './drawing-storage.service.js';
import type { CreateDrawingDto } from './dto/create-drawing.dto.js';
import type { PatchDrawingDto, UpdateDrawingDto } from './dto/update-drawing.dto.js';
import {
  DRAWING_FILE_VERSION,
  type Actor,
  type Drawing,
  type DrawingEdge,
  type DrawingNode,
  type DrawingSummary,
} from './interfaces/drawing.interface.js';

export const DEFAULT_DRAWING_NAME = 'Untitled drawing';

@Injectable()
export class DrawingsService {
  constructor(private readonly storage: DrawingStorageService) {}

  /** Drawings the actor may see: their own, or every drawing for the admin. */
  async list(actor: Actor): Promise<DrawingSummary[]> {
    const all = await this.storage.list();
    return actor.kind === 'admin' ? all : all.filter((s) => (s.ownerId ?? null) === actor.userId);
  }

  /** Reads a drawing; someone else's drawing answers 404 so ids of other accounts stay hidden. */
  async get(actor: Actor, id: string): Promise<Drawing> {
    const safeId = this.storage.assertValidId(id);
    const drawing = await this.storage.read(safeId);
    if (actor.kind !== 'admin' && (drawing.ownerId ?? null) !== actor.userId) {
      throw new NotFoundException(`Drawing ${safeId} not found`);
    }
    return drawing;
  }

  /** New drawings belong to the user who creates them; the admin's own drawings have no owner. */
  async create(actor: Actor, dto: CreateDrawingDto = {}): Promise<Drawing> {
    const now = new Date().toISOString();
    const drawing: Drawing = {
      id: this.storage.newId(),
      ownerId: actor.kind === 'user' ? actor.userId : null,
      name: dto.name?.trim() || DEFAULT_DRAWING_NAME,
      description: dto.description ?? '',
      version: DRAWING_FILE_VERSION,
      createdAt: now,
      updatedAt: now,
      viewport: { x: 0, y: 0, zoom: 1 },
      nodes: [],
      edges: [],
    };
    return this.storage.write(drawing);
  }

  async update(actor: Actor, id: string, dto: UpdateDrawingDto): Promise<Drawing> {
    const existing = await this.get(actor, id);
    const nodes = dto.nodes.map(cleanNode);
    const edges = dto.edges.map(cleanEdge);
    assertIntegrity(nodes, edges);

    const drawing: Drawing = {
      id: existing.id,
      ownerId: existing.ownerId ?? null,
      name: dto.name.trim() || existing.name,
      description: dto.description ?? existing.description ?? '',
      version: DRAWING_FILE_VERSION,
      createdAt: existing.createdAt,
      updatedAt: nextTimestamp(existing.updatedAt),
      viewport: { x: dto.viewport.x, y: dto.viewport.y, zoom: dto.viewport.zoom },
      nodes,
      edges,
    };
    return this.storage.write(drawing);
  }

  async patch(actor: Actor, id: string, dto: PatchDrawingDto): Promise<Drawing> {
    const existing = await this.get(actor, id);
    return this.storage.write({
      ...existing,
      name: dto.name?.trim() || existing.name,
      description: dto.description ?? existing.description ?? '',
      updatedAt: nextTimestamp(existing.updatedAt),
    });
  }

  /** The copy belongs to the same account as the original. */
  async duplicate(actor: Actor, id: string): Promise<Drawing> {
    const source = await this.get(actor, id);
    const now = new Date().toISOString();
    return this.storage.write({
      ...source,
      id: this.storage.newId(),
      ownerId: source.ownerId ?? null,
      name: `${source.name} Copy`.slice(0, 200),
      version: DRAWING_FILE_VERSION,
      createdAt: now,
      updatedAt: now,
    });
  }

  async delete(actor: Actor, id: string): Promise<void> {
    const drawing = await this.get(actor, id);
    await this.storage.delete(drawing.id);
  }

  /** Admin only: hands a drawing to another account (`null`: admin only). */
  async transfer(id: string, ownerId: string | null): Promise<Drawing> {
    const existing = await this.get({ kind: 'admin' }, id);
    return this.storage.write({ ...existing, ownerId, updatedAt: nextTimestamp(existing.updatedAt) });
  }
}

/** Copies only known fields so nothing unexpected ends up in the file. */
function cleanNode(n: DrawingNode): DrawingNode {
  return {
    id: n.id,
    type: n.type,
    position: { x: n.position.x, y: n.position.y },
    data: {
      label: n.data.label,
      ...(n.data.description ? { description: n.data.description } : {}),
      ...(n.data.accent ? { accent: n.data.accent } : {}),
    },
  };
}

function cleanEdge(e: DrawingEdge): DrawingEdge {
  return {
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle ?? null,
    targetHandle: e.targetHandle ?? null,
    ...(e.label ? { label: e.label } : {}),
    style: e.style ?? 'smoothstep',
  };
}

function assertIntegrity(nodes: DrawingNode[], edges: DrawingEdge[]): void {
  const nodeIds = new Set<string>();
  for (const n of nodes) {
    if (nodeIds.has(n.id)) throw new BadRequestException(`Duplicate node id "${n.id}"`);
    nodeIds.add(n.id);
  }
  const edgeIds = new Set<string>();
  for (const e of edges) {
    if (edgeIds.has(e.id)) throw new BadRequestException(`Duplicate edge id "${e.id}"`);
    edgeIds.add(e.id);
    if (!nodeIds.has(e.source) || !nodeIds.has(e.target)) {
      throw new BadRequestException(`Edge "${e.id}" references a node that does not exist`);
    }
  }
}

/** A timestamp that is always later than the previous one, even within the same millisecond. */
function nextTimestamp(previous: string): string {
  const now = Date.now();
  const prev = Date.parse(previous);
  return new Date(Number.isFinite(prev) && prev >= now ? prev + 1 : now).toISOString();
}
