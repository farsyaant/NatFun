import AuthImage from "@/components/AuthImage";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  listPendingRequests,
  decideRequest,
  listApprovedParents,
  revokeParent,
  type ParentRequestRecord,
  type ApprovedParent,
} from "@/lib/parentApplication";
import { CloseIcon } from "@/components/Icons";

export default function AdminParentRequests() {
  const { state } = useAuth();
  const [requests, setRequests] = useState<ParentRequestRecord[]>([]);
  const [parents, setParents] = useState<ApprovedParent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmingWebId, setConfirmingWebId] = useState<string | null>(null);
  const [zoomKtp, setZoomKtp] = useState<string | null>(null);

  const officialRoot = state?.officialRoot ?? null;
  const load = useCallback(async () => {
    if (!officialRoot) {
      setLoading(false);
      return;
    }
    try {
      const [pending, approved] = await Promise.all([
        listPendingRequests(officialRoot),
        listApprovedParents(officialRoot),
      ]);
      setRequests(pending);
      setParents(approved);
    } catch {
      setError("Gagal memuat pengajuan Parent.");
    } finally {
      setLoading(false);
    }
  }, [officialRoot]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetch data eksternal di mount
    load();
  }, [load]);

  useEffect(() => {
    if (!zoomKtp) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomKtp(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomKtp]);

  const decide = async (request: ParentRequestRecord, decision: "approved" | "rejected") => {
    if (!officialRoot) return;
    setBusy(true);
    setError(null);
    try {
      await decideRequest(officialRoot, request, decision);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memutuskan pengajuan.");
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (parent: ApprovedParent) => {
    if (!officialRoot || !state) return;
    setBusy(true);
    setError(null);
    try {
      const actor = { role: state.role, parentWebId: state.parentWebId };
      await revokeParent(actor, officialRoot, parent.parentWebId);
      setConfirmingWebId(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mencabut status Parent.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink tabular-nums">
          Pengajuan Parent ({requests.length})
        </h1>
        <p className="mt-1 max-w-[65ch] text-sm text-ink-muted">
          KTP pelamar hanya terlihat oleh Admin. Setelah diputuskan, pelamar akan
          menghapus sendiri foto KTP dari Pod-nya saat berikutnya membuka halaman
          pengajuan atau login.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
          {error}
        </p>
      )}

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-32 animate-pulse rounded-xl border border-border bg-surface" />
          <div className="h-20 animate-pulse rounded-xl border border-border bg-surface" />
        </div>
      ) : (
        <>
          <section className="space-y-3">
            {requests.map((r) => (
              <div key={r.requestUrl} className="rounded-xl border border-border bg-surface p-4">
                <div className="flex flex-col gap-4 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setZoomKtp(r.ktpUrl)}
                    title="Perbesar KTP"
                    className="shrink-0 overflow-hidden rounded-lg border border-border bg-surface-subtle hover:border-coastal-500"
                  >
                    <AuthImage
                      src={r.ktpUrl}
                      alt="Foto KTP"
                      className="max-h-40 w-full object-contain sm:w-52"
                    />
                  </button>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="break-all font-semibold text-ink">{r.applicantWebId}</p>
                    <p className="mt-1 text-xs text-ink-subtle tabular-nums">
                      {r.created ? new Date(r.created).toLocaleString("id-ID") : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-row gap-2 sm:flex-col">
                    <button
                      disabled={busy}
                      onClick={() => decide(r, "approved")}
                      className="min-h-[38px] rounded-md bg-coastal-600 px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-coastal-700 disabled:opacity-50"
                    >
                      Setujui
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => decide(r, "rejected")}
                      className="min-h-[38px] rounded-md border border-danger-200 px-3.5 py-1.5 text-sm font-medium text-danger-700 transition-colors hover:bg-danger-50 disabled:opacity-50"
                    >
                      Tolak
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {requests.length === 0 && (
              <p className="rounded-lg border border-border bg-surface-subtle p-4 text-sm text-ink-muted">
                Kosong.
              </p>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-semibold text-ink tabular-nums">Parent aktif ({parents.length})</h2>
            {parents.map((p) => (
              <div
                key={p.docId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4"
              >
                <div className="min-w-0 text-sm">
                  <p className="break-all font-semibold text-ink">{p.parentWebId}</p>
                  <p className="text-xs text-ink-subtle tabular-nums">
                    {p.decidedAt ? new Date(p.decidedAt).toLocaleString("id-ID") : ""}
                  </p>
                </div>
                {confirmingWebId === p.parentWebId ? (
                  <div className="flex shrink-0 gap-2">
                    <button
                      disabled={busy}
                      onClick={() => revoke(p)}
                      className="min-h-[36px] rounded-md bg-danger-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-danger-700 disabled:opacity-50"
                    >
                      Yakin cabut?
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => setConfirmingWebId(null)}
                      className="min-h-[36px] rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs text-ink hover:bg-surface-subtle disabled:opacity-50"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    disabled={busy}
                    onClick={() => setConfirmingWebId(p.parentWebId)}
                    className="min-h-[36px] shrink-0 rounded-md border border-danger-200 px-3 py-1.5 text-xs font-medium text-danger-700 hover:bg-danger-50 disabled:opacity-50"
                  >
                    Cabut status Parent
                  </button>
                )}
              </div>
            ))}
            {parents.length === 0 && (
              <p className="rounded-lg border border-border bg-surface-subtle p-4 text-sm text-ink-muted">
                Belum ada Parent aktif.
              </p>
            )}
          </section>
        </>
      )}

      {zoomKtp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau KTP pelamar"
          onClick={() => setZoomKtp(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4"
        >
          <button
            type="button"
            aria-label="Tutup pratinjau KTP"
            onClick={() => setZoomKtp(null)}
            className="absolute top-4 right-4 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-ink"
          >
            <CloseIcon />
          </button>
          <div onClick={(e) => e.stopPropagation()} className="max-h-[85vh] max-w-3xl overflow-hidden rounded-2xl border border-border bg-surface p-2">
            <AuthImage src={zoomKtp} alt="Foto KTP" className="max-h-[80vh] w-auto object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
