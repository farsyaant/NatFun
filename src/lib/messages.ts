import {
  postJsonToContainer,
  putJson,
  readJson,
  listContainer,
  uuid,
  jsonLdContext,
  deleteResource,
} from "@/lib/ldp";
import { assertCan, type Actor } from "@/lib/permissions";
import { areMutual, checkSocialEligibility } from "@/lib/social";
import { mapLimit } from "@/lib/concurrency";
import { appConfig } from "@/config/appConfig";
import type { UserPodPaths } from "@/lib/podInit";

const base = (u: string) => u.split("#")[0];

export interface DirectMessage {
  id: string;
  source?: "inbox" | "sent";
  from: string;
  to: string;
  content: string;
  attachment?: string;
  published: string;
}

export interface SendMessageParams {
  actor: Actor;
  senderWebId: string;
  senderPaths: UserPodPaths;
  recipientWebId: string;
  recipientStorage: string;
  officialRoot: string;
  content: string;
  attachmentUrl?: string;
}

function extractAttachment(raw: unknown): string | undefined {
  if (typeof raw === "string" && raw) return raw;
  if (raw && typeof raw === "object") {
    const id = (raw as Record<string, unknown>)["@id"];
    if (typeof id === "string" && id) return id;
  }
  return undefined;
}

/** Parser bersama: daftar DirectMessage dari satu container (inbox ATAU
 *  sent). Diekspor agar dipakai ulang oleh src/lib/monitoring.ts (LANGKAH 7)
 *  tanpa menduplikasi logika parsing — jangan duplikasi ini di tempat lain. */
export async function readMessageContainer(
  containerUrl: string,
  source?: "inbox" | "sent",
): Promise<DirectMessage[]> {
  const urls = await listContainer(containerUrl).catch(() => [] as string[]);
  const rows = await mapLimit(urls, 6, async (url) => ({
    url,
    doc: await readJson<Record<string, unknown>>(url),
  }));
  const out: DirectMessage[] = [];
  for (const { url, doc } of rows) {
    if (!doc) continue;
    out.push({
      id: url,
      ...(source ? { source } : {}),
      from: String(doc["as:attributedTo"] ?? doc["attributedTo"] ?? ""),
      to: String(doc["as:to"] ?? doc["to"] ?? ""),
      content: String(doc["as:content"] ?? doc["content"] ?? ""),
      attachment: extractAttachment(doc["as:attachment"] ?? doc["attachment"]),
      published: String(doc["as:published"] ?? doc["published"] ?? ""),
    });
  }
  out.sort((a, b) => a.published.localeCompare(b.published));
  return out;
}

export interface SendMessageDeps {
  checkEligibility: (
    webId: string,
    officialRoot: string,
  ) => Promise<{ eligible: boolean; reason?: string }>;
  areMutual: (
    senderPaths: UserPodPaths,
    senderWebId: string,
    recipientWebId: string,
  ) => Promise<boolean>;
}

const defaultSendDeps: SendMessageDeps = {
  checkEligibility: checkSocialEligibility,
  areMutual,
};

/** FR-DM-01/02/06: kirim DM hanya jika pengirim berhak chat (Parent / linkedChild),
 *  target eligible (Parent / linkedChild), dan kedua pihak saling mutual. */
export async function sendMessage(
  {
    actor,
    senderWebId,
    senderPaths,
    recipientWebId,
    recipientStorage,
    officialRoot,
    content,
    attachmentUrl,
  }: SendMessageParams,
  deps: SendMessageDeps = defaultSendDeps,
): Promise<void> {
  assertCan(actor, "chat");
  if (base(senderWebId) === base(recipientWebId)) {
    throw new Error("Tidak bisa mengirim pesan ke diri sendiri.");
  }
  const trimmed = content.trim();
  if (!trimmed) {
    throw new Error("Pesan tidak boleh kosong.");
  }
  const { eligible, reason } = await deps.checkEligibility(recipientWebId, officialRoot);
  if (!eligible) {
    throw new Error(`Tidak bisa mengirim pesan: ${reason}`);
  }
  if (!(await deps.areMutual(senderPaths, senderWebId, recipientWebId))) {
    throw new Error("Hanya pengguna yang saling mutual yang dapat saling mengirim pesan.");
  }

  const body = {
    "@context": "https://www.w3.org/ns/activitystreams",
    "@id": "#this",
    type: "Note",
    attributedTo: senderWebId,
    to: recipientWebId,
    content: trimmed.slice(0, appConfig.messageMaxLength),
    ...(attachmentUrl ? { attachment: attachmentUrl } : {}),
    published: new Date().toISOString(),
  };
  const inboxUrl = `${recipientStorage}natfun/inbox/`;
  await postJsonToContainer(inboxUrl, body);
  await putJson(`${senderPaths.sent}${uuid()}.jsonld`, body);
}

/** FR-DM-04: baca inbox; penerima memfilter mutual di level UI. */
export async function readInbox(myStorage: string): Promise<DirectMessage[]> {
  return readMessageContainer(`${myStorage}natfun/inbox/`, "inbox");
}

/** FR-DM-05: hapus pesan di inbox sendiri. */
export async function deleteMessage(messageUrl: string): Promise<void> {
  await deleteResource(messageUrl);
}

/** Baca sent copy (untuk tampilan percakapan dua arah). */
export async function readSent(paths: UserPodPaths): Promise<DirectMessage[]> {
  return readMessageContainer(paths.sent, "sent");
}

export { jsonLdContext };
