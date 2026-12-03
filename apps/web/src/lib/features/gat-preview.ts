type GatPreviewEnvironment = {
  ASEAN_ACADEMY_ENV?: string;
  ASEAN_ACADEMY_GAT_TEST_PREVIEW_ENABLED?: string;
  NODE_ENV?: string;
};

/**
 * GAT runs only on the synthetic test routes until there is an approved
 * blueprint, reviewed questions and a production release (checklist step 3).
 * The test environment, the test-preview setting and test sign-in must all be
 * on, the same gate as /gat-test, so no real learner can reach it. The API
 * applies its own gate as well.
 */
export function gatPreviewEnabled(
  testSignInEnabled: boolean,
  environment: GatPreviewEnvironment = process.env,
): boolean {
  return (
    testSignInEnabled &&
    environment.ASEAN_ACADEMY_ENV === "test" &&
    environment.ASEAN_ACADEMY_GAT_TEST_PREVIEW_ENABLED === "true"
  );
}
