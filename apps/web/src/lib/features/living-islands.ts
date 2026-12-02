type LivingIslandsEnvironment = {
  ASEAN_ACADEMY_LIVING_ISLANDS?: string;
  NODE_ENV?: string;
};

const TRUE_VALUES = new Set(["1", "true", "yes", "on"]);
const FALSE_VALUES = new Set(["0", "false", "no", "off"]);

/**
 * The Living Islands app at /islands. On by default during development so it can
 * be tried against a local API; production needs an explicit opt-in, the same
 * way as the beta learning screens.
 */
export function livingIslandsEnabled(
  environment: LivingIslandsEnvironment = process.env,
): boolean {
  const configured = environment.ASEAN_ACADEMY_LIVING_ISLANDS?.trim().toLowerCase();
  if (configured && TRUE_VALUES.has(configured)) return true;
  if (configured && FALSE_VALUES.has(configured)) return false;
  return environment.NODE_ENV !== "production";
}
