import { SvgXml } from 'react-native-svg';

// Rounded, soft-cornered outline icons drawn to match the custom Home and Cart
// tab icons (round caps/joins, generous corner radii).

const calendarSvg = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="5"/><path d="M8 3v3.5M16 3v3.5"/><path d="M4 10.2c2.6-.5 5.3-.7 8-.7s5.4.2 8 .7"/><circle cx="8.6" cy="14.6" r=".6" fill="${color}"/><circle cx="12" cy="14.6" r=".6" fill="${color}"/><circle cx="15.4" cy="14.6" r=".6" fill="${color}"/></svg>`;

const servicesSvg = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7.2" height="7.2" rx="2.6"/><rect x="13.3" y="3.5" width="7.2" height="7.2" rx="3.6"/><rect x="3.5" y="13.3" width="7.2" height="7.2" rx="2.6"/><rect x="13.3" y="13.3" width="7.2" height="7.2" rx="2.6"/></svg>`;

// Head floats above the body (clear gap); shoulders round off with a soft dip at the neckline.
const profileSvg = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7.2" r="3.7"/><path d="M5 20.2c-.6 0-1-.5-.9-1.1.6-2.8 2.4-4.6 4.4-4.6.9 0 1.6.5 2.3.5h2.4c.7 0 1.4-.5 2.3-.5 2 0 3.8 1.8 4.4 4.6.1.6-.3 1.1-.9 1.1Z"/></svg>`;

export function ProfileIcon({ color, size = 20 }: { color: string; size?: number }) {
  return <SvgXml xml={profileSvg(color)} width={size} height={size} />;
}

export function CalendarIcon({ color, size = 20 }: { color: string; size?: number }) {
  return <SvgXml xml={calendarSvg(color)} width={size} height={size} />;
}

export function ServicesIcon({ color, size = 20 }: { color: string; size?: number }) {
  return <SvgXml xml={servicesSvg(color)} width={size} height={size} />;
}
