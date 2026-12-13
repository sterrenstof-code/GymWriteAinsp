/** The film grain filter. Mounted once in the shell; every <Grain /> refers to it. */
export function GrainFilter() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <filter id="grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
        <feComponentTransfer>
          <feFuncA type="linear" slope="0" intercept="1" />
        </feComponentTransfer>
      </filter>
    </svg>
  );
}

export function Grain() {
  return (
    <svg className="grain" aria-hidden="true">
      <rect width="100%" height="100%" filter="url(#grain)" />
    </svg>
  );
}
