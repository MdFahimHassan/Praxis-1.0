/* "Reduce animations": the footer and account switch. The head script in Base.astro sets html[data-calm] before anything paints. */
export const CALM_KEY = 'praxis-calm';
const device = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** true when the device or the switch asks for less motion */
export const reduced = () => document.documentElement.hasAttribute('data-calm') || device();
export const deviceReduced = device;