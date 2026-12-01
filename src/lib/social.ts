import { readJson, putJson } from "@/lib/ldp";
import { fetchProfileCached, storageRootOf } from "@/lib/profile";
import { resolveParentOf, resolveRole } from "@/lib/appState";
import { assertCan, type Actor } from "@/lib/permissions";
import type { UserPodPaths } from "@/lib/podInit";

const base = (u: string) => u.split("#")[0];

export interface FollowItem {
  type?: string;
  object: string;
  published: string;
}

export interface FollowingList {
  "@context": string;
  "@type": "Collection";
  actor: string;
  items: FollowItem[];
}

/** FR-SOC-02: follow list di Pod follower. */
export async function readFollowingList(paths: UserPodPaths): Promise<FollowingList> {
  const doc = await readJson<FollowingList>(paths.following);
  if (doc && Array.isArray(doc.items)) return doc;
  return {
    "@context": "https://www.w3.org/ns/activitystreams",
    "@type": "Collection",
    actor: "",
    items: [],
  };
}

/** Periksa apakah WebID berhak bersosialisasi (follow/mutual/DM):
 *  Parent, atau Child yang tautan parent-nya terverifikasi dua sisi. */
export async function checkSocialEligibility(
  webId: string,
  officialRoot: string,
): Promise<{ eligible: boolean; reason?: string }> {
  const role = await resolveRole(webId, officialRoot);
  if (role === "Parent") return { eligible: true };
  if (role === "Admin") {
    return { eligible: false, reason: "pengguna ini berperan Admin. Hanya Parent dan Child tertaut yang dapat diikuti." };
  }
  try {
    const prof = await fetchProfileCached(webId);
    const storage = storageRootOf(webId, prof.storage);
    const parentWebId = await resolveParentOf(webId, officialRoot, storage);
    if (parentWebId) return { eligible: true };
  } catch {
    // fail-closed bila profil/Pod target tak terjangkau
  }
  return {
    eligible: false,
    reason: "pengguna ini berperan Child yang belum tertaut dengan Parent.",
  };
}

/** SOC-04: target follow harus Parent atau Child tertaut (linkedChild);
 *  Admin & unlinked Child ditolak. Caller juga dicek bila `actor` diberikan. */
export async function followUser(
  paths: UserPodPaths,
  actorWebId: string,
  targetWebId: string,
  officialRoot: string,
  opts?: { actor?: Actor },
): Promise<void> {
  if (opts?.actor) assertCan(opts.actor, "follow");
  const cleanTarget = targetWebId.trim();
  if (base(actorWebId) === base(cleanTarget)) {
    throw new Error("Tidak bisa mengikuti diri sendiri.");
  }
  const { eligible, reason } = await checkSocialEligibility(cleanTarget, officialRoot);
  if (!eligible) {
    throw new Error(`Tidak bisa mengikuti: ${reason}`);
  }
  const list = await readFollowingList(paths);
  if (list.items.some((i) => base(String(i.object ?? "")) === base(cleanTarget))) return;
  list.items.push({ object: cleanTarget, published: new Date().toISOString() });
  list.actor = actorWebId;
  await putJson(paths.following, list);
}

/** SOC-01: apakah aktor sudah mengikuti target? (untuk UI halaman entri) */
export async function isFollowing(paths: UserPodPaths, targetWebId: string): Promise<boolean> {
  const list = await readFollowingList(paths);
  return list.items.some((i) => base(String(i.object ?? "")) === base(targetWebId));
}

export async function unfollowUser(paths: UserPodPaths, targetWebId: string): Promise<void> {
  const list = await readFollowingList(paths);
  list.items = list.items.filter((i) => base(String(i.object ?? "")) !== base(targetWebId));
  await putJson(paths.following, list);
}

/**
 * FR-SOC-03: mutual dihitung saat tampil, bukan disimpan.
 * Membaca follow list milik `otherWebId` dan memeriksa apakah memuat `myWebId`.
 */
export async function isMutual(myWebId: string, otherWebId: string): Promise<boolean> {
  try {
    const otherProfile = await fetchProfileCached(otherWebId);
    const storage = storageRootOf(otherWebId, otherProfile.storage);
    const their = await readJson<FollowingList>(`${storage}natfun/social/following.jsonld`);
    if (!their || !Array.isArray(their.items)) return false;
    return their.items.some(
      (i) => base(String(i.object ?? "")) === base(myWebId),
    );
  } catch {
    return false;
  }
}

/** Verifikasi mutual dua arah: saya mengikuti target DAN target mengikuti saya. */
export async function areMutual(
  myPaths: UserPodPaths,
  myWebId: string,
  otherWebId: string,
): Promise<boolean> {
  if (!(await isFollowing(myPaths, otherWebId))) return false;
  return isMutual(myWebId, otherWebId);
}
