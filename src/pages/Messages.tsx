import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import {
  deleteMessage,
  readInbox,
  readSent,
  sendMessage,
  type DirectMessage,
} from "@/lib/messages";
import { checkSocialEligibility, isMutual, readFollowingList } from "@/lib/social";
import { fetchProfileCached, displayName, storageRootOf } from "@/lib/profile";
import { mapLimit } from "@/lib/concurrency";
import { appConfig } from "@/config/appConfig";

interface MutualPeer {
  key: string;
  webId: string;
  name: string;
  storage: string;
}

interface ShareState {
  shareUrl?: string;
  shareLabel?: string;
}

export default function Messages() {
  const { state } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navState = (location.state as ShareState | null) ?? null;

  const [inbox, setInbox] = useState<DirectMessage[]>([]);
  const [sent, setSent] = useState<DirectMessage[]>([]);
  const [peers, setPeers] = useState<MutualPeer[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const incomingShareUrl = navState?.shareUrl ?? searchParams.get("share");
  const [dismissedShare, setDismissedShare] = useState<string | null>(null);
  const shareUrl =
    incomingShareUrl && incomingShareUrl !== dismissedShare ? incomingShareUrl : null;
  const shareLabel = shareUrl ? (navState?.shareLabel ?? null) : null;

  const storage = state?.storage ?? null;
  const podPaths = state?.podPaths ?? null;
  const officialRoot = state?.officialRoot ?? null;
  const myWebId = state?.profile.webId ?? "";
  const loadSeq = useRef(0);

  // FR-DM-04: hanya tampilkan pesan & kontak dari mutual aktif (Parent / linkedChild)
  const load = useCallback(async () => {
    if (!storage || !podPaths) return;
    const seq = ++loadSeq.current;
    try {
      const [ibx, snt, following] = await Promise.all([
        readInbox(storage),
        readSent(podPaths),
        readFollowingList(podPaths),
      ]);
      const peerMap = new Map<string, MutualPeer>();

      await mapLimit(following.items, 6, async (item) => {
        const target = String(item.object);
        const key = target.split("#")[0];
        if (!key || peerMap.has(key)) return;
        const mutual = await isMutual(myWebId, target);
        if (!mutual) return;
        if (officialRoot) {
          const elig = await checkSocialEligibility(target, officialRoot);
          if (!elig.eligible) return;
        }
        try {
          const p = await fetchProfileCached(target);
          peerMap.set(key, {
            key,
            webId: target,
            name: displayName(p),
            storage: storageRootOf(target, p.storage),
          });
        } catch {
          peerMap.set(key, {
            key,
            webId: target,
            name: target,
            storage: storageRootOf(target, null),
          });
        }
      });

      if (seq !== loadSeq.current) return;
      setPeers([...peerMap.values()]);
      setInbox(ibx.filter((m) => peerMap.has(m.from.split("#")[0])));
      setSent(snt.filter((m) => peerMap.has(m.to.split("#")[0])));
      setError(null);
    } catch {
      if (seq === loadSeq.current) setError("Gagal memuat pesan.");
    }
  }, [storage, podPaths, officialRoot, myWebId]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetch data eksternal di mount
    load();
    const t = setInterval(load, appConfig.messagePollMs); // FR-DM-07
    return () => clearInterval(t);
  }, [load]);

  const conversations = useMemo(() => {
    const myKey = myWebId.split("#")[0];
    const byPeer = new Map<string, DirectMessage[]>();
    for (const peer of peers) byPeer.set(peer.key, []);

    for (const m of [...inbox, ...sent]) {
      const peer = m.from.split("#")[0] === myKey ? m.to : m.from;
      const k = peer.split("#")[0];
      const list = byPeer.get(k);
      if (list) list.push(m);
    }
    for (const msgs of byPeer.values()) {
      msgs.sort((a, b) => a.published.localeCompare(b.published));
    }

    const peerByKey = new Map(peers.map((p) => [p.key, p]));
    return [...byPeer.entries()]
      .map(([key, msgs]) => ({ peer: peerByKey.get(key)!, msgs }))
      .sort((a, b) => {
        const ta = a.msgs.at(-1)?.published ?? "";
        const tb = b.msgs.at(-1)?.published ?? "";
        if (ta !== tb) return tb.localeCompare(ta);
        return a.peer.name.localeCompare(b.peer.name);
      });
  }, [peers, inbox, sent, myWebId]);

  const activePeer = useMemo(
    () => (active ? peers.find((p) => p.key === active) ?? null : null),
    [active, peers],
  );

  const thread = useMemo(
    () => (active ? conversations.find((c) => c.peer.key === active)?.msgs ?? [] : []),
    [active, conversations],
  );

  const send = async () => {
    if (!state?.podPaths || !state.officialRoot || !activePeer || !text.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const actor = { role: state.role, parentWebId: state.parentWebId };
      await sendMessage({
        actor,
        senderWebId: state.profile.webId,
        senderPaths: state.podPaths,
        recipientWebId: activePeer.webId,
        recipientStorage: activePeer.storage,
        officialRoot: state.officialRoot,
        content: text,
        attachmentUrl: shareUrl ?? undefined,
      });
      setText("");
      if (shareUrl) setDismissedShare(shareUrl);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengirim pesan.");
    } finally {
      setSending(false);
    }
  };

  const remove = async (msgUrl: string) => {
    setError(null);
    try {
      await deleteMessage(msgUrl);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menghapus pesan.");
    }
  };

  return (
    <div className="mx-auto grid h-full max-w-4xl gap-4 p-4 md:grid-cols-[240px_1fr]">
      <aside className="space-y-2 overflow-auto">
        <h1 className="text-lg font-bold">Pesan</h1>
        <p className="text-xs text-stone-400">
          Hanya mutual. Tidak terenkripsi end-to-end (FR-DM-08).
        </p>
        {conversations.map(({ peer, msgs }) => (
          <button
            key={peer.key}
            onClick={() => {
              setActive(peer.key);
              setError(null);
            }}
            className={`w-full rounded-xl p-3 text-left text-sm ${
              active === peer.key ? "bg-leaf-100" : "bg-white shadow-sm hover:bg-stone-50"
            }`}
          >
            <p className="font-semibold">{peer.name}</p>
            <p className="truncate text-xs text-stone-400">
              {msgs.at(-1)?.content ?? "Mulai percakapan…"}
            </p>
          </button>
        ))}
        {conversations.length === 0 && (
          <p className="rounded-lg bg-stone-100 p-3 text-sm text-stone-500">
            Belum ada percakapan. Saling ikuti (mutual) di menu Mengikuti untuk berkirim pesan.
          </p>
        )}
      </aside>

      <section className="flex flex-col rounded-xl bg-white shadow-sm">
        {error && (
          <p role="alert" className="m-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        {shareUrl && (
          <div className="mx-3 mt-3 flex items-center justify-between gap-2 rounded-lg bg-leaf-50 px-3 py-2 text-xs text-leaf-700">
            <span className="truncate">
              📎 Membagikan: <strong>{shareLabel ?? shareUrl}</strong>
            </span>
            <button
              type="button"
              onClick={() => setDismissedShare(shareUrl)}
              className="shrink-0 font-semibold hover:underline"
            >
              Batal
            </button>
          </div>
        )}
        {!activePeer ? (
          <p className="m-auto text-stone-400">
            {shareUrl ? "Pilih mutual untuk membagikan entri ini." : "Pilih percakapan."}
          </p>
        ) : (
          <>
            <div className="flex-1 space-y-2 overflow-auto p-4">
              {thread.map((m) => {
                const mine = m.from.split("#")[0] === state?.profile.webId.split("#")[0];
                const entryId = m.attachment?.split("/").pop()?.replace(".jsonld", "") ?? "";
                return (
                  <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[70%] rounded-2xl px-3 py-2 text-sm ${
                        mine ? "bg-leaf-600 text-white" : "bg-stone-100"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{m.content}</p>
                      {m.attachment && entryId && (
                        <Link
                          to={`/entry/${encodeURIComponent(entryId)}`}
                          className="mt-1 block text-xs underline opacity-80"
                        >
                          📎 lihat entri
                        </Link>
                      )}
                      <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] opacity-60">
                        <span>{new Date(m.published).toLocaleTimeString("id-ID")}</span>
                        {m.source === "inbox" && (
                          <button
                            type="button"
                            aria-label="Hapus pesan"
                            onClick={() => void remove(m.id)}
                            className="underline hover:opacity-100"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex gap-2 border-t border-stone-200 p-3">
              <input
                value={text}
                maxLength={appConfig.messageMaxLength}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void send()}
                placeholder="Tulis pesan…"
                className="flex-1 rounded-md border border-stone-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => void send()}
                disabled={sending || !text.trim()}
                className="rounded-md bg-leaf-600 px-4 text-sm font-semibold text-white hover:bg-leaf-700 disabled:opacity-50"
              >
                {sending ? "Mengirim…" : "Kirim"}
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
