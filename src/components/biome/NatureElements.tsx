interface CloudProps {
  className?: string;
  fillClass?: string;
}

export function SoftCloud({ className = "", fillClass = "fill-white/75" }: CloudProps) {
  return (
    <svg data-nature="cloud" viewBox="0 0 220 96" fill="none" className={className}>
      <path
        d="M36 74H182C198 74 208 64 208 52C208 41 199 32 187 31C182 15 166 6 147 8C136 2 119 1 106 8C95 2 76 5 67 17C53 16 40 25 36 37C23 39 14 48 14 58C14 68 24 74 36 74Z"
        className={fillClass}
      />
      <path
        d="M50 70H176C188 70 197 64 199 56C188 61 174 63 158 63H62C52 63 44 65 50 70Z"
        className="fill-white/35"
      />
    </svg>
  );
}

interface SunProps {
  className?: string;
  haloClass?: string;
  coreClass?: string;
  rayClass?: string;
  withRays?: boolean;
}

export function RadiantSun({
  className = "",
  haloClass = "fill-warn-300/35",
  coreClass = "fill-warn-100/85",
  rayClass = "stroke-warn-300/45",
  withRays = true,
}: SunProps) {
  const rayAngles = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  return (
    <svg viewBox="0 0 260 260" fill="none" className={className}>
      {withRays && (
        <g data-nature="sun-rays" className="nf-ray-spin">
          {rayAngles.map((deg) => (
            <line
              key={deg}
              x1="130"
              y1="20"
              x2="130"
              y2="46"
              strokeWidth="4"
              strokeLinecap="round"
              transform={`rotate(${deg} 130 130)`}
              className={rayClass}
            />
          ))}
        </g>
      )}
      <circle cx="130" cy="130" r="88" className={`nf-sun-breathe ${haloClass}`} />
      <circle cx="130" cy="130" r="56" className={coreClass} />
      <circle cx="130" cy="130" r="38" className="fill-warn-300/65" />
    </svg>
  );
}

export function CanopySunbeams({ className = "" }: { className?: string }) {
  return (
    <svg
      data-nature="sunbeams"
      viewBox="0 0 800 420"
      preserveAspectRatio="none"
      fill="none"
      className={className}
    >
      <polygon
        points="110,0 230,0 440,420 260,420"
        className="nf-sunbeam-shimmer fill-warn-100/35"
      />
      <polygon
        points="290,0 400,0 640,420 480,420"
        className="nf-sunbeam-shimmer fill-coastal-50/40"
        style={{ animationDelay: "-3.2s" }}
      />
      <polygon
        points="510,0 610,0 790,420 670,420"
        className="nf-sunbeam-shimmer fill-warn-100/25"
        style={{ animationDelay: "-5.8s" }}
      />
    </svg>
  );
}

export function SoaringBird({
  className = "",
  strokeClass = "stroke-coastal-800/55",
}: {
  className?: string;
  strokeClass?: string;
}) {
  return (
    <svg data-nature="bird" viewBox="0 0 84 40" fill="none" className={className}>
      <path
        d="M6 24C18 10 32 10 42 22C52 10 66 10 78 24"
        className={strokeClass}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M36 21C40 23 44 23 48 21"
        className={strokeClass}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface ButterflyProps {
  className?: string;
  wingPrimary?: string;
  wingSecondary?: string;
}

export function FlutterButterfly({
  className = "",
  wingPrimary = "fill-blossom-300/80",
  wingSecondary = "fill-warn-300/85",
}: ButterflyProps) {
  return (
    <svg data-nature="butterfly" viewBox="0 0 64 56" fill="none" className={className}>
      <g className="nf-wing-flutter">
        <path
          d="M31 27C23 11 7 6 5 18C3 28 16 32 29 30Z"
          className={wingPrimary}
        />
        <path
          d="M33 27C41 11 57 6 59 18C61 28 48 32 35 30Z"
          className={wingPrimary}
        />
        <path
          d="M30 31C19 32 10 39 14 47C18 53 27 46 31 35Z"
          className={wingSecondary}
        />
        <path
          d="M34 31C45 32 54 39 50 47C46 53 37 46 33 35Z"
          className={wingSecondary}
        />
        <circle cx="16" cy="19" r="2.6" className="fill-white/75" />
        <circle cx="48" cy="19" r="2.6" className="fill-white/75" />
      </g>
      <rect x="30.5" y="17" width="3" height="22" rx="1.5" className="fill-bark-700/75" />
      <path
        d="M31 18C28 12 24 10 22 11M33 18C36 12 40 10 42 11"
        className="stroke-bark-700/65"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TropicalPalm({
  className = "",
  flip = false,
  frondClass = "fill-coastal-600/35",
  frondLightClass = "fill-coastal-500/30",
}: {
  className?: string;
  flip?: boolean;
  frondClass?: string;
  frondLightClass?: string;
}) {
  return (
    <svg
      data-nature="palm"
      viewBox="0 0 220 260"
      fill="none"
      className={className}
      style={flip ? { transform: "scaleX(-1)" } : undefined}
    >
      {/* Batang melengkung */}
      <path
        d="M54 256C56 184 74 128 106 82"
        className="stroke-bark-600/35"
        strokeWidth="14"
        strokeLinecap="round"
      />
      <path
        d="M54 256C56 184 74 128 106 82"
        className="stroke-bark-300/35"
        strokeWidth="6"
        strokeLinecap="round"
      />
      {/* Kelapa kecil */}
      <circle cx="99" cy="88" r="7" className="fill-bark-600/45" />
      <circle cx="111" cy="91" r="6.5" className="fill-bark-700/40" />
      {/* Pelepah palem melambai */}
      <g className="nf-frond-sway">
        <path d="M106 80C70 46 32 48 10 72C42 74 74 78 106 80Z" className={frondClass} />
        <path d="M106 80C82 32 54 14 26 18C52 38 78 58 106 80Z" className={frondLightClass} />
      </g>
      <g className="nf-frond-sway-alt">
        <path d="M106 80C132 32 168 20 202 36C174 52 140 66 106 80Z" className={frondClass} />
        <path d="M106 80C148 58 188 68 212 96C178 90 142 84 106 80Z" className={frondLightClass} />
      </g>
      <g className="nf-frond-sway" style={{ animationDelay: "-2.1s" }}>
        <path d="M106 80C114 36 122 14 140 6C136 32 122 56 106 80Z" className={frondLightClass} />
      </g>
    </svg>
  );
}

export function HangingVines({
  className = "",
  leafClass = "fill-coastal-600/30",
  flowerClass = "fill-blossom-300/60",
}: {
  className?: string;
  leafClass?: string;
  flowerClass?: string;
}) {
  return (
    <svg data-nature="vine" viewBox="0 0 260 240" fill="none" className={className}>
      <g className="nf-vine-sway">
        <path
          d="M44 0C42 62 56 112 46 176"
          className="stroke-coastal-700/30"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d="M44 42C20 46 12 62 24 72C38 68 46 56 44 42Z" className={leafClass} />
        <path d="M48 76C72 80 82 96 68 106C54 102 46 90 48 76Z" className={leafClass} />
        <path d="M48 118C24 124 18 140 30 148C44 144 50 132 48 118Z" className={leafClass} />
        <circle cx="46" cy="176" r="8" className={flowerClass} />
        <circle cx="39" cy="172" r="4" className="fill-warn-300/55" />
      </g>
      <g className="nf-vine-sway" style={{ animationDelay: "-2.8s" }}>
        <path
          d="M126 0C132 48 118 88 128 134"
          className="stroke-coastal-700/25"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path d="M127 32C148 36 156 50 144 58C132 54 126 44 127 32Z" className={leafClass} />
        <path d="M124 72C102 78 96 92 108 100C120 96 126 84 124 72Z" className={leafClass} />
        <circle cx="128" cy="134" r="6.5" className={flowerClass} />
      </g>
      <g className="nf-vine-sway" style={{ animationDelay: "-4.4s" }}>
        <path
          d="M198 0C192 38 206 68 198 98"
          className="stroke-coastal-700/20"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="M196 42C216 46 222 58 210 66C198 62 194 52 196 42Z" className={leafClass} />
      </g>
    </svg>
  );
}

export function FernCluster({
  className = "",
  leafClass = "fill-coastal-600/32",
}: {
  className?: string;
  leafClass?: string;
}) {
  return (
    <svg data-nature="fern" viewBox="0 0 180 150" fill="none" className={className}>
      <g className="nf-frond-sway">
        <path d="M88 148C78 96 48 56 14 34C40 72 62 108 88 148Z" className={leafClass} />
      </g>
      <g className="nf-frond-sway-alt">
        <path d="M90 148C104 94 134 56 168 38C142 74 118 110 90 148Z" className={leafClass} />
      </g>
      <g className="nf-frond-sway" style={{ animationDelay: "-1.7s" }}>
        <path d="M90 148C86 96 90 50 94 14C102 52 100 98 90 148Z" className="fill-coastal-500/35" />
      </g>
      <circle cx="62" cy="120" r="6.5" className="fill-blossom-300/65" />
      <circle cx="122" cy="126" r="5.5" className="fill-warn-300/70" />
    </svg>
  );
}

export function AcaciaTree({ className = "" }: { className?: string }) {
  return (
    <svg data-nature="acacia" viewBox="0 0 320 240" fill="none" className={className}>
      {/* Batang bercabang khas pohon akasia sabana */}
      <path
        d="M156 236C156 196 158 164 166 128M161 164C138 140 110 120 76 106M164 152C194 128 224 114 252 104"
        className="stroke-bark-700/35"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <g className="nf-frond-sway">
        <ellipse cx="164" cy="86" rx="124" ry="26" className="fill-coastal-600/26" />
        <ellipse cx="116" cy="102" rx="76" ry="18" className="fill-warn-600/22" />
        <ellipse cx="218" cy="102" rx="70" ry="17" className="fill-coastal-700/22" />
      </g>
    </svg>
  );
}

export function SavannaGrassTuft({
  className = "",
  delay = "0s",
}: {
  className?: string;
  delay?: string;
}) {
  return (
    <svg data-nature="savanna-grass" viewBox="0 0 110 120" fill="none" className={className}>
      <g className="nf-frond-sway" style={{ animationDelay: delay }}>
        <path
          d="M52 118C44 82 32 48 12 20C34 46 48 80 56 118Z"
          className="fill-warn-600/30"
        />
        <path
          d="M56 118C56 76 58 42 54 10C64 42 64 78 60 118Z"
          className="fill-bark-600/28"
        />
        <path
          d="M60 118C70 84 82 54 98 30C84 56 72 86 64 118Z"
          className="fill-warn-600/26"
        />
      </g>
    </svg>
  );
}

export function CoralReefCluster({
  className = "",
  flip = false,
}: {
  className?: string;
  flip?: boolean;
}) {
  return (
    <svg
      data-nature="coral"
      viewBox="0 0 240 190"
      fill="none"
      className={className}
      style={flip ? { transform: "scaleX(-1)" } : undefined}
    >
      {/* Lamun bergoyang pelan */}
      <g className="nf-frond-sway">
        <path
          d="M44 188C34 140 50 96 36 52C56 88 50 136 56 188Z"
          className="fill-coastal-600/35"
        />
        <path
          d="M68 188C78 144 64 104 82 68C78 106 86 144 80 188Z"
          className="fill-coastal-500/35"
        />
      </g>
      {/* Karang bercabang merah muda & koral hangat */}
      <g className="nf-frond-sway-alt">
        <path
          d="M126 188V118M126 150C106 142 98 122 104 96M126 138C148 128 156 108 148 86M104 122C90 118 82 106 84 94"
          className="stroke-blossom-300/75"
          strokeWidth="11"
          strokeLinecap="round"
        />
      </g>
      {/* Karang bundar di dasar */}
      <path d="M148 188C148 158 172 142 194 146C214 150 226 168 226 188Z" className="fill-warn-300/45" />
      <path d="M12 188C14 166 30 156 48 160C64 164 74 176 74 188Z" className="fill-[#7bc4bb]/50" />
    </svg>
  );
}

export function ReefFish({
  className = "",
  bodyClass = "fill-warn-300/85",
  stripeClass = "fill-white/80",
}: {
  className?: string;
  bodyClass?: string;
  stripeClass?: string;
}) {
  return (
    <svg data-nature="fish" viewBox="0 0 76 44" fill="none" className={className}>
      {/* Sirip ekor */}
      <path d="M18 22L4 11V33L18 22Z" className={bodyClass} />
      {/* Badan ikan */}
      <ellipse cx="40" cy="22" rx="22" ry="13" className={bodyClass} />
      {/* Sirip atas */}
      <path d="M32 10C37 3 45 4 48 10Z" className={bodyClass} />
      {/* Garis badut/ikan karang */}
      <path d="M32 10C35 18 35 26 32 34" className={stripeClass} stroke="currentColor" strokeWidth="0" />
      <rect x="31" y="10" width="4.5" height="24" rx="2" className={stripeClass} />
      <rect x="44" y="12" width="3.5" height="20" rx="1.75" className={stripeClass} />
      {/* Mata */}
      <circle cx="53" cy="19" r="2.2" className="fill-ink/80" />
      <circle cx="53.6" cy="18.4" r="0.7" className="fill-white" />
    </svg>
  );
}

interface SeamlessWaveProps {
  backClass: string;
  frontClass: string;
  heightClass?: string;
}

/**
 * Jalur ombak periodik 2880px (2x 1440px) sehingga animasi geser -50%
 * berulang sempurna tanpa potongan sudut.
 */
export function SeamlessWaveHorizon({
  backClass,
  frontClass,
  heightClass = "h-28 sm:h-36",
}: SeamlessWaveProps) {
  return (
    <div className={`pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden ${heightClass}`}>
      <svg
        viewBox="0 0 2880 180"
        preserveAspectRatio="none"
        fill="none"
        className="nf-wave-track-slow absolute bottom-0 left-0 h-full w-[200%]"
      >
        <path
          d="M0 78C240 28 480 128 720 78C960 28 1200 128 1440 78C1680 28 1920 128 2160 78C2400 28 2640 128 2880 78V180H0V78Z"
          className={backClass}
        />
      </svg>
      <svg
        viewBox="0 0 2880 180"
        preserveAspectRatio="none"
        fill="none"
        className="nf-wave-track absolute bottom-0 left-0 h-full w-[200%]"
      >
        <path
          d="M0 108C240 144 480 68 720 108C960 144 1200 68 1440 108C1680 144 1920 68 2160 108C2400 144 2640 68 2880 108V180H0V108Z"
          className={frontClass}
        />
      </svg>
    </div>
  );
}

export function NusantaraRidges({
  farClass = "fill-coastal-200/32",
  nearClass = "fill-coastal-500/18",
}: {
  farClass?: string;
  nearClass?: string;
}) {
  return (
    <svg
      viewBox="0 0 1440 220"
      preserveAspectRatio="none"
      fill="none"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-40 w-full sm:h-52"
    >
      <path
        d="M0 132L180 78C245 58 295 62 365 102L520 130C640 72 725 44 820 88L980 126C1085 68 1175 48 1275 88L1440 116V220H0V132Z"
        className={farClass}
      />
      <path
        d="M0 156C175 112 340 148 530 138C740 126 915 86 1120 132C1260 162 1355 130 1440 142V220H0V156Z"
        className={nearClass}
      />
    </svg>
  );
}

export interface ParticleSpot {
  left: string;
  top: string;
  size: number;
  delay: string;
  duration?: string;
}

export function ParticleField({
  kind,
  spots,
  className,
}: {
  kind: "firefly" | "pollen" | "bubble";
  spots: ParticleSpot[];
  className: string;
}) {
  const animClass = kind === "firefly" ? "nf-firefly" : "nf-particle-rise";
  return (
    <>
      {spots.map((s, idx) => (
        <span
          key={`${kind}-${idx}`}
          data-nature={kind}
          style={{
            left: s.left,
            top: s.top,
            width: `${s.size}px`,
            height: `${s.size}px`,
            animationDelay: s.delay,
            ...(s.duration ? { animationDuration: s.duration } : {}),
          }}
          className={`pointer-events-none absolute rounded-full ${animClass} ${className}`}
        />
      ))}
    </>
  );
}

export function MontanePeaks({
  className = "",
}: {
  className?: string;
}) {
  return (
    <svg
      data-nature="mountain"
      viewBox="0 0 1440 280"
      preserveAspectRatio="none"
      fill="none"
      className={`pointer-events-none ${className}`}
    >
      {/* Punggung gunung berkabut berlapis */}
      <path
        d="M0 198L170 96L310 162L500 54L710 156L920 68L1135 148L1305 88L1440 154V280H0V198Z"
        className="fill-[#7c9fb9]/28"
      />
      <path
        d="M0 220L210 144L390 194L620 112L850 186L1070 120L1280 184L1440 148V280H0V220Z"
        className="fill-[#486e8a]/24"
      />
      {/* Puncak berembun / selimut kabut gunung */}
      <path
        d="M460 88C515 70 555 82 620 112C570 118 520 114 460 88Z"
        className="fill-white/45"
      />
    </svg>
  );
}

export function PineSilhouette({
  className = "",
  foliageClass = "fill-[#2f5370]/28",
  highlightClass = "fill-[#4f7c9d]/25",
}: {
  className?: string;
  foliageClass?: string;
  highlightClass?: string;
}) {
  return (
    <svg data-nature="pine" viewBox="0 0 140 220" fill="none" className={className}>
      <rect x="65" y="150" width="10" height="70" rx="3" className="fill-bark-700/35" />
      <path d="M70 18L36 86H104L70 18Z" className={highlightClass} />
      <path d="M70 54L24 134H116L70 54Z" className={foliageClass} />
      <path d="M70 94L14 182H126L70 94Z" className={foliageClass} />
    </svg>
  );
}

export function MangroveGrove({
  className = "",
  flip = false,
}: {
  className?: string;
  flip?: boolean;
}) {
  return (
    <svg
      data-nature="mangrove-roots"
      viewBox="0 0 260 220"
      fill="none"
      className={className}
      style={flip ? { transform: "scaleX(-1)" } : undefined}
    >
      {/* Tajuk bakau hijau lembap */}
      <g className="nf-frond-sway">
        <ellipse cx="98" cy="58" rx="74" ry="34" className="fill-[#1f5d52]/28" />
        <ellipse cx="148" cy="70" rx="56" ry="26" className="fill-[#378272]/26" />
        <ellipse cx="56" cy="74" rx="44" ry="22" className="fill-[#297062]/24" />
      </g>
      {/* Batang & akar tunjang melengkung ke air payau */}
      <path
        d="M94 82V132M94 120C74 140 52 170 42 214M94 124C84 150 76 180 74 214M94 124C108 152 122 182 132 214M94 114C122 134 150 166 168 214M144 92C152 130 176 170 198 214"
        className="stroke-bark-600/42"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function FreshwaterMarsh({
  className = "",
  flip = false,
}: {
  className?: string;
  flip?: boolean;
}) {
  return (
    <svg
      data-nature="marsh-reeds"
      viewBox="0 0 240 200"
      fill="none"
      className={className}
      style={flip ? { transform: "scaleX(-1)" } : undefined}
    >
      {/* Rumpun gelagah & ilalang air tawar */}
      <g className="nf-frond-sway">
        <path d="M52 198C46 144 38 100 22 52C44 94 56 144 60 198Z" className="fill-[#215b4f]/32" />
        <path d="M74 198C78 138 84 90 92 42C94 94 90 144 82 198Z" className="fill-[#3a8071]/32" />
        <path d="M104 198C118 148 134 106 154 74C138 114 122 156 112 198Z" className="fill-[#215b4f]/28" />
        <rect x="88" y="34" width="7" height="24" rx="3.5" className="fill-bark-600/45" />
      </g>
      {/* Daun & bunga teratai di permukaan air tenang */}
      <ellipse cx="164" cy="182" rx="32" ry="9" className="fill-coastal-500/38" />
      <ellipse cx="204" cy="188" rx="22" ry="6.5" className="fill-coastal-600/30" />
      <path d="M156 177C158 164 168 162 172 177Z" className="fill-blossom-300/80" />
      <path d="M150 178C153 168 160 168 162 178Z" className="fill-blossom-100/90" />
    </svg>
  );
}

