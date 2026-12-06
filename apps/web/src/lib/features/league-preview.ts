type LeaguePreviewEnvironment = {
  ASEAN_ACADEMY_ENGAGEMENT_TEST_PREVIEW_ENABLED?: string;
  NODE_ENV?: string;
};

/**
 * The league runs only on the synthetic engagement routes until the reward
 * rules are approved and production engagement ships (checklist step 6). Both
 * the test-preview setting and test sign-in must be on, the same gate as
 * /engagement-test, so no real learner can reach it. The API applies its own
 * gate as well.
 */
export function leaguePreviewEnabled(
  testSignInEnabled: boolean,
  environment: LeaguePreviewEnvironment = process.env,
): boolean {
  return (
    testSignInEnabled &&
    environment.ASEAN_ACADEMY_ENGAGEMENT_TEST_PREVIEW_ENABLED === "true"
  );
}

/** The real league for enrolled learners (the API has its own matching switch). */
export function leagueLiveEnabled(
  environment: Record<string, string | undefined> = process.env,
): boolean {
  return environment.ASEAN_ACADEMY_LEAGUE_ENABLED?.trim().toLowerCase() === "true";
}
