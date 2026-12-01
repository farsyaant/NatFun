import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { UserPodPaths } from "@/lib/podInit";
import type { FamilyDeps, IncomingRequest } from "@/lib/family";

vi.mock("@/lib/auth", () => ({ fetch: vi.fn() }));
vi.mock("@/lib/profile", () => ({
  webIdExists: vi.fn(async () => true),
}));

import { fetch } from "@/lib/auth";
import { webIdExists } from "@/lib/profile";
import {
  getMyLinkState,
  requestParentLink,
  cancelMyPendingRequest,
  listIncomingRequests,
  decideLink,
  disconnectChild,
  listMyChildren,
} from "@/lib/family";

const fetchMock = fetch as unknown as Mock;
const webIdExistsMock = webIdExists as unknown as Mock;

function paths(host: string): UserPodPaths {
  const r = `https://${host}/natfun/`;
  return {
    root: r,
    observations: `${r}observations/`,
    photos: `${r}photos/`,
    interactions: `${r}interactions/`,
    activitiesLikes: `${r}activities/likes/`,
    activitiesComments: `${r}activities/comments/`,
    social: `${r}social/`,
    following: `${r}social/following.jsonld`,
    inbox: `${r}inbox/`,
    sent: `${r}messages/sent/`,
    familyAcceptances: `${r}family/acceptances/`,
    familyRequests: `${r}family/requests/`,
    ktp: `${r}ktp/`,
  };
}

function res(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

/** deps() ala resolveRole/resolveParentOf: toko dokumen in-memory + storage. */
function deps(links: Record<string, unknown | null>, storages: Record<string, string> = {}): FamilyDeps {
  return {
    listUrls: async (c: string) => Object.keys(links).filter((u) => u.startsWith(c)),
    readDoc: async (u: string): Promise<Record<string, unknown> | null> =>
      u in links ? (links[u] as Record<string, unknown>) : null,
    findStorage: async (webId: string): Promise<string | null> =>
      storages[webId] ?? `${new URL(webId.split("#")[0]).origin}/`,
  };
}

const CHILD = "https://charlie.example/profile/card#me";
const PARENT = "https://parent.example/profile/card#me";
const OFFICIAL_ROOT = "https://official.example/natfun/";
const CHILD_PATHS = paths("charlie.example");
const PARENT_PATHS = paths("parent.example");

const approvedParentDoc = (who = PARENT) => ({
  "natfun:parentWebId": who,
  "natfun:status": "approved",
});
const requestDoc = (linkId: string, parentWebId: string, created: string, childWebId = CHILD) => ({
  "natfun:linkId": linkId,
  "natfun:childWebId": childWebId,
  "natfun:parentWebId": parentWebId,
  "dcterms:created": created,
});
const decisionDoc = (
  linkId: string,
  status: string,
  overrides: Record<string, unknown> = {},
) => ({
  "natfun:linkId": linkId,
  "natfun:childWebId": CHILD,
  "natfun:parentWebId": PARENT,
  "natfun:status": status,
  ...overrides,
});

beforeEach(() => {
  fetchMock.mockReset();
  webIdExistsMock.mockReset().mockResolvedValue(true);
});

describe("getMyLinkState", () => {
  it("tidak ada permintaan → none", async () => {
    const d = deps({});
    expect(await getMyLinkState(CHILD, CHILD_PATHS, OFFICIAL_ROOT, d)).toEqual({ status: "none" });
  });

  it("permintaan tanpa keputusan → pending", async () => {
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", PARENT, "2026-01-01T00:00:00.000Z"),
    });
    const r = await getMyLinkState(CHILD, CHILD_PATHS, OFFICIAL_ROOT, d);
    expect(r.status).toBe("pending");
    expect(r.link?.linkId).toBe("l1");
  });

  it("keputusan accepted (terverifikasi di pod parent) → accepted", async () => {
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", PARENT, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "accepted"),
    });
    const r = await getMyLinkState(CHILD, CHILD_PATHS, OFFICIAL_ROOT, d);
    expect(r.status).toBe("accepted");
    expect(r.link?.parentWebId).toBe(PARENT);
  });

  it("permintaan terbaru declined (tanpa accepted lain) → declined", async () => {
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", PARENT, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "declined"),
    });
    const r = await getMyLinkState(CHILD, CHILD_PATHS, OFFICIAL_ROOT, d);
    expect(r.status).toBe("declined");
  });

  it("dua permintaan: satu declined (lama), satu pending (baru) → pending (terbaru menang)", async () => {
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", PARENT, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "declined"),
      "https://charlie.example/natfun/family/requests/l2.jsonld": requestDoc("l2", PARENT, "2026-02-01T00:00:00.000Z"),
    });
    const r = await getMyLinkState(CHILD, CHILD_PATHS, OFFICIAL_ROOT, d);
    expect(r.status).toBe("pending");
    expect(r.link?.linkId).toBe("l2");
  });

  it("ada accepted DI ANTARA beberapa permintaan lain → accepted menang (prioritas tertinggi)", async () => {
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", PARENT, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "accepted"),
      "https://charlie.example/natfun/family/requests/l2.jsonld": requestDoc("l2", PARENT, "2026-03-01T00:00:00.000Z"),
    });
    const r = await getMyLinkState(CHILD, CHILD_PATHS, OFFICIAL_ROOT, d);
    expect(r.status).toBe("accepted");
    expect(r.link?.linkId).toBe("l1");
  });

  it("keputusan ada tapi childWebId tidak cocok → tetap dianggap pending (tidak diverifikasi)", async () => {
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", PARENT, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "accepted", {
        "natfun:childWebId": "https://someone-else.example/profile/card#me",
      }),
    });
    const r = await getMyLinkState(CHILD, CHILD_PATHS, OFFICIAL_ROOT, d);
    expect(r.status).toBe("pending");
  });

  it("LANGKAH 6: keputusan revoked (parent memutus tautan) → status revoked, BUKAN declined, dengan parentWebId lama", async () => {
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", PARENT, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "revoked"),
    });
    const r = await getMyLinkState(CHILD, CHILD_PATHS, OFFICIAL_ROOT, d);
    expect(r.status).toBe("revoked");
    expect(r.status).not.toBe("declined");
    expect(r.link?.parentWebId).toBe(PARENT);
  });

  it("LANGKAH 6: setelah revoked, permintaan BARU (linkId baru) tetap bisa jadi pending", async () => {
    const d = deps({
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", PARENT, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "revoked"),
      "https://charlie.example/natfun/family/requests/l2.jsonld": requestDoc("l2", PARENT, "2026-02-01T00:00:00.000Z"),
    });
    const r = await getMyLinkState(CHILD, CHILD_PATHS, OFFICIAL_ROOT, d);
    expect(r.status).toBe("pending");
    expect(r.link?.linkId).toBe("l2");
  });
});

describe("requestParentLink", () => {
  const parentsOnly = { "https://official.example/natfun/parents/p1.jsonld": approvedParentDoc() };

  it("sukses: urutan PUT catatan anak lalu POST indeks child-links/, linkId konsisten", async () => {
    fetchMock
      .mockResolvedValueOnce(res(201)) // PUT family/requests/<linkId>.jsonld
      .mockResolvedValueOnce(res(201, { Location: `${OFFICIAL_ROOT}child-links/x.jsonld` })); // POST

    await requestParentLink(CHILD, CHILD_PATHS, OFFICIAL_ROOT, PARENT, deps(parentsOnly));

    const calls = fetchMock.mock.calls;
    expect(calls.map(([, init]) => init?.method)).toEqual(["PUT", "POST"]);
    expect(String(calls[0][0])).toContain(CHILD_PATHS.familyRequests);
    expect(calls[1][0]).toBe(`${OFFICIAL_ROOT}child-links/`);

    const putBody = JSON.parse(String(calls[0][1]?.body));
    const postBody = JSON.parse(String(calls[1][1]?.body));
    expect(putBody["natfun:linkId"]).toBe(postBody["natfun:linkId"]);
    expect(putBody["natfun:childWebId"]).toBe(CHILD);
    expect(putBody["natfun:parentWebId"]).toBe(PARENT);
  });

  it("POST ke child-links/ gagal → catatan anak dibersihkan, error jelas", async () => {
    fetchMock
      .mockResolvedValueOnce(res(201)) // PUT sukses
      .mockResolvedValueOnce(res(500)) // POST gagal
      .mockResolvedValueOnce(res(204)); // DELETE catatan anak

    await expect(
      requestParentLink(CHILD, CHILD_PATHS, OFFICIAL_ROOT, PARENT, deps(parentsOnly)),
    ).rejects.toThrow(/Official Pod/i);

    const calls = fetchMock.mock.calls;
    expect(calls.map(([, init]) => init?.method)).toEqual(["PUT", "POST", "DELETE"]);
    expect(String(calls[2][0])).toContain(CHILD_PATHS.familyRequests);
  });

  it("target BUKAN Parent → ditolak, tidak menyentuh Pod", async () => {
    await expect(
      requestParentLink(CHILD, CHILD_PATHS, OFFICIAL_ROOT, PARENT, deps({})), // tanpa dokumen parents/ approved
    ).rejects.toThrow(/belum berperan Parent/i);
    expect(fetchMock.mock.calls.length).toBe(0);
  });

  it("menautkan ke diri sendiri → ditolak, tidak menyentuh Pod", async () => {
    await expect(
      requestParentLink(CHILD, CHILD_PATHS, OFFICIAL_ROOT, CHILD, deps(parentsOnly)),
    ).rejects.toThrow(/diri sendiri/i);
    expect(fetchMock.mock.calls.length).toBe(0);
    expect(webIdExistsMock).not.toHaveBeenCalled();
  });

  it("ditolak saat status pending", async () => {
    const d = deps({
      ...parentsOnly,
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", PARENT, "2026-01-01T00:00:00.000Z"),
    });
    await expect(requestParentLink(CHILD, CHILD_PATHS, OFFICIAL_ROOT, PARENT, d)).rejects.toThrow(
      /menunggu/i,
    );
    expect(fetchMock.mock.calls.length).toBe(0);
  });

  it("ditolak saat status accepted", async () => {
    const d = deps({
      ...parentsOnly,
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", PARENT, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "accepted"),
    });
    await expect(requestParentLink(CHILD, CHILD_PATHS, OFFICIAL_ROOT, PARENT, d)).rejects.toThrow(
      /sudah tertaut/i,
    );
    expect(fetchMock.mock.calls.length).toBe(0);
  });

  it("WebID target tidak valid (profil tak terjangkau) → ditolak", async () => {
    webIdExistsMock.mockResolvedValue(false);
    await expect(
      requestParentLink(CHILD, CHILD_PATHS, OFFICIAL_ROOT, PARENT, deps(parentsOnly)),
    ).rejects.toThrow(/tidak dapat diambil/i);
    expect(fetchMock.mock.calls.length).toBe(0);
  });
});

describe("cancelMyPendingRequest", () => {
  it("menghapus catatan permintaan di Pod sendiri", async () => {
    fetchMock.mockResolvedValueOnce(res(204));
    await cancelMyPendingRequest(CHILD_PATHS, "l1");
    expect(fetchMock.mock.calls[0][0]).toBe(`${CHILD_PATHS.familyRequests}l1.jsonld`);
    expect(fetchMock.mock.calls[0][1]?.method).toBe("DELETE");
  });
});

describe("listIncomingRequests", () => {
  it("indeks PALSU (tidak ada catatan di pod child) dibuang, tidak melempar", async () => {
    const d = deps({
      "https://official.example/natfun/child-links/fake.jsonld": {
        "natfun:linkId": "fake",
        "natfun:childWebId": CHILD,
        "natfun:parentWebId": PARENT,
      },
      // TIDAK ADA https://charlie.example/natfun/family/requests/fake.jsonld
    });
    const out = await listIncomingRequests(PARENT, PARENT_PATHS, OFFICIAL_ROOT, d);
    expect(out).toEqual([]);
  });

  it("indeks terverifikasi (ada catatan cocok di pod child) → tampil", async () => {
    const d = deps({
      "https://official.example/natfun/child-links/l1.jsonld": {
        "natfun:linkId": "l1",
        "natfun:childWebId": CHILD,
        "natfun:parentWebId": PARENT,
        "dcterms:created": "2026-01-01T00:00:00.000Z",
      },
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", PARENT, "2026-01-01T00:00:00.000Z"),
    });
    const out = await listIncomingRequests(PARENT, PARENT_PATHS, OFFICIAL_ROOT, d);
    expect(out).toEqual([{ linkId: "l1", childWebId: CHILD, parentWebId: PARENT, created: "2026-01-01T00:00:00.000Z" }]);
  });

  it("yang sudah punya keputusan di pod SAYA → dikecualikan", async () => {
    const d = deps({
      "https://official.example/natfun/child-links/l1.jsonld": {
        "natfun:linkId": "l1",
        "natfun:childWebId": CHILD,
        "natfun:parentWebId": PARENT,
      },
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", PARENT, "2026-01-01T00:00:00.000Z"),
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "accepted"),
    });
    const out = await listIncomingRequests(PARENT, PARENT_PATHS, OFFICIAL_ROOT, d);
    expect(out).toEqual([]);
  });

  it("indeks dengan parentWebId berbeda (bukan untuk saya) → dikecualikan", async () => {
    const d = deps({
      "https://official.example/natfun/child-links/l1.jsonld": {
        "natfun:linkId": "l1",
        "natfun:childWebId": CHILD,
        "natfun:parentWebId": "https://bukan-saya.example/profile/card#me",
      },
    });
    const out = await listIncomingRequests(PARENT, PARENT_PATHS, OFFICIAL_ROOT, d);
    expect(out).toEqual([]);
  });

  it("catatan di pod child ada tapi parentWebId di dalamnya tidak cocok → dibuang (anti pemalsuan indeks)", async () => {
    const d = deps({
      "https://official.example/natfun/child-links/l1.jsonld": {
        "natfun:linkId": "l1",
        "natfun:childWebId": CHILD,
        "natfun:parentWebId": PARENT,
      },
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc(
        "l1",
        "https://bukan-parent-asli.example/profile/card#me",
        "2026-01-01T00:00:00.000Z",
      ),
    });
    const out = await listIncomingRequests(PARENT, PARENT_PATHS, OFFICIAL_ROOT, d);
    expect(out).toEqual([]);
  });
});

describe("decideLink", () => {
  const REQUEST: IncomingRequest = {
    linkId: "l1",
    childWebId: CHILD,
    parentWebId: PARENT,
    created: "2026-01-01T00:00:00.000Z",
  };

  it("menulis dokumen keputusan di Pod parent sendiri", async () => {
    fetchMock.mockResolvedValueOnce(res(201));
    await decideLink(PARENT, PARENT_PATHS, REQUEST, "accepted");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${PARENT_PATHS.familyAcceptances}l1.jsonld`);
    expect(init?.method).toBe("PUT");
    const body = JSON.parse(String(init?.body));
    expect(body["natfun:status"]).toBe("accepted");
    expect(body["natfun:linkId"]).toBe("l1");
    expect(body["natfun:childWebId"]).toBe(CHILD);
    expect(body["natfun:parentWebId"]).toBe(PARENT);
  });
});

describe("disconnectChild (LANGKAH 6)", () => {
  const PARENT_ACTOR = { role: "Parent" as const, parentWebId: null };
  const CHILD_ACTOR = { role: "Child" as const, parentWebId: null };
  const DECISION_URL = "https://parent.example/natfun/family/acceptances/l1.jsonld";

  it("sukses: menulis ulang keputusan menjadi revoked, mempertahankan field lama", async () => {
    const d = deps({
      [DECISION_URL]: decisionDoc("l1", "accepted", { "natfun:decidedAt": "2026-01-01T00:00:00.000Z" }),
    });
    fetchMock.mockResolvedValueOnce(res(201));

    await disconnectChild(PARENT_ACTOR, PARENT, PARENT_PATHS, "l1", d);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(DECISION_URL);
    expect(init?.method).toBe("PUT");
    const body = JSON.parse(String(init?.body));
    expect(body["natfun:status"]).toBe("revoked");
    expect(typeof body["natfun:revokedAt"]).toBe("string");
    // field lama tetap ada
    expect(body["natfun:linkId"]).toBe("l1");
    expect(body["natfun:childWebId"]).toBe(CHILD);
    expect(body["natfun:parentWebId"]).toBe(PARENT);
    expect(body["natfun:decidedAt"]).toBe("2026-01-01T00:00:00.000Z");
  });

  it("gagal bila dokumen keputusan tidak ada, tidak menulis apa pun", async () => {
    const d = deps({});
    await expect(disconnectChild(PARENT_ACTOR, PARENT, PARENT_PATHS, "l1", d)).rejects.toThrow(
      /tidak ditemukan/i,
    );
    expect(fetchMock.mock.calls.length).toBe(0);
  });

  it("gagal bila status bukan accepted (mis. declined), tidak menulis apa pun", async () => {
    const d = deps({ [DECISION_URL]: decisionDoc("l1", "declined") });
    await expect(disconnectChild(PARENT_ACTOR, PARENT, PARENT_PATHS, "l1", d)).rejects.toThrow(
      /berstatus diterima/i,
    );
    expect(fetchMock.mock.calls.length).toBe(0);
  });

  it("gagal bila sudah revoked sebelumnya (tidak boleh revoke dua kali), tidak menulis apa pun", async () => {
    const d = deps({ [DECISION_URL]: decisionDoc("l1", "revoked") });
    await expect(disconnectChild(PARENT_ACTOR, PARENT, PARENT_PATHS, "l1", d)).rejects.toThrow();
    expect(fetchMock.mock.calls.length).toBe(0);
  });

  it("ditolak untuk actor non-Parent (Child), tidak membaca/menulis apa pun", async () => {
    const d = deps({ [DECISION_URL]: decisionDoc("l1", "accepted") });
    await expect(disconnectChild(CHILD_ACTOR, PARENT, PARENT_PATHS, "l1", d)).rejects.toThrow();
    expect(fetchMock.mock.calls.length).toBe(0);
  });
});

describe("listMyChildren", () => {
  it("keputusan accepted + permintaan terverifikasi di pod child → tampil", async () => {
    const d = deps({
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "accepted"),
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", PARENT, "2026-01-01T00:00:00.000Z"),
    });
    const out = await listMyChildren(PARENT, PARENT_PATHS, d);
    expect(out).toEqual([{ childWebId: CHILD, linkId: "l1" }]);
  });

  it("keputusan accepted TAPI permintaan di pod child sudah tidak ada → tidak tampil", async () => {
    const d = deps({
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "accepted"),
    });
    const out = await listMyChildren(PARENT, PARENT_PATHS, d);
    expect(out).toEqual([]);
  });

  it("keputusan declined → tidak tampil sebagai anak", async () => {
    const d = deps({
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "declined"),
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", PARENT, "2026-01-01T00:00:00.000Z"),
    });
    const out = await listMyChildren(PARENT, PARENT_PATHS, d);
    expect(out).toEqual([]);
  });

  it("LANGKAH 6: keputusan revoked (tautan sudah diputus) → tidak tampil sebagai anak", async () => {
    const d = deps({
      "https://parent.example/natfun/family/acceptances/l1.jsonld": decisionDoc("l1", "revoked"),
      "https://charlie.example/natfun/family/requests/l1.jsonld": requestDoc("l1", PARENT, "2026-01-01T00:00:00.000Z"),
    });
    const out = await listMyChildren(PARENT, PARENT_PATHS, d);
    expect(out).toEqual([]);
  });
});
