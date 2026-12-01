import { appConfig } from "@/config/appConfig";
import { fetchProfile, storageRootOf, type ProfileInfo } from "@/lib/profile";
import { initUserPod, initOfficialPod, natfunRoot, findStorageOf, userPodPaths } from "@/lib/podInit";
import { listContainer, readJson } from "@/lib/ldp";
import { cleanupOwnApplication } from "@/lib/parentApplication";
import type { CatalogIndex } from "@/lib/vocab";

export type Role = "Child" | "Parent" | "Admin";

function emptyCatalog(): CatalogIndex {
  return {
    "@context": { as: "https://www.w3.org/ns/activitystreams" },
    "@type": "Collection",
    items: [],
  };
}

export interface AppState {
  profile: ProfileInfo;
  role: Role;
  storage: string | null;
  podPaths: ReturnType<typeof userPodPaths> | null;
  officialRoot: string | null;
  parentWebId: string | null; 
  catalog: CatalogIndex;
  isNewPod: boolean;
}

/** Official root dari WebID admin (A-04). */
export async function locateOfficialPod(): Promise<string> {
  const adminProfile = await fetchProfile(appConfig.adminWebId);
  const storage = await findStorageOf(appConfig.adminWebId, adminProfile.storage);
  return natfunRoot(storage);
}
const base = (u: string) => u.split("#")[0];

type RoleDeps = {
  listUrls: (container: string) => Promise<string[]>;
  readDoc: (url: string) => Promise<Record<string, unknown> | null>;
};
const defaultDeps: RoleDeps = {
  listUrls: listContainer,
  readDoc: (u) => readJson<Record<string, unknown>>(u),
};

/** FR-ROLE-01: Admin (env) → Parent (dokumen "approved" di Official Pod) → Child.
 *  Fail-closed: error apa pun berarti Child, bukan Parent. */
export async function resolveRole(
  webId: string,
  officialRoot: string,
  deps: RoleDeps = defaultDeps,
): Promise<Role> {
  if (base(webId) === base(appConfig.adminWebId)) return "Admin";
  try {
    const urls = await deps.listUrls(`${officialRoot}parents/`);
    for (const url of urls) {
      const doc = await deps.readDoc(url);
      if (!doc) continue;
      if (base(String(doc["natfun:parentWebId"] ?? "")) !== base(webId)) continue;
      if (String(doc["natfun:status"] ?? "") === "approved") return "Parent";
    }
  } catch {
    // container belum ada / tidak terjangkau → Child
  }
  return "Child";
}

export async function resolveParentOf(
  webId: string,
  officialRoot: string,
  ownStorage: string,
  deps: RoleDeps = defaultDeps,
): Promise<string | null> {
  try {
    const links = await deps.listUrls(`${officialRoot}child-links/`);
    for (const linkUrl of links) {
      const link = await deps.readDoc(linkUrl);
      if (!link) continue;
      if (base(String(link["natfun:childWebId"] ?? "")) !== base(webId)) continue;
      const status = String(link["natfun:status"] ?? "pending");
      const parent = String(link["natfun:parentWebId"] ?? "") || null;
      if (status === "accepted") return parent;
      if (status === "pending") {
        const linkId = String(
          link["natfun:linkId"] ?? linkUrl.split("/").pop()?.replace(".jsonld", "") ?? "",
      );
        if (!linkId) continue;
        const acc = await deps.readDoc(`${natfunRoot(ownStorage)}family/acceptances/${linkId}.jsonld`);
        if (acc && String(acc["natfun:linkId"] ?? "") === linkId) return parent;
      }
    }
  } catch {}
  return null;
}

export async function loadCatalog(officialRoot: string): Promise<CatalogIndex> {
  const idx = await readJson<CatalogIndex>(`${officialRoot}catalog/index.jsonld`);
  if (idx && Array.isArray(idx.items)) return idx;
  return {
    "@context": { as: "https://www.w3.org/ns/activitystreams" },
    "@type": "Collection",
    items: [],
  };
}

/** Muat seluruh state aplikasi setelah login; inisialisasi Pod bila perlu. */
export async function loadAppState(webId: string): Promise<AppState> {
  const profile = await fetchProfile(webId);
  const storage = await findStorageOf(webId, profile.storage).catch(() => null);
  if (!storage) {
    throw new Error(
      "Storage Pod tidak dapat ditemukan. Pastikan profil WebID Anda memiliki pim:storage, atau cek izin server.",
    );
  }
  // Toleran: Official Pod mungkin belum dikonfigurasi (A-04) — jangan blokir login.
  const officialRoot = await locateOfficialPod().catch((e) => {
    console.warn(
      "[NatFun] Official Pod tidak dapat diakses (fitur katalog/moderasi nonaktif):",
      e instanceof Error ? e.message : e,
    );
    return null;
  });
  const role: Role = officialRoot ? await resolveRole(webId, officialRoot) : "Child";
  const parentWebId =
    role === "Child" && officialRoot ? await resolveParentOf(webId, officialRoot, storage) : null;

  // Diagnostik: user memiliki Pod yang sama dengan Official Pod tapi bukan Admin → .env salah/stale
  if (role !== "Admin" && officialRoot) {
    const officialOrigin = new URL(officialRoot).origin;
    const myOrigin = new URL(storage).origin;
    if (officialOrigin === myOrigin) {
      console.warn(
        `[NatFun] Pod Anda (${storage}) adalah Official Pod, tetapi WebID Anda bukan adminWebId di config. ` +
          `Cek VITE_NATFUN_ADMIN_WEBID (harus persis: ${appConfig.adminWebId}) dan RESTART dev server.`,
      );
    }
  }
  console.info(`[NatFun] Login: ${webId} — peran: ${role} — storage: ${storage}`);
  let isNewPod = false;

  const podPaths = userPodPaths(storage);

  if (role === "Admin") {
    isNewPod = await initOfficialPod(webId, storage);
  } else {
    isNewPod = await initUserPod(webId, storage, parentWebId);
    // LANGKAH 4: bersihkan KTP + application.jsonld sendiri bila sudah
    // diputuskan (approved/rejected) — fire-and-forget: pelamar yang baru
    // disetujui jadi Parent tidak akan membuka halaman pengajuan lagi untuk
    // memicu pembersihan ini secara eksplisit.
    if (officialRoot) {
      void cleanupOwnApplication(webId, podPaths, officialRoot).catch(() => {});
    }
  }

  const catalog = officialRoot ? await loadCatalog(officialRoot) : emptyCatalog();

  return {
    profile,
    role,
    storage,
    podPaths,
    officialRoot,
    parentWebId,
    catalog,
    isNewPod,
  };
}

export { storageRootOf };
