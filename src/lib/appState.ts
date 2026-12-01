import { appConfig } from "@/config/appConfig";
import { fetchProfile, fetchProfileCached, storageRootOf, type ProfileInfo } from "@/lib/profile";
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

export type ParentOfDeps = RoleDeps & {
  findStorage: (webId: string) => Promise<string | null>;
};

const defaultParentOfDeps: ParentOfDeps = {
  ...defaultDeps,
  findStorage: async (webId: string) => {
    try {
      const prof = await fetchProfileCached(webId);
      return storageRootOf(webId, prof.storage);
    } catch {
      return null;
    }
  },
};

/** LANGKAH 5: tautan child→parent AKTIF hanya bila bisa diverifikasi dari DUA
 *  sisi otoritatif — permintaan di Pod CHILD sendiri (family/requests/) dan
 *  keputusan "accepted" di Pod PARENT sendiri (family/acceptances/) — dan
 *  parent tersebut MASIH berperan Parent sekarang (resolveRole), sehingga
 *  pencabutan status Parent oleh Admin otomatis memutus tautan pada login
 *  berikutnya. Indeks di ${officialRoot}child-links/ tidak pernah dipercaya
 *  langsung. Fail-closed: error apa pun pada satu kandidat dilewati; error
 *  pada langkah awal (listUrls) → null. Lebih dari satu kandidat yang lolos
 *  → dipilih yang dcterms:created tertua. */
export async function resolveParentOf(
  webId: string,
  officialRoot: string,
  ownStorage: string,
  deps: ParentOfDeps = defaultParentOfDeps,
): Promise<string | null> {
  let reqUrls: string[];
  try {
    reqUrls = await deps.listUrls(`${natfunRoot(ownStorage)}family/requests/`);
  } catch {
    return null;
  }

  const candidates: Array<{ parentWebId: string; created: string }> = [];
  for (const reqUrl of reqUrls) {
    try {
      const req = await deps.readDoc(reqUrl);
      if (!req) continue;
      const linkId = String(req["natfun:linkId"] ?? "");
      const childWebId = String(req["natfun:childWebId"] ?? "");
      const parentWebId = String(req["natfun:parentWebId"] ?? "");
      if (!linkId || !parentWebId) continue;
      if (base(childWebId) !== base(webId)) continue;

      const parentStorage = await deps.findStorage(parentWebId);
      if (!parentStorage) continue;

      const decision = await deps.readDoc(
        `${natfunRoot(parentStorage)}family/acceptances/${linkId}.jsonld`,
      );
      if (!decision) continue;
      if (String(decision["natfun:status"] ?? "") !== "accepted") continue;
      if (String(decision["natfun:linkId"] ?? "") !== linkId) continue;
      if (base(String(decision["natfun:childWebId"] ?? "")) !== base(webId)) continue;
      if (base(String(decision["natfun:parentWebId"] ?? "")) !== base(parentWebId)) continue;

      if ((await resolveRole(parentWebId, officialRoot, deps)) !== "Parent") continue;

      candidates.push({ parentWebId, created: String(req["dcterms:created"] ?? "") });
    } catch {
      // kegagalan satu kandidat (mis. Pod parent tak terjangkau) → lewati
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.created.localeCompare(b.created));
  return candidates[0].parentWebId;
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
