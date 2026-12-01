import {
  postJsonToContainer,
  putJson,
  readJson,
  listContainer,
  uuid,
  jsonLdContext,
  deleteResource,
} from "@/lib/ldp";
import { fetchProfileCached, storageRootOf, webIdExists } from "@/lib/profile";
import { resolveRole } from "@/lib/appState";
import { natfunRoot, type UserPodPaths } from "@/lib/podInit";
import { assertCan, type Actor } from "@/lib/permissions";

/**
 * LANGKAH 5: link Child→Parent (arah: child meminta, parent menerima/menolak).
 *
 * Prinsip keamanan (jangan dilanggar): PERMINTAAN sah hanya bila ada di Pod
 * CHILD sendiri (family/requests/); KEPUTUSAN sah hanya bila ada di Pod
 * PARENT sendiri (family/acceptances/). Dokumen di
 * ${officialRoot}child-links/ hanyalah indeks/kotak surat yang append-only
 * dan bisa dipalsukan siapa pun — SELALU diverifikasi balik ke pod pemilik
 * yang berwenang sebelum dipercaya.
 */

const base = (u: string): string => u.split("#")[0];

export interface FamilyDeps {
  listUrls: (container: string) => Promise<string[]>;
  readDoc: (url: string) => Promise<Record<string, unknown> | null>;
  findStorage: (webId: string) => Promise<string | null>;
}

const defaultFamilyDeps: FamilyDeps = {
  listUrls: listContainer,
  readDoc: (u) => readJson<Record<string, unknown>>(u),
  findStorage: async (webId: string) => {
    try {
      const prof = await fetchProfileCached(webId);
      return storageRootOf(webId, prof.storage);
    } catch {
      return null;
    }
  },
};

export interface LinkRequest {
  linkId: string;
  parentWebId: string;
  created: string;
}

export type LinkStatus = "none" | "pending" | "accepted" | "declined" | "revoked";

export interface LinkState {
  status: LinkStatus;
  link?: LinkRequest;
}

export interface IncomingRequest {
  linkId: string;
  childWebId: string;
  parentWebId: string;
  created: string;
}

export interface MyChild {
  childWebId: string;
  linkId: string;
}

/** Permintaan (sah) milik `childWebId` sendiri, dibaca dari Pod-nya sendiri. */
async function readOwnRequests(
  childWebId: string,
  childPaths: UserPodPaths,
  deps: FamilyDeps,
): Promise<LinkRequest[]> {
  const urls = await deps.listUrls(childPaths.familyRequests).catch(() => [] as string[]);
  const out: LinkRequest[] = [];
  for (const url of urls) {
    const doc = await deps.readDoc(url);
    if (!doc) continue;
    const linkId = String(doc["natfun:linkId"] ?? "");
    const childId = String(doc["natfun:childWebId"] ?? "");
    const parentWebId = String(doc["natfun:parentWebId"] ?? "");
    if (!linkId || !parentWebId) continue;
    if (base(childId) !== base(childWebId)) continue;
    out.push({ linkId, parentWebId, created: String(doc["dcterms:created"] ?? "") });
  }
  return out;
}

/** Keputusan (sah) untuk satu permintaan, diverifikasi dari Pod PARENT itu
 *  sendiri. Dokumen hilang/tidak cocok = belum ada keputusan ("pending").
 *  "revoked" (parent memutus tautan yang tadinya accepted) dibedakan dari
 *  "declined" (parent menolak permintaan) — lihat LANGKAH 6. */
async function readDecisionFor(
  childWebId: string,
  req: LinkRequest,
  deps: FamilyDeps,
): Promise<"accepted" | "declined" | "revoked" | "pending"> {
  try {
    const parentStorage = await deps.findStorage(req.parentWebId);
    if (!parentStorage) return "pending";
    const decision = await deps.readDoc(
      `${natfunRoot(parentStorage)}family/acceptances/${req.linkId}.jsonld`,
    );
    if (!decision) return "pending";
    if (String(decision["natfun:linkId"] ?? "") !== req.linkId) return "pending";
    if (base(String(decision["natfun:childWebId"] ?? "")) !== base(childWebId)) return "pending";
    if (base(String(decision["natfun:parentWebId"] ?? "")) !== base(req.parentWebId)) return "pending";
    const status = String(decision["natfun:status"] ?? "");
    if (status === "accepted" || status === "declined" || status === "revoked") return status;
    return "pending";
  } catch {
    return "pending";
  }
}

/** Sisi Child — status tautan diturunkan dari permintaan Pod sendiri +
 *  keputusan terverifikasi di Pod parent (bukan dari indeks child-links/).
 *  `_officialRoot` disediakan untuk simetri signature dengan requestParentLink
 *  (dipakai bersama dari Family.tsx) — tidak dibutuhkan oleh logika di sini. */
export async function getMyLinkState(
  childWebId: string,
  childPaths: UserPodPaths,
  _officialRoot: string,
  deps: FamilyDeps = defaultFamilyDeps,
): Promise<LinkState> {
  const requests = await readOwnRequests(childWebId, childPaths, deps);
  if (requests.length === 0) return { status: "none" };

  const resolved: Array<{ req: LinkRequest; decision: "accepted" | "declined" | "revoked" | "pending" }> = [];
  for (const req of requests) {
    resolved.push({ req, decision: await readDecisionFor(childWebId, req, deps) });
  }

  const accepted = resolved.find((r) => r.decision === "accepted");
  if (accepted) return { status: "accepted", link: accepted.req };

  resolved.sort((a, b) => b.req.created.localeCompare(a.req.created)); // terbaru dulu
  const latest = resolved[0];
  return { status: latest.decision, link: latest.req };
}

/** Sisi Child — ajukan tautan ke satu WebID Parent. Urutan tulis: catatan
 *  permintaan di Pod sendiri DULU, baru indeks ke child-links/ (bila gagal,
 *  catatan sendiri dibersihkan agar tidak ada permintaan "yatim"). */
export async function requestParentLink(
  childWebId: string,
  childPaths: UserPodPaths,
  officialRoot: string,
  parentWebIdInput: string,
  deps: FamilyDeps = defaultFamilyDeps,
): Promise<void> {
  const clean = parentWebIdInput.trim();
  if (!/^https?:\/\//.test(clean)) {
    throw new Error("WebID harus berupa URL https://...");
  }
  if (base(clean) === base(childWebId)) {
    throw new Error("Tidak bisa menautkan ke diri sendiri.");
  }
  if (!(await webIdExists(clean))) {
    throw new Error("Profil WebID parent tidak dapat diambil. Periksa URL dan izinnya.");
  }
  const role = await resolveRole(clean, officialRoot, deps);
  if (role !== "Parent") {
    throw new Error("Tidak bisa menautkan: pengguna ini belum berperan Parent.");
  }

  const state = await getMyLinkState(childWebId, childPaths, officialRoot, deps);
  if (state.status === "pending") {
    throw new Error("Permintaan Anda masih menunggu persetujuan parent.");
  }
  if (state.status === "accepted") {
    throw new Error("Anda sudah tertaut dengan parent.");
  }

  const linkId = uuid();
  const created = new Date().toISOString();
  const requestUrl = `${childPaths.familyRequests}${linkId}.jsonld`;

  await putJson(requestUrl, {
    "@context": jsonLdContext(),
    "@type": "natfun:ChildLinkRequest",
    "natfun:linkId": linkId,
    "natfun:childWebId": childWebId,
    "natfun:parentWebId": clean,
    "dcterms:created": created,
  });

  try {
    await postJsonToContainer(`${officialRoot}child-links/`, {
      "@context": jsonLdContext(),
      "@type": "natfun:ChildLinkIndex",
      "natfun:linkId": linkId,
      "natfun:childWebId": childWebId,
      "natfun:parentWebId": clean,
      "dcterms:created": created,
    });
  } catch {
    await deleteResource(requestUrl).catch(() => {});
    throw new Error("Gagal mengirim permintaan ke Official Pod. Coba lagi nanti.");
  }
}

/** Sisi Child — batalkan permintaan yang masih menunggu (hapus catatan sendiri). */
export async function cancelMyPendingRequest(childPaths: UserPodPaths, linkId: string): Promise<void> {
  await deleteResource(`${childPaths.familyRequests}${linkId}.jsonld`);
}

/** Sisi Parent — permintaan masuk, diverifikasi balik ke Pod child (indeks
 *  child-links/ TIDAK pernah dipercaya begitu saja). Indeks palsu/tidak
 *  terverifikasi dan yang sudah diputuskan dibuang diam-diam. */
export async function listIncomingRequests(
  parentWebId: string,
  parentPaths: UserPodPaths,
  officialRoot: string,
  deps: FamilyDeps = defaultFamilyDeps,
): Promise<IncomingRequest[]> {
  const indexUrls = await deps.listUrls(`${officialRoot}child-links/`).catch(() => [] as string[]);
  const out: IncomingRequest[] = [];
  for (const url of indexUrls) {
    try {
      const idx = await deps.readDoc(url);
      if (!idx) continue;
      const linkId = String(idx["natfun:linkId"] ?? "");
      const childWebId = String(idx["natfun:childWebId"] ?? "");
      const parentOfIndex = String(idx["natfun:parentWebId"] ?? "");
      if (!linkId || !childWebId) continue;
      if (base(parentOfIndex) !== base(parentWebId)) continue;

      // Sudah diputuskan? Keputusan sah hanya yang ada di Pod SAYA sendiri.
      const existingDecision = await deps.readDoc(`${parentPaths.familyAcceptances}${linkId}.jsonld`);
      if (existingDecision) continue;

      // Verifikasi: permintaan otoritatif HARUS ada di Pod child.
      const childStorage = await deps.findStorage(childWebId);
      if (!childStorage) continue;
      const req = await deps.readDoc(`${natfunRoot(childStorage)}family/requests/${linkId}.jsonld`);
      if (!req) continue;
      if (String(req["natfun:linkId"] ?? "") !== linkId) continue;
      if (base(String(req["natfun:childWebId"] ?? "")) !== base(childWebId)) continue;
      if (base(String(req["natfun:parentWebId"] ?? "")) !== base(parentWebId)) continue;

      out.push({
        linkId,
        childWebId,
        parentWebId: parentOfIndex,
        created: String(idx["dcterms:created"] ?? ""),
      });
    } catch {
      // indeks palsu atau Pod child tak terjangkau → lewati, jangan tampilkan
    }
  }
  return out;
}

/** Sisi Parent — tulis keputusan (satu-satunya tulisan otoritatif) di Pod sendiri. */
export async function decideLink(
  parentWebId: string,
  parentPaths: UserPodPaths,
  request: IncomingRequest,
  decision: "accepted" | "declined",
): Promise<void> {
  await putJson(`${parentPaths.familyAcceptances}${request.linkId}.jsonld`, {
    "@context": jsonLdContext(),
    "@type": "natfun:ChildLinkDecision",
    "natfun:linkId": request.linkId,
    "natfun:childWebId": request.childWebId,
    "natfun:parentWebId": parentWebId,
    "natfun:status": decision,
    "natfun:decidedAt": new Date().toISOString(),
  });
}

/** Sisi Parent — putus tautan yang sudah diterima: tulis ulang dokumen
 *  keputusan MILIK SENDIRI menjadi "revoked" (bukan dihapus), mempertahankan
 *  field lain (linkId, childWebId, parentWebId, decidedAt). Hanya boleh
 *  dipanggil oleh Parent (assertCan) dan hanya bila tautan sedang "accepted" —
 *  tidak menulis apa pun bila dokumen tidak ada atau statusnya bukan itu. */
export async function disconnectChild(
  actor: Actor,
  parentWebId: string,
  parentPaths: UserPodPaths,
  linkId: string,
  deps: FamilyDeps = defaultFamilyDeps,
): Promise<void> {
  assertCan(actor, "manageChildren");

  const url = `${parentPaths.familyAcceptances}${linkId}.jsonld`;
  const doc = await deps.readDoc(url);
  if (!doc) {
    throw new Error("Tautan ini tidak ditemukan di Pod Anda.");
  }
  if (base(String(doc["natfun:parentWebId"] ?? "")) !== base(parentWebId)) {
    throw new Error("Dokumen keputusan ini bukan milik Anda.");
  }
  if (String(doc["natfun:status"] ?? "") !== "accepted") {
    throw new Error("Tautan ini tidak sedang berstatus diterima, tidak bisa diputus.");
  }

  await putJson(url, {
    ...doc,
    "natfun:status": "revoked",
    "natfun:revokedAt": new Date().toISOString(),
  });
}

/** Sisi Parent — anak terhubung, dari keputusan "accepted" milik sendiri
 *  (TIDAK termasuk "revoked"/"declined"), diverifikasi balik: permintaan
 *  child masih ada dan menyebut saya sebagai parent. */
export async function listMyChildren(
  parentWebId: string,
  parentPaths: UserPodPaths,
  deps: FamilyDeps = defaultFamilyDeps,
): Promise<MyChild[]> {
  const urls = await deps.listUrls(parentPaths.familyAcceptances).catch(() => [] as string[]);
  const out: MyChild[] = [];
  for (const url of urls) {
    try {
      const doc = await deps.readDoc(url);
      if (!doc) continue;
      if (String(doc["natfun:status"] ?? "") !== "accepted") continue;
      const linkId = String(doc["natfun:linkId"] ?? "");
      const childWebId = String(doc["natfun:childWebId"] ?? "");
      if (!linkId || !childWebId) continue;
      if (base(String(doc["natfun:parentWebId"] ?? "")) !== base(parentWebId)) continue;

      const childStorage = await deps.findStorage(childWebId);
      if (!childStorage) continue;
      const req = await deps.readDoc(`${natfunRoot(childStorage)}family/requests/${linkId}.jsonld`);
      if (!req) continue;
      if (String(req["natfun:linkId"] ?? "") !== linkId) continue;
      if (base(String(req["natfun:childWebId"] ?? "")) !== base(childWebId)) continue;
      if (base(String(req["natfun:parentWebId"] ?? "")) !== base(parentWebId)) continue;

      out.push({ childWebId, linkId });
    } catch {
      // kegagalan verifikasi satu anak → lewati
    }
  }
  return out;
}
