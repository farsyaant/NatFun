import AuthImage from "@/components/AuthImage";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  listSubmissions,
  listDecisions,
  fetchObservationDocument,
  thumbnailUrlOf,
  addCatalogEntry,
  removeCatalogEntry,
  writeDecision,
  type SubmissionRecord,
} from "@/lib/catalog";
import { listContainer, readJson } from "@/lib/ldp";
import { toCatalogEntry } from "@/lib/observations";
import StatusBadge from "@/components/StatusBadge";
import KingdomBadge from "@/components/KingdomBadge";
import { CloseIcon } from "@/components/Icons";
import { licenses } from "@/config/appConfig";

export default function AdminQueue() {
  const { state, refreshCatalog } = useAuth();
  const [pending, setPending] = useState<Array<{ sub: SubmissionRecord; obs: Record<string, unknown> | null }>>([]);
  const [reports, setReports] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [zoomSrc, setZoomSrc] = useState<{ src: string; alt: string } | null>(null);

  const officialRoot = state?.officialRoot ?? null;
  const load = useCallback(async () => {
    if (!officialRoot) {
      setLoading(false);
      return;
    }
    try {
      const subs = await listSubmissions(officialRoot);
      const decisions = await listDecisions(officialRoot);
      const map: Record<string, string> = {};
      for (const d of decisions) map[d.submissionId] = d.status;
      const rows = await Promise.all(
        subs
          .filter((s) => !map[s.id] || map[s.id] === "Unlisted")
          .map(async (sub) => ({ sub, obs: await fetchObservationDocument(sub.observationUrl) })),
      );
      setPending(rows);
      const urls = await listContainer(`${officialRoot}reports/`).catch(() => [] as string[]);
      const rpts: Array<Record<string, unknown>> = [];
      for (const u of urls) {
        const r = await readJson<Record<string, unknown>>(u);
        if (r) rpts.push(r);
      }
      setReports(rpts);
    } catch {
      setError("Gagal memuat antrean moderasi.");
    } finally {
      setLoading(false);
    }
  }, [officialRoot]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetch data eksternal di mount
    load();
  }, [load]);

  useEffect(() => {
    if (!zoomSrc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomSrc(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomSrc]);

  const approve = async (row: { sub: SubmissionRecord; obs: Record<string, unknown> | null }) => {
    if (!state?.officialRoot || !state.catalog) return;
    const officialRoot = state.officialRoot;
    setBusy(true);
    setError(null);
    try {
      const obs = row.obs ?? (await fetchObservationDocument(row.sub.observationUrl));
      if (!obs) {
        setError("Observasi tidak dapat dibaca.");
        return;
      }
      const entry = toCatalogEntry(obs, row.sub.observationUrl, row.sub.ownerWebId, "community");
      await addCatalogEntry(officialRoot, state.catalog, entry);
      await writeDecision(officialRoot, row.sub.id, "approved");
      refreshCatalog({
        ...state.catalog,
        items: [...state.catalog.items, entry],
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyetujui.");
    } finally {
      setBusy(false);
    }
  };

  const confirmReject = async (row: { sub: SubmissionRecord }) => {
    if (!state?.officialRoot || busy) return;
    setBusy(true);
    setError(null);
    try {
      await writeDecision(state.officialRoot, row.sub.id, "rejected", rejectReason.trim().slice(0, 200));
      setRejectingId(null);
      setRejectReason("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menolak kiriman.");
    } finally {
      setBusy(false);
    }
  };

  const unlist = async (obsUrl: string) => {
    if (!state?.officialRoot) return;
    const entry = state.catalog.items.find((e) => e.observationUrl === obsUrl);
    setBusy(true);
    try {
      await removeCatalogEntry(state.officialRoot, state.catalog, obsUrl);
      await writeDecision(
        state.officialRoot,
        entry?.id ?? obsUrl.split("/").pop()?.replace(".jsonld", "") ?? "",
        "unlisted",
      );
      refreshCatalog({
        ...state.catalog,
        items: state.catalog.items.filter((e) => e.observationUrl !== obsUrl),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyembunyikan.");
    } finally {
      setBusy(false);
    }
  };

  const approvedEntries = state?.catalog.items.filter((e) => e.source === "community") ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <h1 className="text-2xl font-bold tracking-tight text-ink">Antrean Moderasi</h1>
      {error && (
        <p role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
          {error}
        </p>
      )}

      <section className="space-y-3">
        <h2 className="font-semibold text-ink tabular-nums">Menunggu keputusan ({pending.length})</h2>
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            <div className="h-28 animate-pulse rounded-xl border border-border bg-surface" />
            <div className="h-28 animate-pulse rounded-xl border border-border bg-surface" />
          </div>
        ) : (
          <>
            {pending.map(({ sub, obs }) => {
              const thumb = obs ? thumbnailUrlOf(sub.observationUrl, obs) : "";
              const full = obs?.["schema:image"]
                ? new URL(String(obs["schema:image"]), sub.observationUrl).toString()
                : thumb;
              const name = String(obs?.["dwc:vernacularName"] ?? "?");
              const licenseUrl = String(obs?.["dcterms:license"] ?? "");
              const licenseId = licenses.find((l) => l.url === licenseUrl)?.id ?? licenseUrl;
              const isRejecting = rejectingId === sub.id;

              return (
                <div key={sub.id} className="space-y-3 rounded-xl border border-border bg-surface p-4">
                  <div className="flex flex-col gap-4 sm:flex-row">
                    {obs && thumb && (
                      <button
                        type="button"
                        onClick={() => setZoomSrc({ src: full, alt: name })}
                        title="Perbesar foto"
                        className="shrink-0 overflow-hidden rounded-lg border border-border bg-surface-subtle hover:border-coastal-500"
                      >
                        <AuthImage
                          src={thumb}
                          alt={name}
                          className="h-32 w-full object-cover sm:w-32"
                        />
                      </button>
                    )}
                    <div className="min-w-0 flex-1 space-y-1 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-ink">{name}</p>
                        <span className="italic text-ink-muted">{String(obs?.["dwc:scientificName"] ?? "")}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <KingdomBadge kingdom={String(obs?.["dwc:kingdom"] ?? "")} compact />
                        <StatusBadge code={String(obs?.["natfun:conservationStatus"] ?? "NE")} />
                        <span className="text-ink-muted">
                          {String(obs?.["dwc:class"] ?? "")} · {String(obs?.["dwc:family"] ?? "")}
                        </span>
                      </div>
                      <p className="text-ink-muted">
                        {String(obs?.["natfun:province"] ?? "")} · {String(obs?.["natfun:habitat"] ?? "")}
                        {licenseId ? ` · Lisensi: ${licenseId}` : ""}
                      </p>
                      <p className="break-all text-xs text-ink-subtle">Pemilik: {sub.ownerWebId}</p>
                    </div>
                    <div className="flex shrink-0 flex-row gap-2 sm:flex-col">
                      <button
                        disabled={busy}
                        onClick={() => approve({ sub, obs })}
                        className="min-h-[38px] rounded-md bg-coastal-600 px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-coastal-700 disabled:opacity-50"
                      >
                        Setujui
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => {
                          setRejectingId(isRejecting ? null : sub.id);
                          setRejectReason("");
                        }}
                        className="min-h-[38px] rounded-md border border-danger-200 px-3.5 py-1.5 text-sm font-medium text-danger-700 transition-colors hover:bg-danger-50 disabled:opacity-50"
                      >
                        Tolak
                      </button>
                    </div>
                  </div>

                  {isRejecting && (
                    <div className="rounded-lg border border-danger-200 bg-danger-50/60 p-3">
                      <label className="block text-xs font-semibold text-danger-700">
                        Alasan penolakan (opsional, maks 200 karakter)
                        <input
                          value={rejectReason}
                          maxLength={200}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="Contoh: Foto buram atau spesies tidak sesuai keterangan…"
                          className="mt-1 w-full rounded-md border border-danger-200 bg-surface px-3 py-2 text-sm font-normal text-ink"
                        />
                      </label>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-xs text-ink-subtle tabular-nums">{rejectReason.length}/200</span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void confirmReject({ sub })}
                            className="min-h-[36px] rounded-md bg-danger-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-danger-700 disabled:opacity-50"
                          >
                            Kirim penolakan
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setRejectingId(null)}
                            className="min-h-[36px] rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-subtle disabled:opacity-50"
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
            {pending.length === 0 && (
              <p className="rounded-lg border border-border bg-surface-subtle p-4 text-sm text-ink-muted">
                Tidak ada kiriman menunggu moderasi.
              </p>
            )}
          </>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold text-ink tabular-nums">
          Entri komunitas terpublikasi ({approvedEntries.length})
        </h2>
        <ul className="space-y-2">
          {approvedEntries.map((e) => (
            <li
              key={e.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3.5 text-sm"
            >
              <div className="min-w-0">
                <p className="font-semibold text-ink">{e.localName}</p>
                <p className="truncate text-xs text-ink-subtle">{e.ownerWebId}</p>
              </div>
              <button
                disabled={busy}
                onClick={() => unlist(e.observationUrl)}
                className="min-h-[36px] shrink-0 rounded-md border border-warn-300 bg-warn-50 px-3 py-1.5 text-xs font-medium text-bark-700 transition-colors hover:bg-warn-100 disabled:opacity-50"
              >
                Sembunyikan (unlist)
              </button>
            </li>
          ))}
          {approvedEntries.length === 0 && (
            <li className="rounded-lg border border-border bg-surface-subtle p-4 text-sm text-ink-muted">
              Belum ada entri komunitas terpublikasi.
            </li>
          )}
        </ul>
      </section>

      {reports.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold text-ink tabular-nums">Laporan ({reports.length})</h2>
          <ul className="space-y-2 text-sm">
            {reports.map((r, i) => (
              <li key={i} className="rounded-xl border border-warn-300 bg-warn-50 p-3.5 text-bark-700">
                <p className="break-all font-medium">{String(r["natfun:reason"] ?? "")}</p>
                <p className="mt-0.5 text-xs text-bark-600">
                  {String(r["natfun:observationUrl"] ?? "")} — {String(r["natfun:reporterWebId"] ?? "")}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {zoomSrc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau foto ${zoomSrc.alt}`}
          onClick={() => setZoomSrc(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4"
        >
          <button
            type="button"
            aria-label="Tutup pratinjau"
            onClick={() => setZoomSrc(null)}
            className="absolute top-4 right-4 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-ink"
          >
            <CloseIcon />
          </button>
          <div onClick={(e) => e.stopPropagation()} className="max-h-[85vh] max-w-3xl overflow-hidden rounded-2xl border border-border bg-surface p-2">
            <AuthImage src={zoomSrc.src} alt={zoomSrc.alt} className="max-h-[80vh] w-auto object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
