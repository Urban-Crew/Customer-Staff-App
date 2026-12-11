/**
 * Formats a rupee amount for display with Indian digit grouping:
 * 1000 → "₹1,000", 150000 → "₹1,50,000", 34.2 → "₹34.20", 34.225 → "₹34.23".
 *
 * By default shows up to 2 decimal places: whole-rupee amounts have no
 * decimals, anything with paise shows exactly 2. Pass `decimals` to force a
 * fixed number of places. Grouping is done by hand (not Intl) so it looks the
 * same on every device/JS engine.
 */
export function formatPrice(amount: number, decimals?: number): string {
  // Round to paise first (with an epsilon so 1.005 → 1.01, not 1.00).
  const paise = Math.round((Math.abs(amount) + Number.EPSILON) * 100);
  const places = decimals ?? (paise % 100 === 0 ? 0 : 2);
  const [int, frac] = (paise / 100).toFixed(places).split('.');
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}` : last3;
  const sign = amount < 0 && paise !== 0 ? '-' : '';
  return `${sign}₹${grouped}${frac ? `.${frac}` : ''}`;
}
