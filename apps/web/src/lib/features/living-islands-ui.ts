type LivingIslandsEnvironment = {
  ASEAN_ACADEMY_LIVING_ISLANDS_UI?: string;
  NODE_ENV?: string;
};

/** Makes it every learner's app: the old learner pages forward to it. */
const DEFAULT_VALUE = "default";
const TRUE_VALUES = new Set(["1", "true", "yes", "on", DEFAULT_VALUE]);

/** Old pages with a new page for the same thing. Other old pages stay as they are. */
const NEW_PAGES: [RegExp, string][] = [
  [/^\/(?:learn|progress|english|courses\/[^/]+)$/, "/islands"],
  [/^\/diagnostics$/, "/islands/readiness"],
  [/^\/diagnostics\/([^/]+)(?:\/result)?$/, "/islands/readiness/$1"],
  [/^\/(lessons|practice|checkpoints)\/([^/]+)$/, "/islands/$1/$2"],
  [
    /^\/english\/diagnostics\/([^/]+)(?:\/result)?$/,
    "/islands/english/readiness/$1",
  ],
  [
    /^\/english\/(lessons|practice|essays)\/([^/]+)$/,
    "/islands/english/$1/$2",
  ],
];

/**
 * Enables the Living Islands learner UI while it is being ported.
 * Off unless a deployment opts in, in every environment: until the screens
 * read real data, switching it on by default would replace working learner
 * pages with sample data. Switching it off returns to the current screens
 * without a code rollback.
 *
 * "true" adds the new screens beside the old ones. "default" also sends
 * learners there from the old addresses.
 */
export function livingIslandsUiEnabled(
  environment: LivingIslandsEnvironment = process.env,
): boolean {
  const configured =
    environment.ASEAN_ACADEMY_LIVING_ISLANDS_UI?.trim().toLowerCase();
  return configured !== undefined && TRUE_VALUES.has(configured);
}

/** Where an old learner address goes now, or null to leave it alone. */
export function newLearnerPath(
  pathname: string,
  environment: LivingIslandsEnvironment = process.env,
): string | null {
  const configured =
    environment.ASEAN_ACADEMY_LIVING_ISLANDS_UI?.trim().toLowerCase();
  if (configured !== DEFAULT_VALUE) return null;
  const page = NEW_PAGES.find(([old]) => old.test(pathname));
  return page ? pathname.replace(page[0], page[1]) : null;
}
