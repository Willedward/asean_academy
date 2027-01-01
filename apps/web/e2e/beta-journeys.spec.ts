import { spawnSync } from "node:child_process";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { waitForOnboardingForm } from "./support/onboarding";

const e2eSecret = "asean-academy-local-e2e-secret-2026-only";

const identities = {
  academic: {
    learner_id: "10000000-0000-4000-8000-000000000001",
    email: "academic.e2e@example.test",
  },
  content: {
    learner_id: "10000000-0000-4000-8000-000000000002",
    email: "content.e2e@example.test",
  },
  studentA: {
    learner_id: "20000000-0000-4000-8000-000000000001",
    email: "student.a.e2e@example.test",
  },
  studentB: {
    learner_id: "20000000-0000-4000-8000-000000000002",
    email: "student.b.e2e@example.test",
  },
} as const;

async function authenticate(
  page: Page,
  identity: (typeof identities)[keyof typeof identities],
) {
  const response = await page.request.post("/auth/e2e-session", {
    data: identity,
    headers: { "x-asean-e2e-secret": e2eSecret },
  });
  expect(response.status()).toBe(200);
}

async function onboard(
  page: Page,
  identity: (typeof identities)["studentA" | "studentB"],
  code: string,
) {
  await authenticate(page, identity);
  await page.goto("/onboarding");
  await expect(
    page.getByRole("heading", { name: "Activate student access" }),
  ).toBeVisible();
  await waitForOnboardingForm(page);
  await page
    .getByLabel("Name shown in the academy")
    .fill(identity === identities.studentA ? "Student A" : "Student B");
  await page.getByLabel("Beta invitation code").fill(code);
  await page.getByRole("button", { name: "Join the beta course" }).click();
  await continueFromReadiness(page);
}

async function continueFromReadiness(page: Page) {
  await page.waitForURL(/\/(?:diagnostics|home\/readiness)$/);
  if (new URL(page.url()).pathname === "/home/readiness") {
    await page.getByRole("button", { name: "Do it later" }).click();
    await page.waitForURL("**/home");
    await page.goto("/learn");
  } else {
    await page.getByRole("link", { name: "Continue to course" }).click();
  }
  await page.waitForURL("**/learn");
  await expect(
    page.getByRole("heading", { name: /^Welcome back, / }),
  ).toBeVisible();
  await expect(
    page.getByText("ASEAN Scholarship Mathematics — Level 1 course", {
      exact: false,
    }),
  ).toBeVisible();
}

async function expectNoPageOverflow(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth + 1,
      ),
    )
    .toBe(true);
}

async function attachScreenshot(page: Page, testInfo: TestInfo, name: string) {
  await testInfo.attach(name, {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
}

test.describe.serial("authenticated beta journeys", () => {
  test("English deep links preserve their destination through sign-in", async ({
    page,
  }) => {
    await page.goto("/english");
    await expect(page).toHaveURL(/\/login\?next=%2Fenglish$/);
  });

  test("student onboarding, lesson progress, practice feedback and session persistence", async ({
    page,
  }) => {
    await page.goto("/learn");
    await expect(page).toHaveURL(/\/login\?next=%2Flearn$/);

    await authenticate(page, identities.studentA);
    await page.goto("/onboarding");
    await waitForOnboardingForm(page);
    await page.getByLabel("Name shown in the academy").fill("Student A");
    await page
      .getByLabel("Beta invitation code")
      .fill("invalid-invitation-code-2026");
    await page.getByRole("button", { name: "Join the beta course" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "The beta invitation" }),
    ).toContainText("invalid or expired");

    await page
      .getByLabel("Beta invitation code")
      .fill("e2e-student-a-invitation-2026");
    await page.getByRole("button", { name: "Join the beta course" }).click();
    await continueFromReadiness(page);

    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/learn");
      const skip = page.getByRole("link", { name: "Skip to content" });
      await expect(page.locator("a[href]").first()).toHaveText("Skip to content");
      await skip.focus();
      await expect(skip).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.locator("main#main-content")).toBeFocused();
      await expectNoPageOverflow(page);
      const signOut = page.getByRole("banner").getByRole("button", { name: "Sign out" });
      if (width < 1024) await expect(signOut).toBeVisible();
      else await expect(signOut).toBeHidden();
    }

    await page
      .getByRole("link", { name: /Primes and prime factorisation/ })
      .click();
    await expect(
      page.getByRole("heading", { name: "Primes and prime factorisation" }),
    ).toBeVisible();
    const completionSaved = page.waitForResponse(
      (response) =>
        response.request().method() === "PUT" &&
        response.url().endsWith("/completion"),
    );
    await page
      .getByRole("button", { name: "Mark section complete" })
      .first()
      .click();
    expect((await completionSaved).status()).toBe(200);
    await expect(
      page.getByRole("button", { name: "Mark section incomplete" }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Mark section incomplete" }),
    ).toBeVisible();

    await page.getByRole("button", { name: /^Start (draft )?practice/ }).click();
    await page.waitForURL(/\/practice\/[0-9a-f-]+$/);
    await expect(
      page.getByRole("heading", { name: "Prime factorisation of 360" }),
    ).toBeVisible();
    // A readable wrong answer: an unreadable one is not counted as an attempt.
    await page
      .getByRole("textbox", { name: /Your answer/ })
      .fill("2^3 * 3^2");
    await page.getByRole("button", { name: "Check final answer" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Try again" }),
    ).toContainText("Try again");
    await expect(
      page.getByRole("status").filter({ hasText: "Try again" }).locator(".."),
    ).toBeFocused();
    await page.getByRole("button", { name: "Ask the hornbill" }).click();
    const tutor = page.getByRole("dialog", { name: "Hornbill" });
    await expect(tutor).toBeVisible();
    await tutor
      .getByLabel("Message the hornbill")
      .fill("Why did my first step go wrong?");
    await tutor.getByRole("button", { name: "Send" }).click();
    await expect(tutor).toContainText(
      "Let's inspect the step that changed the value. Which operation did you apply first?",
    );
    await tutor
      .getByRole("button", {
        name: "Close the hornbill and go back to the question",
      })
      .click();
    await expect(
      page.getByRole("button", { name: "Ask the hornbill" }),
    ).toBeFocused();
    await page.getByRole("button", { name: "Hint 1", exact: true }).click();
    await expect(page.getByRole("region", { name: "Hints" })).toContainText(
      "Hint 1",
    );
    await page.getByRole("button", { name: "Hint 2", exact: true }).click();
    await expect(page.getByRole("region", { name: "Hints" })).toContainText(
      "Hint 2",
    );
    await page.getByRole("button", { name: "Check final answer" }).click();
    await expect(
      page.getByRole("button", { name: "Give up and show solution" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Give up and show solution" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Worked solution" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Report a problem" }).click();
    await page
      .getByLabel("What happened?")
      .fill("The E2E learner needs an administrator to review this wording.");
    await page.getByRole("button", { name: "Send report" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Report received" }),
    ).toContainText("Report received");

    await page.goto("/progress");
    const lessonProgress = page.getByRole("region", {
      name: "Lesson progress",
    });
    await expect(
      lessonProgress.getByRole("heading", {
        name: "Primes and prime factorisation",
      }),
    ).toBeVisible();
    await expect(lessonProgress).toContainText("In progress");
    await expect(lessonProgress).toContainText("Solutions revealed");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("banner").getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL("**/login");
    await authenticate(page, identities.studentA);
    await page.goto("/progress");
    await expect(
      page.getByRole("region", { name: "Lesson progress" }),
    ).toContainText("Solutions revealed");
  });

  test("an English essay working draft autosaves and survives a reload", async ({
    page,
  }) => {
    await authenticate(page, identities.studentA);
    await page.goto("/english");
    await expect(
      page.getByRole("heading", {
        name: "Using school learning beyond the classroom",
      }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Write or resume" }).click();
    await page.waitForURL(/\/english\/essays\/[0-9a-f-]+$/);

    const essay =
      "A lesson in teamwork taught me to listen carefully before choosing a solution.";
    const remoteSave = page.waitForResponse(
      (response) =>
        response.request().method() === "PATCH" &&
        response.url().includes("/api/v1/english/essay-drafts/"),
    );
    await page.getByRole("textbox", { name: "Your essay" }).fill(essay);
    expect((await remoteSave).status()).toBe(200);
    await expect(page.locator("#essay-draft-status")).toContainText(
      "Saved remotely",
    );

    await page.reload();
    await expect(page.getByRole("textbox", { name: "Your essay" })).toHaveValue(
      essay,
    );
    await expect(page.getByText("13 words", { exact: true })).toBeVisible();

    const preSubmit = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().includes("/pre-submit"),
    );
    await page
      .getByRole("button", { name: "Review before submitting" })
      .click();
    expect((await preSubmit).status()).toBe(200);
    await expect(
      page.getByRole("region", { name: "Pre-submission checks" }),
    ).toContainText("Prompt revision 2 and instructional rubric revision 2");

    await page
      .getByRole("checkbox", {
        name: /I understand that this creates a permanent snapshot/,
      })
      .check();
    const permanentSubmission = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith("/api/v1/english/essay-submissions"),
    );
    await page.getByRole("button", { name: "Submit saved revision" }).click();
    expect((await permanentSubmission).status()).toBe(201);
    await expect(
      page.getByText("Submission revision 1 is saved permanently."),
    ).toBeVisible();
    await expect(
      page.getByText(/No AI feedback or official score was generated/),
    ).toBeVisible();

    const selfReview = page.getByRole("region", {
      name: "Essay self-review form",
    });
    await expect(selfReview.getByText("Submitted essay")).toBeVisible();
    await expect(selfReview).toContainText(essay);
    const developingDescriptors = await selfReview
      .locator('input[type="radio"][value="3"]')
      .all();
    expect(developingDescriptors).toHaveLength(4);
    for (const descriptor of developingDescriptors) await descriptor.check();
    const evidenceFields = await selfReview
      .getByLabel("Evidence from this essay")
      .all();
    const actionFields = await selfReview
      .getByLabel("One specific improvement action")
      .all();
    expect(evidenceFields).toHaveLength(4);
    expect(actionFields).toHaveLength(4);
    for (const [index, field] of evidenceFields.entries()) {
      await field.fill(`Evidence from criterion ${index + 1}.`);
    }
    for (const [index, field] of actionFields.entries()) {
      await field.fill(`Improve criterion ${index + 1} in my next response.`);
    }
    await selfReview
      .getByLabel("Overall reflection")
      .fill("Keep the clear focus and add a more specific supporting example.");
    await selfReview
      .getByRole("checkbox", {
        name: /not an official ASEAN Scholarship score or prediction/,
      })
      .check();
    const permanentSelfReview = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith("/self-review"),
    );
    await selfReview
      .getByRole("button", { name: "Complete self-review" })
      .click();
    expect((await permanentSelfReview).status()).toBe(201);
    await expect(
      page.getByText("Your self-review is saved permanently."),
    ).toBeVisible();
    await expect(
      page.getByText(
        /learner-authored and contains no AI feedback or official score/,
      ),
    ).toBeVisible();

    if (process.env.E2E_ESSAY_JOB_PREVIEW === "true") {
      const simulation = page.getByRole("region", {
        name: "Essay marking simulation",
      });
      const runWorker = (scenario: string) =>
        spawnSync(
          "uv",
          [
            "run",
            "--project",
            "../../services/learning_api",
            "--locked",
            "python",
            "../../services/learning_api/scripts/essay_fake_worker.py",
            "--scenario",
            scenario,
          ],
          {
            env: {
              ...process.env,
              ASEAN_ACADEMY_ENV: "test",
              TEST_DATABASE_URL: process.env.E2E_DATABASE_URL,
            },
            encoding: "utf8",
          },
        );
      await simulation
        .getByRole("button", { name: "Start simulation" })
        .click();
      await expect(simulation).toContainText("Waiting for the test worker.");
      await page.reload();
      await expect(simulation).toContainText("Waiting for the test worker.");
      // The CLI exits 1 when it records a simulated failure.
      const failed = runWorker("timeout");
      expect(failed.status).toBe(1);
      expect(JSON.parse(failed.stdout).failed).toBe(1);
      await simulation
        .getByRole("button", { name: "Refresh simulation status" })
        .click();
      await simulation
        .getByRole("button", { name: "Retry simulation" })
        .click();
      await expect(simulation).toContainText("Waiting for the test worker.");
      const succeeded = runWorker("success");
      expect(succeeded.status).toBe(0);
      expect(JSON.parse(succeeded.stdout).succeeded).toBe(1);
      await simulation
        .getByRole("button", { name: "Refresh simulation status" })
        .click();
      await expect(simulation).toContainText(
        "Simulation complete. No grade was issued.",
      );
    }

    const fixtureJob = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith("/marking-jobs"),
    );
    await page
      .getByRole("button", { name: "Generate fixture feedback" })
      .click();
    expect((await fixtureJob).status()).toBe(202);
    const fixtureFeedback = page.getByRole("region", {
      name: "Fixture essay feedback",
    });
    await expect(fixtureFeedback).toContainText("Structured revision feedback");
    await expect(fixtureFeedback).toContainText("This is not live AI marking.");
    await expect(fixtureFeedback).toContainText("Task fulfilment and focus");

    await page.reload();
    await expect(
      page.getByText("Your self-review is saved permanently."),
    ).toBeVisible();
    await expect(
      page.getByLabel("Essay submission").getByText(essay, { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Fixture essay feedback" }),
    ).toContainText("Fixture complete");
  });

  test("a second student cannot see the first student's progress", async ({
    page,
  }) => {
    await onboard(page, identities.studentB, "e2e-student-b-invitation-2026");
    await page.goto("/progress");
    const lessonProgress = page.getByRole("region", {
      name: "Lesson progress",
    });
    await expect(
      lessonProgress.getByRole("heading", {
        name: "Primes and prime factorisation",
      }),
    ).toBeVisible();
    await expect(lessonProgress).toContainText("Not started");
    await expect(lessonProgress).not.toContainText("Solutions revealed");
  });

  test("database roles protect administrator capabilities and content preview", async ({
    page,
  }) => {
    await authenticate(page, identities.content);
    await page.goto("/admin/content");
    await expect(
      page.getByRole("heading", { name: "Content review and publication" }),
    ).toBeVisible();
    await expect(
      page.locator('option[value="mathematics"]').first(),
    ).toHaveAttribute("disabled", "", { timeout: 15_000 });

    // Student records are for academic administrators only; a content administrator
    // is sent back to the admin overview.
    await page.goto("/admin/students/" + identities.studentA.learner_id);
    await expect(page).toHaveURL(/\/admin\/?$/);
    await expect(
      page.getByRole("heading", { name: "Student detail" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Delete learner account" }),
    ).toHaveCount(0);

    await page.goto("/admin/reports");
    await expect(
      page.getByRole("heading", { name: "Question reports" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "The E2E learner needs an administrator to review this wording.",
      ),
    ).toBeVisible();
    await page.getByRole("button", { name: "Start review" }).click();
    await page.getByLabel("Status").selectOption("in_review");
    await page.getByRole("button", { name: "Resolve" }).click();
    await page
      .getByLabel("Resolution shown to the learner")
      .fill("Reviewed against the source and forwarded to the content team.");
    await page.getByRole("button", { name: "Confirm resolution" }).click();
    await page.getByLabel("Status").selectOption("resolved");
    await expect(
      page.getByText(
        "Reviewed against the source and forwarded to the content team.",
      ),
    ).toBeVisible();

    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/admin$/);

    await authenticate(page, identities.academic);
    await page.goto("/admin/content");
    await expect(
      page.getByRole("heading", { name: "Content review and publication" }),
    ).toBeVisible();
    await page.getByLabel("Search").fill("Prime factorisation of 360");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(
      page.getByRole("heading", { name: "Prime factorisation of 360" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Open reviewer preview" }).click();
    await expect(page.getByText("Canonical answer")).toBeVisible();
    await expect(page.getByText("Authored hints")).toBeVisible();
    await expect(
      page.getByText("Worked solution", { exact: true }),
    ).toBeVisible();
    await page.goto("/admin/users");
    await expect(
      page.getByRole("heading", { name: "Users, roles and course revisions" }),
    ).toBeVisible();

    await page.goto("/admin/students/" + identities.studentA.learner_id);
    await expect(
      page.getByRole("heading", { name: "Delete learner account" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Preview account deletion" })
      .click();
    await expect(page.getByText("Permanent deletion preview")).toBeVisible();
  });

  test("administrator shell is responsive, keyboard operable and role aware", async ({
    page,
  }, testInfo) => {
    await authenticate(page, identities.academic);

    for (const viewport of [
      { name: "phone", width: 390, height: 844 },
      { name: "tablet", width: 768, height: 1024 },
      { name: "desktop", width: 1440, height: 1000 },
    ]) {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await page.goto("/admin");
      await expect(
        page.getByRole("heading", { name: "Learning overview" }),
      ).toBeVisible();
      await expectNoPageOverflow(page);

      const menu = page.getByRole("button", {
        name: "Open administrator navigation",
      });
      if (viewport.width < 1024) {
        await expect(menu).toBeVisible();
        await menu.focus();
        await page.keyboard.press("Enter");
        await expect(
          page.getByRole("link", { name: "Overview" }),
        ).toBeFocused();
        await expect(
          page.getByRole("link", { name: "Users & roles" }),
        ).toBeVisible();
        await expect(
          page.getByRole("link", { name: "System status" }),
        ).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(menu).toBeFocused();
      } else {
        await expect(menu).toBeHidden();
        await expect(
          page.getByRole("link", { name: "Users & roles" }),
        ).toBeVisible();
      }

      await attachScreenshot(page, testInfo, "admin-" + viewport.name);
    }

    await page.goto("/admin/tutor-evaluation");
    await expect(page.locator("#tutor-evaluation-case-title")).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.locator("main")).toHaveCount(1);

    await authenticate(page, identities.content);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/admin");
    const menu = page.getByRole("button", {
      name: "Open administrator navigation",
    });
    await menu.click();
    await expect(
      page.getByRole("link", { name: "Content review" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Users & roles" })).toHaveCount(
      0,
    );
    await expect(page.getByRole("link", { name: "System status" })).toHaveCount(
      0,
    );
    await expectNoPageOverflow(page);
    await attachScreenshot(page, testInfo, "content-admin-phone-navigation");
  });

  test("administrator pages are titled, skippable and reflow at phone width", async ({
    page,
  }) => {
    await authenticate(page, identities.academic);
    await page.setViewportSize({ width: 390, height: 844 });

    for (const [path, title] of [
      ["/admin", "Overview"],
      ["/admin/students", "Students"],
      ["/admin/questions", "Question analytics"],
      ["/admin/reports", "Reports inbox"],
      ["/admin/content", "Content review"],
      ["/admin/tutor-evaluation", "Tutor evaluation"],
      ["/admin/invitations", "Invitations"],
      ["/admin/audit", "Audit history"],
      ["/admin/users", "Users & roles"],
      ["/admin/essay-feedback", "Essay feedback gate"],
      ["/admin/operations", "System status"],
    ] as const) {
      await page.goto(path);
      await expect(page).toHaveTitle(`Admin · ${title} · NextScholar`);
      await expect(page.locator("main h1")).toBeVisible();
      await expectNoPageOverflow(page);
    }

    await page.goto("/admin/invitations");
    await expect(
      page.getByRole("heading", { name: "Recent invitations" }),
    ).toBeVisible();
    await expectNoPageOverflow(page);
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("main#main-content")).toBeFocused();
    await page
      .getByRole("region", { name: "Recent invitations table" })
      .focus();
    await expect(
      page.getByRole("region", { name: "Recent invitations table" }),
    ).toBeFocused();
  });
});
