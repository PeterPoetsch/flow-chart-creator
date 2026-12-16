import { toPng, toSvg } from 'html-to-image';
import { safeFilename } from './filename.js';

export const EXPORT_PADDING = 48;
const PNG_PIXEL_RATIO = 2;
/** Stay under the canvas size limits of Safari (~16.7 megapixels) and Chrome. */
const MAX_CANVAS_PIXELS = 16_000_000;
const MAX_CANVAS_SIDE = 16_000;

/** Classes of editor chrome that must never appear in an export. */
const EXCLUDED_CLASSES = [
  'react-flow__handle',
  'react-flow__minimap',
  'react-flow__controls',
  'react-flow__panel',
  'react-flow__attribution',
  'react-flow__selection',
  'react-flow__nodesselection',
];

/** Size and transform that place the whole diagram (at 100% zoom) inside the image. */
export function computeExportFrame(bounds, padding = EXPORT_PADDING) {
  const width = Math.max(1, Math.ceil(bounds.width + padding * 2));
  const height = Math.max(1, Math.ceil(bounds.height + padding * 2));
  const x = padding - bounds.x;
  const y = padding - bounds.y;
  return { width, height, transform: `translate(${x}px, ${y}px) scale(1)` };
}

/** Largest pixel ratio (≤ desired) that keeps the PNG canvas within browser limits. */
export function safePixelRatio(width, height, desired = PNG_PIXEL_RATIO) {
  let ratio = desired;
  ratio = Math.min(ratio, MAX_CANVAS_SIDE / width, MAX_CANVAS_SIDE / height);
  ratio = Math.min(ratio, Math.sqrt(MAX_CANVAS_PIXELS / (width * height)));
  return Math.max(0.1, ratio);
}

/** SVG presentation properties that html-to-image does not copy for SVG child elements. */
const SVG_STYLE_PROPS = [
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-dasharray',
  'stroke-linecap',
  'stroke-linejoin',
  'opacity',
];
const SVG_SHAPES = 'path, polygon, polyline, rect, circle, ellipse, line, text';

/**
 * Copies the computed (CSS-driven, variable-resolved) presentation styles of SVG shapes
 * into inline styles so the exported image matches the screen. Returns a restore function.
 */
export function inlineSvgStyles(root) {
  const restores = [];
  for (const el of root.querySelectorAll(SVG_SHAPES)) {
    const computed = getComputedStyle(el);
    const original = el.getAttribute('style');
    for (const prop of SVG_STYLE_PROPS) {
      el.style.setProperty(prop, computed.getPropertyValue(prop));
    }
    restores.push(() => (original === null ? el.removeAttribute('style') : el.setAttribute('style', original)));
  }
  return () => restores.forEach((restore) => restore());
}

function exportFilter(node) {
  if (!(node instanceof Element)) return true;
  return !EXCLUDED_CLASSES.some((c) => node.classList?.contains(c));
}

/**
 * Renders the React Flow viewport element to SVG or PNG on a white background and
 * triggers a download. `bounds` is the bounding box of all nodes in flow coordinates.
 */
export async function exportDiagram({ format, viewportElement, bounds, name }) {
  const frame = computeExportFrame(bounds);
  const options = {
    backgroundColor: '#ffffff',
    width: frame.width,
    height: frame.height,
    skipFonts: true,
    filter: exportFilter,
    style: {
      width: `${frame.width}px`,
      height: `${frame.height}px`,
      transform: frame.transform,
      transformOrigin: '0 0',
    },
  };

  const restoreStyles = inlineSvgStyles(viewportElement);
  let dataUrl;
  try {
    if (format === 'png') {
      const pngOptions = { ...options, pixelRatio: safePixelRatio(frame.width, frame.height) };
      // Safari sometimes paints the foreignObject before its content is decoded, producing a
      // blank first image; rendering twice is the documented html-to-image workaround.
      if (isWebKit()) await toPng(viewportElement, pngOptions);
      dataUrl = await toPng(viewportElement, pngOptions);
    } else {
      dataUrl = await toSvg(viewportElement, options);
    }
  } finally {
    restoreStyles();
  }
  download(dataUrl, safeFilename(name, format));
}

function isWebKit() {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  return /AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg/.test(ua);
}

function download(dataUrl, filename) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
