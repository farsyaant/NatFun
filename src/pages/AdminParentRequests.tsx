import AuthImage from "@/components/AuthImage";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  listPendingRequests,
  decideRequest,
  type ParentRequestRecord,
} from "@/lib/parentApplication";

export default function AdminParentRequests() {
  const { state } = useAuth();
  const [requests, setRequests] = useState<ParentRequestRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const officialRoot = state?.officialRoot ?? null;
  const load = useCallback(async () => {
    if (!officialRoot) return;
    try {
      setRequests(await listPendingRequests(officialRoot));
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
    </div>
  );
}
