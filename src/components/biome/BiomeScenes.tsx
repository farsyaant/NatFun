import type { BiomeKey } from "@/lib/biomeTheme";
import {
  AcaciaTree,
  CanopySunbeams,
  CoralReefCluster,
  FernCluster,
  FlutterButterfly,
  FreshwaterMarsh,
  HangingVines,
  MangroveGrove,
  MontanePeaks,
  NusantaraRidges,
  ParticleField,
  PineSilhouette,
  RadiantSun,
  ReefFish,
  SavannaGrassTuft,
  SeamlessWaveHorizon,
  SoaringBird,
  SoftCloud,
  TropicalPalm,
  type ParticleSpot,
} from "@/components/biome/NatureElements";

const FOREST_FIREFLIES: ParticleSpot[] = [
  { left: "6%", top: "24%", size: 9, delay: "0s", duration: "7.2s" },
  { left: "14%", top: "62%", size: 7, delay: "-2.4s", duration: "8.8s" },
  { left: "86%", top: "22%", size: 10, delay: "-1.1s", duration: "6.9s" },
  { left: "92%", top: "48%", size: 8, delay: "-4.1s", duration: "9.4s" },
  { left: "82%", top: "74%", size: 7, delay: "-3.3s", duration: "8.1s" },
  { left: "10%", top: "82%", size: 9, delay: "-5.2s", duration: "7.8s" },
];

const SAVANNA_POLLEN: ParticleSpot[] = [
  { left: "7%", top: "74%", size: 6, delay: "0s", duration: "8.5s" },
  { left: "16%", top: "66%", size: 5, delay: "-2.8s", duration: "9.8s" },
  { left: "84%", top: "70%", size: 6, delay: "-1.5s", duration: "7.9s" },
  { left: "91%", top: "78%", size: 5, delay: "-4.6s", duration: "9.2s" },
  { left: "48%", top: "84%", size: 6, delay: "-3.1s", duration: "8.8s" },
];

const COASTAL_BUBBLES: ParticleSpot[] = [
  { left: "6%", top: "78%", size: 11, delay: "0s", duration: "7.6s" },
  { left: "11%", top: "84%", size: 7, delay: "-2.1s", duration: "9.1s" },
  { left: "18%", top: "88%", size: 9, delay: "-4.3s", duration: "8.4s" },
  { left: "82%", top: "85%", size: 10, delay: "-1.4s", duration: "8.0s" },
  { left: "89%", top: "79%", size: 12, delay: "-3.7s", duration: "9.6s" },
  { left: "94%", top: "87%", size: 8, delay: "-5.8s", duration: "7.4s" },
];

const DEFAULT_POLLEN: ParticleSpot[] = [
  { left: "8%", top: "72%", size: 6, delay: "-0.8s", duration: "9.0s" },
  { left: "18%", top: "82%", size: 5, delay: "-3.4s", duration: "8.2s" },
  { left: "86%", top: "74%", size: 6, delay: "-2.0s", duration: "8.6s" },
  { left: "92%", top: "62%", size: 5, delay: "-4.9s", duration: "9.4s" },
];

function DefaultScene() {
  return (
    <div data-scene="default" className="relative h-full w-full">
      {/* Langit tropis: awan melintas halus + matahari hangat kanan atas */}
      <SoftCloud
        className="nf-cloud-drift-slow absolute top-5 left-0 h-14 w-36 opacity-75 sm:h-20 sm:w-48 sm:opacity-100"
        fillClass="fill-white/70"
      />
      <SoftCloud
        className="nf-cloud-drift-med absolute top-20 left-0 h-11 w-28 opacity-65 sm:h-14 sm:w-36 sm:opacity-80"
        fillClass="fill-white/55"
      />
      <RadiantSun
        className="absolute -top-12 -right-12 h-40 w-40 opacity-85 sm:-top-14 sm:-right-10 sm:h-64 sm:w-64 sm:opacity-100"
        haloClass="fill-warn-300/35"
        coreClass="fill-warn-100/80"
        rayClass="stroke-warn-300/45"
      />

      {/* Burung melayang tenang di cakrawala atas */}
      <SoaringBird
        className="nf-glide-bird-a absolute top-8 left-0 h-6 w-12 sm:top-12 sm:h-8 sm:w-16"
        strokeClass="stroke-coastal-800/45"
      />
      <SoaringBird
        className="nf-glide-bird-b absolute top-20 left-0 hidden h-5 w-11 opacity-75 sm:block"
        strokeClass="stroke-coastal-700/40"
      />

      {/* Kupu-kupu ceria di tepi atas & kanan (hindari menabrak judul di layar sempit) */}
      <FlutterButterfly
        className="nf-butterfly-a absolute top-5 right-20 h-9 w-11 sm:top-20 sm:right-auto sm:left-10 sm:h-12 sm:w-14"
        wingPrimary="fill-blossom-300/80"
        wingSecondary="fill-warn-300/85"
      />
      <FlutterButterfly
        className="nf-butterfly-b absolute top-1/3 right-4 hidden h-9 w-11 sm:block sm:right-10"
        wingPrimary="fill-coastal-500/70"
        wingSecondary="fill-warn-300/80"
      />

      {/* Kanopi sulur halus di sudut kiri atas */}
      <HangingVines
        className="absolute -top-4 -left-10 h-36 w-40 opacity-45 sm:-top-2 sm:-left-6 sm:h-52 sm:w-56 sm:opacity-85"
        leafClass="fill-coastal-500/28"
        flowerClass="fill-blossom-300/65"
      />

      {/* Pegunungan Nusantara, pohon palem pesisir, dan ombak berkesinambungan */}
      <NusantaraRidges farClass="fill-coastal-200/35" nearClass="fill-coastal-500/20" />
      <TropicalPalm className="absolute bottom-6 -left-6 h-48 w-40 opacity-90 sm:h-56 sm:w-48" />
      <FernCluster className="absolute right-2 bottom-10 hidden h-28 w-36 opacity-85 sm:block" />
      <ParticleField kind="pollen" spots={DEFAULT_POLLEN} className="bg-warn-300/75" />
      <SeamlessWaveHorizon
        backClass="fill-[#b9e2dc]/50"
        frontClass="fill-[#9fd1c6]/45"
        heightClass="h-24 sm:h-32"
      />
    </div>
  );
}

function RainforestScene({ sceneId = "rainforest" }: { sceneId?: "rainforest" | "forest" }) {
  return (
    <div data-scene={sceneId} className="relative h-full w-full">
      {/* Berkas cahaya menembus kanopi rimba */}
      <CanopySunbeams className="absolute inset-x-0 top-0 h-80 w-full opacity-90" />
      <SoftCloud
        className="nf-cloud-drift-slow absolute top-4 left-0 h-12 w-32 opacity-75 sm:h-16 sm:w-44"
        fillClass="fill-coastal-50/75"
      />

      {/* Liana & dedaunan tropis bergoyang di kedua sudut atas */}
      <HangingVines
        className="absolute -top-4 -left-8 h-38 w-44 opacity-50 sm:-top-2 sm:-left-4 sm:h-60 sm:w-64 sm:opacity-100"
        leafClass="fill-coastal-600/32"
        flowerClass="fill-blossom-300/75"
      />
      <HangingVines
        className="absolute -top-3 -right-6 h-38 w-44 -scale-x-100 opacity-55 sm:-right-4 sm:h-56 sm:w-60 sm:opacity-100"
        leafClass="fill-coastal-500/30"
        flowerClass="fill-warn-300/70"
      />

      {/* Kupu-kupu hutan di dekat pucuk pakis */}
      <FlutterButterfly
        className="nf-butterfly-a absolute top-28 right-6 h-10 w-12 sm:right-14 sm:h-12 sm:w-14"
        wingPrimary="fill-coastal-500/75"
        wingSecondary="fill-coastal-200/90"
      />

      {/* Kunang-kunang rimba bercahaya lembut */}
      <ParticleField
        kind="firefly"
        spots={FOREST_FIREFLIES}
        className="bg-warn-300 shadow-[0_0_10px_rgba(250,201,119,0.75)]"
      />

      {/* Bukit rimba, pakis & palem hujan tropis */}
      <NusantaraRidges farClass="fill-coastal-500/20" nearClass="fill-coastal-600/18" />
      <TropicalPalm
        className="absolute bottom-0 -left-8 h-52 w-44 opacity-90 sm:h-60 sm:w-52"
        frondClass="fill-coastal-700/32"
        frondLightClass="fill-coastal-500/35"
      />
      <FernCluster
        className="absolute right-4 bottom-0 h-32 w-40 sm:right-10 sm:h-36 sm:w-44"
        leafClass="fill-coastal-600/35"
      />
    </div>
  );
}

function MontaneScene() {
  return (
    <div data-scene="montane" className="relative h-full w-full">
      {/* Awan gunung dingin + kabut halus */}
      <SoftCloud
        className="nf-cloud-drift-slow absolute top-8 left-0 h-14 w-40 opacity-80 sm:h-20 sm:w-52"
        fillClass="fill-white/80"
      />
      <SoftCloud
        className="nf-cloud-drift-med absolute top-24 left-0 h-11 w-32 opacity-65"
        fillClass="fill-[#dfe9f2]/85"
      />
      {/* Elang / burung pegunungan melayang tinggi */}
      <SoaringBird
        className="nf-glide-bird-a absolute top-16 left-0 h-7 w-16"
        strokeClass="stroke-[#2f5370]/55"
      />
      <SoaringBird
        className="nf-glide-bird-b absolute top-28 left-0 h-5 w-12 opacity-75"
        strokeClass="stroke-[#2f5370]/40"
      />
      {/* Puncak gunung berkabut & cemara montane */}
      <MontanePeaks className="absolute inset-x-0 bottom-0 h-52 w-full sm:h-64" />
      <PineSilhouette className="absolute bottom-0 left-2 h-40 w-28 opacity-90 sm:left-8 sm:h-52 sm:w-36" />
      <PineSilhouette
        className="absolute right-4 bottom-0 hidden h-36 w-24 opacity-80 sm:block"
        foliageClass="fill-[#2f5370]/22"
      />
    </div>
  );
}

function MangroveScene() {
  return (
    <div data-scene="mangrove" className="relative h-full w-full">
      <SoftCloud
        className="nf-cloud-drift-slow absolute top-6 left-0 h-12 w-36 opacity-75 sm:h-16 sm:w-48"
        fillClass="fill-white/75"
      />
      <SoaringBird
        className="nf-glide-bird-a absolute top-14 left-0 h-6 w-14"
        strokeClass="stroke-[#1f5d52]/50"
      />
      <ParticleField
        kind="firefly"
        spots={FOREST_FIREFLIES}
        className="bg-warn-300/80 shadow-[0_0_8px_rgba(250,201,119,0.65)]"
      />
      <SeamlessWaveHorizon
        backClass="fill-[#92cfc2]/45"
        frontClass="fill-[#6db3a5]/38"
        heightClass="h-24 sm:h-28"
      />
      <MangroveGrove className="absolute bottom-2 -left-4 h-44 w-52 opacity-90 sm:h-52 sm:w-64" />
      <MangroveGrove className="absolute right-0 bottom-2 hidden h-40 w-48 opacity-85 sm:block" flip />
    </div>
  );
}

function FreshwaterScene() {
  return (
    <div data-scene="freshwater" className="relative h-full w-full">
      <SoftCloud
        className="nf-cloud-drift-med absolute top-6 left-0 h-12 w-36 opacity-75 sm:h-16 sm:w-44"
        fillClass="fill-white/75"
      />
      <HangingVines
        className="absolute -top-4 -left-8 h-36 w-40 opacity-55 sm:h-52 sm:w-56 sm:opacity-90"
        leafClass="fill-[#215b4f]/28"
        flowerClass="fill-blossom-300/70"
      />
      <FlutterButterfly
        className="nf-butterfly-a absolute top-28 right-8 h-10 w-12 sm:right-14"
        wingPrimary="fill-coastal-500/75"
        wingSecondary="fill-warn-300/85"
      />
      <ParticleField
        kind="firefly"
        spots={DEFAULT_POLLEN}
        className="bg-[#7bc4bb]/80 shadow-[0_0_8px_rgba(123,196,187,0.65)]"
      />
      <SeamlessWaveHorizon
        backClass="fill-[#a8ddd2]/48"
        frontClass="fill-[#82c6b8]/42"
        heightClass="h-20 sm:h-28"
      />
      <FreshwaterMarsh className="absolute bottom-0 left-0 h-36 w-44 sm:h-44 sm:w-56" />
      <FreshwaterMarsh className="absolute right-0 bottom-0 hidden h-32 w-40 opacity-90 sm:block" flip />
    </div>
  );
}

function CoastScene() {
  return (
    <div data-scene="coast" className="relative h-full w-full">
      <SoftCloud
        className="nf-cloud-drift-med absolute top-5 left-0 h-14 w-40 sm:h-18 sm:w-52"
        fillClass="fill-white/85"
      />
      <RadiantSun
        className="absolute -top-12 -right-10 h-40 w-40 opacity-85 sm:h-64 sm:w-64 sm:opacity-100"
        haloClass="fill-warn-300/40"
        coreClass="fill-warn-100/90"
        rayClass="stroke-warn-300/45"
      />
      <SoaringBird
        className="nf-glide-bird-a absolute top-14 left-0 h-7 w-14"
        strokeClass="stroke-[#145e6e]/50"
      />
      <FlutterButterfly
        className="nf-butterfly-b absolute top-1/3 left-8 h-9 w-11 opacity-85"
        wingPrimary="fill-warn-300/85"
        wingSecondary="fill-blossom-300/80"
      />
      <TropicalPalm className="absolute bottom-6 -left-6 h-48 w-40 opacity-95 sm:h-56 sm:w-48" />
      <TropicalPalm
        className="absolute right-0 bottom-8 hidden h-44 w-36 opacity-80 sm:block"
        flip
        frondClass="fill-coastal-500/30"
      />
      <SeamlessWaveHorizon
        backClass="fill-[#aee3e8]/58"
        frontClass="fill-[#e9d8b5]/52"
        heightClass="h-24 sm:h-32"
      />
    </div>
  );
}

function SavannaScene() {
  return (
    <div data-scene="savanna" className="relative h-full w-full">
      {/* Matahari sabana hangat berotasi + awan keemasan */}
      <RadiantSun
        className="absolute -top-10 -right-10 h-40 w-40 opacity-85 sm:h-72 sm:w-72 sm:opacity-100"
        haloClass="fill-warn-300/45"
        coreClass="fill-warn-100/90"
        rayClass="stroke-warn-600/30"
      />
      <SoftCloud
        className="nf-cloud-drift-slow absolute top-8 left-0 h-14 w-36 sm:h-18 sm:w-48"
        fillClass="fill-warn-50/80"
      />
      <SoftCloud
        className="nf-cloud-drift-fast absolute top-24 left-0 h-10 w-28 opacity-75"
        fillClass="fill-bark-100/75"
      />

      {/* Elang / burung sabana terbang tinggi */}
      <SoaringBird
        className="nf-glide-bird-a absolute top-14 left-0 h-7 w-16"
        strokeClass="stroke-bark-700/50"
      />
      <SoaringBird
        className="nf-glide-bird-b absolute top-28 left-0 h-6 w-12 opacity-75"
        strokeClass="stroke-bark-600/45"
      />

      {/* Kupu-kupu oranye sabana */}
      <FlutterButterfly
        className="nf-butterfly-b absolute top-1/3 left-5 h-10 w-12 sm:left-10"
        wingPrimary="fill-warn-300/90"
        wingSecondary="fill-bark-300/85"
      />

      {/* Partikel debu emas sabana */}
      <ParticleField kind="pollen" spots={SAVANNA_POLLEN} className="bg-warn-300/80" />

      {/* Perbukitan vulkanik hangat, pohon akasia, & rumpun ilalang bergoyang */}
      <NusantaraRidges farClass="fill-warn-300/32" nearClass="fill-bark-300/30" />
      <AcaciaTree className="absolute right-0 bottom-2 h-44 w-64 opacity-90 sm:right-6 sm:h-52 sm:w-80" />
      <SavannaGrassTuft className="absolute bottom-0 left-2 h-24 w-24 sm:left-8 sm:h-28 sm:w-28" delay="0s" />
      <SavannaGrassTuft className="absolute bottom-0 left-24 hidden h-20 w-20 sm:block" delay="-2.3s" />
      <SavannaGrassTuft className="absolute right-24 bottom-0 h-22 w-22" delay="-1.4s" />
    </div>
  );
}

function CoastalScene({ sceneId = "coastal" }: { sceneId?: "coastal" | "reef" }) {
  return (
    <div data-scene={sceneId} className="relative h-full w-full">
      {/* Cahaya pesisir cerah + awan laut lembut */}
      <SoftCloud
        className="nf-cloud-drift-med absolute top-5 left-0 h-14 w-40 sm:h-18 sm:w-52"
        fillClass="fill-white/80"
      />
      <SoftCloud
        className="nf-cloud-drift-slow absolute top-18 left-0 h-11 w-28 opacity-80"
        fillClass="fill-white/60"
      />
      <RadiantSun
        className="absolute -top-12 -right-12 h-40 w-40 opacity-85 sm:h-64 sm:w-64 sm:opacity-100"
        haloClass="fill-[#a9dfd8]/40"
        coreClass="fill-warn-100/85"
        rayClass="stroke-warn-300/40"
      />

      {/* Burung laut melintas di langit pesisir */}
      <SoaringBird
        className="nf-glide-bird-a absolute top-14 left-0 h-7 w-14"
        strokeClass="stroke-coastal-800/45"
      />
      <SoaringBird
        className="nf-glide-bird-b absolute top-22 left-0 h-5 w-11 opacity-75"
        strokeClass="stroke-coastal-700/40"
      />

      {/* Gelembung laut & ikan terumbu berenang di bagian bawah pesisir */}
      <ParticleField
        kind="bubble"
        spots={COASTAL_BUBBLES}
        className="border border-coastal-600/35 bg-white/65"
      />
      <ReefFish
        className="nf-fish-a absolute bottom-10 left-0 h-8 w-14 sm:bottom-14 sm:h-9 sm:w-16"
        bodyClass="fill-warn-300/85"
        stripeClass="fill-white/85"
      />
      <ReefFish
        className="nf-fish-b absolute bottom-16 left-0 h-7 w-12 sm:bottom-20 sm:h-8 sm:w-14"
        bodyClass="fill-blossom-300/85"
        stripeClass="fill-white/85"
      />

      {/* Terumbu karang & lamun bergoyang + ombak ganda mulus */}
      <TropicalPalm
        className="absolute bottom-8 -left-10 hidden h-48 w-40 opacity-75 sm:block"
        frondClass="fill-coastal-600/25"
        frondLightClass="fill-[#7bc4bb]/35"
      />
      <SeamlessWaveHorizon
        backClass="fill-[#b6e4de]/60"
        frontClass="fill-[#8dd0c7]/50"
        heightClass="h-28 sm:h-36"
      />
      <CoralReefCluster className="absolute bottom-0 left-0 h-32 w-44 sm:h-36 sm:w-52" />
      <CoralReefCluster className="absolute right-0 bottom-0 h-28 w-40 sm:h-36 sm:w-48" flip />
    </div>
  );
}

export default function BiomeScene({ biome }: { biome: BiomeKey }) {
  switch (biome) {
    case "forest":
      return <RainforestScene sceneId="forest" />;
    case "rainforest":
      return <RainforestScene sceneId="rainforest" />;
    case "montane":
      return <MontaneScene />;
    case "mangrove":
      return <MangroveScene />;
    case "savanna":
      return <SavannaScene />;
    case "freshwater":
      return <FreshwaterScene />;
    case "coast":
      return <CoastScene />;
    case "reef":
      return <CoastalScene sceneId="reef" />;
    case "coastal":
      return <CoastalScene sceneId="coastal" />;
    default:
      return <DefaultScene />;
  }
}
