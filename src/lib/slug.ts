export function reviewSlug(raw: string): string {
  let value = raw;
  try {
    value = decodeURIComponent(raw);
  } catch {}
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
