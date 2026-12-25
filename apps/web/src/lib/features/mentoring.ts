type MentoringEnvironment = { ASEAN_ACADEMY_MENTORING_ENABLED?: string; NODE_ENV?: string };

const TRUE_VALUES = new Set(["1", "true", "yes", "on"]);

/**
 * Human mentoring (alumni mentors, packs, reports, live hour) stays off until the team turns it on with
 * ASEAN_ACADEMY_MENTORING_ENABLED, the same switch the learning API reads. Off means /mentor, the admin page and
 * the family and child cards are hidden.
 */
export function mentoringEnabled(environment: MentoringEnvironment = process.env): boolean {
  const configured = environment.ASEAN_ACADEMY_MENTORING_ENABLED?.trim().toLowerCase();
  return Boolean(configured && TRUE_VALUES.has(configured));
}
