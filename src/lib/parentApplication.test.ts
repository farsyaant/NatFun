import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { UserPodPaths } from "@/lib/podInit";

// jsdom tidak selalu menyediakan webcrypto penuh; stub HANYA untuk tes ini
// (kode aplikasi tetap memakai globalThis.crypto.subtle apa adanya).
if (!globalThis.crypto?.subtle) {
  const { webcrypto } = await import("node:crypto");
  Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
}

vi.mock("@/lib/auth", () => ({ fetch: vi.fn() }));
vi.mock("@/lib/image", () => ({
  stripExif: vi.fn(async () => new Blob(["clean"], { type: "image/jpeg" })),
  validatePhotoFile: vi.fn(),
}));

import { fetch } from "@/lib/auth";
import {
  parentDocId,
  getApplicationStatus,
  submitApplication,
  cleanupOwnApplication,
  decideRequest,
  type ParentRequestRecord,
} from "@/lib/parentApplication";

const fetchMock = fetch as unknown as Mock;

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

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const WEBID = "https://alice.example/profile/card#me";
const OFFICIAL_ROOT = "https://official.example/natfun/";
const P = paths("alice.example");

beforeEach(() => {
  fetchMock.mockReset();
});

describe("parentDocId — deterministik per WebID, fragment diabaikan", () => {
  it("WebID dengan fragment berbeda tapi base sama → docId sama", async () => {
    const a = await parentDocId("https://alice.example/profile/card#me");
    const b = await parentDocId("https://alice.example/profile/card#lain");
    const c = await parentDocId("https://alice.example/profile/card");
    expect(a).toBe(b);
    expect(a).toBe(c);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it("WebID berbeda → docId berbeda", async () => {
    const a = await parentDocId("https://alice.example/profile/card#me");
    const b = await parentDocId("https://bob.example/profile/card#me");
    expect(a).not.toBe(b);
  });
});

describe("getApplicationStatus", () => {
  it("tidak ada application lokal dan tidak ada dokumen status → none", async () => {
    fetchMock.mockResolvedValueOnce(res(404)); // GET application.jsonld
    const status = await getApplicationStatus(WEBID, OFFICIAL_ROOT, P);
    expect(status).toBe("none");
    expect(fetchMock.mock.calls.length).toBe(1);
  });

  it("ada application lokal, dokumen status belum ada → pending", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r1", "natfun:ktpUrl": `${P.ktp}x.jpg` }))
      .mockResolvedValueOnce(res(404)); // GET parents/<docId>.jsonld
    const status = await getApplicationStatus(WEBID, OFFICIAL_ROOT, P);
    expect(status).toBe("pending");
  });

  it("dokumen status ADA tapi requestId BEDA (pengajuan baru belum diputuskan) → pending", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r2", "natfun:ktpUrl": `${P.ktp}x.jpg` }))
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r1-lama", "natfun:status": "rejected" }));
    const status = await getApplicationStatus(WEBID, OFFICIAL_ROOT, P);
    expect(status).toBe("pending");
  });

  it("dokumen status requestId SAMA, status approved → approved", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r3", "natfun:ktpUrl": `${P.ktp}x.jpg` }))
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r3", "natfun:status": "approved" }));
    expect(await getApplicationStatus(WEBID, OFFICIAL_ROOT, P)).toBe("approved");
  });

  it("dokumen status requestId SAMA, status rejected → rejected", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r4", "natfun:ktpUrl": `${P.ktp}x.jpg` }))
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r4", "natfun:status": "rejected" }));
    expect(await getApplicationStatus(WEBID, OFFICIAL_ROOT, P)).toBe("rejected");
  });
});

describe("submitApplication", () => {
  const FILE = new File(["x"], "ktp.jpg", { type: "image/jpeg" });

  it("sukses: urutan PUT file KTP, PUT application.jsonld, POST parent-requests/", async () => {
    fetchMock
      .mockResolvedValueOnce(res(404)) // getApplicationStatus: GET application.jsonld → none
      .mockResolvedValueOnce(res(201)) // PUT ktp file
      .mockResolvedValueOnce(res(201)) // PUT application.jsonld
      .mockResolvedValueOnce(res(201, { Location: `${OFFICIAL_ROOT}parent-requests/x.jsonld` })); // POST

    await submitApplication(FILE, WEBID, P, OFFICIAL_ROOT);

    const calls = fetchMock.mock.calls;
    expect(calls.map(([, init]) => init?.method ?? "GET")).toEqual(["GET", "PUT", "PUT", "POST"]);
    expect(String(calls[1][0])).toContain(P.ktp);
    expect(calls[2][0]).toBe(`${P.ktp}application.jsonld`);
    expect(calls[3][0]).toBe(`${OFFICIAL_ROOT}parent-requests/`);
  });

  it("gagal di POST parent-requests/ → file KTP + application.jsonld dibersihkan, error jelas", async () => {
    fetchMock
      .mockResolvedValueOnce(res(404)) // status none
      .mockResolvedValueOnce(res(201)) // PUT ktp file
      .mockResolvedValueOnce(res(201)) // PUT application.jsonld
      .mockResolvedValueOnce(res(500)) // POST parent-requests/ gagal
      .mockResolvedValueOnce(res(204)) // DELETE ktp file
      .mockResolvedValueOnce(res(204)); // DELETE application.jsonld

    await expect(submitApplication(FILE, WEBID, P, OFFICIAL_ROOT)).rejects.toThrow(/Admin/i);

    const calls = fetchMock.mock.calls;
    expect(calls.map(([, init]) => init?.method ?? "GET")).toEqual([
      "GET",
      "PUT",
      "PUT",
      "POST",
      "DELETE",
      "DELETE",
    ]);
    expect(calls[4][0]).toContain(P.ktp);
    expect(calls[5][0]).toBe(`${P.ktp}application.jsonld`);
  });

  it("ditolak bila status saat ini pending (tidak menyentuh Pod sama sekali)", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r1", "natfun:ktpUrl": `${P.ktp}x.jpg` }))
      .mockResolvedValueOnce(res(404)); // tidak ada dokumen status → pending
    await expect(submitApplication(FILE, WEBID, P, OFFICIAL_ROOT)).rejects.toThrow(/menunggu/i);
    expect(fetchMock.mock.calls.length).toBe(2); // hanya 2 GET status check, tidak ada PUT/POST
  });

  it("ditolak bila status saat ini approved (tidak menyentuh Pod sama sekali)", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r1", "natfun:ktpUrl": `${P.ktp}x.jpg` }))
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r1", "natfun:status": "approved" }));
    await expect(submitApplication(FILE, WEBID, P, OFFICIAL_ROOT)).rejects.toThrow(/disetujui/i);
    expect(fetchMock.mock.calls.length).toBe(2);
  });
});

describe("cleanupOwnApplication", () => {
  it("requestId SAMA, status approved → KTP + application.jsonld dihapus", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r1", "natfun:ktpUrl": `${P.ktp}abc.jpg` }))
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r1", "natfun:status": "approved" }))
      .mockResolvedValueOnce(res(204)) // DELETE ktp
      .mockResolvedValueOnce(res(204)); // DELETE application.jsonld

    await cleanupOwnApplication(WEBID, P, OFFICIAL_ROOT);

    const calls = fetchMock.mock.calls;
    expect(calls.map(([, init]) => init?.method ?? "GET")).toEqual(["GET", "GET", "DELETE", "DELETE"]);
    expect(calls[2][0]).toBe(`${P.ktp}abc.jpg`);
    expect(calls[3][0]).toBe(`${P.ktp}application.jsonld`);
  });

  it("requestId SAMA, status rejected → KTP + application.jsonld dihapus", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r1", "natfun:ktpUrl": `${P.ktp}abc.jpg` }))
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r1", "natfun:status": "rejected" }))
      .mockResolvedValueOnce(res(204))
      .mockResolvedValueOnce(res(204));

    await cleanupOwnApplication(WEBID, P, OFFICIAL_ROOT);
    expect(fetchMock.mock.calls.map(([, init]) => init?.method ?? "GET")).toEqual([
      "GET",
      "GET",
      "DELETE",
      "DELETE",
    ]);
  });

  it("requestId BEDA (pengajuan ulang) → TIDAK menghapus apa pun", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r2-baru", "natfun:ktpUrl": `${P.ktp}abc.jpg` }))
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r1-lama", "natfun:status": "approved" }));

    await cleanupOwnApplication(WEBID, P, OFFICIAL_ROOT);
    expect(fetchMock.mock.calls.map(([, init]) => init?.method ?? "GET")).toEqual(["GET", "GET"]);
  });

  it("status masih pending (requestId sama) → TIDAK menghapus", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonRes({ "natfun:requestId": "r1", "natfun:ktpUrl": `${P.ktp}abc.jpg` }))
      .mockResolvedValueOnce(res(404)); // dokumen status belum ada
    await cleanupOwnApplication(WEBID, P, OFFICIAL_ROOT);
    expect(fetchMock.mock.calls.map(([, init]) => init?.method ?? "GET")).toEqual(["GET", "GET"]);
  });

  it("tidak pernah melempar meskipun dokumen rusak (JSON tidak valid)", async () => {
    // res.json() di luar try/catch readJson() — exception ini hanya tertangkap
    // oleh try/catch terluar cleanupOwnApplication sendiri.
    fetchMock.mockResolvedValueOnce(new Response("not-json{{{", { status: 200 }));
    await expect(cleanupOwnApplication(WEBID, P, OFFICIAL_ROOT)).resolves.toBeUndefined();
  });
});

describe("decideRequest", () => {
  const REQUEST: ParentRequestRecord = {
    requestUrl: `${OFFICIAL_ROOT}parent-requests/req1.jsonld`,
    requestId: "r1",
    applicantWebId: WEBID,
    ktpUrl: `${OFFICIAL_ROOT.replace("official.example", "alice.example")}ktp/abc.jpg`,
    created: "2026-01-01T00:00:00.000Z",
  };

  it("sukses: PUT dokumen status lalu DELETE dokumen pengajuan", async () => {
    fetchMock.mockResolvedValueOnce(res(201)).mockResolvedValueOnce(res(204));
    await decideRequest(OFFICIAL_ROOT, REQUEST, "approved");
    const calls = fetchMock.mock.calls;
    expect(calls.map(([, init]) => init?.method ?? "GET")).toEqual(["PUT", "DELETE"]);
    expect(calls[1][0]).toBe(REQUEST.requestUrl);
    const body = JSON.parse(String(calls[0][1]?.body));
    expect(body["natfun:status"]).toBe("approved");
    expect(body["natfun:requestId"]).toBe("r1");
  });

  it("PUT dokumen status GAGAL → dokumen pengajuan TIDAK dihapus", async () => {
    fetchMock.mockResolvedValueOnce(res(500));
    await expect(decideRequest(OFFICIAL_ROOT, REQUEST, "approved")).rejects.toThrow();
    const calls = fetchMock.mock.calls;
    expect(calls.map(([, init]) => init?.method ?? "GET")).toEqual(["PUT"]);
  });
});
