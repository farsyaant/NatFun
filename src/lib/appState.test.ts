import { describe, expect, it, vi } from "vitest";
import { resolveRole, resolveParentOf } from "@/lib/appState";

function deps(links: Record<string, unknown | null>) {
  return {
    listUrls: async (c: string) => Object.keys(links).filter((u) => u.startsWith(c)),
    readDoc: async (u: string): Promise<Record<string, unknown> | null> =>
      u in links ? (links[u] as Record<string, unknown>) : null,
  };
}
const officialRoot = "https://official.example/natfun/";

describe("resolveRole (FR-ROLE-01)", () => {
  const alice = "https://alice.example/profile/card#me";
  const pdoc = (status: string, who = alice) => ({
    "https://official.example/natfun/parents/p1.jsonld": {
      "natfun:parentWebId": who,
      "natfun:status": status,
    },
  });

  it("WebID admin tanpa fragment (env terpotong '#') tetap dikenali Admin", async () => {
    // Simulasi bug dotenv: VITE_NATFUN_ADMIN_WEBID terpotong pada '#me'
    vi.stubEnv("VITE_NATFUN_ADMIN_WEBID", "https://charlie-admin.example/profile/card");
    vi.resetModules();
    const { resolveRole: rr } = await import("@/lib/appState");
    const role = await rr("https://charlie-admin.example/profile/card#me", officialRoot, deps({}));
    expect(role).toBe("Admin");
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("tanpa dokumen parents/ → Child", async () => {
    const role = await resolveRole(alice, officialRoot, deps({}));
    expect(role).toBe("Child");
  });

  it("dokumen approved → Parent", async () => {
    expect(await resolveRole(alice, officialRoot, deps(pdoc("approved")))).toBe("Parent");
  });

  it.each(["pending", "rejected", "revoked"])("status %s → Child", async (s) => {
    expect(await resolveRole(alice, officialRoot, deps(pdoc(s)))).toBe("Child");
  });

  it("dokumen approved milik WebID lain → Child", async () => {
    const d = deps(pdoc("approved", "https://bob.example/profile/card#me"));
    expect(await resolveRole(alice, officialRoot, d)).toBe("Child");
  });

  it("listUrls melempar error → Child (fail-closed)", async () => {
    const d = {
      listUrls: async (): Promise<string[]> => {
        throw new Error("jaringan putus");
      },
      readDoc: async (): Promise<Record<string, unknown> | null> => null,
    };
    expect(await resolveRole(alice, officialRoot, d)).toBe("Child");
  });
});

describe("resolveParentOf", () => {
  const child = "https://charlie.example/profile/card#me";
  const parent = "https://parent.example/profile/card#me";
  const childStorage = "https://charlie.example/";

  it("link accepted di Official Pod → WebID parent", async () => {
    const d = deps({
      "https://official.example/natfun/child-links/l1.jsonld": {
        "natfun:childWebId": child,
        "natfun:parentWebId": parent,
        "natfun:status": "accepted",
        "natfun:linkId": "l1",
      },
    });
    expect(await resolveParentOf(child, officialRoot, childStorage, d)).toBe(parent);
  });

  it("link pending TAPI acceptance ada di Pod anak sendiri → WebID parent (fix D1)", async () => {
    const d = deps({
      "https://official.example/natfun/child-links/l1.jsonld": {
        "natfun:childWebId": child,
        "natfun:parentWebId": parent,
        "natfun:status": "pending",
        "natfun:linkId": "l1",
      },
      "https://charlie.example/natfun/family/acceptances/l1.jsonld": {
        "natfun:linkId": "l1",
      },
    });
    expect(await resolveParentOf(child, officialRoot, childStorage, d)).toBe(parent);
  });

  it("link pending tanpa acceptance → null", async () => {
    const d = deps({
      "https://official.example/natfun/child-links/l1.jsonld": {
        "natfun:childWebId": child,
        "natfun:parentWebId": parent,
        "natfun:status": "pending",
        "natfun:linkId": "l1",
      },
    });
    expect(await resolveParentOf(child, officialRoot, childStorage, d)).toBeNull();
  });

  it("tanpa link sama sekali → null", async () => {
    expect(await resolveParentOf(child, officialRoot, childStorage, deps({}))).toBeNull();
  });
});