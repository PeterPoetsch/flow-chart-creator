/**
 * Turns a drawing name into a filename that is safe on Windows, macOS and Linux.
 */
export function safeFilename(name, extension) {
  const base = String(name ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // strip accents
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ') // characters forbidden on common filesystems
    .replace(/[^\w\s.-]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .toLowerCase()
    .slice(0, 80)
    .replace(/[-.]+$/g, '');
  const reserved = /^(con|prn|aux|nul|com\d|lpt\d)$/i;
  const safe = base && !reserved.test(base) ? base : 'drawing';
  return extension ? `${safe}.${extension.replace(/^\./, '')}` : safe;
}
