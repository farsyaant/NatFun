import { describe, expect, it, vi } from "vitest";
import { resolveRole, resolveParentOf } from "@/lib/appState";

function deps(links: Record<string, unknown | null>, storages: Record<string, string> = {}) {
  return {
    listUrls: async (c: string) => Object.keys(links).filter((u) => u.startsWith(c)),
    readDoc: async (u: string): Promise<Record<string, unknown> | null> =>
      u in links ? (links[u] as Record<string, unknown>) : null,
    findStorage: async (webId: string): Promise<string | null> =>
      storages[webId] ?? `${new URL(webId.split("#")[0]).origin}/`,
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

describe("resolveParentOf (LANGKAH 5 — verifikasi dua sisi otoritatif)", () => {
  const child = "https://charlie.example/profile/card#me";
  const parent = "https://parent.example/profile/card#me";
  const childStorage = "https://charlie.example/";

  const requestDoc = (linkId: string, parentWebId: string, created: string) => ({
    "natfun:linkId": linkId,
    "natfun:childWebId": child,
    "natfun:parentWebId": parentWebId,
    "dcterms:created": created,
  });
  const decisionDoc = (
    linkId: string,
    status: string,
    overrides: Record<string, unknown> = {},
  ) => ({
    "natfun:linkId": linkId,
    "natfun:childWebId": child,
    "natfun:parentWebId": parent,
    "natfun:status": status,
    ...overrides,
  });
  const approvedParentDoc = (who = parent) => ({
    "natfun:parentWebId": who,
    "natfun:status": "approved",
  });

  it("1) keputusan accepted di pod parent + parent masih berperan Parent → WebID parent", async () => {
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", parent, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "accepted"),
      "https://official.example/natfun/parents/p1.jsonld": approvedParentDoc(),
    });
    expect(await resolveParentOf(child, officialRoot, childStorage, d)).toBe(parent);
  });

  it("2) keputusan declined → null", async () => {
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", parent, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "declined"),
      "https://official.example/natfun/parents/p1.jsonld": approvedParentDoc(),
    });
    expect(await resolveParentOf(child, officialRoot, childStorage, d)).toBeNull();
  });

  it("3) belum ada dokumen keputusan di pod parent → null", async () => {
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", parent, "2026-01-01T00:00:00.000Z"),
      "https://official.example/natfun/parents/p1.jsonld": approvedParentDoc(),
    });
    expect(await resolveParentOf(child, officialRoot, childStorage, d)).toBeNull();
  });

  it("4) accepted TAPI parent tidak lagi berperan Parent (dokumen parents/ hilang) → null", async () => {
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", parent, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "accepted"),
      // tidak ada dokumen parents/ approved untuk `parent` (mis. sudah revoked/dihapus admin)
    });
    expect(await resolveParentOf(child, officialRoot, childStorage, d)).toBeNull();
  });

  it("4b) LANGKAH 6: admin mencabut status Parent (parents/ berstatus revoked, bukan hilang) → null", async () => {
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", parent, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "accepted"),
      "https://official.example/natfun/parents/p1.jsonld": {
        "natfun:parentWebId": parent,
        "natfun:status": "revoked",
      },
    });
    expect(await resolveParentOf(child, officialRoot, childStorage, d)).toBeNull();
  });

  it("4c) LANGKAH 6: parent MEMUTUS tautan sendiri (keputusan berstatus revoked, bukan accepted) → null", async () => {
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", parent, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "revoked"),
      "https://official.example/natfun/parents/p1.jsonld": approvedParentDoc(),
    });
    expect(await resolveParentOf(child, officialRoot, childStorage, d)).toBeNull();
  });

  it("4d) LANGKAH 6: setelah revoked, permintaan BARU (linkId baru) ke parent lain tetap bisa diterima", async () => {
    const parent2 = "https://parent2.example/profile/card#me";
    const d = deps({
      // tautan lama ke `parent`: sudah diputus
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", parent, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "revoked"),
      "https://official.example/natfun/parents/p1.jsonld": approvedParentDoc(parent),
      // permintaan baru ke parent2: diterima
      "https://charlie.example/natfun/family/requests/l2.jsonld": requestDoc("l2", parent2, "2026-02-01T00:00:00.000Z"),
      "https://parent2.example/natfun/family/acceptances/l2.jsonld": {
        "natfun:linkId": "l2",
        "natfun:childWebId": child,
        "natfun:parentWebId": parent2,
        "natfun:status": "accepted",
      },
      "https://official.example/natfun/parents/p2.jsonld": approvedParentDoc(parent2),
    });
    expect(await resolveParentOf(child, officialRoot, childStorage, d)).toBe(parent2);
  });

  it("5) childWebId pada keputusan TIDAK cocok (mis. keputusan untuk anak lain) → null", async () => {
    const other = "https://other-child.example/profile/card#me";
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", parent, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "accepted", {
        "natfun:childWebId": other,
      }),
      "https://official.example/natfun/parents/p1.jsonld": approvedParentDoc(),
    });
    expect(await resolveParentOf(child, officialRoot, childStorage, d)).toBeNull();
  });

  it("5b) parentWebId pada keputusan TIDAK cocok dengan permintaan → null", async () => {
    const impostor = "https://impostor.example/profile/card#me";
    const d = deps(
      {
        "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", parent, "2026-01-01T00:00:00.000Z"),
        // keputusan ADA di storage parent asli, tapi menyebut parentWebId berbeda
        "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "accepted", {
          "natfun:parentWebId": impostor,
        }),
        "https://official.example/natfun/parents/p1.jsonld": approvedParentDoc(),
      },
    );
    expect(await resolveParentOf(child, officialRoot, childStorage, d)).toBeNull();
  });

  it("5c) linkId pada keputusan TIDAK cocok → null", async () => {
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", parent, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l-lain", "accepted"),
      "https://official.example/natfun/parents/p1.jsonld": approvedParentDoc(),
    });
    expect(await resolveParentOf(child, officialRoot, childStorage, d)).toBeNull();
  });

  it("6) dua permintaan lolos → pilih yang dcterms:created tertua", async () => {
    const parent2 = "https://parent2.example/profile/card#me";
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", parent, "2026-02-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "accepted"),
      "https://official.example/natfun/parents/p1.jsonld": approvedParentDoc(parent),

      "https://charlie.example/natfun/family/requests/l2.jsonld": requestDoc("l2", parent2, "2026-01-01T00:00:00.000Z"),
      "https://parent2.example/natfun/family/acceptances/l2.jsonld": {
        "natfun:linkId": "l2",
        "natfun:childWebId": child,
        "natfun:parentWebId": parent2,
        "natfun:status": "accepted",
      },
      "https://official.example/natfun/parents/p2.jsonld": approvedParentDoc(parent2),
    });
    // l2 (parent2) dibuat 2026-01-01, lebih tua dari l1 (parent) 2026-02-01
    expect(await resolveParentOf(child, officialRoot, childStorage, d)).toBe(parent2);
  });

  it("7) error jaringan (listUrls melempar) → null (fail-closed)", async () => {
    const d = {
      listUrls: async (): Promise<string[]> => {
        throw new Error("jaringan putus");
      },
      readDoc: async (): Promise<Record<string, unknown> | null> => null,
      findStorage: async (): Promise<string | null> => null,
    };
    expect(await resolveParentOf(child, officialRoot, childStorage, d)).toBeNull();
  });

  it("tanpa permintaan sama sekali → null", async () => {
    expect(await resolveParentOf(child, officialRoot, childStorage, deps({}))).toBeNull();
  });
});