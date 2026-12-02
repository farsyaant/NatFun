import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { listMyChildren, type MyChild } from "@/lib/family";
import { listChildActivity, listChildChats, type ActivityItem } from "@/lib/monitoring";
import { fetchProfile, fetchProfileCached, displayName, storageRootOf } from "@/lib/profile";
import { userPodPaths } from "@/lib/podInit";
import type { DirectMessage } from "@/lib/messages";
import { ChatIcon, HeartIcon } from "@/components/Icons";
import BiomeBackdrop from "@/components/BiomeBackdrop";

type Tab = "activity" | "chat";

const base = (u: string) => u.split("#")[0];

function entryIdOf(observationUrl: string): string {
  return observationUrl.split("/").pop()?.replace(".jsonld", "") ?? "";
}

export default function Monitor() {
  const { state } = useAuth();
  const [children, setChildren] = useState<MyChild[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [chatNames, setChatNames] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("activity");
  const [activity, setActivity] = useState<ActivityItem[] | null>(null);
  const [chats, setChats] = useState<DirectMessage[] | null>(null);
  const [locked, setLocked] = useState(false);
  const [childrenLoading, setChildrenLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const catalogByUrl = useMemo(() => {
    const map = new Map<string, { id: string; localName: string; scientificName: string }>();
    for (const item of state?.catalog.items ?? []) {
      map.set(item.observationUrl, item);
      map.set(item.id, item);
    }
    return map;
  }, [state?.catalog.items]);

  const loadChildren = useCallback(async () => {
    if (!state?.podPaths) {
      setChildrenLoading(false);
      return;
    }
    try {
      const kids = await listMyChildren(state.profile.webId, state.podPaths);
      setChildren(kids);
      const profiles = await Promise.all(
        kids.map(async (k) => [k.childWebId, displayName(await fetchProfile(k.childWebId))] as const),
      );
      setNames(Object.fromEntries(profiles));
      setSelected((prev) => prev ?? kids[0]?.childWebId ?? null);
    } catch {
      setError("Gagal memuat daftar anak.");
    } finally {
      setChildrenLoading(false);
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
        if (result.status === "locked") {
          setLocked(true);
        } else {
          setChats(result.data);
          const participantIds = Array.from(
            new Set(result.data.flatMap((m) => [m.from, m.to]).filter(Boolean)),
          );
          const resolved = await Promise.all(
            participantIds.map(async (id) => {
              const p = await fetchProfileCached(id).catch(() => ({ webId: id, name: null, storage: null }));
              return [base(id), displayName(p)] as const;
            }),
          );
          setChatNames(Object.fromEntries(resolved));
        }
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

  const chatThreads = useMemo(() => {
    if (!chats || !selected) return [];
    const childBase = base(selected);
    const groups = new Map<string, { partnerWebId: string; partnerName: string; messages: DirectMessage[] }>();
    for (const m of chats) {
      const fromChild = base(m.from) === childBase;
      const partner = fromChild ? m.to : m.from;
      const key = base(partner);
      const existing = groups.get(key);
      if (existing) {
        existing.messages.push(m);
      } else {
        groups.set(key, {
          partnerWebId: partner,
          partnerName: chatNames[key] ?? partner,
          messages: [m],
        });
      }
    }
    return [...groups.values()];
  }, [chats, selected, chatNames]);

  const childDisplay = selected ? names[selected] ?? selected : "Anak";

  return (
    <BiomeBackdrop biome="default">
      <div className="mx-auto max-w-3xl space-y-4 p-4 pb-10">
        <div className="rounded-2xl border border-border bg-surface/95 p-5 backdrop-blur-xs">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Pantau Anak</h1>

          {children.length > 1 && (
            <label className="mt-3 block text-sm font-semibold text-ink">
              Pilih anak
              <select
                value={selected ?? ""}
                onChange={(e) => setSelected(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm font-normal text-ink"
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
            <p className="mt-1 text-sm text-ink-muted">
              Memantau <strong className="text-ink">{names[children[0].childWebId] ?? children[0].childWebId}</strong>.
            </p>
          )}
        </div>

        {!childrenLoading && children.length === 0 && !error && (
          <div className="rounded-xl border border-border bg-surface/95 p-5 text-sm text-ink-muted backdrop-blur-xs">
            <p>Anda belum punya anak terhubung.</p>
            <Link to="/family" className="mt-2 inline-block font-semibold text-coastal-700 hover:underline">
              Kelola tautan di Keluarga →
            </Link>
          </div>
        )}

        {selected && (
          <div
            role="tablist"
            aria-label="Kategori pemantauan"
            className="flex gap-1 rounded-t-xl border-b border-border bg-surface/95 px-2 backdrop-blur-xs"
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                setTab((cur) => (cur === "activity" ? "chat" : "activity"));
              }
            }}
          >
          <button
            id="monitor-tab-activity"
            type="button"
            role="tab"
            aria-selected={tab === "activity"}
            aria-controls="monitor-panel-activity"
            tabIndex={tab === "activity" ? 0 : -1}
            onClick={() => setTab("activity")}
            className={`min-h-[44px] px-4 py-2 text-sm font-semibold transition-colors ${
              tab === "activity"
                ? "border-b-2 border-coastal-600 text-coastal-700"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Aktivitas
          </button>
          <button
            id="monitor-tab-chat"
            type="button"
            role="tab"
            aria-selected={tab === "chat"}
            aria-controls="monitor-panel-chat"
            tabIndex={tab === "chat" ? 0 : -1}
            onClick={() => setTab("chat")}
            className={`min-h-[44px] px-4 py-2 text-sm font-semibold transition-colors ${
              tab === "chat"
                ? "border-b-2 border-coastal-600 text-coastal-700"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Chat
          </button>
        </div>
      )}

      {loading && (
        <div className="space-y-2" aria-busy="true">
          <p className="sr-only">Memuat data pemantauan…</p>
          <div className="h-16 animate-pulse rounded-xl border border-border bg-surface" />
          <div className="h-16 animate-pulse rounded-xl border border-border bg-surface" />
        </div>
      )}

      {!loading && locked && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warn-300 bg-warn-50 p-4 text-sm text-bark-700"
        >
          <div className="space-y-1">
            <p className="font-medium">
              Anak belum login ulang sejak tautan diterima sehingga akses baca Pod belum aktif.
            </p>
            <Link to="/family" className="inline-block text-xs font-semibold text-coastal-700 hover:underline">
              Periksa status tautan di Keluarga →
            </Link>
          </div>
          <button
            type="button"
            onClick={() => void loadDetail()}
            className="min-h-[44px] shrink-0 rounded-md border border-bark-300 bg-surface px-3.5 py-2 text-xs font-semibold text-bark-700 hover:bg-warn-100"
          >
            Muat ulang
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
          {error}
        </p>
      )}

      {!loading && !locked && selected && tab === "activity" && (
        <ul
          id="monitor-panel-activity"
          role="tabpanel"
          aria-labelledby="monitor-tab-activity"
          className="space-y-2"
        >
          {(activity ?? []).map((item, i) => {
            const id = entryIdOf(item.targetUrl);
            const match = catalogByUrl.get(item.targetUrl) ?? catalogByUrl.get(id);
            const label = match
              ? `${match.localName} (${match.scientificName})`
              : id
                ? `Observasi #${id.slice(0, 8)}`
                : "Observasi katalog";

            return (
              <li
                key={`${item.kind}-${item.targetUrl}-${item.published}-${i}`}
                className="rounded-xl border border-border bg-surface p-3.5 text-sm"
              >
                <p className="flex flex-wrap items-center gap-1.5 text-ink">
                  {item.kind === "Like" ? (
                    <>
                      <HeartIcon className="h-4 w-4 shrink-0 text-bark-600" />
                      <span>Menyukai </span>
                    </>
                  ) : (
                    <>
                      <ChatIcon className="h-4 w-4 shrink-0 text-coastal-600" />
                      <span>Mengomentari </span>
                    </>
                  )}
                  <Link
                    to={`/entry/${encodeURIComponent(id)}`}
                    className="font-semibold text-coastal-700 hover:underline"
                  >
                    {label}
                  </Link>
                </p>
                {item.content && <p className="mt-1 whitespace-pre-wrap break-words text-ink">{item.content}</p>}
                <p className="mt-1 text-xs text-ink-subtle tabular-nums">
                  {item.published ? new Date(item.published).toLocaleString("id-ID") : ""}
                </p>
              </li>
            );
          })}
          {activity && activity.length === 0 && (
            <li className="rounded-lg border border-border bg-surface-subtle p-4 text-sm text-ink-muted">
              Belum ada aktivitas.
            </li>
          )}
        </ul>
      )}

      {!loading && !locked && selected && tab === "chat" && (
        <div
          id="monitor-panel-chat"
          role="tabpanel"
          aria-labelledby="monitor-tab-chat"
          className="space-y-4"
        >
          <p className="text-xs text-ink-subtle">
            Percakapan dikelompokkan berdasarkan lawan bicara. Pesan langsung tersimpan di Solid Pod dan tidak
            terenkripsi end-to-end.
          </p>
          {chatThreads.map((thread) => (
            <section key={thread.partnerWebId} className="rounded-xl border border-border bg-surface p-3.5">
              <div className="mb-2 border-b border-border pb-2">
                <h2 className="text-sm font-semibold text-ink">
                  Percakapan dengan {thread.partnerName}
                </h2>
                {thread.partnerName !== thread.partnerWebId && (
                  <p className="truncate text-xs text-ink-subtle">{thread.partnerWebId}</p>
                )}
              </div>
              <ul className="space-y-2">
                {thread.messages.map((m) => {
                  const isFromChild = base(m.from) === base(selected);
                  const senderLabel = isFromChild ? childDisplay : thread.partnerName;
                  return (
                    <li
                      key={m.id}
                      className={`rounded-lg border p-2.5 text-sm ${
                        isFromChild ? "border-coastal-200 bg-coastal-50/60" : "border-border bg-canvas"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-subtle">
                        <span className="font-semibold text-ink-muted">{senderLabel}</span>
                        <span className="tabular-nums">
                          {m.published ? new Date(m.published).toLocaleString("id-ID") : ""}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap break-words text-ink">{m.content}</p>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {chats && chats.length === 0 && (
            <p className="rounded-lg border border-border bg-surface/95 p-4 text-sm text-ink-muted backdrop-blur-xs">
              Belum ada chat.
            </p>
          )}
        </div>
      )}
      </div>
    </BiomeBackdrop>
  );
}
