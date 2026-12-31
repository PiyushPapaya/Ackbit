/** Make a string safe to embed inside a C block comment: no comment open or close, no newlines. */
export function sanitizeComment(s: string): string {
  return s.replace(/\*\//g, "* /").replace(/\/\*/g, "/ *").replace(/[\r\n]+/g, " ").trim();
}

/** Make a string safe as part of a C identifier (macro/function name): keep [A-Za-z0-9_]. */
export function sanitizeIdent(s: string): string {
  return s.replace(/[^A-Za-z0-9_]/g, "_");
}

/** Lower-case prefix for files and functions. C identifiers cannot start with a digit. */
export function deviceSlug(name: string): string {
  const slug = sanitizeIdent(name).toLowerCase();
  return /^[0-9]/.test(slug) ? `chip_${slug}` : slug;
}
