import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { uploadObservation, submitForReview } from "@/lib/observations";
import { syncCatalogEntry } from "@/lib/catalog";
import BiomeBackdrop from "@/components/BiomeBackdrop";
import { HabitatBannerArt, HabitatIcon } from "@/components/biome/HabitatArt";
import { BIOME_META, getHabitatProfile, inferReasonableHabitat, resolveBiome } from "@/lib/biomeTheme";
import {
  appConfig,
  provinces,
  habitats,
  conservationStatuses,
  statusLabels,
  licenses,
  kingdoms,
} from "@/config/appConfig";

const empty = {
  localName: "",
  scientificName: "",
  province: "",
  kingdom: "Animalia",
  taxonClass: "",
  family: "",
  habitat: "",
  conservationStatus: "LC",
  licenseUrl: licenses[0].url,
};

export default function Upload() {
  const { state, refreshCatalog } = useAuth();
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [form, setForm] = useState({ ...empty });
  const [ownWork, setOwnWork] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [habitatHint, setHabitatHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const navTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeBiome = resolveBiome(form.kingdom, form.habitat);
  const biomeMeta = BIOME_META[activeBiome];
  const habitatProfile = getHabitatProfile(form.habitat);

  const suggestHabitat = () => {
    const res = inferReasonableHabitat({
      localName: form.localName,
      scientificName: form.scientificName,
      kingdom: form.kingdom,
      taxonClass: form.taxonClass,
      family: form.family,
      province: form.province,
    });
    setForm((f) => ({ ...f, habitat: res.habitat }));
    setHabitatHint(`Disarankan ${res.habitat}: ${res.reason}`);
  };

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

  useEffect(() => {
    return () => {
      if (navTimer.current) clearTimeout(navTimer.current);
    };
  }, []);

  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (k === "habitat") setHabitatHint(null);
    setForm((f) => ({ ...f, [k]: e.target.value }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    if (!file) return setError("Pilih satu foto (JPEG/PNG/WebP, maks 5 MB).");
    if (!form.localName || !form.scientificName || !form.province || !form.taxonClass || !form.family || !form.habitat)
      return setError("Lengkapi semua isian.");
    if (!ownWork) return setError("Centang pernyataan karya sendiri.");
    if (!state?.podPaths) return setError("Pod tidak siap.");
    if (!state?.officialRoot) {
      return setError(
        "Official Pod tidak dapat diakses — katalog tidak dapat diperbarui. " +
          "Muat ulang halaman atau coba lagi nanti.",
      );
    }

    setBusy(true);
    try {
      const res = await uploadObservation(file, form, state.profile.webId, state.podPaths);
      if (state.role === "Admin") {
        const entry = {
          id: res.observationUrl.split("/").pop()!.replace(".jsonld", ""),
          source: "official" as const,
          observationUrl: res.observationUrl,
          ownerWebId: state.profile.webId,
          localName: form.localName,
          scientificName: form.scientificName,
          kingdom: form.kingdom,
          taxonClass: form.taxonClass,
          family: form.family,
          province: form.province,
          habitat: form.habitat,
          conservationStatus: form.conservationStatus,
          thumbnailUrl: res.thumbUrl,
          approvedAt: new Date().toISOString(),
        };
        const updated = await syncCatalogEntry(state.officialRoot!, state.catalog, entry);
        refreshCatalog(updated);
        setMsg("Entri resmi dipublikasikan ke katalog.");
      } else {
        await submitForReview(state.officialRoot!, res.observationUrl, state.profile.webId);
        setMsg("Tersimpan di Pod Anda dan diajukan. Status: Menunggu (Pending).");
      }
      handleFileChange(null);
      setForm({ ...empty });
      setHabitatHint(null);
      setOwnWork(false);
      navTimer.current = setTimeout(() => navigate("/submissions"), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengunggah.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <BiomeBackdrop biome={activeBiome}>
      <div className="mx-auto max-w-2xl p-4 pb-10">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink">Unggah Observasi</h1>
            {form.habitat && (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${biomeMeta.badgeClass}`}
              >
                Tema: {biomeMeta.label}
              </span>
            )}
          </div>
          <Link to="/submissions" className="text-sm font-medium text-coastal-700 hover:underline">
            Lihat kirimanku →
          </Link>
        </div>

        <form onSubmit={submit} className={`space-y-5 overflow-hidden rounded-2xl border p-6 ${biomeMeta.panelClass}`}>
        {form.habitat && (
          <div className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${biomeMeta.headerBandClass}`}>
            <div className="flex min-w-0 items-center gap-2">
              <HabitatIcon biome={activeBiome} className="h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold">{biomeMeta.label}</p>
                <p className="truncate text-[11px] opacity-90">{biomeMeta.subtitle}</p>
              </div>
            </div>
            <HabitatBannerArt biome={activeBiome} className="hidden h-9 w-24 shrink-0 sm:block" />
          </div>
        )}
        <p className="max-w-[65ch] text-sm text-ink-muted">
          Foto disimpan di <strong className="text-ink">Pod pribadi Anda</strong>. Metadata lokasi
          (EXIF/GPS) dihapus otomatis sebelum diunggah, lalu diperiksa moderator sebelum tampil di katalog.
        </p>

        <div className="space-y-2">
          <label className="block text-sm font-semibold text-ink">
            Foto (JPEG/PNG/WebP, maks 5 MB)
            <input
              type="file"
              accept={appConfig.allowedPhotoTypes.join(",")}
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              className="mt-1.5 w-full rounded-md border border-border-strong bg-surface p-2 text-sm font-normal text-ink file:mr-3 file:rounded-md file:border-0 file:bg-coastal-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-coastal-800 hover:file:bg-coastal-200/70"
            />
          </label>
          {previewUrl && (
            <div className="overflow-hidden rounded-xl border border-border bg-surface-subtle p-2">
              <img src={previewUrl} alt="Pratinjau foto" className="max-h-52 w-full rounded-lg object-contain" />
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama lokal *" value={form.localName} onChange={set("localName")} />
          <Field label="Nama ilmiah *" value={form.scientificName} onChange={set("scientificName")} />
          <Sel label="Kingdom *" value={form.kingdom} onChange={set("kingdom")} options={kingdoms} />
          <Field label="Kelas *" value={form.taxonClass} onChange={set("taxonClass")} placeholder="Mammalia, Aves, …" />
          <Field label="Famili *" value={form.family} onChange={set("family")} placeholder="Hominidae, …" />
          <Sel label="Provinsi *" value={form.province} onChange={set("province")} options={provinces} />
          <div className="space-y-1.5">
            <Sel label="Habitat *" value={form.habitat} onChange={set("habitat")} options={habitats} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={suggestHabitat}
                className="min-h-[36px] rounded-md border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:bg-surface-subtle"
              >
                Sarankan habitat otomatis
              </button>
              {form.habitat && habitatProfile && (
                <span className="text-xs text-ink-muted">{habitatProfile.zone}</span>
              )}
            </div>
            {habitatHint && (
              <p role="status" className="text-xs font-medium text-coastal-800">
                {habitatHint}
              </p>
            )}
          </div>
          <Sel
            label="Status konservasi *"
            value={form.conservationStatus}
            onChange={set("conservationStatus")}
            options={conservationStatuses}
            labels={Object.fromEntries(conservationStatuses.map((s) => [s, `${s} — ${statusLabels[s]}`]))}
          />
          <Sel
            label="Lisensi *"
            value={form.licenseUrl}
            onChange={set("licenseUrl")}
            options={licenses.map((l) => l.url)}
            labels={Object.fromEntries(licenses.map((l) => [l.url, l.id]))}
          />
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-ink-muted">
          <input
            type="checkbox"
            checked={ownWork}
            onChange={(e) => setOwnWork(e.target.checked)}
            className="mt-1 accent-coastal-600"
          />
          <span>
            Saya menyatakan bahwa foto ini adalah karya saya sendiri dan saya memiliki hak untuk
            membagikannya di bawah lisensi yang dipilih.
          </span>
        </label>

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

        <button
          type="submit"
          disabled={busy}
          className={`min-h-[44px] rounded-lg px-6 py-2.5 font-semibold transition-colors disabled:opacity-50 ${biomeMeta.buttonClass}`}
        >
          {busy ? "Mengunggah…" : "Unggah ke Pod saya"}
        </button>
      </form>
      </div>
    </BiomeBackdrop>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
}) {
  return (
    <label className="block text-sm font-semibold text-ink">
      {label}
      <input
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="mt-1 w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm font-normal text-ink placeholder:text-ink-subtle"
      />
    </label>
  );
}

function Sel({
  label,
  value,
  onChange,
  options,
  labels,
}: {
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  options: readonly string[];
  labels?: Record<string, string>;
}) {
  return (
    <label className="block text-sm font-semibold text-ink">
      {label}
      <select
        value={value}
        onChange={onChange}
        className="mt-1 w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm font-normal text-ink"
      >
        <option value="">— pilih —</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {labels?.[o] ?? o}
          </option>
        ))}
      </select>
    </label>
  );
}
