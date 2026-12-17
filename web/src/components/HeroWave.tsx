export function HeroWave() {
  return (
    <div className="w-full overflow-hidden leading-none pointer-events-none select-none -mb-px">
      <svg
        viewBox="0 0 1440 72"
        preserveAspectRatio="none"
        className="w-full h-[38px] sm:h-[56px] block"
      >
        {/* 极淡漓江远山层叠柔波 */}
        <path
          d="M0,36 C240,72 480,4 760,34 C1040,64 1260,18 1440,40 L1440,72 L0,72 Z"
          fill="var(--hero-wave-fill)"
          fillOpacity="0.32"
        />
        <path
          d="M0,50 C320,16 620,68 960,38 C1180,18 1340,42 1440,48 L1440,72 L0,72 Z"
          fill="var(--hero-wave-fill)"
        />
      </svg>
    </div>
  )
}
