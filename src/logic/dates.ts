const pad = (n: number) => String(n).padStart(2, '0');

/** Calendar date in the device's local time zone, as YYYY-MM-DD. */
export function localDateStr(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseLocalDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

const utcDay = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
};

export const dayDiff = (a: string, b: string) => Math.round(utcDay(b) - utcDay(a));

export function addDays(s: string, n: number): string {
  const d = parseLocalDate(s);
  d.setDate(d.getDate() + n);
  return localDateStr(d);
}

/** Monday-based week key, so "one grace day per week" has a stable boundary. */
export function weekKey(s: string): string {
  const d = parseLocalDate(s);
  const dow = (d.getDay() + 6) % 7; // Mon=0
  d.setDate(d.getDate() - dow);
  return localDateStr(d);
}

export const tzOffsetMinutes = (d: Date = new Date()) => -d.getTimezoneOffset();

export const formatClock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
};
