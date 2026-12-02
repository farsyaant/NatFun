import {
  putJson,
  postJsonToContainer,
  deleteResource,
  readJson,
  listContainer,
  uuid,
  jsonLdContext,
} from "@/lib/ldp";
import { fetch } from "@/lib/auth";
import { validatePhotoFile, stripExif } from "@/lib/image";
import { appConfig } from "@/config/appConfig";
import { assertCan, type Actor } from "@/lib/permissions";
import type { UserPodPaths } from "@/lib/podInit";

/**
 * LANGKAH 4: pengajuan Parent dengan verifikasi KTP, dimoderasi Admin.
 * Dokumen pengajuan (parent-requests/) HANYA berisi pointer URL ke KTP, tidak
 * pernah isi/NIK. Fungsi di sini tidak pernah mencatat (console.*) URL atau
 * isi KTP — hanya status/keputusan yang bebas data pribadi.
 */

export type ApplicationStatus = "none" | "pending" | "approved" | "rejected" | "revoked";

interface LocalApplication {
  requestId: string;
  ktpUrl: string;
  created: string;
}

export interface ParentRequestRecord {
  requestUrl: string;
  requestId: string;
  applicantWebId: string;
  ktpUrl: string;
  created: string;
}

export interface ApprovedParent {
  docId: string;
  parentWebId: string;
  decidedAt: string;
}

/** Dependency yang bisa disuntik (pola sama dengan appState/family) — hanya
 *  dipakai oleh fungsi Admin BARU di bawah (LANGKAH 6) agar mudah dites tanpa
 *  RDF container listing sungguhan; fungsi lama di file ini tidak diubah. */
export interface AdminDeps {
  listUrls: (container: string) => Promise<string[]>;
  readDoc: (url: string) => Promise<Record<string, unknown> | null>;
}

const defaultAdminDeps: AdminDeps = {
  listUrls: listContainer,
  readDoc: (u) => readJson<Record<string, unknown>>(u),
};

function applicationUrl(paths: UserPodPaths): string {
  return `${paths.ktp}application.jsonld`;
}

function statusUrl(officialRoot: string, docId: string): string {
  return `${officialRoot}parents/${docId}.jsonld`;
}

/** docId deterministik per pelamar: SHA-256 hex dari WebID TANPA fragment
 *  (satu dokumen status per pelamar; keputusan baru menimpa yang lama). */
export async function parentDocId(webId: string): Promise<string> {
  const base = webId.split("#")[0];
  const bytes = new TextEncoder().encode(base);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function readLocalApplication(paths: UserPodPaths): Promise<LocalApplication | null> {
  const doc = await readJson<Record<string, unknown>>(applicationUrl(paths));
  if (!doc) return null;
  const requestId = String(doc["natfun:requestId"] ?? "");
  const ktpUrl = String(doc["natfun:ktpUrl"] ?? "");
  if (!requestId || !ktpUrl) return null;
  return { requestId, ktpUrl, created: String(doc["dcterms:created"] ?? "") };
}

async function readStatusDoc(
  webId: string,
  officialRoot: string,
): Promise<Record<string, unknown> | null> {
  const docId = await parentDocId(webId);
  return readJson<Record<string, unknown>>(statusUrl(officialRoot, docId));
}

export interface ApplicationDetail {
  status: ApplicationStatus;
  reason: string | null;
}

/** FR-ROLE: status + alasan penolakan pengajuan diturunkan dari application.jsonld (Pod sendiri)
 *  + dokumen parents/<docId> (Official Pod) — dibandingkan lewat requestId. */
export async function getApplicationDetail(
  webId: string,
  officialRoot: string,
  paths: UserPodPaths,
): Promise<ApplicationDetail> {
  const local = await readLocalApplication(paths);
  if (!local) return { status: "none", reason: null };

  const statusDoc = await readStatusDoc(webId, officialRoot);
  if (!statusDoc) return { status: "pending", reason: null };

  const requestId = String(statusDoc["natfun:requestId"] ?? "");
  if (requestId !== local.requestId) return { status: "pending", reason: null };

  const status = String(statusDoc["natfun:status"] ?? "");
  const reason =
    typeof statusDoc["natfun:reason"] === "string" && statusDoc["natfun:reason"].trim()
      ? statusDoc["natfun:reason"].trim()
      : null;
  if (status === "approved" || status === "rejected" || status === "revoked") {
    return { status, reason };
  }
  return { status: "pending", reason: null };
}

export async function getApplicationStatus(
  webId: string,
  officialRoot: string,
  paths: UserPodPaths,
): Promise<ApplicationStatus> {
  return (await getApplicationDetail(webId, officialRoot, paths)).status;
}

/** Pelamar mengunggah KTP + mengirim pengajuan. Ditolak bila status saat ini
 *  "pending" atau "approved". Bila POST ke parent-requests/ gagal, file KTP
 *  dan application.jsonld dibersihkan (best effort) sebelum error dilempar. */
export async function submitApplication(
  file: File,
  webId: string,
  paths: UserPodPaths,
  officialRoot: string,
): Promise<void> {
  const current = await getApplicationStatus(webId, officialRoot, paths);
  if (current === "pending") {
    throw new Error("Pengajuan Anda masih menunggu keputusan Admin.");
  }
  if (current === "approved") {
    throw new Error("Anda sudah disetujui sebagai Parent.");
  }

  validatePhotoFile(file, appConfig.maxPhotoBytes, appConfig.allowedPhotoTypes);
  const cleaned = await stripExif(file);
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const ktpUrl = `${paths.ktp}${uuid()}.${ext}`;
  const requestId = uuid();
  const created = new Date().toISOString();

  const photoRes = await fetch(ktpUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: cleaned,
  });
  if (!photoRes.ok) throw new Error(`Gagal menyimpan foto KTP: ${photoRes.status}`);

  try {
    await putJson(applicationUrl(paths), {
      "@context": jsonLdContext(),
      "@type": "natfun:ParentApplicationLocal",
      "natfun:requestId": requestId,
      "natfun:ktpUrl": ktpUrl,
      "dcterms:created": created,
    });
  } catch {
    await deleteResource(ktpUrl).catch(() => {});
    throw new Error("Gagal menyimpan catatan pengajuan di Pod Anda.");
  }

  try {
    await postJsonToContainer(`${officialRoot}parent-requests/`, {
      "@context": jsonLdContext(),
      "@type": "natfun:ParentRequest",
      "natfun:requestId": requestId,
      "natfun:applicantWebId": webId,
      "natfun:ktpUrl": ktpUrl,
      "dcterms:created": created,
    });
  } catch {
    await deleteResource(ktpUrl).catch(() => {});
    await deleteResource(applicationUrl(paths)).catch(() => {});
    throw new Error("Gagal mengirim pengajuan ke Admin. Coba lagi nanti.");
  }
}

/** Admin tidak punya hak tulis di Pod pelamar, jadi pelamarlah yang menghapus
 *  foto KTP + application.jsonld miliknya sendiri — hanya ketika dokumen
 *  status (Official Pod) memuat requestId yang SAMA dengan application lokal
 *  dan sudah diputuskan (approved/rejected). Dipanggil saat halaman "Jadi
 *  Parent" dibuka, dan fire-and-forget di loadAppState untuk semua role
 *  non-Admin (pelamar yang sudah jadi Parent tidak lagi membuka halaman itu).
 *  Tidak pernah melempar; tidak pernah mencatat URL/isi KTP. */
export async function cleanupOwnApplication(
  webId: string,
  paths: UserPodPaths,
  officialRoot: string,
): Promise<void> {
  try {
    const local = await readLocalApplication(paths);
    if (!local) return;

    const statusDoc = await readStatusDoc(webId, officialRoot);
    if (!statusDoc) return;
    if (String(statusDoc["natfun:requestId"] ?? "") !== local.requestId) return;

    const status = String(statusDoc["natfun:status"] ?? "");
    if (status !== "approved" && status !== "rejected") return;

    await deleteResource(local.ktpUrl).catch(() => {});
    await deleteResource(applicationUrl(paths)).catch(() => {});
  } catch {
    // Best effort — pembersihan tidak kritikal untuk login, dan kegagalannya
    // tidak boleh dicatat (bisa menyingkap keberadaan/URL file KTP).
  }
}

/** FR-MOD (Admin): daftar pengajuan Parent yang menunggu keputusan. */
export async function listPendingRequests(officialRoot: string): Promise<ParentRequestRecord[]> {
  const urls = await listContainer(`${officialRoot}parent-requests/`).catch(() => [] as string[]);
  const out: ParentRequestRecord[] = [];
  for (const url of urls) {
    const doc = await readJson<Record<string, unknown>>(url);
    if (!doc) continue;
    out.push({
      requestUrl: url,
      requestId: String(doc["natfun:requestId"] ?? ""),
      applicantWebId: String(doc["natfun:applicantWebId"] ?? ""),
      ktpUrl: String(doc["natfun:ktpUrl"] ?? ""),
      created: String(doc["dcterms:created"] ?? ""),
    });
  }
  return out;
}

/** Admin memutuskan satu pengajuan: tulis dokumen status (menimpa dokumen
 *  status lama milik pelamar yang sama, docId deterministik), lalu hapus
 *  dokumen pengajuan. Bila penulisan status gagal, dokumen pengajuan TIDAK
 *  dihapus (exception dari putJson menghentikan fungsi sebelum deleteResource). */
export async function decideRequest(
  officialRoot: string,
  request: ParentRequestRecord,
  decision: "approved" | "rejected",
  reason?: string,
): Promise<void> {
  const docId = await parentDocId(request.applicantWebId);
  const cleanReason = decision === "rejected" ? reason?.trim().slice(0, 200) || null : null;
  await putJson(statusUrl(officialRoot, docId), {
    "@context": jsonLdContext(),
    "@type": "natfun:ParentStatus",
    "natfun:parentWebId": request.applicantWebId,
    "natfun:status": decision,
    "natfun:requestId": request.requestId,
    "natfun:decidedAt": new Date().toISOString(),
    ...(cleanReason ? { "natfun:reason": cleanReason } : {}),
  });
  await deleteResource(request.requestUrl);
}

/** LANGKAH 6 (Admin): daftar Parent aktif (status "approved" di parents/). */
export async function listApprovedParents(
  officialRoot: string,
  deps: AdminDeps = defaultAdminDeps,
): Promise<ApprovedParent[]> {
  const urls = await deps.listUrls(`${officialRoot}parents/`).catch(() => [] as string[]);
  const out: ApprovedParent[] = [];
  for (const url of urls) {
    const doc = await deps.readDoc(url);
    if (!doc) continue;
    if (String(doc["natfun:status"] ?? "") !== "approved") continue;
    const parentWebId = String(doc["natfun:parentWebId"] ?? "");
    if (!parentWebId) continue;
    out.push({
      docId: url.split("/").pop()?.replace(".jsonld", "") ?? "",
      parentWebId,
      decidedAt: String(doc["natfun:decidedAt"] ?? ""),
    });
  }
  return out;
}

/** LANGKAH 6 (Admin): cabut status Parent — tulis ulang dokumen status MILIK
 *  SENDIRI (Official Pod) menjadi "revoked" (bukan dihapus), mempertahankan
 *  field lain (requestId dll.). resolveRole lalu memperlakukan WebID ini
 *  sebagai Child lagi, dan resolveParentOf (syarat "parent masih Parent")
 *  otomatis memutus setiap tautan child ke parent ini pada login berikutnya. */
export async function revokeParent(
  actor: Actor,
  officialRoot: string,
  parentWebId: string,
  deps: AdminDeps = defaultAdminDeps,
): Promise<void> {
  assertCan(actor, "moderate");

  const docId = await parentDocId(parentWebId);
  const url = statusUrl(officialRoot, docId);
  const doc = await deps.readDoc(url);
  if (!doc) {
    throw new Error("Dokumen status Parent ini tidak ditemukan.");
  }
  if (String(doc["natfun:status"] ?? "") !== "approved") {
    throw new Error("Hanya Parent berstatus approved yang bisa dicabut.");
  }

  await putJson(url, {
    ...doc,
    "natfun:status": "revoked",
    "natfun:revokedAt": new Date().toISOString(),
  });
}
