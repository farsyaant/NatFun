import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * LANGKAH 8: tes alur penuh siklus peran — satu "pod palsu" dalam memori
 * (Map url→body mentah) dipakai BERSAMA oleh semua fungsi produksi, lewat
 * dua jalur:
 *   (a) mock @/lib/auth `fetch` — untuk fungsi yang menulis langsung lewat
 *       @/lib/ldp (putJson/postJsonToContainer/deleteResource) atau
 *       @/lib/acl (ensureContainer/applyAcl): initUserPod, initOfficialPod,
 *       submitApplication, cleanupOwnApplication, decideRequest, likeEntry,
 *       commentEntry, sendMessage, requestParentLink, decideLink,
 *       disconnectChild, cancelMyPendingRequest.
 *   (b) deps yang bisa disuntik (listUrls/readDoc/findStorage) — untuk
 *       fungsi yang sudah dirancang testable sejak LANGKAH 5-7 (resolveRole,
 *       resolveParentOf, getMyLinkState, listIncomingRequests,
 *       listMyChildren, listApprovedParents, revokeParent,
 *       listChildActivity/listChildChats) — menghindari parsing RDF
 *       container listing sungguhan (lihat laporan: @inrupt/solid-client
 *       getThingAll()+getUrl() TIDAK mengembalikan lebih dari satu
 *       ldp:contains per subjek — listContainer() produksi punya keterbatasan
 *       ini di luar cakupan tugas ini, dilaporkan terpisah, TIDAK diperbaiki).
 *
 * Tidak ada logika produksi yang diduplikasi: semua pengecekan bisnis
 * (verifikasi dua-sisi, fail-closed, dsb.) berjalan lewat fungsi asli di atas
 * dengan deps/fetch yang disuntik, bukan ditulis ulang di sini.
 */

if (!globalThis.crypto?.subtle) {
  const { webcrypto } = await import("node:crypto");
  Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
}

vi.mock("@/lib/auth", () => ({ fetch: vi.fn() }));
vi.mock("@/lib/profile", () => ({ webIdExists: vi.fn(async () => true) }));
vi.mock("@/lib/image", () => ({
  stripExif: vi.fn(async () => new Blob(["clean"], { type: "image/jpeg" })),
  validatePhotoFile: vi.fn(),
}));

import { fetch } from "@/lib/auth";
import { appConfig } from "@/config/appConfig";
import { adminAgentWebId } from "@/lib/identity";
import { natfunRoot, userPodPaths, initUserPod, initOfficialPod, type UserPodPaths } from "@/lib/podInit";
import { resolveRole, resolveParentOf, type ParentOfDeps } from "@/lib/appState";
import { can, assertCan, type Actor } from "@/lib/permissions";
import {
  submitApplication,
  getApplicationStatus,
  cleanupOwnApplication,
  decideRequest,
  listApprovedParents,
  revokeParent,
  type ParentRequestRecord,
  type AdminDeps,
} from "@/lib/parentApplication";
import {
  requestParentLink,
  getMyLinkState,
  listIncomingRequests,
  decideLink,
  disconnectChild,
  listMyChildren,
  type FamilyDeps,
} from "@/lib/family";
import { listChildActivity, listChildChats, type MonitorDeps } from "@/lib/monitoring";
import { likeEntry, commentEntry } from "@/lib/interactions";
import { sendMessage, type DirectMessage, type SendMessageDeps } from "@/lib/messages";

const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;

let store: Map<string, string>;

function installFakePod(): void {
  store = new Map();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string | URL, init?: RequestInit) => {
    const u = String(url);
    const method = (init?.method ?? "GET").toUpperCase();
    if (method === "GET" || method === "HEAD") {
      if (store.has(u)) return new Response(method === "HEAD" ? null : store.get(u)!, { status: 200 });
      if (u.endsWith("/")) return new Response(null, { status: 200 }); // container dianggap selalu ada
      return new Response(null, { status: 404 });
    }
    if (method === "PUT") {
      store.set(u, typeof init?.body === "string" ? init.body : "");
      return new Response(null, { status: 200 });
    }
    if (method === "POST") {
      const container = u.endsWith("/") ? u : `${u}/`;
      const id = `id${store.size}-${Math.random().toString(36).slice(2, 8)}`;
      const loc = `${container}${id}.jsonld`;
      store.set(loc, typeof init?.body === "string" ? init.body : "");
      return new Response(null, { status: 201, headers: { Location: loc } });
    }
    if (method === "DELETE") {
      const existed = store.delete(u);
      return new Response(null, { status: existed ? 200 : 404 });
    }
    return new Response(null, { status: 404 });
  });
}

function listUrls(container: string): Promise<string[]> {
  const prefix = container.endsWith("/") ? container : `${container}/`;
  return Promise.resolve(
    [...store.keys()].filter((k) => k.startsWith(prefix) && k !== prefix && !k.endsWith(".acl")),
  );
}
function readDoc(url: string): Promise<Record<string, unknown> | null> {
  const raw = store.get(url);
  if (!raw) return Promise.resolve(null);
  try {
    return Promise.resolve(JSON.parse(raw));
  } catch {
    return Promise.resolve(null);
  }
}
function findStorage(webId: string): Promise<string | null> {
  return Promise.resolve(`${new URL(webId.split("#")[0]).origin}/`);
}
function aclBody(resourceUrl: string): string | undefined {
  return store.get(`${resourceUrl}.acl`);
}

/** Adapter uji untuk MonitorDeps.readMessages: pemetaan field IDENTIK dengan
 *  readMessageContainer (messages.ts), hanya backing store-nya diganti ke
 *  listUrls/readDoc di atas (menghindari RDF sungguhan) — bukan logika bisnis
 *  baru, murni port pengujian yang memang dirancang bisa disuntik sejak
 *  LANGKAH 7. */
async function fakeReadMessages(containerUrl: string): Promise<DirectMessage[]> {
  const urls = await listUrls(containerUrl);
  const out: DirectMessage[] = [];
  for (const u of urls) {
    const doc = await readDoc(u);
    if (!doc) continue;
    out.push({
      id: u,
      from: String(doc["as:attributedTo"] ?? doc["attributedTo"] ?? ""),
      to: String(doc["as:to"] ?? doc["to"] ?? ""),
      content: String(doc["as:content"] ?? doc["content"] ?? ""),
      published: String(doc["as:published"] ?? doc["published"] ?? ""),
    });
  }
  out.sort((a, b) => a.published.localeCompare(b.published));
  return out;
}

const ADMIN = appConfig.adminWebId;
const ADMIN_STORAGE = "https://admin.example/";
const OFFICIAL_ROOT = natfunRoot(ADMIN_STORAGE);

const P = "https://parent.example/profile/card#me";
const P_STORAGE = "https://parent.example/";
let P_PATHS: UserPodPaths;

const C = "https://child.example/profile/card#me";
const C_STORAGE = "https://child.example/";
let C_PATHS: UserPodPaths;

let familyDeps: FamilyDeps;
let parentOfDeps: ParentOfDeps;
let adminDeps: AdminDeps;
let monitorDeps: MonitorDeps;

beforeEach(() => {
  installFakePod();
  P_PATHS = userPodPaths(P_STORAGE);
  C_PATHS = userPodPaths(C_STORAGE);
  familyDeps = { listUrls, readDoc, findStorage };
  parentOfDeps = { listUrls, readDoc, findStorage };
  adminDeps = { listUrls, readDoc };
  monitorDeps = {
    probe: async () => ({ ok: true, status: 200 }),
    listUrls,
    readDoc,
    readMessages: fakeReadMessages,
    listMyChildren: (pw, pp) => listMyChildren(pw, pp, familyDeps),
  };
});

describe("roleLifecycle — alur penuh (LANGKAH 8)", () => {
  it("akun baru → KTP → approved → tautan → monitor → putus → cabut → ajukan ulang", async () => {
    await initOfficialPod(ADMIN, ADMIN_STORAGE);

    // ---- 1) Akun baru: resolveRole = Child, parentWebId null, hanya view ----
    expect(await resolveRole(P, OFFICIAL_ROOT, parentOfDeps)).toBe("Child");
    expect(await resolveRole(C, OFFICIAL_ROOT, parentOfDeps)).toBe("Child");
    expect(await resolveParentOf(C, OFFICIAL_ROOT, C_STORAGE, parentOfDeps)).toBeNull();

    const freshChild: Actor = { role: "Child", parentWebId: null };
    expect(can(freshChild, "view")).toBe(true);
    for (const action of ["like", "comment", "follow", "chat", "upload"] as const) {
      expect(can(freshChild, action)).toBe(false);
    }

    // ---- 2) P submitApplication → KTP di pod P (admin bisa Read), status pending, P masih Child ----
    await initUserPod(P, P_STORAGE); // P login pertama kali
    const ktpFile = new File(["ktp-bytes"], "ktp.jpg", { type: "image/jpeg" });
    await submitApplication(ktpFile, P, P_PATHS, OFFICIAL_ROOT);

    expect(await getApplicationStatus(P, OFFICIAL_ROOT, P_PATHS)).toBe("pending");
    expect(await resolveRole(P, OFFICIAL_ROOT, parentOfDeps)).toBe("Child");

    const ktpAcl = aclBody(P_PATHS.ktp);
    expect(ktpAcl).toBeDefined();
    expect(ktpAcl).toContain(`acl:agent <${adminAgentWebId()}>`); // admin bisa Read
    expect(ktpAcl).not.toContain("acl:agentClass acl:AuthenticatedAgent"); // bukan siapa pun

    const prUrls1 = await listUrls(`${OFFICIAL_ROOT}parent-requests/`);
    expect(prUrls1).toHaveLength(1);
    const prDoc1 = (await readDoc(prUrls1[0]))!;
    const request1: ParentRequestRecord = {
      requestUrl: prUrls1[0],
      requestId: String(prDoc1["natfun:requestId"]),
      applicantWebId: String(prDoc1["natfun:applicantWebId"]),
      ktpUrl: String(prDoc1["natfun:ktpUrl"]),
      created: String(prDoc1["dcterms:created"]),
    };
    expect(request1.applicantWebId).toBe(P);
    const ktpFileUrl = request1.ktpUrl;
    expect(store.has(ktpFileUrl)).toBe(true);

    // ---- 3) Admin decideRequest approved → P = Parent; KTP terhapus saat P login lagi ----
    // "moderate" (aksi admin) ditolak untuk siapa pun bukan Admin di level aturan umum.
    // Catatan (dilaporkan, tidak diperbaiki): decideRequest sendiri TIDAK memanggil
    // assertCan — otorisasinya murni dari Gate route + ACL Solid (hanya Admin
    // punya writeOwner di parents/), berbeda dari revokeParent yang sudah
    // memanggil assertCan(actor, "moderate") langsung.
    expect(() => assertCan({ role: "Parent", parentWebId: null }, "moderate")).toThrow();
    expect(() => assertCan({ role: "Child", parentWebId: null }, "moderate")).toThrow();

    await decideRequest(OFFICIAL_ROOT, request1, "approved");
    expect(await resolveRole(P, OFFICIAL_ROOT, parentOfDeps)).toBe("Parent");

    // sebelum login berikutnya (cleanup), mengajukan ulang ditolak (status masih approved)
    await expect(
      submitApplication(new File(["x"], "x.jpg", { type: "image/jpeg" }), P, P_PATHS, OFFICIAL_ROOT),
    ).rejects.toThrow(/disetujui/i);

    await cleanupOwnApplication(P, P_PATHS, OFFICIAL_ROOT); // P login berikutnya
    expect(store.has(ktpFileUrl)).toBe(false);
    expect(store.has(`${P_PATHS.ktp}application.jsonld`)).toBe(false);

    // ---- 4) C requestParentLink ke P → pending; P decideLink accepted → resolveParentOf(C) = P ----
    await initUserPod(C, C_STORAGE); // C login pertama kali, masih tanpa parent
    await requestParentLink(C, C_PATHS, OFFICIAL_ROOT, P, familyDeps);

    expect((await getMyLinkState(C, C_PATHS, OFFICIAL_ROOT, familyDeps)).status).toBe("pending");
    expect(await resolveParentOf(C, OFFICIAL_ROOT, C_STORAGE, parentOfDeps)).toBeNull();

    const incoming1 = await listIncomingRequests(P, P_PATHS, OFFICIAL_ROOT, familyDeps);
    expect(incoming1).toHaveLength(1);
    expect(incoming1[0].childWebId).toBe(C);

    await decideLink(P, P_PATHS, incoming1[0], "accepted");
    const parentOfC1 = await resolveParentOf(C, OFFICIAL_ROOT, C_STORAGE, parentOfDeps);
    expect(parentOfC1).toBe(P);

    // ACL inbox/sent C memuat P di readAgents SETELAH initUserPod ULANG (login berikutnya C)
    await initUserPod(C, C_STORAGE, parentOfC1);
    expect(aclBody(C_PATHS.inbox)).toContain(`acl:agent <${P}>`);
    expect(aclBody(C_PATHS.sent)).toContain(`acl:agent <${P}>`);

    const linkedChild: Actor = { role: "Child", parentWebId: parentOfC1 };
    for (const action of ["like", "comment", "follow", "chat"] as const) {
      expect(can(linkedChild, action)).toBe(true);
    }

    // ---- 5) P memantau C berhasil; untuk anak lain → ditolak ----
    const parentActor: Actor = { role: "Parent", parentWebId: null };
    const obsUrl = `${OFFICIAL_ROOT}official/observations/demo.jsonld`;
    const ownerPaths = userPodPaths(ADMIN_STORAGE);
    await likeEntry(C, C_PATHS, obsUrl, ownerPaths);
    await commentEntry(C, C_PATHS, obsUrl, ownerPaths, "Lucu sekali!");
    // DM kini memverifikasi mutual & eligibilitas (FR-DM-06)
    store.set(
      C_PATHS.following,
      JSON.stringify({ items: [{ object: P, published: "2026-01-01T00:00:00.000Z" }] }),
    );
    store.set(
      P_PATHS.following,
      JSON.stringify({ items: [{ object: C, published: "2026-01-01T00:00:00.000Z" }] }),
    );
    const sendDeps: SendMessageDeps = {
      checkEligibility: async (webId, official) => {
        const role = await resolveRole(webId, official, parentOfDeps);
        if (role === "Parent") return { eligible: true };
        if (role === "Admin") return { eligible: false, reason: "Admin" };
        const storage = await findStorage(webId);
        const parent = storage ? await resolveParentOf(webId, official, storage, parentOfDeps) : null;
        return parent ? { eligible: true } : { eligible: false, reason: "Child belum tertaut" };
      },
      areMutual: async (paths, me, other) => {
        const mine = await readDoc(paths.following);
        const otherStorage = await findStorage(other);
        const theirs = otherStorage ? await readDoc(userPodPaths(otherStorage).following) : null;
        const has = (doc: Record<string, unknown> | null, target: string) =>
          Array.isArray(doc?.items) &&
          doc.items.some((i: { object?: string }) => i.object?.split("#")[0] === target.split("#")[0]);
        return has(mine, other) && has(theirs, me);
      },
    };
    await sendMessage(
      {
        actor: linkedChild,
        senderWebId: C,
        senderPaths: C_PATHS,
        recipientWebId: P,
        recipientStorage: P_STORAGE,
        officialRoot: OFFICIAL_ROOT,
        content: "Halo parent!",
      },
      sendDeps,
    ); // masuk C_PATHS.sent
    await sendMessage(
      {
        actor: parentActor,
        senderWebId: P,
        senderPaths: P_PATHS,
        recipientWebId: C,
        recipientStorage: C_STORAGE,
        officialRoot: OFFICIAL_ROOT,
        content: "Halo juga!",
      },
      sendDeps,
    ); // masuk C_PATHS.inbox

    const activity = await listChildActivity(parentActor, P, P_PATHS, C, C_PATHS, monitorDeps);
    expect(activity.status).toBe("ok");
    if (activity.status === "ok") {
      expect(activity.data.some((i) => i.kind === "Like")).toBe(true);
      expect(activity.data.some((i) => i.kind === "Note" && i.content === "Lucu sekali!")).toBe(true);
    }

    const chats = await listChildChats(parentActor, P, P_PATHS, C, C_PATHS, monitorDeps);
    expect(chats.status).toBe("ok");
    if (chats.status === "ok") {
      expect(chats.data.some((m) => m.content === "Halo parent!")).toBe(true);
      expect(chats.data.some((m) => m.content === "Halo juga!")).toBe(true);
    }

    const otherChildWebId = "https://other-child.example/profile/card#me";
    const otherChildPaths = userPodPaths("https://other-child.example/");
    await expect(
      listChildActivity(parentActor, P, P_PATHS, otherChildWebId, otherChildPaths, monitorDeps),
    ).rejects.toThrow(/tidak tertaut/i);
    await expect(
      listChildChats(parentActor, P, P_PATHS, otherChildWebId, otherChildPaths, monitorDeps),
    ).rejects.toThrow(/tidak tertaut/i);

    // ---- 6) P disconnectChild → resolveParentOf(C) = null; ACL dicabut; C bisa ajukan ulang ----
    await disconnectChild(parentActor, P, P_PATHS, incoming1[0].linkId, familyDeps);
    expect(await resolveParentOf(C, OFFICIAL_ROOT, C_STORAGE, parentOfDeps)).toBeNull();

    await initUserPod(C, C_STORAGE, null); // C login berikutnya
    expect(aclBody(C_PATHS.inbox)).not.toContain(P);
    expect(aclBody(C_PATHS.sent)).not.toContain(P);

    const unlinkedAgain: Actor = { role: "Child", parentWebId: null };
    expect(can(unlinkedAgain, "like")).toBe(false);
    expect(can(unlinkedAgain, "chat")).toBe(false);

    await requestParentLink(C, C_PATHS, OFFICIAL_ROOT, P, familyDeps); // ajukan ulang
    const incoming2 = await listIncomingRequests(P, P_PATHS, OFFICIAL_ROOT, familyDeps);
    expect(incoming2).toHaveLength(1);
    expect(incoming2[0].linkId).not.toBe(incoming1[0].linkId); // linkId baru
    await decideLink(P, P_PATHS, incoming2[0], "accepted");
    expect(await resolveParentOf(C, OFFICIAL_ROOT, C_STORAGE, parentOfDeps)).toBe(P);

    // ---- 7) Admin revokeParent(P) → P = Child; resolveParentOf(C) = null walau acceptance masih accepted ----
    const adminActor: Actor = { role: "Admin", parentWebId: null };
    const approved = await listApprovedParents(OFFICIAL_ROOT, adminDeps);
    expect(approved.some((a) => a.parentWebId === P)).toBe(true);

    await revokeParent(adminActor, OFFICIAL_ROOT, P, adminDeps);
    expect(await resolveRole(P, OFFICIAL_ROOT, parentOfDeps)).toBe("Child");

    const stillAccepted = await readDoc(`${P_PATHS.familyAcceptances}${incoming2[0].linkId}.jsonld`);
    expect(stillAccepted?.["natfun:status"]).toBe("accepted"); // dokumen acceptance TIDAK diubah
    expect(await resolveParentOf(C, OFFICIAL_ROOT, C_STORAGE, parentOfDeps)).toBeNull();

    await initUserPod(C, C_STORAGE, null); // C login berikutnya
    expect(aclBody(C_PATHS.inbox)).not.toContain(P);

    // P bisa mengajukan ulang (requestId baru) dan disetujui lagi.
    // Catatan (dilaporkan, bukan bug): status di sini "none", BUKAN "revoked" —
    // getApplicationStatus selalu "none" bila application.jsonld lokal sudah
    // tidak ada (sudah dibersihkan sejak persetujuan PERTAMA di langkah 3), jadi
    // dokumen parents/<docId> yang kini "revoked" tidak pernah dicocokkan lagi.
    // UI tetap benar secara fungsional (P boleh mengajukan ulang), hanya pesan
    // "Anda belum mengajukan" yang kurang pas untuk mantan Parent yang dicabut.
    expect(await getApplicationStatus(P, OFFICIAL_ROOT, P_PATHS)).toBe("none");
    const ktpFile2 = new File(["ktp-bytes-2"], "ktp2.jpg", { type: "image/jpeg" });
    await submitApplication(ktpFile2, P, P_PATHS, OFFICIAL_ROOT);

    const prUrls2 = await listUrls(`${OFFICIAL_ROOT}parent-requests/`);
    expect(prUrls2).toHaveLength(1); // yang lama sudah dihapus oleh decideRequest
    const prDoc2 = (await readDoc(prUrls2[0]))!;
    const request2: ParentRequestRecord = {
      requestUrl: prUrls2[0],
      requestId: String(prDoc2["natfun:requestId"]),
      applicantWebId: P,
      ktpUrl: String(prDoc2["natfun:ktpUrl"]),
      created: String(prDoc2["dcterms:created"]),
    };
    expect(request2.requestId).not.toBe(request1.requestId);

    await decideRequest(OFFICIAL_ROOT, request2, "approved");
    expect(await resolveRole(P, OFFICIAL_ROOT, parentOfDeps)).toBe("Parent");
  });
});

describe("roleLifecycle — kasus nakal (LANGKAH 8.8)", () => {
  it("8a) indeks child-links palsu TANPA permintaan di pod child → tidak terverifikasi, tidak tampil", async () => {
    store.set(
      `${OFFICIAL_ROOT}parents/p1.jsonld`,
      JSON.stringify({ "natfun:parentWebId": P, "natfun:status": "approved" }),
    );
    store.set(
      `${OFFICIAL_ROOT}child-links/fake.jsonld`,
      JSON.stringify({
        "natfun:linkId": "fake-link",
        "natfun:childWebId": C,
        "natfun:parentWebId": P,
        "dcterms:created": "2026-01-01T00:00:00.000Z",
      }),
      // TIDAK ADA dokumen family/requests/fake-link.jsonld di pod C
    );
    const incoming = await listIncomingRequests(P, P_PATHS, OFFICIAL_ROOT, familyDeps);
    expect(incoming).toEqual([]);
  });

  it("8b) keputusan 'accepted' di pod yang BUKAN milik parent sebenarnya → resolveParentOf tetap null", async () => {
    store.set(
      `${C_PATHS.familyRequests}l1.jsonld`,
      JSON.stringify({
        "natfun:linkId": "l1",
        "natfun:childWebId": C,
        "natfun:parentWebId": P,
        "dcterms:created": "2026-01-01T00:00:00.000Z",
      }),
    );
    store.set(
      `${OFFICIAL_ROOT}parents/p1.jsonld`,
      JSON.stringify({ "natfun:parentWebId": P, "natfun:status": "approved" }),
    );
    // keputusan "accepted" palsu diletakkan di Pod LAIN, bukan storage asli P
    // (findStorage(P) selalu mengarah ke P_STORAGE — lokasi ini tidak pernah dicek)
    const impostorPaths = userPodPaths("https://impostor.example/");
    store.set(
      `${impostorPaths.familyAcceptances}l1.jsonld`,
      JSON.stringify({
        "natfun:linkId": "l1",
        "natfun:childWebId": C,
        "natfun:parentWebId": P,
        "natfun:status": "accepted",
      }),
    );
    expect(await resolveParentOf(C, OFFICIAL_ROOT, C_STORAGE, parentOfDeps)).toBeNull();
  });

  it("8c) dua parent sama-sama menerima anak yang sama → hanya yang dcterms:created tertua menang", async () => {
    const P2 = "https://parent2.example/profile/card#me";
    const P2_PATHS = userPodPaths("https://parent2.example/");

    store.set(
      `${OFFICIAL_ROOT}parents/p1.jsonld`,
      JSON.stringify({ "natfun:parentWebId": P, "natfun:status": "approved" }),
    );
    store.set(
      `${OFFICIAL_ROOT}parents/p2.jsonld`,
      JSON.stringify({ "natfun:parentWebId": P2, "natfun:status": "approved" }),
    );

    store.set(
      `${C_PATHS.familyRequests}l1.jsonld`,
      JSON.stringify({
        "natfun:linkId": "l1",
        "natfun:childWebId": C,
        "natfun:parentWebId": P,
        "dcterms:created": "2026-02-01T00:00:00.000Z",
      }),
    );
    store.set(
      `${P_PATHS.familyAcceptances}l1.jsonld`,
      JSON.stringify({
        "natfun:linkId": "l1",
        "natfun:childWebId": C,
        "natfun:parentWebId": P,
        "natfun:status": "accepted",
      }),
    );

    store.set(
      `${C_PATHS.familyRequests}l2.jsonld`,
      JSON.stringify({
        "natfun:linkId": "l2",
        "natfun:childWebId": C,
        "natfun:parentWebId": P2,
        "dcterms:created": "2026-01-01T00:00:00.000Z",
      }),
    );
    store.set(
      `${P2_PATHS.familyAcceptances}l2.jsonld`,
      JSON.stringify({
        "natfun:linkId": "l2",
        "natfun:childWebId": C,
        "natfun:parentWebId": P2,
        "natfun:status": "accepted",
      }),
    );

    expect(await resolveParentOf(C, OFFICIAL_ROOT, C_STORAGE, parentOfDeps)).toBe(P2); // l2 lebih tua
  });

  it("8d) Child mencoba disconnectChild sendiri → ditolak (assertCan manageChildren)", async () => {
    const childActor: Actor = { role: "Child", parentWebId: P };
    await expect(disconnectChild(childActor, P, P_PATHS, "any-link", familyDeps)).rejects.toThrow();
    expect(store.has(`${P_PATHS.familyAcceptances}any-link.jsonld`)).toBe(false);
  });

  it("8e) Parent mencoba aksi moderate (revokeParent) → ditolak (assertCan moderate)", async () => {
    const parentActor: Actor = { role: "Parent", parentWebId: null };
    await expect(revokeParent(parentActor, OFFICIAL_ROOT, P, adminDeps)).rejects.toThrow();
  });
});
