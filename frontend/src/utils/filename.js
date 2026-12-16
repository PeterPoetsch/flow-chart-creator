/** Letters that Unicode normalization does not decompose into ASCII. */
const TRANSLITERATE = { ß: 'ss', ẞ: 'SS', æ: 'ae', Æ: 'AE', œ: 'oe', Œ: 'OE', ø: 'o', Ø: 'O', ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', þ: 'th' };

/**
 * Turns a drawing name into a filename that is safe on Windows, macOS and Linux.
 */
export function safeFilename(name, extension) {
  const base = String(name ?? '')
    .replace(/[ßẞæÆœŒøØłŁđĐþ]/g, (c) => TRANSLITERATE[c])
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
