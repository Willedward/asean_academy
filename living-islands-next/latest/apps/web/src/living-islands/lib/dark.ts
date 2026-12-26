/* Dark mode for colours that are not in a class: inline styles and CSS variables set from TypeScript (22 Dec 2026).
 *
 *   style={{ background: dk("#fde4dc", "#5a342a") }}     the first colour in light mode, the second in dark mode
 *
 * Classes don't need this: look-dark.css covers every Tailwind class by itself. --dk is only set in dark mode (100% on the
 * page, 0% on surfaces that keep their own colours), so without it the light colour is drawn exactly. */
export const dk = (light: string, dark: string) => `color-mix(in srgb, ${dark} var(--dk, 0%), ${light})`;

/** Dark partners of the ink and accent colours that are passed around as text or icon colours. */
const ON_DARK: Record<string, string> = { "#0f3d40": "#eaf2f1", "#0a2a2c": "#eaf2f1", "#1b7f88": "#7fd0c6", "#17796f": "#7fd0c6", "#b5462d": "#f0a58f", "#94560f": "#f2b866", "#c87a1e": "#f2b866", "#e07a5f": "#f09a83" };
/** An accent used for text or an icon, readable on dark cards. */
export const dkText = (light: string) => dk(light, ON_DARK[light.toLowerCase()] ?? light);
/** The same colour used as a fill behind white text: only ink is lifted, so it stands off the dark cards. */
export const dkFill = (light: string) => (light.toLowerCase() === "#0f3d40" ? dk(light, "#1f5f64") : light);
