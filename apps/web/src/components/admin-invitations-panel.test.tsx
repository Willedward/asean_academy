import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  AuditEventList,
  CreatedInvitation,
  InvitationList,
  OperationsSummary,
} from "@/lib/api/admin";

import { AdminInvitationsPanel } from "./admin-invitations-panel";

const invitation: InvitationList["invitations"][number] = {
  invitation_id: "33333333-3333-4333-8333-333333333333",
  email: "student@example.test",
  course_key: "g3-sec1-math",
  course_revision: 1,
  target_track: null,
  participant: "adult" as const,
  parent_agreed_on: null,
  parent_notice_version: null,
  courses: [{ course_key: "g3-sec1-math", course_revision: 1 }],
  status: "active",
  use_count: 0,
  max_uses: 1,
  expires_at: "2026-10-09T08:00:00Z",
  revoked_at: null,
  created_at: "2026-09-25T08:00:00Z",
  created_by: "11111111-1111-4111-8111-111111111111",
};

const summary: OperationsSummary = {
  total_students: 4,
  active_students: 3,
  enrolments_last_7_days: 2,
  invitations_active: 1,
  invitations_expired: 1,
  invitations_exhausted: 0,
  invitations_revoked: 1,
};

const audit: AuditEventList = {
  events: [
    {
      event_id: "44444444-4444-4444-8444-444444444444",
      event_type: "invitation_created",
      actor_user_id: "11111111-1111-4111-8111-111111111111",
      invitation_id: invitation.invitation_id,
      target_user_id: null,
      request_id: "request-create-1",
      metadata: { course_key: "g3-sec1-math" },
      created_at: "2026-09-25T08:00:00Z",
    },
  ],
};

const created: CreatedInvitation = {
  ...invitation,
  invitation_code: "raw-code-visible-once",
};

afterEach(cleanup);

describe("AdminInvitationsPanel", () => {
  it("loads beta operations and creates an invitation whose raw code is shown once", async () => {
    const api = {
      listInvitations: vi.fn(async () => ({ invitations: [invitation], total: 1 })),
      getOperationsSummary: vi.fn(async () => summary),
      listAuditEvents: vi.fn(async () => audit),
      createInvitation: vi.fn(async () => created),
      revokeInvitation: vi.fn(async () => ({ ...invitation, status: "revoked" as const })),
    };

    render(<AdminInvitationsPanel api={api} />);

    expect(await screen.findByText("student@example.test")).toBeInTheDocument();
    expect(screen.queryByText("Student onboarded")).not.toBeInTheDocument();
    expect(screen.getByText("Invitation created")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Student email"), {
      target: { value: " New.Student@Example.test " },
    });
    fireEvent.change(screen.getByLabelText("Student born in (year-month)"), {
      target: { value: "2012-05" },
    });
    fireEvent.change(screen.getByLabelText("Parent agreed on"), {
      target: { value: "2026-12-04" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: /replied themselves/ }));
    fireEvent.click(screen.getByRole("button", { name: "Create invitation" }));

    expect(await screen.findByText("raw-code-visible-once")).toBeInTheDocument();
    expect(api.createInvitation).toHaveBeenCalledWith({
      email: "New.Student@Example.test",
      target_track: "sec3-entry",
      expires_days: 14,
      max_uses: 1,
      participant: "student",
      free_beta: true,
      parent_agreement: { birth_month: "2012-05", agreed_on: "2026-12-04" },
    });
    expect(api.listInvitations).toHaveBeenCalledTimes(2);
  });

  it("keeps the invitations table scroller keyboard reachable and positioned", async () => {
    const api = {
      listInvitations: vi.fn(async () => ({ invitations: [invitation], total: 1 })),
      getOperationsSummary: vi.fn(async () => summary),
      listAuditEvents: vi.fn(async () => audit),
      createInvitation: vi.fn(async () => created),
      revokeInvitation: vi.fn(async () => ({ ...invitation, status: "revoked" as const })),
    };

    render(<AdminInvitationsPanel api={api} />);
    await screen.findByText("student@example.test");

    const scroller = screen.getByRole("region", { name: "Recent invitations table" });
    expect(scroller).toHaveAttribute("tabindex", "0");
    // The header's sr-only text is absolutely positioned; without a positioned
    // scroller it escapes the clip and widens the page at phone widths.
    expect(scroller).toHaveClass("relative");
    expect(scroller).toContainElement(screen.getByText("Actions"));
  });

  it("shows both courses of a Sec 3-entry invitation", async () => {
    const track = {
      ...invitation,
      target_track: "sec3-entry",
      courses: [
        { course_key: "g3-sec1-math", course_revision: 1 },
        { course_key: "g3-sec2-math", course_revision: 2 },
      ],
    };
    const api = {
      listInvitations: vi.fn(async () => ({ invitations: [track], total: 1 })),
      getOperationsSummary: vi.fn(async () => summary),
      listAuditEvents: vi.fn(async () => audit),
      createInvitation: vi.fn(async () => created),
      revokeInvitation: vi.fn(async () => ({ ...track, status: "revoked" as const })),
    };

    render(<AdminInvitationsPanel api={api} />);

    expect(
      await screen.findByText("Sec 3-entry: g3-sec1-math · r1 + g3-sec2-math · r2"),
    ).toBeInTheDocument();
  });

  it("issues an invitation for the selected course", async () => {
    const api = {
      listInvitations: vi.fn(async () => ({ invitations: [invitation], total: 1 })),
      getOperationsSummary: vi.fn(async () => summary),
      listAuditEvents: vi.fn(async () => audit),
      createInvitation: vi.fn(async () => created),
      revokeInvitation: vi.fn(async () => ({ ...invitation, status: "revoked" as const })),
    };

    render(<AdminInvitationsPanel api={api} />);

    expect(await screen.findByText("student@example.test")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Student email"), {
      target: { value: "new.student@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Who is joining?"), {
      target: { value: "adult" },
    });
    fireEvent.change(screen.getByLabelText("Course"), {
      target: { value: "g3-sec2-math" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create invitation" }));

    expect(await screen.findByText("raw-code-visible-once")).toBeInTheDocument();
    expect(api.createInvitation).toHaveBeenCalledWith(
      expect.objectContaining({ course_key: "g3-sec2-math" }),
    );
  });

  it("revokes an active invitation and reloads operations", async () => {
    const api = {
      listInvitations: vi.fn(async () => ({ invitations: [invitation], total: 1 })),
      getOperationsSummary: vi.fn(async () => summary),
      listAuditEvents: vi.fn(async () => audit),
      createInvitation: vi.fn(async () => created),
      revokeInvitation: vi.fn(async () => ({ ...invitation, status: "revoked" as const })),
    };

    render(<AdminInvitationsPanel api={api} />);
    fireEvent.click(await screen.findByRole("button", { name: "Revoke" }));
    // Revoking can't be undone, so it asks first.
    expect(api.revokeInvitation).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Yes, revoke/ }));

    await waitFor(() => {
      expect(api.revokeInvitation).toHaveBeenCalledWith(invitation.invitation_id);
      expect(api.listInvitations).toHaveBeenCalledTimes(2);
    });
  });

  it("keeps the invitation when staff step back from revoking", async () => {
    const api = {
      listInvitations: vi.fn(async () => ({ invitations: [invitation], total: 1 })),
      getOperationsSummary: vi.fn(async () => summary),
      listAuditEvents: vi.fn(async () => audit),
      createInvitation: vi.fn(async () => created),
      revokeInvitation: vi.fn(async () => ({ ...invitation, status: "revoked" as const })),
    };

    render(<AdminInvitationsPanel api={api} />);
    fireEvent.click(await screen.findByRole("button", { name: "Revoke" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep it" }));

    expect(await screen.findByRole("button", { name: "Revoke" })).toBeTruthy();
    expect(api.revokeInvitation).not.toHaveBeenCalled();
  });

  it("asks for a parent agreement for students, not for adults", async () => {
    const api = {
      listInvitations: vi.fn(async () => ({ invitations: [invitation], total: 1 })),
      getOperationsSummary: vi.fn(async () => summary),
      listAuditEvents: vi.fn(async () => audit),
      createInvitation: vi.fn(async () => created),
      revokeInvitation: vi.fn(async () => ({ ...invitation, status: "revoked" as const })),
    };
    render(<AdminInvitationsPanel api={api} />);
    await screen.findByText("student@example.test");
    expect(screen.getByLabelText("Parent agreed on")).toBeRequired();

    fireEvent.change(screen.getByLabelText("Who is joining?"), {
      target: { value: "adult" },
    });
    expect(screen.queryByLabelText("Parent agreed on")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Student email"), {
      target: { value: "adult@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create invitation" }));
    expect(await screen.findByText("raw-code-visible-once")).toBeInTheDocument();
    const [body] = api.createInvitation.mock.calls[0] as unknown as [object];
    expect(body).toMatchObject({ participant: "adult" });
    expect(body).not.toHaveProperty("parent_agreement");
  });
});
