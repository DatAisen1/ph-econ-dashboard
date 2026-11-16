// "YYYY-MM" shifted by whole months, staying a plain string so no
// Date/timezone drift sneaks in (same reason formatDateLabel avoids
// Date parsing).
export function shiftMonths(date: string, delta: number): string {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const total = year * 12 + (month - 1) + delta;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** Index one chronological series, after filtering its geography. */
export function indexByDate<T extends { date: string }>(rows: T[]): Map<string, T> {
  return new Map(rows.map((row) => [row.date, row]));
}
