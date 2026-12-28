import { fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { TRY_CLAIM_KEY, TRY_STORAGE_KEY } from "@/lib/api/try-lesson";
import { ForgetTryLessonOnSignOut } from "./forget-on-sign-out";

describe("signing out on a shared browser", () => {
  afterEach(() => window.localStorage.clear());

  it("clears the free lesson's token and claim code", () => {
    window.localStorage.setItem(TRY_STORAGE_KEY, "{\"token\":\"t\"}");
    window.localStorage.setItem(TRY_CLAIM_KEY, "NS-AAAA-BBBB");
    const { container } = render(
      <>
        <ForgetTryLessonOnSignOut />
        <form action="/auth/signout" method="post" onSubmit={(event) => event.preventDefault()}>
          <button type="submit">Sign out</button>
        </form>
      </>,
    );
    fireEvent.submit(container.querySelector("form")!);
    expect(window.localStorage.getItem(TRY_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(TRY_CLAIM_KEY)).toBeNull();
  });

  it("keeps them for any other form", () => {
    window.localStorage.setItem(TRY_CLAIM_KEY, "NS-AAAA-BBBB");
    const { container } = render(
      <>
        <ForgetTryLessonOnSignOut />
        <form action="/login" onSubmit={(event) => event.preventDefault()}>
          <button type="submit">Sign in</button>
        </form>
      </>,
    );
    fireEvent.submit(container.querySelector("form")!);
    expect(window.localStorage.getItem(TRY_CLAIM_KEY)).toBe("NS-AAAA-BBBB");
  });
});
