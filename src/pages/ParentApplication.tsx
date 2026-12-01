import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  getApplicationStatus,
  submitApplication,
  cleanupOwnApplication,
  type ApplicationStatus,
} from "@/lib/parentApplication";
import { appConfig } from "@/config/appConfig";

const statusText: Record<ApplicationStatus, string> = {
  none: "Anda belum mengajukan menjadi Parent.",
  pending: "Pengajuan Anda sedang menunggu keputusan Admin.",
  approved:
    "Pengajuan Anda telah DISETUJUI. Keluar lalu masuk lagi agar peran Anda diperbarui menjadi Parent.",
  rejected: "Pengajuan Anda ditolak. Anda dapat mengajukan ulang.",
  revoked: "Status Parent Anda telah dicabut. Anda dapat mengajukan ulang.",
};

export default function ParentApplication() {
  const { state } = useAuth();
  const [status, setStatus] = useState<ApplicationStatus | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!state?.podPaths || !state.officialRoot) return;
    try {
      // Bersihkan KTP + catatan lokal bila sudah diputuskan sejak terakhir dibuka.
      await cleanupOwnApplication(state.profile.webId, state.podPaths, state.officialRoot);
      setStatus(await getApplicationStatus(state.profile.webId, state.officialRoot, state.podPaths));
    } catch {
      setError("Gagal memuat status pengajuan.");
    }
  }, [state]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetch data eksternal di mount
    load();
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    if (!file) return setError("Pilih satu foto KTP (JPEG/PNG/WebP, maks 5 MB).");
    if (!state?.podPaths || !state.officialRoot) {
      return setError("Pod atau Official Pod belum siap.");
    }
    setBusy(true);
    try {
      await submitApplication(file, state.profile.webId, state.podPaths, state.officialRoot);
      setMsg("Pengajuan terkirim. Admin akan memeriksa KTP Anda.");
      setFile(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim pengajuan.");
    } finally {
      setBusy(false);
    }
  };

  const canApply = status === "none" || status === "rejected" || status === "revoked";

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4">
      <h1 className="text-xl font-bold">Jadi Parent</h1>
      <p className="text-sm text-stone-500">
        Pengajuan menjadi Parent memerlukan verifikasi KTP oleh Admin. Foto KTP{" "}
        <strong>hanya dapat dilihat Admin</strong> dan akan{" "}
        <strong>dihapus otomatis</strong> dari Pod Anda setelah pengajuan
        diputuskan. Jangan unggah dokumen selain KTP Anda sendiri.
      </p>

      {status && (
        <p className="rounded-lg bg-stone-100 p-4 text-sm text-stone-700">{statusText[status]}</p>
      )}

      {canApply && (
        <form onSubmit={submit} className="space-y-3 rounded-xl bg-white p-4 shadow-sm">
          <label className="block text-sm font-semibold">
            Foto KTP (JPEG/PNG/WebP, maks 5 MB)
            <input
              type="file"
              accept={appConfig.allowedPhotoTypes.join(",")}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1 w-full rounded-md border border-stone-300 p-2 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-leaf-600 px-6 py-2.5 font-semibold text-white hover:bg-leaf-700 disabled:opacity-50"
          >
            {busy ? "Mengirim…" : "Ajukan menjadi Parent"}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {msg && <p className="rounded-lg bg-leaf-50 p-3 text-sm text-leaf-700">{msg}</p>}
    </div>
  );
}
