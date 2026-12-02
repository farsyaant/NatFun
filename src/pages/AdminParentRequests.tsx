import AuthImage from "@/components/AuthImage";
import Modal from "@/components/Modal";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  listPendingRequests,
  decideRequest,
  listApprovedParents,
  revokeParent,
  type ParentRequestRecord,
  type ApprovedParent,
} from "@/lib/parentApplication";
import { fetchProfileCached, displayName } from "@/lib/profile";

export default function AdminParentRequests() {
  const { state } = useAuth();
  const [requests, setRequests] = useState<ParentRequestRecord[]>([]);
  const [parents, setParents] = useState<ApprovedParent[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [ktpFailed, setKtpFailed] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmApproveUrl, setConfirmApproveUrl] = useState<string | null>(null);
  const [rejectingUrl, setRejectingUrl] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [confirmingWebId, setConfirmingWebId] = useState<string | null>(null);
  const [parentQuery, setParentQuery] = useState("");
  const [zoomKtp, setZoomKtp] = useState<string | null>(null);
  const rejectInputRef = useRef<HTMLInputElement>(null);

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
      const ids = Array.from(
        new Set([...pending.map((r) => r.applicantWebId), ...approved.map((p) => p.parentWebId)]),
      );
      const resolved = await Promise.all(
        ids.map(async (id) => {
          const p = await fetchProfileCached(id).catch(() => ({ webId: id, name: null, storage: null }));
          return [id, displayName(p)] as const;
        }),
      );
      setNames(Object.fromEntries(resolved));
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
    if (rejectingUrl) {
      rejectInputRef.current?.focus();
    }
  }, [rejectingUrl]);

  const approve = async (request: ParentRequestRecord) => {
    if (!officialRoot || ktpFailed[request.requestUrl]) return;
    setBusyKey(request.requestUrl);
    setError(null);
    try {
      await decideRequest(officialRoot, request, "approved");
      setConfirmApproveUrl(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memutuskan pengajuan.");
    } finally {
      setBusyKey(null);
    }
  };

  const confirmReject = async (request: ParentRequestRecord) => {
    if (!officialRoot) return;
    setBusyKey(request.requestUrl);
    setError(null);
    try {
      await decideRequest(officialRoot, request, "rejected", rejectReason.trim().slice(0, 200));
      setRejectingUrl(null);
      setRejectReason("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memutuskan pengajuan.");
    } finally {
      setBusyKey(null);
    }
  };

  const revoke = async (parent: ApprovedParent) => {
    if (!officialRoot || !state) return;
    setBusyKey(parent.parentWebId);
    setError(null);
    try {
      const actor = { role: state.role, parentWebId: state.parentWebId };
      await revokeParent(actor, officialRoot, parent.parentWebId);
      setConfirmingWebId(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mencabut status Parent.");
    } finally {
      setBusyKey(null);
    }
  };

  const filteredParents = useMemo(() => {
    const ql = parentQuery.trim().toLowerCase();
    if (!ql) return parents;
    return parents.filter((p) => {
      const n = (names[p.parentWebId] ?? "").toLowerCase();
      return n.includes(ql) || p.parentWebId.toLowerCase().includes(ql);
    });
  }, [parents, parentQuery, names]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 pb-10">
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
          <p className="sr-only">Memuat pengajuan Parent…</p>
          <div className="h-32 animate-pulse rounded-xl border border-border bg-surface" />
          <div className="h-20 animate-pulse rounded-xl border border-border bg-surface" />
        </div>
      ) : (
        <>
          <section className="space-y-3">
            {requests.map((r) => {
              const rowBusy = busyKey === r.requestUrl;
              const isKtpBroken = !!ktpFailed[r.requestUrl];
              const isConfirmingApprove = confirmApproveUrl === r.requestUrl;
              const isRejecting = rejectingUrl === r.requestUrl;
              const applicantName = names[r.applicantWebId];

              return (
                <div key={r.requestUrl} className="space-y-3 rounded-xl border border-border bg-surface p-4">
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
                        onError={() => setKtpFailed((prev) => ({ ...prev, [r.requestUrl]: true }))}
                        className="max-h-40 w-full object-contain sm:w-52"
                      />
                    </button>
                    <div className="min-w-0 flex-1 text-sm">
                      {applicantName && applicantName !== r.applicantWebId && (
                        <p className="font-semibold text-ink">{applicantName}</p>
                      )}
                      <p className="break-all font-semibold text-ink">{r.applicantWebId}</p>
                      <p className="mt-1 text-xs text-ink-subtle tabular-nums">
                        {r.created ? new Date(r.created).toLocaleString("id-ID") : ""}
                      </p>
                      {isKtpBroken && (
                        <p className="mt-2 text-xs font-medium text-danger-700">
                          Foto KTP gagal dimuat — persetujuan dinonaktifkan demi keamanan.
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-row gap-2 sm:flex-col">
                      {isConfirmingApprove ? (
                        <>
                          <button
                            type="button"
                            disabled={rowBusy || isKtpBroken}
                            onClick={() => void approve(r)}
                            className="min-h-[44px] rounded-md bg-coastal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-coastal-700 disabled:opacity-50"
                          >
                            Yakin setujui?
                          </button>
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => setConfirmApproveUrl(null)}
                            className="min-h-[44px] rounded-md border border-border-strong bg-surface px-3.5 py-2 text-xs text-ink hover:bg-surface-subtle disabled:opacity-50"
                          >
                            Batal
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={rowBusy || isKtpBroken}
                            onClick={() => {
                              setConfirmApproveUrl(r.requestUrl);
                              setRejectingUrl(null);
                            }}
                            className="min-h-[44px] rounded-md bg-coastal-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-coastal-700 disabled:opacity-50"
                          >
                            Setujui
                          </button>
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => {
                              setRejectingUrl(isRejecting ? null : r.requestUrl);
                              setConfirmApproveUrl(null);
                              setRejectReason("");
                            }}
                            className="min-h-[44px] rounded-md border border-danger-200 px-3.5 py-2 text-sm font-medium text-danger-700 transition-colors hover:bg-danger-50 disabled:opacity-50"
                          >
                            Tolak
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isRejecting && (
                    <div className="rounded-lg border border-danger-200 bg-danger-50/60 p-3">
                      <label className="block text-xs font-semibold text-danger-700">
                        Alasan penolakan (opsional, maks 200 karakter)
                        <input
                          ref={rejectInputRef}
                          value={rejectReason}
                          maxLength={200}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="Contoh: Foto KTP buram atau terpotong…"
                          className="mt-1 min-h-[44px] w-full rounded-md border border-danger-200 bg-surface px-3 py-2 text-sm font-normal text-ink"
                        />
                      </label>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-xs text-ink-subtle tabular-nums">{rejectReason.length}/200</span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => void confirmReject(r)}
                            className="min-h-[44px] rounded-md bg-danger-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-danger-700 disabled:opacity-50"
                          >
                            Kirim penolakan
                          </button>
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => setRejectingUrl(null)}
                            className="min-h-[44px] rounded-md border border-border-strong bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-surface-subtle disabled:opacity-50"
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            {requests.length === 0 && (
              <p className="rounded-lg border border-border bg-surface-subtle p-4 text-sm text-ink-muted">
                Tidak ada pengajuan Parent yang menunggu.
              </p>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-ink tabular-nums">Parent aktif ({filteredParents.length})</h2>
              <input
                type="search"
                value={parentQuery}
                onChange={(e) => setParentQuery(e.target.value)}
                placeholder="Cari nama atau WebID Parent…"
                aria-label="Cari Parent aktif"
                className="min-h-[44px] w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle sm:w-64"
              />
            </div>
            {filteredParents.map((p) => {
              const rowBusy = busyKey === p.parentWebId;
              const pName = names[p.parentWebId];
              return (
                <div
                  key={p.docId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4"
                >
                  <div className="min-w-0 text-sm">
                    {pName && pName !== p.parentWebId && <p className="font-semibold text-ink">{pName}</p>}
                    <p className="break-all font-semibold text-ink">{p.parentWebId}</p>
                    <p className="text-xs text-ink-subtle tabular-nums">
                      {p.decidedAt ? new Date(p.decidedAt).toLocaleString("id-ID") : ""}
                    </p>
                  </div>
                  {confirmingWebId === p.parentWebId ? (
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        disabled={rowBusy}
                        onClick={() => revoke(p)}
                        className="min-h-[44px] rounded-md bg-danger-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-danger-700 disabled:opacity-50"
                      >
                        Yakin cabut?
                      </button>
                      <button
                        type="button"
                        disabled={rowBusy}
                        onClick={() => setConfirmingWebId(null)}
                        className="min-h-[44px] rounded-md border border-border-strong bg-surface px-3.5 py-2 text-xs text-ink hover:bg-surface-subtle disabled:opacity-50"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={rowBusy}
                      onClick={() => setConfirmingWebId(p.parentWebId)}
                      className="min-h-[44px] shrink-0 rounded-md border border-danger-200 px-3.5 py-2 text-xs font-medium text-danger-700 hover:bg-danger-50 disabled:opacity-50"
                    >
                      Cabut status Parent
                    </button>
                  )}
                </div>
              );
            })}
            {filteredParents.length === 0 && (
              <p className="rounded-lg border border-border bg-surface-subtle p-4 text-sm text-ink-muted">
                {parentQuery ? "Tidak ada Parent aktif yang cocok." : "Belum ada Parent aktif."}
              </p>
            )}
          </section>
        </>
      )}

      {zoomKtp && (
        <Modal
          onClose={() => setZoomKtp(null)}
          ariaLabel="Pratinjau KTP pelamar"
          closeLabel="Tutup pratinjau KTP"
        >
          <AuthImage src={zoomKtp} alt="Foto KTP" className="max-h-[80vh] w-auto object-contain" />
        </Modal>
      )}
    </div>
  );
}
