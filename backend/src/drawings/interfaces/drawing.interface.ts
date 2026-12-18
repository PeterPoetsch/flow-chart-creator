export const DRAWING_FILE_VERSION = 1;

export const NODE_TYPES = ['start', 'step', 'decision', 'end'] as const;
export type NodeType = (typeof NODE_TYPES)[number];

export const ACCENTS = ['green', 'blue', 'slate', 'amber', 'red', 'violet', 'teal', 'pink'] as const;
export type Accent = (typeof ACCENTS)[number];

export const EDGE_STYLES = ['smoothstep', 'straight'] as const;
export type EdgeStyle = (typeof EDGE_STYLES)[number];

export interface XY {
  x: number;
  y: number;
}

export interface Viewport extends XY {
  zoom: number;
}

export interface DrawingNode {
  id: string;
  type: NodeType;
  position: XY;
  data: {
    label: string;
    description?: string;
    accent?: Accent;
  };
}

export interface DrawingEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  label?: string;
  style?: EdgeStyle;
}

/** The full, editable drawing as stored in `data/drawings/{id}.json`. */
export interface Drawing {
  id: string;
  /** Account that owns the drawing. `null` (or missing in old files): only the admin sees it. */
  ownerId?: string | null;
  name: string;
  description: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  viewport: Viewport;
  nodes: DrawingNode[];
  edges: DrawingEdge[];
}

/** Geometry used by the library card to draw a lightweight preview on the client. */
export interface DrawingPreview {
  nodes: Array<{ x: number; y: number; type: NodeType; accent?: Accent }>;
  /** Pairs of indexes into `nodes`. */
  edges: Array<[number, number]>;
}

/** Entry in `data/index.json`, returned by `GET /api/drawings`. */
export interface DrawingSummary {
  id: string;
  ownerId: string | null;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  nodeCount: number;
  edgeCount: number;
  preview: DrawingPreview;
}

/** Client-editable part of a drawing. Server-owned fields are never taken from the client. */
export type EditableDrawing = Pick<Drawing, 'name' | 'description' | 'viewport' | 'nodes' | 'edges'>;

/** Who is making a request: a signed-in account, or the admin (who can see every drawing). */
export type Actor = { kind: 'user'; userId: string } | { kind: 'admin' };
