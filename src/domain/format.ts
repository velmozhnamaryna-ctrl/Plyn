/** Groups thousands with a narrow no-break space, Ukrainian style: 2 500. */
export function formatNumber(value: number): string {
  const [int, frac] = String(value).split('.');
  const grouped = (int ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F');
  return frac ? `${grouped},${frac}` : grouped;
}

/** Number as shown inside an input field (decimal comma, no grouping). */
export function toInputValue(value: number | undefined): string {
  return value === undefined ? '' : String(value).replace('.', ',');
}
