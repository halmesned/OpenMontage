// 24-hour "HH:MM" to and from the 12-hour parts the time picker shows.
export function split(v: string) {
  const [h, m] = v.split(':').map(Number);
  return { h12: h % 12 === 0 ? 12 : h % 12, m, pm: h >= 12 };
}
export function join(h12: number, m: number, pm: boolean) {
  const h = (h12 % 12) + (pm ? 12 : 0);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
