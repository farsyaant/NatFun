import { useState, type CSSProperties } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { appConfig } from "@/config/appConfig";
import { BrandMark } from "@/components/Icons";
import BiomeBackdrop from "@/components/BiomeBackdrop";
import { HabitatCardMotif, HabitatIcon } from "@/components/biome/HabitatArt";
import KingdomBadge from "@/components/KingdomBadge";
import StatusBadge from "@/components/StatusBadge";
import { BIOME_META, resolveBiome, type BiomeKey } from "@/lib/biomeTheme";

const SHOWCASE_SPECIMENS = [
  {
    name: "Anggrek Hitam Kalimantan",
    scientific: "Coelogyne pandurata",
    kingdom: "Plantae",
    habitat: "Hutan Hujan Tropis",
    status: "EN",
    province: "Kalimantan Timur",
    image: "/seed/photos/27-anggrek-hitam-kalimantan-thumb.jpg",
  },
  {
    name: "Komodo",
    scientific: "Varanus komodoensis",
    kingdom: "Animalia",
    habitat: "Sabana",
    status: "EN",
    province: "Nusa Tenggara Timur",
    image: "/seed/photos/02-komodo-thumb.jpg",
  },
  {
    name: "Penyu Sisik",
    scientific: "Eretmochelys imbricata",
    kingdom: "Animalia",
    habitat: "Terumbu Karang dan Laut",
    status: "CR",
    province: "Maluku",
    image: "/seed/photos/18-penyu-sisik-thumb.jpg",
  },
] as const;

export default function Landing() {
  const { ready, session, state, error, login } = useAuth();
  const [custom, setCustom] = useState("");
  const [preset, setPreset] = useState<string>(appConfig.idpPresets[0].url);
  const [useCustomIdp, setUseCustomIdp] = useState(false);
  const [activeBiome, setActiveBiome] = useState<BiomeKey>("default");

  if (session.info.isLoggedIn && state) {
    // Aplikasi memakai BrowserRouter (routing berbasis path) — redirect
    // deklaratif via <Navigate>, bukan window.location.hash (URL jadi
    // /#/browse dan pathname tetap "/", sehingga route tak pernah match).
    return <Navigate to="/browse" replace />;
  }

  const targetIdp = useCustomIdp && custom.trim() ? custom.trim() : preset;

  return (
    <BiomeBackdrop
      biome={activeBiome}
      className="flex min-h-screen items-center px-4 py-8 sm:py-12"
    >
      <div className="nf-page-enter mx-auto grid w-full max-w-5xl items-center gap-6 lg:grid-cols-[1.15fr_400px] lg:gap-x-12 lg:gap-y-6">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5 text-coastal-700">
              <BrandMark className="h-7 w-7 shrink-0" />
              <span className="text-xl font-extrabold tracking-tight">NatFun</span>
            </div>
            <span
              key={activeBiome}
              className={`nf-pop inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${BIOME_META[activeBiome].badgeClass}`}
            >
              {BIOME_META[activeBiome].label}
            </span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Katalog Flora &amp; Fauna Nusantara Milik Anda
          </h1>
          <p className="max-w-[54ch] text-base leading-relaxed text-ink-muted">
            Jelajahi kekayaan hayati Indonesia lengkap dengan peta persebaran provinsi dan status
            konservasi IUCN. Foto dan catatan observasi tetap tersimpan di{" "}
            <strong className="text-ink">ruang data pribadi Anda</strong>—bukan di server terpusat.
          </p>
        </div>

        <section className="rounded-2xl border border-border bg-surface/95 p-6 backdrop-blur-xs sm:p-7 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <h2 className="text-xl font-bold text-ink">Masuk ke Katalog</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Gunakan WebID dari penyedia identitas Solid pilihan Anda.
          </p>

          {!ready ? (
            <div className="mt-6 space-y-3" aria-busy="true">
              <div className="h-10 animate-pulse rounded-lg bg-surface-subtle" />
              <div className="h-10 animate-pulse rounded-lg bg-surface-subtle" />
              <div className="h-11 animate-pulse rounded-lg bg-coastal-100" />
              <p className="text-center text-xs text-ink-muted">Memuat…</p>
            </div>
          ) : session.info.isLoggedIn ? (
            state ? (
              <div className="mt-6 space-y-3" aria-busy="true">
                <div className="h-16 animate-pulse rounded-lg bg-coastal-50" />
                <p className="text-center text-sm text-ink-muted">Memuat Pod Anda…</p>
              </div>
            ) : (
              <p
                role="alert"
                className="mt-6 rounded-lg border border-danger-200 bg-danger-50 p-3.5 text-sm text-danger-700"
              >
                {error ?? "Gagal memuat Pod Anda. Muat ulang halaman untuk mencoba lagi."}
              </p>
            )
          ) : (
            <form
              className="mt-6 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                login(targetIdp);
              }}
            >
              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold text-ink">Pilih penyedia identitas</legend>
                {appConfig.idpPresets.map((p) => {
                  const selected = !useCustomIdp && preset === p.url;
                  return (
                    <label
                      key={p.url}
                      className={`flex min-h-[42px] cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition-colors ${
                        selected
                          ? "border-coastal-600 bg-coastal-50 font-medium text-coastal-800"
                          : "border-border bg-surface text-ink hover:border-coastal-500/60 hover:bg-canvas"
                      }`}
                    >
                      <input
                        type="radio"
                        name="idp"
                        checked={selected}
                        onChange={() => {
                          setUseCustomIdp(false);
                          setPreset(p.url);
                        }}
                        className="accent-coastal-600"
                      />
                      <span>{p.label}</span>
                    </label>
                  );
                })}

                <div
                  className={`rounded-lg border px-3 py-2.5 transition-colors ${
                    useCustomIdp ? "border-coastal-600 bg-coastal-50/50" : "border-border bg-surface"
                  }`}
                >
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
                    <input
                      type="radio"
                      name="idp"
                      checked={useCustomIdp}
                      onChange={() => setUseCustomIdp(true)}
                      className="accent-coastal-600"
                    />
                    <span className="font-medium">Gunakan URL penyedia lain</span>
                  </label>
                  <input
                    type="url"
                    aria-label="URL penyedia identitas lain"
                    value={custom}
                    onFocus={() => setUseCustomIdp(true)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustom(val);
                      setUseCustomIdp(val.length > 0);
                    }}
                    placeholder="https://idp.contoh.org/"
                    className="mt-2 w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle"
                  />
                </div>
              </fieldset>

              <button
                type="submit"
                disabled={useCustomIdp && !custom.trim()}
                className="min-h-[44px] w-full rounded-lg bg-coastal-600 py-2.5 font-semibold text-white transition-all hover:bg-coastal-700 active:scale-[0.98] disabled:opacity-50"
              >
                Masuk dengan WebID
              </button>
              <p className="text-center text-xs text-ink-subtle">
                Masuk dengan WebID untuk mengakses katalog, peta persebaran, dan unggahan komunitas.
              </p>
            </form>
          )}
        </section>

        <section className="space-y-2.5 lg:col-start-1">
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {SHOWCASE_SPECIMENS.map((item, idx) => {
              const itemBiome = resolveBiome(item.kingdom, item.habitat);
              const itemMeta = BIOME_META[itemBiome];
              const isSelected = activeBiome === itemBiome;
              const enterCls = item.kingdom === "Plantae" ? "nf-flora-enter" : "nf-fauna-enter";
              return (
                <li
                  key={item.name}
                  className={`${enterCls} nf-stagger-card`}
                  style={{ "--stagger-i": idx } as CSSProperties}
                >
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onMouseEnter={() => setActiveBiome(itemBiome)}
                    onFocus={() => setActiveBiome(itemBiome)}
                    onClick={() => setActiveBiome(isSelected ? "default" : itemBiome)}
                    className="nf-card block w-full text-left"
                  >
                    <div
                      className={`nf-card-surface overflow-hidden rounded-xl border ${itemMeta.cardClass} ${
                        isSelected ? "ring-2 ring-coastal-500/35" : ""
                      }`}
                    >
                      <div className="overflow-hidden">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="nf-card-media h-28 w-full object-cover"
                          loading="eager"
                        />
                      </div>
                      <div className="relative space-y-1.5 p-3">
                        <HabitatCardMotif biome={itemBiome} />
                        <div className="relative flex items-center justify-between gap-1.5">
                          <KingdomBadge kingdom={item.kingdom} compact />
                          <StatusBadge code={item.status} />
                        </div>
                        <p className="relative text-sm font-semibold leading-snug text-ink">{item.name}</p>
                        <p className="relative truncate text-xs italic text-ink-muted">{item.scientific}</p>
                        <span
                          className={`relative inline-flex max-w-full items-center gap-1 truncate rounded-full border px-2 py-0.5 text-[11px] font-semibold ${itemMeta.badgeClass}`}
                        >
                          <HabitatIcon biome={itemBiome} className="h-3 w-3 shrink-0" />
                          <span className="truncate">{item.habitat}</span>
                        </span>
                        <p className="relative text-xs text-ink-subtle">{item.province}</p>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-ink-subtle">
            Sentuh atau klik kartu koleksi resmi untuk merasakan tema habitatnya (EN = Terancam, CR = Kritis).
          </p>
        </section>
      </div>
    </BiomeBackdrop>
  );
}
