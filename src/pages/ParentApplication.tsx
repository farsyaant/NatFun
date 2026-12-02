import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  getApplicationDetail,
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
  const [rejectReason, setRejectReason] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const handleFileChange = (nextFile: File | null) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(nextFile);
    setPreviewUrl(nextFile ? URL.createObjectURL(nextFile) : null);
  };

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const load = useCallback(async () => {
    if (!state?.podPaths || !state.officialRoot) {
      setLoading(false);
      return;
    }
    try {
      await cleanupOwnApplication(state.profile.webId, state.podPaths, state.officialRoot);
      const detail = await getApplicationDetail(state.profile.webId, state.officialRoot, state.podPaths);
      setStatus(detail.status);
      setRejectReason(detail.reason);
    } catch {
      setError("Gagal memuat status pengajuan.");
    } finally {
      setLoading(false);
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
      handleFileChange(null);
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
      <h1 className="text-2xl font-bold tracking-tight text-ink">Jadi Parent</h1>
      <p className="max-w-[65ch] text-sm text-ink-muted">
        Pengajuan menjadi Parent memerlukan verifikasi KTP oleh Admin. Foto KTP{" "}
        <strong className="text-ink">hanya dapat dilihat Admin</strong> dan akan{" "}
        <strong className="text-ink">dihapus otomatis</strong> dari Pod Anda setelah pengajuan
        diputuskan. Jangan unggah dokumen selain KTP Anda sendiri.
      </p>

      {loading ? (
        <div className="h-16 animate-pulse rounded-xl border border-border bg-surface-subtle" aria-busy="true" />
      ) : (
        status && (
          <div className="rounded-lg border border-border bg-surface-subtle p-4 text-sm text-ink">
            <p>{statusText[status]}</p>
            {status === "rejected" && rejectReason && (
              <p className="mt-1.5 text-xs font-medium text-danger-700">Alasan penolakan: {rejectReason}</p>
            )}
          </div>
        )
      )}

      {!loading && canApply && (
        <form onSubmit={submit} className="space-y-4 rounded-xl border border-border bg-surface p-4">
          <label className="block text-sm font-semibold text-ink">
            Foto KTP (JPEG/PNG/WebP, maks 5 MB)
            <input
              type="file"
              accept={appConfig.allowedPhotoTypes.join(",")}
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              className="mt-1.5 w-full rounded-md border border-border-strong bg-surface p-2 text-sm font-normal text-ink file:mr-3 file:rounded-md file:border-0 file:bg-coastal-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-coastal-800 hover:file:bg-coastal-200/70"
            />
          </label>
          {previewUrl && (
            <div className="overflow-hidden rounded-lg border border-border bg-surface-subtle p-2">
              <img src={previewUrl} alt="Pratinjau KTP" className="max-h-48 w-full rounded object-contain" />
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] rounded-lg bg-coastal-600 px-6 py-2.5 font-semibold text-white transition-colors hover:bg-coastal-700 disabled:opacity-50"
          >
            {busy ? "Mengirim…" : "Ajukan menjadi Parent"}
          </button>
        </form>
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
