export function forcedLevel(): number | null {
  if (!import.meta.env.DEV) return null;
  const raw = new URLSearchParams(window.location.search).get('level');
  const value = Number(raw);
  return Number.isInteger(value) && value >= 1 && value <= 4 ? value : null;
}
