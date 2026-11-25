import { describe, expect, it } from "vitest";
import { can, assertCan, PermissionError, type Action, type Actor } from "@/lib/permissions";

const actors: Record<string, Actor> = {
  child: { role: "Child", parentWebId: null },
  linkedChild: { role: "Child", parentWebId: "https://p.example/profile/card#me" },
  parent: { role: "Parent", parentWebId: null },
  admin: { role: "Admin", parentWebId: null },
};
const order = ["child", "linkedChild", "parent", "admin"];

// urutan kolom: child, linkedChild, parent, admin
const matrix: Record<Action, boolean[]> = {
  view: [true, true, true, true],
  like: [false, true, true, false],
  comment: [false, true, true, false],
  follow: [false, true, true, false],
  chat: [false, true, true, false],
  upload: [false, false, true, true],
  requestParent: [true, true, false, false],
  requestLink: [true, false, false, false],
  manageChildren: [false, false, true, false],
  monitorChildren: [false, false, true, false],
  moderate: [false, false, false, true],
  family: [true, true, true, false],
  profile: [false, true, true, false],
};

describe("can()", () => {
  for (const [action, expected] of Object.entries(matrix)) {
    it.each(order.map((n, i) => [n, expected[i]] as const))(
      `${action}: %s → %s`,
      (name, ok) => {
        expect(can(actors[name], action as Action)).toBe(ok);
      },
    );
  }

  it("actor null/undefined → ditolak", () => {
    expect(can(null, "view")).toBe(false);
    expect(can(undefined, "like")).toBe(false);
  });
});

describe("assertCan()", () => {
  it("melempar PermissionError bila ditolak", () => {
    expect(() => assertCan(actors.child, "like")).toThrow(PermissionError);
  });
  it("tidak melempar bila diizinkan", () => {
    expect(() => assertCan(actors.linkedChild, "like")).not.toThrow();
  });
});