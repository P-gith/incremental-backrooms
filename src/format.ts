const SUFIJOS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

export function fmt(n: number, decimales = 0): string {
  if (!isFinite(n)) return '∞';
  if (Math.abs(n) < 1000) return n.toFixed(decimales);
  const exp = Math.min(Math.floor(Math.log10(Math.abs(n)) / 3), SUFIJOS.length - 1);
  return (n / 1000 ** exp).toFixed(2) + SUFIJOS[exp];
}

export function fmtTiempo(seg: number): string {
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  if (h > 0) return `${h} h ${m} min`;
  if (m > 0) return `${m} min`;
  return `${Math.floor(seg)} s`;
}
