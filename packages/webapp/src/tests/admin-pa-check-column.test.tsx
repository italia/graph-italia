import { describe, it, expect, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { renderWithI18n } from "./helpers/renderWithI18n";
import type { AdminUser } from "../lib/api";

vi.mock("../components/layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const user = (id: string, paVerified: AdminUser["paVerified"]): AdminUser => ({
  id,
  email: `${id}@test.it`,
  role: "USER",
  verified: true,
  pa: "c_a944#Comune di Bologna",
  paVerified,
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
  ownedProjects: [],
  projectMember: [],
  memberships: [],
});

const api = vi.hoisted(() => ({
  adminGetUsers: vi.fn(),
  adminGetDuplicateEmails: vi.fn(async () => []), // DuplicateEmailsPanel
}));
vi.mock("../lib/api.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/api")>()),
  ...api,
}));

const { default: GodModeOnPage } = await import("../pages/private/GodModeOn");

describe("admin users table: PA check column", () => {
  it("shows the Oscar check value (0, 1, 2) with its meaning, and — when never requested", async () => {
    api.adminGetUsers.mockResolvedValue([
      user("pending", 0),
      user("member", 1),
      user("notmember", 2),
      user("never", null),
    ]);
    renderWithI18n(
      <MemoryRouter>
        <GodModeOnPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("PA check")).toBeInTheDocument();
    const rowOf = (email: string) => screen.getByText(email).closest('[role="row"]') as HTMLElement;
    // Value and meaning sit in one badge (two spans): check the row's text.
    expect(rowOf("pending@test.it").textContent).toMatch(/0\s*·\s*Check pending/);
    expect(rowOf("member@test.it").textContent).toMatch(/1\s*·\s*Member/);
    expect(rowOf("notmember@test.it").textContent).toMatch(/2\s*·\s*Not a member/);
    expect(within(rowOf("never@test.it")).getByTitle("Never requested")).toBeInTheDocument();
  });
});
