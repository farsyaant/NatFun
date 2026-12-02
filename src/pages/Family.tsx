import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  getMyLinkState,
  requestParentLink,
  cancelMyPendingRequest,
  listIncomingRequests,
  decideLink,
  disconnectChild,
  listMyChildren,
  type LinkState,
  type IncomingRequest,
  type MyChild,
} from "@/lib/family";
import { fetchProfile, displayName } from "@/lib/profile";

export default function Family() {
  const { state } = useAuth();
  const [webId, setWebId] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [linkState, setLinkState] = useState<LinkState | null>(null);
  const [parentName, setParentName] = useState<string | null>(null);

  const [incoming, setIncoming] = useState<IncomingRequest[]>([]);
  const [children, setChildren] = useState<MyChild[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [confirmingLinkId, setConfirmingLinkId] = useState<string | null>(null);

  const role = state?.role;

  const load = useCallback(async () => {
    if (!state?.podPaths || !state.officialRoot) {
      setLoading(false);
      return;
    }
    try {
      if (role === "Child") {
        const ls = await getMyLinkState(state.profile.webId, state.podPaths, state.officialRoot);
        setLinkState(ls);
        const target = state.parentWebId ?? ls.link?.parentWebId;
        if (target) setParentName(displayName(await fetchProfile(target)));
      } else if (role === "Parent") {
        const [reqs, kids] = await Promise.all([
          listIncomingRequests(state.profile.webId, state.podPaths, state.officialRoot),
          listMyChildren(state.profile.webId, state.podPaths),
        ]);
        setIncoming(reqs);
        setChildren(kids);
        const ids = Array.from(new Set([...reqs.map((r) => r.childWebId), ...kids.map((k) => k.childWebId)]));
        const nm: Record<string, string> = {};
        for (const id of ids) {
          nm[id] = displayName(await fetchProfile(id));
        }
        setNames(nm);
      }
    } catch {
      setError("Gagal memuat data keluarga.");
    } finally {
      setLoading(false);
    }
  }, [state, role]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetch data eksternal di mount
    load();
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    if (!state?.podPaths || !state.officialRoot) return;
    setBusy(true);
    try {
      await requestParentLink(state.profile.webId, state.podPaths, state.officialRoot, webId);
      setMsg("Permintaan dikirim. Menunggu persetujuan parent.");
      setWebId("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim permintaan.");
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!state?.podPaths || !linkState?.link) return;
    setBusy(true);
    setError(null);
    try {
      await cancelMyPendingRequest(state.podPaths, linkState.link.linkId);
      setMsg("Permintaan dibatalkan.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membatalkan permintaan.");
    } finally {
      setBusy(false);
    }
  };

  const decide = async (request: IncomingRequest, decision: "accepted" | "declined") => {
    if (!state?.podPaths) return;
    setBusy(true);
    setError(null);
    try {
      await decideLink(state.profile.webId, state.podPaths, request, decision);
      setMsg(decision === "accepted" ? "Permintaan diterima." : "Permintaan ditolak.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memutuskan permintaan.");
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async (child: MyChild) => {
    if (!state?.podPaths) return;
    setBusy(true);
    setError(null);
    try {
      const actor = { role: state.role, parentWebId: state.parentWebId };
      await disconnectChild(actor, state.profile.webId, state.podPaths, child.linkId);
      setConfirmingLinkId(null);
      setMsg("Tautan diputus.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memutus tautan.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-xl space-y-4 p-4" aria-busy="true">
        <div className="h-7 w-32 animate-pulse rounded bg-surface-subtle" />
        <div className="h-24 animate-pulse rounded-xl border border-border bg-surface" />
        <div className="h-24 animate-pulse rounded-xl border border-border bg-surface" />
      </div>
    );
  }

  if (role === "Parent") {
    return (
      <div className="mx-auto max-w-xl space-y-6 p-4">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Keluarga</h1>

        <section className="space-y-3">
          <h2 className="font-semibold text-ink tabular-nums">Permintaan masuk ({incoming.length})</h2>
          {incoming.map((r) => (
            <div key={r.linkId} className="rounded-xl border border-border bg-surface p-4">
              <p className="text-sm text-ink">
                <strong>{names[r.childWebId] ?? r.childWebId}</strong> meminta ditautkan sebagai anak
                Anda.
              </p>
              <p className="mt-1 break-all text-xs text-ink-subtle">{r.childWebId}</p>
              <div className="mt-3 flex gap-2">
                <button
                  disabled={busy}
                  onClick={() => decide(r, "accepted")}
                  className="min-h-[38px] rounded-md bg-coastal-600 px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-coastal-700 disabled:opacity-50"
                >
                  Terima
                </button>
                <button
                  disabled={busy}
                  onClick={() => decide(r, "declined")}
                  className="min-h-[38px] rounded-md border border-border-strong bg-surface px-4 py-1.5 text-sm text-ink transition-colors hover:bg-surface-subtle disabled:opacity-50"
                >
                  Tolak
                </button>
              </div>
            </div>
          ))}
          {incoming.length === 0 && (
            <p className="rounded-lg border border-border bg-surface-subtle p-4 text-sm text-ink-muted">
              Tidak ada permintaan masuk.
            </p>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-semibold text-ink tabular-nums">Anak terhubung ({children.length})</h2>
          <ul className="space-y-2">
            {children.map((c) => (
              <li
                key={c.linkId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{names[c.childWebId] ?? c.childWebId}</p>
                  <p className="break-all text-xs text-ink-subtle">{c.childWebId}</p>
                </div>
                {confirmingLinkId === c.linkId ? (
                  <div className="flex shrink-0 gap-2">
                    <button
                      disabled={busy}
                      onClick={() => disconnect(c)}
                      className="min-h-[36px] rounded-md bg-danger-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-danger-700 disabled:opacity-50"
                    >
                      Yakin putus?
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => setConfirmingLinkId(null)}
                      className="min-h-[36px] rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs text-ink hover:bg-surface-subtle disabled:opacity-50"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    disabled={busy}
                    onClick={() => setConfirmingLinkId(c.linkId)}
                    className="min-h-[36px] shrink-0 rounded-md border border-danger-200 px-3 py-1.5 text-xs font-medium text-danger-700 hover:bg-danger-50 disabled:opacity-50"
                  >
                    Putus tautan
                  </button>
                )}
              </li>
            ))}
            {children.length === 0 && (
              <li className="rounded-lg border border-border bg-surface-subtle p-4 text-sm text-ink-muted">
                Belum ada anak terhubung.
              </li>
            )}
          </ul>
        </section>

        {error && (
          <p role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
            {error}
          </p>
        )}
        {msg && (
          <p className="rounded-lg border border-coastal-200 bg-coastal-50 p-3 text-sm text-coastal-700">
            {msg}
          </p>
        )}
      </div>
    );
  }

  // role === "Child"
  if (state?.parentWebId) {
    return (
      <div className="mx-auto max-w-xl space-y-4 p-4">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Keluarga</h1>
        <p className="rounded-lg border border-coastal-200 bg-coastal-50 p-4 text-sm text-coastal-700">
          Terhubung dengan <strong>{parentName ?? state.parentWebId}</strong>.
        </p>
        <p className="max-w-[65ch] text-sm text-ink-muted">Hanya parent yang dapat memutus tautan ini.</p>
        <p className="max-w-[65ch] text-sm text-ink-muted">
          Parent Anda dapat melihat suka, komentar, dan chat Anda.
        </p>
      </div>
    );
  }

  const status = linkState?.status ?? "none";

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4">
      <h1 className="text-2xl font-bold tracking-tight text-ink">Keluarga</h1>
      <p className="max-w-[65ch] text-sm text-ink-muted">
        Tautkan diri Anda ke WebID Parent. Sebelum tertaut, Anda hanya dapat{" "}
        <strong className="text-ink">membaca</strong> katalog — tidak bisa mengunggah, menyukai, berkomentar, mengikuti,
        atau berkirim pesan.
      </p>

      {status === "pending" && (
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-sm text-ink">
            Menunggu persetujuan <strong>{parentName ?? linkState?.link?.parentWebId}</strong>.
          </p>
          <button
            disabled={busy}
            onClick={cancel}
            className="mt-3 min-h-[38px] rounded-md border border-border-strong bg-surface px-4 py-1.5 text-sm text-ink hover:bg-surface-subtle disabled:opacity-50"
          >
            Batalkan
          </button>
        </div>
      )}

      {status === "accepted" && (
        <p className="rounded-lg border border-coastal-200 bg-coastal-50 p-4 text-sm text-coastal-700">
          Disetujui — keluar lalu masuk lagi agar tautan aktif.
        </p>
      )}

      {status === "revoked" && (
        <div className="space-y-1">
          <p className="rounded-lg border border-warn-300 bg-warn-50 p-3 text-sm text-bark-700">
            Tautan dengan <strong>{parentName ?? linkState?.link?.parentWebId}</strong> diputus oleh
            parent. Anda dapat mengajukan tautan baru.
          </p>
          <p className="text-xs text-ink-subtle">
            Akses parent lama untuk membaca pesan Anda akan berakhir saat Anda login berikutnya.
          </p>
        </div>
      )}

      {(status === "none" || status === "declined" || status === "revoked") && (
        <>
          {status === "declined" && (
            <p className="rounded-lg border border-warn-300 bg-warn-50 p-3 text-sm text-bark-700">
              Permintaan sebelumnya ditolak. Anda dapat mengajukan lagi.
            </p>
          )}
          <form onSubmit={submit} className="space-y-3 rounded-xl border border-border bg-surface p-4">
            <label className="block text-sm font-semibold text-ink">
              WebID Parent
              <input
                value={webId}
                onChange={(e) => setWebId(e.target.value)}
                placeholder="https://parent.solidcommunity.net/profile/card#me"
                className="mt-1 w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm font-normal text-ink placeholder:text-ink-subtle"
              />
            </label>
            <button
              disabled={busy}
              className="min-h-[40px] rounded-lg bg-coastal-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-coastal-700 disabled:opacity-50"
            >
              Kirim permintaan
            </button>
          </form>
        </>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
          {error}
        </p>
      )}
      {msg && (
        <p className="rounded-lg border border-coastal-200 bg-coastal-50 p-3 text-sm text-coastal-700">
          {msg}
        </p>
      )}
    </div>
  );
}
