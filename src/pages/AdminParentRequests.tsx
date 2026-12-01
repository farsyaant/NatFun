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

export default function AdminParentRequests() {
  const { state } = useAuth();
  const [requests, setRequests] = useState<ParentRequestRecord[]>([]);
  const [parents, setParents] = useState<ApprovedParent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmingWebId, setConfirmingWebId] = useState<string | null>(null);

  const officialRoot = state?.officialRoot ?? null;
  const load = useCallback(async () => {
    if (!officialRoot) return;
    try {
      const [pending, approved] = await Promise.all([
        listPendingRequests(officialRoot),
        listApprovedParents(officialRoot),
      ]);
      setRequests(pending);
      setParents(approved);
    } catch {
      setError("Gagal memuat pengajuan Parent.");
    }
  }, [officialRoot]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetch data eksternal di mount
    load();
  }, [load]);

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
      <h1 className="text-xl font-bold">Pengajuan Parent ({requests.length})</h1>
      <p className="text-sm text-stone-500">
        KTP pelamar hanya terlihat oleh Admin. Setelah diputuskan, pelamar akan
        menghapus sendiri foto KTP dari Pod-nya saat berikutnya membuka halaman
        pengajuan atau login.
      </p>
      {error && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="space-y-3">
        {requests.map((r) => (
          <div key={r.requestUrl} className="rounded-xl bg-white p-4 shadow-sm">
            <div className="flex gap-4">
              <AuthImage src={r.ktpUrl} alt="Foto KTP" className="h-24 w-32 rounded-lg object-cover" />
              <div className="flex-1 text-sm">
                <p className="break-all font-semibold">{r.applicantWebId}</p>
                <p className="text-xs text-stone-400">
                  {r.created ? new Date(r.created).toLocaleString("id-ID") : ""}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  disabled={busy}
                  onClick={() => decide(r, "approved")}
                  className="rounded-md bg-leaf-600 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Setujui
                </button>
                <button
                  disabled={busy}
                  onClick={() => decide(r, "rejected")}
                  className="rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-700 disabled:opacity-50"
                >
                  Tolak
                </button>
              </div>
            </div>
          </div>
        ))}
        {requests.length === 0 && (
          <p className="rounded-lg bg-stone-100 p-4 text-stone-500">Kosong.</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Parent aktif ({parents.length})</h2>
        {parents.map((p) => (
          <div
            key={p.docId}
            className="flex items-center justify-between rounded-xl bg-white p-4 shadow-sm"
          >
            <div className="text-sm">
              <p className="break-all font-semibold">{p.parentWebId}</p>
              <p className="text-xs text-stone-400">
                {p.decidedAt ? new Date(p.decidedAt).toLocaleString("id-ID") : ""}
              </p>
            </div>
            {confirmingWebId === p.parentWebId ? (
              <div className="flex gap-2">
                <button
                  disabled={busy}
                  onClick={() => revoke(p)}
                  className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Yakin cabut?
                </button>
                <button
                  disabled={busy}
                  onClick={() => setConfirmingWebId(null)}
                  className="rounded-md border border-stone-300 px-3 py-1.5 text-xs disabled:opacity-50"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                disabled={busy}
                onClick={() => setConfirmingWebId(p.parentWebId)}
                className="rounded-md border border-red-300 px-3 py-1.5 text-xs text-red-700 disabled:opacity-50"
              >
                Cabut status Parent
              </button>
            )}
          </div>
        ))}
        {parents.length === 0 && (
          <p className="rounded-lg bg-stone-100 p-4 text-stone-500">Belum ada Parent aktif.</p>
        )}
      </section>
    </div>
  );
}
