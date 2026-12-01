import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { listMyChildren, type MyChild } from "@/lib/family";
import { listChildActivity, listChildChats, type ActivityItem } from "@/lib/monitoring";
import { fetchProfile, fetchProfileCached, displayName, storageRootOf } from "@/lib/profile";
import { userPodPaths } from "@/lib/podInit";
import type { DirectMessage } from "@/lib/messages";

type Tab = "activity" | "chat";

function entryIdOf(observationUrl: string): string {
  return observationUrl.split("/").pop()?.replace(".jsonld", "") ?? "";
}

export default function Monitor() {
  const { state } = useAuth();
  const [children, setChildren] = useState<MyChild[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("activity");
  const [activity, setActivity] = useState<ActivityItem[] | null>(null);
  const [chats, setChats] = useState<DirectMessage[] | null>(null);
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadChildren = useCallback(async () => {
    if (!state?.podPaths) return;
    try {
      const kids = await listMyChildren(state.profile.webId, state.podPaths);
      setChildren(kids);
      const nm: Record<string, string> = {};
      for (const k of kids) {
        nm[k.childWebId] = displayName(await fetchProfile(k.childWebId));
      }
      setNames(nm);
      setSelected((prev) => prev ?? kids[0]?.childWebId ?? null);
    } catch {
      setError("Gagal memuat daftar anak.");
    }
  }, [state]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetch data eksternal di mount
    loadChildren();
  }, [loadChildren]);

  const loadDetail = useCallback(async () => {
    if (!state?.podPaths || !selected) return;
    setLoading(true);
    setError(null);
    setLocked(false);
    try {
      const prof = await fetchProfileCached(selected);
      const childStorage = storageRootOf(selected, prof.storage);
      const childPaths = userPodPaths(childStorage);
      const actor = { role: state.role, parentWebId: state.parentWebId };

      if (tab === "activity") {
        const result = await listChildActivity(
          actor,
          state.profile.webId,
          state.podPaths,
          selected,
          childPaths,
        );
        if (result.status === "locked") setLocked(true);
        else setActivity(result.data);
      } else {
        const result = await listChildChats(
          actor,
          state.profile.webId,
          state.podPaths,
          selected,
          childPaths,
        );
        if (result.status === "locked") setLocked(true);
        else setChats(result.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data pemantauan.");
    } finally {
      setLoading(false);
    }
  }, [state, selected, tab]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetch data eksternal saat ganti anak/tab
    loadDetail();
  }, [loadDetail]);

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="text-xl font-bold">Pantau Anak</h1>

      {children.length === 0 && !error && (
        <p className="rounded-lg bg-stone-100 p-4 text-stone-500">Anda belum punya anak terhubung.</p>
      )}

      {children.length > 1 && (
        <label className="block text-sm font-semibold">
          Pilih anak
          <select
            value={selected ?? ""}
            onChange={(e) => setSelected(e.target.value)}
            className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm font-normal"
          >
            {children.map((c) => (
              <option key={c.linkId} value={c.childWebId}>
                {names[c.childWebId] ?? c.childWebId}
              </option>
            ))}
          </select>
        </label>
      )}

      {children.length === 1 && (
        <p className="text-sm text-stone-500">
          Memantau <strong>{names[children[0].childWebId] ?? children[0].childWebId}</strong>.
        </p>
      )}

      {selected && (
        <div className="flex gap-1 border-b border-stone-200">
          <button
            onClick={() => setTab("activity")}
            className={`px-3 py-2 text-sm font-semibold ${
              tab === "activity" ? "border-b-2 border-leaf-600 text-leaf-700" : "text-stone-500"
            }`}
          >
            Aktivitas
          </button>
          <button
            onClick={() => setTab("chat")}
            className={`px-3 py-2 text-sm font-semibold ${
              tab === "chat" ? "border-b-2 border-leaf-600 text-leaf-700" : "text-stone-500"
            }`}
          >
            Chat
          </button>
        </div>
      )}

      {loading && <p className="text-sm text-stone-400">Memuat…</p>}

      {!loading && locked && (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
          Anak belum login ulang sejak tautan diterima; coba lagi nanti.
        </p>
      )}

      {error && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {!loading && !locked && selected && tab === "activity" && (
        <ul className="space-y-2">
          {(activity ?? []).map((item, i) => (
            <li key={i} className="rounded-xl bg-white p-3 text-sm shadow-sm">
              <p>
                {item.kind === "Like" ? "🤍 Menyukai " : "💬 Mengomentari "}
                <Link to={`/entry/${entryIdOf(item.targetUrl)}`} className="text-leaf-600 hover:underline">
                  entri ini
                </Link>
              </p>
              {item.content && <p className="mt-1 whitespace-pre-wrap break-words">{item.content}</p>}
              <p className="mt-1 text-xs text-stone-400">
                {item.published ? new Date(item.published).toLocaleString("id-ID") : ""}
              </p>
            </li>
          ))}
          {activity && activity.length === 0 && (
            <li className="rounded-lg bg-stone-100 p-4 text-stone-500">Belum ada aktivitas.</li>
          )}
        </ul>
      )}

      {!loading && !locked && selected && tab === "chat" && (
        <ul className="space-y-2">
          {(chats ?? []).map((m) => (
            <li key={m.id} className="rounded-xl bg-white p-3 text-sm shadow-sm">
              <p className="whitespace-pre-wrap break-words">{m.content}</p>
              <p className="mt-1 text-xs text-stone-400">
                {m.from.split("/")[2]} → {m.to.split("/")[2]} ·{" "}
                {m.published ? new Date(m.published).toLocaleString("id-ID") : ""}
              </p>
            </li>
          ))}
          {chats && chats.length === 0 && (
            <li className="rounded-lg bg-stone-100 p-4 text-stone-500">Belum ada chat.</li>
          )}
        </ul>
      )}
    </div>
  );
}
