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
  const [busy, setBusy] = useState(false);

  const [linkState, setLinkState] = useState<LinkState | null>(null);
  const [parentName, setParentName] = useState<string | null>(null);

  const [incoming, setIncoming] = useState<IncomingRequest[]>([]);
  const [children, setChildren] = useState<MyChild[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [confirmingLinkId, setConfirmingLinkId] = useState<string | null>(null);

  const role = state?.role;

  const load = useCallback(async () => {
    if (!state?.podPaths || !state.officialRoot) return;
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

  if (role === "Parent") {
    return (
      <div className="mx-auto max-w-xl space-y-6 p-4">
        <h1 className="text-xl font-bold">Keluarga</h1>

        <section className="space-y-3">
          <h2 className="font-semibold">Permintaan masuk ({incoming.length})</h2>
          {incoming.map((r) => (
            <div key={r.linkId} className="rounded-xl bg-white p-4 shadow-sm">
              <p className="text-sm">
                <strong>{names[r.childWebId] ?? r.childWebId}</strong> meminta ditautkan sebagai anak
                Anda.
              </p>
              <p className="mt-1 break-all text-xs text-stone-400">{r.childWebId}</p>
              <div className="mt-3 flex gap-2">
                <button
                  disabled={busy}
                  onClick={() => decide(r, "accepted")}
                  className="rounded-md bg-leaf-600 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Terima
                </button>
                <button
                  disabled={busy}
                  onClick={() => decide(r, "declined")}
                  className="rounded-md border border-stone-300 px-4 py-1.5 text-sm disabled:opacity-50"
                >
                  Tolak
                </button>
              </div>
            </div>
          ))}
          {incoming.length === 0 && (
            <p className="rounded-lg bg-stone-100 p-4 text-stone-500">Tidak ada permintaan masuk.</p>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-semibold">Anak terhubung ({children.length})</h2>
          <ul className="space-y-2">
            {children.map((c) => (
              <li
                key={c.linkId}
                className="flex items-center justify-between rounded-xl bg-white p-3 text-sm shadow-sm"
              >
                <div>
                  <p className="font-semibold">{names[c.childWebId] ?? c.childWebId}</p>
                  <p className="break-all text-xs text-stone-400">{c.childWebId}</p>
                </div>
                {confirmingLinkId === c.linkId ? (
                  <div className="flex gap-2">
                    <button
                      disabled={busy}
                      onClick={() => disconnect(c)}
                      className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      Yakin putus?
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => setConfirmingLinkId(null)}
                      className="rounded-md border border-stone-300 px-3 py-1.5 text-xs disabled:opacity-50"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    disabled={busy}
                    onClick={() => setConfirmingLinkId(c.linkId)}
                    className="rounded-md border border-red-300 px-3 py-1.5 text-xs text-red-700 disabled:opacity-50"
                  >
                    Putus tautan
                  </button>
                )}
              </li>
            ))}
            {children.length === 0 && (
              <li className="rounded-lg bg-stone-100 p-4 text-stone-500">Belum ada anak terhubung.</li>
            )}
          </ul>
        </section>

        {error && (
          <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        {msg && <p className="rounded bg-leaf-50 p-3 text-sm text-leaf-700">{msg}</p>}
      </div>
    );
  }

  // role === "Child"
  if (state?.parentWebId) {
    return (
      <div className="mx-auto max-w-xl space-y-4 p-4">
        <h1 className="text-xl font-bold">Keluarga</h1>
        <p className="rounded-lg bg-leaf-50 p-4 text-sm text-leaf-700">
          Terhubung dengan <strong>{parentName ?? state.parentWebId}</strong>.
        </p>
        <p className="text-sm text-stone-500">Hanya parent yang dapat memutus tautan ini.</p>
        <p className="text-sm text-stone-500">
          Parent Anda dapat melihat suka, komentar, dan chat Anda.
        </p>
      </div>
    );
  }

  const status = linkState?.status ?? "none";

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4">
      <h1 className="text-xl font-bold">Keluarga</h1>
      <p className="text-sm text-stone-500">
        Tautkan diri Anda ke WebID Parent. Sebelum tertaut, Anda hanya dapat{" "}
        <strong>membaca</strong> katalog — tidak bisa mengunggah, menyukai, berkomentar, mengikuti,
        atau berkirim pesan.
      </p>

      {status === "pending" && (
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <p className="text-sm">
            Menunggu persetujuan <strong>{parentName ?? linkState?.link?.parentWebId}</strong>.
          </p>
          <button
            disabled={busy}
            onClick={cancel}
            className="mt-3 rounded-md border border-stone-300 px-4 py-1.5 text-sm disabled:opacity-50"
          >
            Batalkan
          </button>
        </div>
      )}

      {status === "accepted" && (
        <p className="rounded-lg bg-leaf-50 p-4 text-sm text-leaf-700">
          Disetujui — keluar lalu masuk lagi agar tautan aktif.
        </p>
      )}

      {status === "revoked" && (
        <div className="space-y-1">
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            Tautan dengan <strong>{parentName ?? linkState?.link?.parentWebId}</strong> diputus oleh
            parent. Anda dapat mengajukan tautan baru.
          </p>
          <p className="text-xs text-stone-400">
            Akses parent lama untuk membaca pesan Anda akan berakhir saat Anda login berikutnya.
          </p>
        </div>
      )}

      {(status === "none" || status === "declined" || status === "revoked") && (
        <>
          {status === "declined" && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              Permintaan sebelumnya ditolak. Anda dapat mengajukan lagi.
            </p>
          )}
          <form onSubmit={submit} className="space-y-3 rounded-xl bg-white p-4 shadow-sm">
            <label className="block text-sm font-semibold">
              WebID Parent
              <input
                value={webId}
                onChange={(e) => setWebId(e.target.value)}
                placeholder="https://parent.solidcommunity.net/profile/card#me"
                className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm font-normal"
              />
            </label>
            <button
              disabled={busy}
              className="rounded-lg bg-leaf-600 px-4 py-2 text-sm font-semibold text-white hover:bg-leaf-700 disabled:opacity-50"
            >
              Kirim permintaan
            </button>
          </form>
        </>
      )}

      {error && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {msg && <p className="rounded bg-leaf-50 p-3 text-sm text-leaf-700">{msg}</p>}
    </div>
  );
}
