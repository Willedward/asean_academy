import { expect, type Page } from "@playwright/test";

/**
 * Waits until React has hydrated the onboarding form.
 *
 * The form is server-rendered, so Playwright can fill it before React takes
 * over. Hydration then resets the controlled inputs to their empty state, the
 * required name field blocks the submit, and the journey waits for a redirect
 * that never comes (CI run for ddf6645f: the name box was empty at timeout).
 * React tags each hydrated element with a `__reactProps$…` key; waiting for it
 * on the name field means a fill lands in React state, not in discarded DOM.
 */
export async function waitForOnboardingForm(page: Page) {
  const name = page.getByLabel("Name shown in the academy");
  await expect(name).toBeVisible();
  await expect
    .poll(
      () =>
        name.evaluate((element) =>
          Object.keys(element).some((key) => key.startsWith("__reactProps$")),
        ),
      { message: "the onboarding form hydrates", timeout: 30_000 },
    )
    .toBe(true);
}
