import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { loadValidEntries, clearObservationCache } from "@/lib/catalog";
import { habitats, kingdoms, conservationStatuses, provinces } from "@/config/appConfig";
import { can } from "@/lib/permissions";
import { BIOME_META, resolveBiome } from "@/lib/biomeTheme";
import BiomeBackdrop from "@/components/BiomeBackdrop";
import StatusBadge from "@/components/StatusBadge";
import KingdomBadge from "@/components/KingdomBadge";
import ProvinceMap from "@/components/ProvinceMap";
import AuthImage from "@/components/AuthImage";
import { ChevronDownIcon, FilterIcon } from "@/components/Icons";
import type { CatalogEntry } from "@/lib/vocab";
import { buildProvinceDetails } from "@/lib/provinceDetails";

export default function Browse() {
  const { state, reloadCatalog } = useAuth();
  const [entries, setEntries] = useState<CatalogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unverified, setUnverified] = useState(0);
  const [verifyRound, setVerifyRound] = useState(0);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [q, setQ] = useState("");
  const [province, setProvince] = useState<string | null>(null);
  const [kingdom, setKingdom] = useState("");
  const [taxonClass, setTaxonClass] = useState("");
  const [family, setFamily] = useState("");
  const [habitat, setHabitat] = useState("");
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!state?.officialRoot) {
        if (alive) {
          setEntries([]);
          setLoading(false);
        }
        return;
      }
      if (alive) {
        setEntries(state.catalog.items.map((e) => ({ ...e })));
        setLoading(false);
        setError(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, [state?.officialRoot, state?.catalog]);

  useEffect(() => {
    if (!state?.officialRoot) return;
    let alive = true;
    (async () => {
      try {
        const out = await loadValidEntries(state.catalog);
        if (!alive) return;
        setEntries((prev) => prev.filter((e) => !out.dead.includes(e.observationUrl)));
        setUnverified(out.transient);
      } catch {
        if (alive) setError("Gagal memuat katalog.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [state?.officialRoot, state?.catalog, verifyRound]);

  const retryVerification = () => {
    clearObservationCache();
    setVerifyRound((n) => n + 1);
  };

  useEffect(() => {
    void reloadCatalog();
  }, [reloadCatalog]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const e of entries) c[e.province] = (c[e.province] ?? 0) + 1;
    return c;
  }, [entries]);

  const provinceDetails = useMemo(() => buildProvinceDetails(entries), [entries]);

  const classes = useMemo(
    () => [...new Set(entries.map((e) => e.taxonClass).filter(Boolean))].sort(),
    [entries],
  );
  const families = useMemo(
    () => [...new Set(entries.map((e) => e.family).filter(Boolean))].sort(),
    [entries],
  );

  const filtered = useMemo(() => {
    const ql = q.toLowerCase();
    return entries.filter(
      (e) =>
        (!ql ||
          e.localName.toLowerCase().includes(ql) ||
          e.scientificName.toLowerCase().includes(ql)) &&
        (!province || e.province === province) &&
        (!kingdom || e.kingdom === kingdom) &&
        (!taxonClass || e.taxonClass === taxonClass) &&
        (!family || e.family === family) &&
        (!habitat || e.habitat === habitat) &&
        (!status || e.conservationStatus === status) &&
        (!source || e.source === source),
    );
  }, [entries, q, province, kingdom, taxonClass, family, habitat, status, source]);

  const reset = () => {
    setQ("");
    setProvince(null);
    setKingdom("");
    setTaxonClass("");
    setFamily("");
    setHabitat("");
    setStatus("");
    setSource("");
  };

  const activeBiome = resolveBiome(kingdom, habitat);
  const biomeInfo = BIOME_META[activeBiome];

  const activeChips = [
    q ? { key: "q", label: `Cari: "${q}"`, clear: () => setQ("") } : null,
    kingdom
      ? { key: "kingdom", label: kingdom === "Plantae" ? "Flora" : "Fauna", clear: () => setKingdom("") }
      : null,
    province ? { key: "province", label: `Provinsi: ${province}`, clear: () => setProvince(null) } : null,
    status ? { key: "status", label: `Status: ${status}`, clear: () => setStatus("") } : null,
    taxonClass ? { key: "class", label: `Kelas: ${taxonClass}`, clear: () => setTaxonClass("") } : null,
    family ? { key: "family", label: `Famili: ${family}`, clear: () => setFamily("") } : null,
    habitat ? { key: "habitat", label: `Habitat: ${habitat}`, clear: () => setHabitat("") } : null,
    source
      ? { key: "source", label: source === "official" ? "Sumber: Resmi" : "Sumber: Komunitas", clear: () => setSource("") }
      : null,
  ].filter((x): x is { key: string; label: string; clear: () => void } => x !== null);

  const activeCount = activeChips.length;
  const actor = state ? { role: state.role, parentWebId: state.parentWebId } : null;
  const canUpload = can(actor, "upload");
  const gridAnimKey = `${kingdom || "all"}-${habitat || "any"}-${province || "id"}`;

  return (
    <BiomeBackdrop biome={activeBiome}>
      <div className="mx-auto max-w-6xl space-y-4 p-4 pb-10">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-ink">Katalog Flora &amp; Fauna</h1>
              <span
                key={activeBiome}
                className={`nf-pop inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${biomeInfo.badgeClass}`}
              >
                {biomeInfo.label}
              </span>
            </div>
            <p className="text-sm text-ink-muted tabular-nums">
              Menampilkan {filtered.length} dari {entries.length} spesies terpublikasi · {biomeInfo.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              aria-expanded={mobileFiltersOpen}
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 py-2 text-sm font-semibold text-ink transition-transform hover:bg-surface-subtle active:scale-95"
            >
              <FilterIcon />
              <span>Filter &amp; Peta{activeCount > 0 ? ` (${activeCount})` : ""}</span>
            </button>
            {activeCount > 0 && (
              <button
                type="button"
                onClick={reset}
                className="min-h-[42px] rounded-lg px-3 py-2 text-sm font-medium text-coastal-700 hover:underline"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[290px_1fr]">
          <aside className={`space-y-4 ${mobileFiltersOpen ? "nf-drawer-enter block" : "hidden lg:block"}`}>
            <div className="rounded-xl border border-border bg-surface/95 p-4 backdrop-blur-xs">
              <label className="block text-sm font-semibold text-ink">
                Cari spesies
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Nama lokal atau ilmiah…"
                  className="mt-1.5 w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm font-normal text-ink placeholder:text-ink-subtle"
                />
              </label>

              <div className="mt-3">
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                  Kelompok
                </p>
                <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Filter kingdom">
                  {[
                    { value: "", label: "Semua" },
                    { value: "Plantae", label: "Flora" },
                    { value: "Animalia", label: "Fauna" },
                  ].map((opt) => {
                    const selected = kingdom === opt.value;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setKingdom(opt.value)}
                        className={`min-h-[38px] rounded-lg border px-2 py-1 text-xs font-semibold transition-all active:scale-95 ${
                          selected
                            ? opt.value === "Animalia"
                              ? "border-bark-600 bg-bark-100 text-bark-700"
                              : "border-coastal-600 bg-coastal-100 text-coastal-800"
                            : "border-border bg-canvas text-ink-muted hover:bg-surface-subtle hover:text-ink"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-surface/95 p-4 backdrop-blur-xs">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-ink">Filter Utama</p>
                {activeCount > 0 && (
                  <button
                    type="button"
                    className="text-xs font-semibold text-coastal-700 hover:underline"
                    onClick={reset}
                  >
                    Reset semua
                  </button>
                )}
              </div>

              <select
                className="w-full rounded-md border border-border-strong bg-surface px-2.5 py-2 text-sm text-ink"
                value={province ?? ""}
                onChange={(e) => setProvince(e.target.value || null)}
                aria-label="provinsi"
              >
                <option value="">Semua provinsi (34)</option>
                {provinces.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              <select
                className="w-full rounded-md border border-border-strong bg-surface px-2.5 py-2 text-sm text-ink"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                aria-label="status konservasi"
              >
                <option value="">Semua status konservasi</option>
                {conservationStatuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>

              <details className="group border-t border-border pt-3">
                <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold uppercase tracking-wide text-ink-muted hover:text-ink">
                  <span>Filter lanjutan</span>
                  <ChevronDownIcon className="h-4 w-4 transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <div className="nf-dropdown-enter mt-3 space-y-2.5">
                  <select
                    className="w-full rounded-md border border-border-strong bg-surface px-2.5 py-2 text-sm text-ink"
                    value={kingdom}
                    onChange={(e) => setKingdom(e.target.value)}
                    aria-label="kingdom"
                  >
                    <option value="">Semua kingdom</option>
                    {kingdoms.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                  {classes.length > 0 && (
                    <select
                      className="w-full rounded-md border border-border-strong bg-surface px-2.5 py-2 text-sm text-ink"
                      value={taxonClass}
                      onChange={(e) => setTaxonClass(e.target.value)}
                      aria-label="kelas"
                    >
                      <option value="">Semua kelas</option>
                      {classes.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  )}
                  {families.length > 0 && (
                    <select
                      className="w-full rounded-md border border-border-strong bg-surface px-2.5 py-2 text-sm text-ink"
                      value={family}
                      onChange={(e) => setFamily(e.target.value)}
                      aria-label="famili"
                    >
                      <option value="">Semua famili</option>
                      {families.map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </select>
                  )}
                  <select
                    className="w-full rounded-md border border-border-strong bg-surface px-2.5 py-2 text-sm text-ink"
                    value={habitat}
                    onChange={(e) => setHabitat(e.target.value)}
                    aria-label="habitat"
                  >
                    <option value="">Semua habitat</option>
                    {habitats.map((h) => (
                      <option key={h}>{h}</option>
                    ))}
                  </select>
                  <select
                    className="w-full rounded-md border border-border-strong bg-surface px-2.5 py-2 text-sm text-ink"
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    aria-label="sumber"
                  >
                    <option value="">Semua sumber</option>
                    <option value="official">Resmi</option>
                    <option value="community">Komunitas</option>
                  </select>
                </div>
              </details>
            </div>

            <div className="rounded-xl border border-border bg-surface/95 p-4 backdrop-blur-xs">
              <p className="mb-2 text-sm font-semibold text-ink">Peta Persebaran</p>
              <ProvinceMap counts={counts} details={provinceDetails} selected={province} onSelect={setProvince} />
            </div>
          </aside>

          <section className="space-y-4">
            {activeChips.length > 0 && (
              <div className="nf-dropdown-enter flex flex-wrap items-center gap-2">
                {activeChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={chip.clear}
                    className="inline-flex items-center gap-1.5 rounded-full border border-coastal-500/40 bg-coastal-100 px-3 py-1 text-xs font-semibold text-coastal-800 transition-transform hover:bg-coastal-200/70 active:scale-95"
                  >
                    <span>{chip.label}</span>
                    <span aria-hidden="true">×</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={reset}
                  className="text-xs font-semibold text-coastal-700 hover:underline"
                >
                  Bersihkan filter
                </button>
              </div>
            )}

            {loading && (
              <div aria-busy="true">
                <p className="sr-only">Memuat katalog…</p>
                <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <li key={i} className="overflow-hidden rounded-xl border border-border bg-surface">
                      <div className="h-40 animate-pulse bg-surface-subtle" />
                      <div className="space-y-2 p-3">
                        <div className="h-4 w-2/3 animate-pulse rounded bg-surface-subtle" />
                        <div className="h-3 w-1/2 animate-pulse rounded bg-surface-subtle" />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {error && (
              <p role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-4 text-danger-700">
                {error}
              </p>
            )}

            {!loading && unverified > 0 && (
              <p
                role="status"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warn-300 bg-warn-50 p-3 text-sm text-bark-700"
              >
                <span>
                  {unverified} entri belum terverifikasi (gangguan jaringan sementara) — datanya tetap
                  ditampilkan.
                </span>
                <button
                  onClick={retryVerification}
                  className="shrink-0 rounded-md border border-bark-300 bg-surface px-3 py-1.5 font-semibold text-bark-700 hover:bg-warn-100 active:scale-95"
                >
                  Coba lagi
                </button>
              </p>
            )}

            {!loading && !error && !state?.officialRoot && (
              <div className="rounded-lg border border-warn-300 bg-warn-50 p-4 text-sm text-bark-700">
                <p>
                  Official Pod tidak dapat diakses — katalog resmi sementara tidak tersedia.
                  {import.meta.env.DEV && (
                    <>
                      {" "}
                      Pastikan <code className="mx-1">VITE_NATFUN_ADMIN_WEBID</code> di{" "}
                      <code>.env.local</code> benar lalu <strong>restart dev server</strong>, dan
                      Official Pod sudah di-seed (<code>npm run seed:pod</code>).
                    </>
                  )}
                </p>
              </div>
            )}

            {!loading && !error && filtered.length === 0 && (
              <div className="rounded-xl border border-border bg-surface/95 p-6 text-center">
                <p className="text-sm font-medium text-ink">
                  {activeCount > 0 ? "Tidak ada hasil untuk filter ini." : "Katalog masih kosong."}
                </p>
                <div className="mt-3 flex justify-center gap-3">
                  {activeCount > 0 ? (
                    <button
                      type="button"
                      onClick={reset}
                      className="rounded-lg bg-coastal-600 px-4 py-2 text-sm font-semibold text-white transition-transform hover:bg-coastal-700 active:scale-95"
                    >
                      Reset filter
                    </button>
                  ) : (
                    canUpload && (
                      <Link
                        to="/upload"
                        className="rounded-lg bg-coastal-600 px-4 py-2 text-sm font-semibold text-white transition-transform hover:bg-coastal-700 active:scale-95"
                      >
                        Unggah observasi pertama
                      </Link>
                    )
                  )}
                </div>
              </div>
            )}

            <ul key={gridAnimKey} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((e, idx) => {
                const enterCls = e.kingdom === "Plantae" ? "nf-flora-enter" : "nf-fauna-enter";
                return (
                  <li
                    key={e.observationUrl}
                    className={`${enterCls} nf-stagger-card`}
                    style={{ "--stagger-i": Math.min(idx, 8) } as CSSProperties}
                  >
                    <Link to={`/entry/${encodeURIComponent(e.id)}`} className="nf-card group block">
                      <div className="nf-card-surface overflow-hidden rounded-xl border border-border bg-surface group-hover:border-coastal-500">
                        <div className="overflow-hidden">
                          <AuthImage
                            src={e.thumbnailUrl}
                            alt={e.localName}
                            className="nf-card-media h-40 w-full object-cover"
                          />
                        </div>
                        <div className="p-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-semibold leading-tight text-ink group-hover:text-coastal-700">
                                {e.localName}
                              </p>
                              <p className="truncate text-xs italic text-ink-muted">{e.scientificName}</p>
                            </div>
                            <StatusBadge code={e.conservationStatus} />
                          </div>
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <KingdomBadge kingdom={e.kingdom} compact />
                            <p className="text-xs text-ink-subtle">
                              {e.province} · {e.habitat} · {e.source === "official" ? "Resmi" : "Komunitas"}
                            </p>
                          </div>
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
    </BiomeBackdrop>
  );
}
