import AuthImage from "@/components/AuthImage";
import Modal from "@/components/Modal";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import {
  listSubmissions,
  listDecisions,
  fetchObservationDocument,
  thumbnailUrlOf,
  syncCatalogEntry,
  removeCatalogEntrySynced,
  writeDecision,
  deleteReport,
  type SubmissionRecord,
} from "@/lib/catalog";
import { listContainer, readJson } from "@/lib/ldp";
import { fetchProfileCached, displayName } from "@/lib/profile";
import { toCatalogEntry } from "@/lib/observations";
import { readObsField } from "@/lib/vocab";
import StatusBadge from "@/components/StatusBadge";
import KingdomBadge from "@/components/KingdomBadge";
import { BIOME_META, resolveBiome, resolveEntryHabitat } from "@/lib/biomeTheme";
import { licenses } from "@/config/appConfig";

interface ReportItem {
  url: string;
  doc: Record<string, unknown>;
}

function entryIdOf(obsUrl: string): string {
  return obsUrl.split("/").pop()?.replace(".jsonld", "") ?? "";
}

export default function AdminQueue() {
  const { state, refreshCatalog } = useAuth();
  const [pending, setPending] = useState<Array<{ sub: SubmissionRecord; obs: Record<string, unknown> | null }>>([]);
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [confirmUnlistUrl, setConfirmUnlistUrl] = useState<string | null>(null);
  const [publishedQuery, setPublishedQuery] = useState("");
  const [zoomSrc, setZoomSrc] = useState<{ src: string; alt: string } | null>(null);
  const rejectInputRef = useRef<HTMLInputElement>(null);

  const officialRoot = state?.officialRoot ?? null;
  const catalogItems = state?.catalog.items;
  const load = useCallback(async () => {
    if (!officialRoot) {
      setLoading(false);
      return;
    }
    try {
      const [subs, decisions] = await Promise.all([
        listSubmissions(officialRoot),
        listDecisions(officialRoot),
      ]);
      setSubmissions(subs);
      const map: Record<string, string> = {};
      for (const d of decisions) map[d.submissionId] = d.status;
      const rows = await Promise.all(
        subs
          .filter((s) => !map[s.id] || map[s.id] === "Unlisted")
          .map(async (sub) => ({ sub, obs: await fetchObservationDocument(sub.observationUrl) })),
      );
      setPending(rows);

      const urls = await listContainer(`${officialRoot}reports/`).catch(() => [] as string[]);
      const rpts: ReportItem[] = [];
      for (const u of urls) {
        const r = await readJson<Record<string, unknown>>(u);
        if (r) rpts.push({ url: u, doc: r });
      }
      setReports(rpts);

      const webIds = Array.from(
        new Set([
          ...rows.map((r) => r.sub.ownerWebId),
          ...rpts.map((r) => String(r.doc["natfun:reporterWebId"] ?? "")),
          ...(catalogItems?.filter((e) => e.source === "community").map((e) => e.ownerWebId) ?? []),
        ].filter(Boolean)),
      );
      const resolved = await Promise.all(
        webIds.map(async (id) => {
          const p = await fetchProfileCached(id).catch(() => ({ webId: id, name: null, storage: null }));
          return [id, displayName(p)] as const;
        }),
      );
      setNames(Object.fromEntries(resolved));
    } catch {
      setError("Gagal memuat antrean moderasi.");
    } finally {
      setLoading(false);
    }
  }, [officialRoot, catalogItems]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetch data eksternal di mount
    load();
  }, [load]);

  useEffect(() => {
    if (rejectingId) {
      rejectInputRef.current?.focus();
    }
  }, [rejectingId]);

  const approve = async (row: { sub: SubmissionRecord; obs: Record<string, unknown> | null }) => {
    if (!state?.officialRoot || !state.catalog || !row.obs) return;
    const officialRootUrl = state.officialRoot;
    setBusyKey(row.sub.id);
    setError(null);
    try {
      const obs = row.obs;
      const entry = toCatalogEntry(obs, row.sub.observationUrl, row.sub.ownerWebId, "community");
      const updated = await syncCatalogEntry(officialRootUrl, state.catalog, entry);
      await writeDecision(officialRootUrl, row.sub.id, "approved");
      refreshCatalog(updated);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyetujui.");
    } finally {
      setBusyKey(null);
    }
  };

  const confirmReject = async (row: { sub: SubmissionRecord }) => {
    if (!state?.officialRoot || busyKey) return;
    setBusyKey(row.sub.id);
    setError(null);
    try {
      await writeDecision(state.officialRoot, row.sub.id, "rejected", rejectReason.trim().slice(0, 200));
      setRejectingId(null);
      setRejectReason("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menolak kiriman.");
    } finally {
      setBusyKey(null);
    }
  };

  const unlist = async (obsUrl: string) => {
    if (!state?.officialRoot) return;
    const matchingSub = submissions.find((s) => s.observationUrl === obsUrl);
    const entry = state.catalog.items.find((e) => e.observationUrl === obsUrl);
    const decisionId = matchingSub?.id ?? entry?.id ?? entryIdOf(obsUrl);
    setBusyKey(obsUrl);
    setError(null);
    try {
      const updated = await removeCatalogEntrySynced(state.officialRoot, state.catalog, obsUrl);
      await writeDecision(state.officialRoot, decisionId, "unlisted");
      setConfirmUnlistUrl(null);
      refreshCatalog(updated);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyembunyikan.");
    } finally {
      setBusyKey(null);
    }
  };

  const dismissReport = async (reportUrl: string) => {
    setBusyKey(reportUrl);
    setError(null);
    try {
      await deleteReport(reportUrl);
      setReports((prev) => prev.filter((r) => r.url !== reportUrl));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menutup laporan.");
    } finally {
      setBusyKey(null);
    }
  };

  const approvedEntries = useMemo(() => {
    const all = state?.catalog.items.filter((e) => e.source === "community") ?? [];
    const ql = publishedQuery.trim().toLowerCase();
    if (!ql) return all;
    return all.filter(
      (e) =>
        e.localName.toLowerCase().includes(ql) ||
        e.scientificName.toLowerCase().includes(ql) ||
        (names[e.ownerWebId] ?? e.ownerWebId).toLowerCase().includes(ql),
    );
  }, [state?.catalog.items, publishedQuery, names]);

  const catalogUrlSet = useMemo(
    () => new Set((state?.catalog.items ?? []).map((e) => e.observationUrl)),
    [state?.catalog.items],
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 pb-10">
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
            <p className="sr-only">Memuat antrean moderasi…</p>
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
              const name = obs ? String(obs["dwc:vernacularName"] ?? "Tanpa nama") : "Observasi tidak dapat dibaca";
              const licenseUrl = String(obs?.["dcterms:license"] ?? "");
              const licenseId = licenses.find((l) => l.url === licenseUrl)?.id ?? licenseUrl;
              const isRejecting = rejectingId === sub.id;
              const rowBusy = busyKey === sub.id;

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
                      {obs ? (
                        (() => {
                          const kingdomVal = readObsField(obs, "dwc:kingdom");
                          const hab = resolveEntryHabitat({
                            habitat: readObsField(obs, "natfun:habitat"),
                            localName: name,
                            scientificName: readObsField(obs, "dwc:scientificName"),
                            kingdom: kingdomVal,
                            taxonClass: readObsField(obs, "dwc:class"),
                            family: readObsField(obs, "dwc:family"),
                            province: readObsField(obs, "natfun:province"),
                          });
                          const habMeta = BIOME_META[resolveBiome(kingdomVal, hab.habitat)];
                          return (
                            <>
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-semibold text-ink">{name}</p>
                                <span className="italic text-ink-muted">{readObsField(obs, "dwc:scientificName")}</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <KingdomBadge kingdom={kingdomVal} compact />
                                <StatusBadge code={readObsField(obs, "natfun:conservationStatus") || "NE"} />
                                <span
                                  className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${habMeta.badgeClass}`}
                                >
                                  {hab.habitat}
                                  {hab.inferred ? " (perkiraan)" : ""}
                                </span>
                                <span className="text-ink-muted">
                                  {readObsField(obs, "dwc:class")} · {readObsField(obs, "dwc:family")}
                                </span>
                              </div>
                              <p className="text-ink-muted">
                                {readObsField(obs, "natfun:province")}
                                {licenseId ? ` · Lisensi: ${licenseId}` : ""}
                              </p>
                            </>
                          );
                        })()
                      ) : (
                        <div className="rounded-lg border border-warn-300 bg-warn-50 p-2.5 text-xs text-bark-700">
                          <p className="font-semibold">Observasi tidak dapat dibaca dari Pod pemilik.</p>
                          <button
                            type="button"
                            onClick={() => void load()}
                            className="mt-1.5 min-h-[36px] font-semibold text-coastal-700 underline"
                          >
                            Coba muat ulang
                          </button>
                        </div>
                      )}
                      <p className="break-all text-xs text-ink-subtle">
                        Pemilik: {names[sub.ownerWebId] ?? sub.ownerWebId}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-row gap-2 sm:flex-col">
                      <button
                        type="button"
                        disabled={rowBusy || !obs}
                        onClick={() => approve({ sub, obs })}
                        className="min-h-[44px] rounded-md bg-coastal-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-coastal-700 disabled:opacity-50"
                      >
                        {rowBusy ? "Menyimpan…" : "Setujui"}
                      </button>
                      <button
                        type="button"
                        disabled={rowBusy}
                        onClick={() => {
                          setRejectingId(isRejecting ? null : sub.id);
                          setRejectReason("");
                        }}
                        className="min-h-[44px] rounded-md border border-danger-200 px-3.5 py-2 text-sm font-medium text-danger-700 transition-colors hover:bg-danger-50 disabled:opacity-50"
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
                          ref={rejectInputRef}
                          value={rejectReason}
                          maxLength={200}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="Contoh: Foto buram atau spesies tidak sesuai keterangan…"
                          className="mt-1 min-h-[44px] w-full rounded-md border border-danger-200 bg-surface px-3 py-2 text-sm font-normal text-ink"
                        />
                      </label>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-xs text-ink-subtle tabular-nums">{rejectReason.length}/200</span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => void confirmReject({ sub })}
                            className="min-h-[44px] rounded-md bg-danger-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-danger-700 disabled:opacity-50"
                          >
                            Kirim penolakan
                          </button>
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => setRejectingId(null)}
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
            {pending.length === 0 && (
              <p className="rounded-lg border border-border bg-surface-subtle p-4 text-sm text-ink-muted">
                Tidak ada kiriman menunggu moderasi.
              </p>
            )}
          </>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-ink tabular-nums">
            Entri komunitas terpublikasi ({approvedEntries.length})
          </h2>
          <input
            type="search"
            value={publishedQuery}
            onChange={(e) => setPublishedQuery(e.target.value)}
            placeholder="Cari entri atau kontributor…"
            aria-label="Cari entri komunitas terpublikasi"
            className="min-h-[44px] w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle sm:w-64"
          />
        </div>
        <ul className="space-y-2">
          {approvedEntries.map((e) => {
            const rowBusy = busyKey === e.observationUrl;
            const confirming = confirmUnlistUrl === e.observationUrl;
            return (
              <li
                key={e.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3.5 text-sm"
              >
                <div className="min-w-0">
                  <Link
                    to={`/entry/${encodeURIComponent(e.id)}`}
                    className="font-semibold text-ink hover:text-coastal-700 hover:underline"
                  >
                    {e.localName}
                  </Link>
                  <p className="truncate text-xs text-ink-subtle">
                    {names[e.ownerWebId] ?? e.ownerWebId}
                  </p>
                </div>
                {confirming ? (
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      disabled={rowBusy}
                      onClick={() => void unlist(e.observationUrl)}
                      className="min-h-[44px] rounded-md bg-bark-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-bark-600 disabled:opacity-50"
                    >
                      Yakin sembunyikan?
                    </button>
                    <button
                      type="button"
                      disabled={rowBusy}
                      onClick={() => setConfirmUnlistUrl(null)}
                      className="min-h-[44px] rounded-md border border-border-strong bg-surface px-3.5 py-2 text-xs text-ink hover:bg-surface-subtle disabled:opacity-50"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={rowBusy}
                    onClick={() => setConfirmUnlistUrl(e.observationUrl)}
                    className="min-h-[44px] shrink-0 rounded-md border border-warn-300 bg-warn-50 px-3.5 py-2 text-xs font-medium text-bark-700 transition-colors hover:bg-warn-100 disabled:opacity-50"
                  >
                    Sembunyikan (unlist)
                  </button>
                )}
              </li>
            );
          })}
          {approvedEntries.length === 0 && (
            <li className="rounded-lg border border-border bg-surface-subtle p-4 text-sm text-ink-muted">
              {publishedQuery ? "Tidak ada entri yang cocok." : "Belum ada entri komunitas terpublikasi."}
            </li>
          )}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold text-ink tabular-nums">Laporan komunitas ({reports.length})</h2>
        {reports.length > 0 ? (
          <ul className="space-y-2 text-sm">
            {reports.map((r) => {
              const obsUrl = String(r.doc["natfun:observationUrl"] ?? "");
              const reporter = String(r.doc["natfun:reporterWebId"] ?? "");
              const obsId = entryIdOf(obsUrl);
              const inCatalog = catalogUrlSet.has(obsUrl);
              const rowBusy = busyKey === r.url || busyKey === obsUrl;

              return (
                <li key={r.url} className="space-y-2 rounded-xl border border-warn-300 bg-warn-50 p-3.5 text-bark-700">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold">{String(r.doc["natfun:reason"] ?? "")}</p>
                      <p className="mt-0.5 text-xs text-bark-600">
                        Pelapor: {names[reporter] ?? reporter}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {obsId && (
                        <Link
                          to={`/entry/${encodeURIComponent(obsId)}`}
                          className="inline-flex min-h-[44px] items-center rounded-md border border-border-strong bg-surface px-3 py-2 text-xs font-semibold text-ink hover:bg-surface-subtle"
                        >
                          Buka entri →
                        </Link>
                      )}
                      {inCatalog && (
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() => void unlist(obsUrl)}
                          className="min-h-[44px] rounded-md border border-bark-300 bg-surface px-3 py-2 text-xs font-semibold text-bark-700 hover:bg-warn-100 disabled:opacity-50"
                        >
                          Sembunyikan entri
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={rowBusy}
                        onClick={() => void dismissReport(r.url)}
                        className="min-h-[44px] rounded-md border border-border-strong bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-surface-subtle disabled:opacity-50"
                      >
                        Tutup laporan
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-lg border border-border bg-surface-subtle p-4 text-sm text-ink-muted">
            Tidak ada laporan komunitas.
          </p>
        )}
      </section>

      {zoomSrc && (
        <Modal
          onClose={() => setZoomSrc(null)}
          ariaLabel={`Pratinjau foto ${zoomSrc.alt}`}
          closeLabel="Tutup pratinjau"
        >
          <AuthImage src={zoomSrc.src} alt={zoomSrc.alt} className="max-h-[80vh] w-auto object-contain" />
        </Modal>
      )}
    </div>
  );
}
