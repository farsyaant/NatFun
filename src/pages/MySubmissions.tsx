import AuthImage from "@/components/AuthImage";
import BiomeBackdrop from "@/components/BiomeBackdrop";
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
import { BIOME_META, resolveBiome, resolveEntryHabitat } from "@/lib/biomeTheme";
import { deleteOwnObservation } from "@/lib/observations";
import { readObsField } from "@/lib/vocab";
import { appConfig } from "@/config/appConfig";

interface SubmissionRow {
  sub: SubmissionRecord;
  entryId: string;
  status: string;
  reason: string | null;
  thumb: string;
  localName: string;
  scientificName: string;
  province: string;
  habitat: string;
  habitatInferred: boolean;
  kingdom: string;
}

function entryIdOf(obsUrl: string): string {
  return obsUrl.split("/").pop()?.replace(".jsonld", "") ?? "";
}

export default function MySubmissions() {
  const { state } = useAuth();
  const officialRoot = state?.officialRoot ?? null;
  const myWebId = state?.profile.webId ?? "";
  const [rows, setRows] = useState<SubmissionRow[]>([]);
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
        mine.map(async (sub): Promise<SubmissionRow | null> => {
          const dec = decisions.find((d) => d.submissionId === sub.id);
          const obs = await fetchObservationDocument(sub.observationUrl);
          // Sembunyikan baris yang dokumen observasinya sudah dihapus dari Pod pribadi
          if (!obs) return null;
          const localName = readObsField(obs, "dwc:vernacularName") || sub.observationUrl.split("/").pop() || "";
          const scientificName = readObsField(obs, "dwc:scientificName");
          const province = readObsField(obs, "natfun:province");
          const kingdom = readObsField(obs, "dwc:kingdom");
          const hab = resolveEntryHabitat({
            habitat: readObsField(obs, "natfun:habitat"),
            localName,
            scientificName,
            kingdom,
            taxonClass: readObsField(obs, "dwc:class"),
            family: readObsField(obs, "dwc:family"),
            province,
          });
          return {
            sub,
            entryId: entryIdOf(sub.observationUrl),
            status: dec?.status ?? "Pending",
            reason: dec?.reason ?? null,
            thumb: thumbnailUrlOf(sub.observationUrl, obs),
            localName,
            scientificName,
            province,
            habitat: hab.habitat,
            habitatInferred: hab.inferred,
            kingdom,
          };
        }),
      );
      setRows(loaded.filter((r): r is SubmissionRow => r !== null));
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
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (confirmObsUrl !== null) return;
      void load();
    }, appConfig.messagePollMs);
    return () => clearInterval(t);
  }, [load, confirmObsUrl]);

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
    <BiomeBackdrop biome="default">
      <div className="mx-auto max-w-3xl space-y-4 p-4 pb-10">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface/95 p-4 backdrop-blur-xs sm:px-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink">Kirimanku</h1>
            <p className="mt-0.5 text-sm text-ink-muted">
              Status moderasi observasi yang Anda ajukan ke katalog resmi.
            </p>
          </div>
          <Link
            to="/upload"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-coastal-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-coastal-700"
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
          <li className="sr-only">Memuat kiriman Anda…</li>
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
          {rows.map(({ sub, entryId, status, reason, thumb, localName, scientificName, province, habitat, habitatInferred, kingdom }) => {
            const habMeta = BIOME_META[resolveBiome(kingdom, habitat)];
            return (
            <li
              key={sub.id}
              className={`space-y-2 rounded-xl border p-3.5 ${habMeta.panelClass}`}
            >
              <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap sm:gap-4">
                {thumb && <AuthImage src={thumb} alt={localName} className="h-16 w-16 shrink-0 rounded-lg object-cover" />}
                <div className="min-w-0 flex-1">
                  {status === "Approved" && entryId ? (
                    <Link
                      to={`/entry/${encodeURIComponent(entryId)}`}
                      className="font-semibold text-coastal-700 hover:underline"
                    >
                      {localName}
                    </Link>
                  ) : (
                    <p className="font-semibold text-ink">{localName}</p>
                  )}
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                    {scientificName && <span className="italic">{scientificName}</span>}
                    {province && <span>· {province}</span>}
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${habMeta.badgeClass}`}
                    >
                      {habitat}
                      {habitatInferred ? " (perkiraan)" : ""}
                    </span>
                  </div>
                  {reason && <p className="mt-1 text-xs text-danger-600">Alasan: {reason}</p>}
                  {status === "Rejected" && (
                    <Link
                      to="/upload"
                      className="mt-1 inline-block text-xs font-semibold text-coastal-700 hover:underline"
                    >
                      Unggah ulang perbaikan →
                    </Link>
                  )}
                </div>
                <ModerationBadge status={status} />
                {confirmObsUrl !== sub.observationUrl && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmObsUrl(sub.observationUrl)}
                    className="min-h-[44px] rounded-md px-3 py-2 text-sm font-medium text-danger-600 hover:bg-danger-50 disabled:opacity-50"
                  >
                    Hapus
                  </button>
                )}
              </div>

              {confirmObsUrl === sub.observationUrl && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-danger-200 bg-danger-50/70 p-3 text-xs text-danger-700">
                  <p className="max-w-[60ch]">
                    {status === "Approved"
                      ? "Entri ini sudah terpublikasi di katalog. Menghapus dari Pod pribadi akan menyembunyikannya dari katalog hingga dibersihkan Admin."
                      : "Hapus file observasi dan foto dari Pod pribadi Anda secara permanen?"}
                  </p>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void remove(sub.observationUrl)}
                      className="min-h-[44px] rounded-md bg-danger-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-danger-700 disabled:opacity-50"
                    >
                      Yakin hapus?
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmObsUrl(null)}
                      className="min-h-[44px] rounded-md border border-border-strong bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-surface-subtle disabled:opacity-50"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </li>
            );
          })}
          {rows.length === 0 && (
            <li className="rounded-xl border border-border bg-surface/95 p-5 text-sm text-ink-muted backdrop-blur-xs">
              <p>Belum ada kiriman.</p>
              <Link to="/upload" className="mt-2 inline-block font-semibold text-coastal-700 hover:underline">
                Unggah observasi pertama →
              </Link>
            </li>
          )}
        </ul>
      )}
      </div>
    </BiomeBackdrop>
  );
}
