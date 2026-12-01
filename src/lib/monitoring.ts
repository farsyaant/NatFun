import { listContainer, readJson } from "@/lib/ldp";
import { fetch } from "@/lib/auth";
import { assertCan, type Actor } from "@/lib/permissions";
import { listMyChildren, type MyChild } from "@/lib/family";
import { readMessageContainer, type DirectMessage } from "@/lib/messages";
import type { UserPodPaths } from "@/lib/podInit";

/**
 * LANGKAH 7: pemantauan Parent atas suka/komentar/chat anak yang TERTAUT.
 * Suka/Note ditulis ke Pod AKTOR (activities/likes, activities/comments),
 * bukan ke pod pemilik entri — jadi tidak ada log aktivitas baru di sini,
 * hanya membaca container yang sudah ada di Pod anak sendiri.
 *
 * Prinsip: hanya untuk anak yang benar-benar terverifikasi di listMyChildren
 * milik parent (dicek DI DALAM fungsi, bukan hanya UI). 401/403 dari Pod anak
 * (mis. anak belum login ulang sejak tautan diterima, ACL readAgents belum
 * terpasang) menghasilkan {status:"locked"} — BUKAN error; kegagalan
 * jaringan lain tetap dilempar sebagai error biasa.
 */

const base = (u: string): string => u.split("#")[0];
const MAX_ITEMS = 100;

export interface MonitorDeps {
  probe: (url: string) => Promise<{ ok: boolean; status: number }>;
  listUrls: (container: string) => Promise<string[]>;
  readDoc: (url: string) => Promise<Record<string, unknown> | null>;
  readMessages: (containerUrl: string) => Promise<DirectMessage[]>;
  listMyChildren: (parentWebId: string, parentPaths: UserPodPaths) => Promise<MyChild[]>;
}

const defaultMonitorDeps: MonitorDeps = {
  probe: (url) => fetch(url, { method: "GET" }),
  listUrls: listContainer,
  readDoc: (u) => readJson<Record<string, unknown>>(u),
  readMessages: readMessageContainer,
  listMyChildren,
};

export type MonitorResult<T> = { status: "ok"; data: T } | { status: "locked" };

export interface ActivityItem {
  kind: "Like" | "Note";
  targetUrl: string;
  content?: string;
  published: string;
}

function isLocked(probe: { ok: boolean; status: number }): boolean {
  return probe.status === 401 || probe.status === 403;
}

/** Fail-closed: anak yang diminta HARUS ada di daftar anak terverifikasi
 *  milik parent ini (bukan sekadar diteruskan dari UI). */
async function assertIsMyChild(
  parentWebId: string,
  parentPaths: UserPodPaths,
  childWebId: string,
  deps: MonitorDeps,
): Promise<void> {
  const children = await deps.listMyChildren(parentWebId, parentPaths);
  if (!children.some((c) => base(c.childWebId) === base(childWebId))) {
    throw new Error("Anak ini tidak tertaut dengan Anda.");
  }
}

/** Suka + komentar anak, digabung dan diurutkan terbaru dulu, dibatasi 100. */
export async function listChildActivity(
  actor: Actor,
  parentWebId: string,
  parentPaths: UserPodPaths,
  childWebId: string,
  childPaths: UserPodPaths,
  deps: MonitorDeps = defaultMonitorDeps,
): Promise<MonitorResult<ActivityItem[]>> {
  assertCan(actor, "monitorChildren");
  await assertIsMyChild(parentWebId, parentPaths, childWebId, deps);

  const likesProbe = await deps.probe(childPaths.activitiesLikes);
  if (isLocked(likesProbe)) return { status: "locked" };
  const commentsProbe = await deps.probe(childPaths.activitiesComments);
  if (isLocked(commentsProbe)) return { status: "locked" };

  const [likeUrls, noteUrls] = await Promise.all([
    deps.listUrls(childPaths.activitiesLikes).catch(() => [] as string[]),
    deps.listUrls(childPaths.activitiesComments).catch(() => [] as string[]),
  ]);

  const items: ActivityItem[] = [];
  for (const url of likeUrls) {
    const doc = await deps.readDoc(url);
    if (!doc) continue;
    items.push({
      kind: "Like",
      targetUrl: String(doc["as:object"] ?? doc["object"] ?? ""),
      published: String(doc["as:published"] ?? doc["published"] ?? ""),
    });
  }
  for (const url of noteUrls) {
    const doc = await deps.readDoc(url);
    if (!doc) continue;
    const content =
      typeof doc["as:content"] === "string"
        ? (doc["as:content"] as string)
        : typeof doc["content"] === "string"
          ? (doc["content"] as string)
          : undefined;
    items.push({
      kind: "Note",
      targetUrl: String(doc["as:inReplyTo"] ?? doc["inReplyTo"] ?? ""),
      content,
      published: String(doc["as:published"] ?? doc["published"] ?? ""),
    });
  }

  items.sort((a, b) => b.published.localeCompare(a.published)); // terbaru dulu
  return { status: "ok", data: items.slice(0, MAX_ITEMS) };
}

/** Chat anak (inbox + sent), memakai parser messages.ts apa adanya. */
export async function listChildChats(
  actor: Actor,
  parentWebId: string,
  parentPaths: UserPodPaths,
  childWebId: string,
  childPaths: UserPodPaths,
  deps: MonitorDeps = defaultMonitorDeps,
): Promise<MonitorResult<DirectMessage[]>> {
  assertCan(actor, "monitorChildren");
  await assertIsMyChild(parentWebId, parentPaths, childWebId, deps);

  const inboxProbe = await deps.probe(childPaths.inbox);
  if (isLocked(inboxProbe)) return { status: "locked" };
  const sentProbe = await deps.probe(childPaths.sent);
  if (isLocked(sentProbe)) return { status: "locked" };

  const [inbox, sent] = await Promise.all([
    deps.readMessages(childPaths.inbox),
    deps.readMessages(childPaths.sent),
  ]);

  const merged = [...inbox, ...sent].sort((a, b) => b.published.localeCompare(a.published));
  return { status: "ok", data: merged.slice(0, MAX_ITEMS) };
}
