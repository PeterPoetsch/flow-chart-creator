/** Node types offered by the palette, with defaults and descriptions. */
export const NODE_CATALOG = [
  {
    type: 'start',
    title: 'Start',
    description: 'Entry point or the beginning of a journey.',
    defaultLabel: 'Start',
    accent: 'green',
  },
  {
    type: 'step',
    title: 'Step',
    description: 'An action, stage or touchpoint.',
    defaultLabel: 'New step',
    accent: 'blue',
  },
  {
    type: 'decision',
    title: 'Decision',
    description: 'A choice that branches into Yes and No.',
    defaultLabel: 'Decision?',
    accent: 'amber',
  },
  {
    type: 'end',
    title: 'End',
    description: 'An outcome or the end of a journey.',
    defaultLabel: 'End',
    accent: 'red',
  },
];

export const NODE_TYPE_INFO = Object.fromEntries(NODE_CATALOG.map((n) => [n.type, n]));

/** Preset accent colors. The actual colors live in CSS variables (`--accent-<name>`). */
export const ACCENTS = ['green', 'blue', 'slate', 'amber', 'red', 'violet', 'teal', 'pink'];

/** Approximate rendered node sizes (used for previews, cascading and export padding). */
export const NODE_SIZE = {
  start: { width: 180, height: 56 },
  step: { width: 200, height: 72 },
  decision: { width: 184, height: 120 },
  end: { width: 180, height: 56 },
};

/** Small screens: use the full width and keep clear of the controls above and the actions below. */
export const COMPACT_FIT_VIEW = { padding: { x: '16px', top: '68px', bottom: '72px' }, maxZoom: 1 };

export const EDGE_STYLES = [
  { value: 'smoothstep', label: 'Smooth step' },
  { value: 'straight', label: 'Straight' },
];

/** Output handles per node type. Start has no input, End has no output. */
export const HANDLES = {
  start: { inputs: [], outputs: ['output'] },
  step: { inputs: ['input'], outputs: ['output'] },
  decision: { inputs: ['input'], outputs: ['yes', 'no'] },
  end: { inputs: ['input'], outputs: [] },
};

export const DATA_TRANSFER_TYPE = 'application/x-flowsketch-node';
