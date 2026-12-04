export function hackIdFragment(raw: string): string | null {
  const t = raw.trim().toUpperCase().replace(/\s+/g, "-");
  if (t.length >= 3 && /^HC(-\d{0,4}(-\d{0,6})?)?-?$/.test(t)) return t;
  if (/^\d{4}-\d{1,6}$/.test(t)) return `HC-${t}`;
  return null;
}

export function cleanTerm(raw: string): string {
  return raw.replace(/[%,()*\\_]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}
