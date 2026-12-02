type LivingIslandsEnvironment = {
  ASEAN_ACADEMY_LIVING_ISLANDS_UI?: string;
  NODE_ENV?: string;
};

const TRUE_VALUES = new Set(["1", "true", "yes", "on"]);

/**
 * Enables the Living Islands learner UI while it is being ported.
 * Off unless a deployment opts in, in every environment: until the screens
 * read real data, switching it on by default would replace working learner
 * pages with sample data. Switching it off returns to the current screens
 * without a code rollback.
 */
export function livingIslandsUiEnabled(
  environment: LivingIslandsEnvironment = process.env,
): boolean {
  const configured =
    environment.ASEAN_ACADEMY_LIVING_ISLANDS_UI?.trim().toLowerCase();
  return configured !== undefined && TRUE_VALUES.has(configured);
}
