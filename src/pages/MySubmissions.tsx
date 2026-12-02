import AuthImage from "@/components/AuthImage";
import ModerationBadge from "@/components/ModerationBadge";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import {
  listSubmissions,
  listDecisions,
  fetchObservationDocument,
  thumbnailUrlOf,
  type SubmissionRecord,
} from "@/lib/catalog";
import { deleteOwnObservation } from "@/lib/observations";
import { appConfig } from "@/config/appConfig";

export default function MySubmissions() {
  const { state } = useAuth();
  const officialRoot = state?.officialRoot ?? null;
  const myWebId = state?.profile.webId ?? "";
  const [rows, setRows] = useState<
    Array<{ sub: SubmissionRecord; status: string; reason: string | null; thumb: string; localName: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmObsUrl, setConfirmObsUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!officialRoot || !myWebId) {
      setLoading(false);
      return;
    }
    try {
      const [subs, decisions] = await Promise.all([
        listSubmissions(officialRoot),
        listDecisions(officialRoot),
      ]);
      const mine = subs.filter((s) => s.ownerWebId.split("#")[0] === myWebId.split("#")[0]);
      const loaded = await Promise.all(
        mine.map(async (sub) => {
          const dec = decisions.find((d) => d.submissionId === sub.id);
          const obs = await fetchObservationDocument(sub.observationUrl);
          return {
            sub,
            status: dec?.status ?? "Pending",
            reason: dec?.reason ?? null,
            thumb: obs ? thumbnailUrlOf(sub.observationUrl, obs) : "",
            localName: String(obs?.["dwc:vernacularName"] ?? sub.observationUrl.split("/").pop() ?? ""),
          };
        }),
      );
      setRows(loaded);
      setError(null);
    } catch {
      setError("Gagal memuat status kiriman.");
    } finally {
      setLoading(false);
    }
  }, [officialRoot, myWebId]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetch data eksternal di mount
    load();
    const t = setInterval(load, appConfig.messagePollMs);
    return () => clearInterval(t);
  }, [load]);

  const remove = async (obsUrl: string) => {
    if (!state?.podPaths || busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteOwnObservation(obsUrl);
      setConfirmObsUrl(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus observasi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Kirimanku</h1>
          <p className="mt-0.5 text-sm text-ink-muted">
            Status moderasi observasi yang Anda ajukan ke katalog resmi.
          </p>
        </div>
        <Link
          to="/upload"
          className="rounded-lg bg-coastal-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-coastal-700"
        >
          + Unggah baru
        </Link>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
          {error}
        </p>
      )}

      {loading ? (
        <ul className="space-y-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <li key={i} className="flex items-center gap-4 rounded-xl border border-border bg-surface p-3">
              <div className="h-16 w-16 animate-pulse rounded-lg bg-surface-subtle" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/3 animate-pulse rounded bg-surface-subtle" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-surface-subtle" />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="space-y-3">
          {rows.map(({ sub, status, reason, thumb, localName }) => (
            <li
              key={sub.id}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3 sm:flex-nowrap sm:gap-4"
            >
              {thumb && <AuthImage src={thumb} alt={localName} className="h-16 w-16 rounded-lg object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{localName}</p>
                {reason && <p className="mt-1 text-xs text-danger-600">Alasan: {reason}</p>}
              </div>
              <ModerationBadge status={status} />
              {confirmObsUrl === sub.observationUrl ? (
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void remove(sub.observationUrl)}
                    className="min-h-[36px] rounded-md bg-danger-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-danger-700 disabled:opacity-50"
                  >
                    Yakin hapus?
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmObsUrl(null)}
                    className="min-h-[36px] rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-subtle disabled:opacity-50"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmObsUrl(sub.observationUrl)}
                  className="min-h-[36px] rounded-md px-2.5 py-1.5 text-sm font-medium text-danger-600 hover:bg-danger-50 disabled:opacity-50"
                >
                  Hapus
                </button>
              )}
            </li>
          ))}
          {rows.length === 0 && (
            <li className="rounded-xl border border-border bg-surface-subtle p-5 text-sm text-ink-muted">
              <p>Belum ada kiriman.</p>
              <Link to="/upload" className="mt-2 inline-block font-semibold text-coastal-700 hover:underline">
                Unggah observasi pertama →
              </Link>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
