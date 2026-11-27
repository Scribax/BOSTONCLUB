export const ARGENTINA_TIMEZONE = "America/Argentina/Buenos_Aires";

/**
 * Extracts year, month (1-12), and day (1-31) in Argentina timezone.
 */
export function getArgentinaDateParts(date: Date = new Date()): { year: number; month: number; day: number } {
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone: ARGENTINA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const [y, m, d] = formatted.split("-").map(Number);
  return { year: y, month: m, day: d };
}

/**
 * Calculates age comparing birth calendar date (stored in UTC) against today's Argentina date.
 */
export function calculateAge(birthDate: Date | string): number {
  const bd = new Date(birthDate);
  const today = getArgentinaDateParts();
  let age = today.year - bd.getUTCFullYear();
  const monthDiff = today.month - (bd.getUTCMonth() + 1);
  if (monthDiff < 0 || (monthDiff === 0 && today.day < bd.getUTCDate())) {
    age--;
  }
  return age;
}

/**
 * Formats a date as a short day key in es-AR using Argentina timezone (e.g., "jue, 26").
 */
export function getArgentinaChartKey(date: Date): string {
  return date.toLocaleDateString("es-AR", {
    timeZone: ARGENTINA_TIMEZONE,
    weekday: "short",
    day: "2-digit",
  });
}

/**
 * Returns a Date representing 00:00:00.000 in Argentina (UTC-3) `daysAgo` days before today.
 */
export function getArgentinaDaysAgoStart(daysAgo: number): Date {
  const { year, month, day } = getArgentinaDateParts();
  // Argentina is permanently UTC-3 (no DST); midnight ARG = 03:00 UTC.
  const utcMidnightArg = Date.UTC(year, month - 1, day - daysAgo, 3, 0, 0, 0);
  return new Date(utcMidnightArg);
}

/**
 * Returns start and end Date bounds for the current calendar year in Argentina.
 */
export function getArgentinaYearBounds(date: Date = new Date()): { start: Date; end: Date } {
  const { year } = getArgentinaDateParts(date);
  return {
    start: new Date(Date.UTC(year, 0, 1, 3, 0, 0, 0)),
    end: new Date(Date.UTC(year + 1, 0, 1, 3, 0, 0, 0)),
  };
}
