// Original curves from figma-plugin/landing/redesign.src.js, before SVG export
// splits the dashed strokes into separate, unanimated pieces.
const routes: Record<string, { path: string; color: string }> = {
  opening: { path: "M896 430 C896 340 950 440 1040 330", color: "#BFE3DC" },
  "1c551": {
    path: "M720 0 C720 100.8 152 67.2 152 168 S892.8 557.6 892.8 656",
    color: "#0E7277",
  },
  db14e: {
    path: "M892.8 0 C892.8 100.8 1352 67.2 1352 168 S547.2 1047.2 547.2 1232",
    color: "#BFE3DC",
  },
  "0919f": {
    path: "M547.2 0 C547.2 100.8 152 67.2 152 168 S892.8 549.1 892.8 646",
    color: "#0E7277",
  },
  ec316: {
    path: "M892.8 0 C892.8 100.8 1352 67.2 1352 168 S480 650.25 480 765",
    color: "#0E7277",
  },
  "07ca1": { path: "M480 0 L480 535", color: "#0E7277" },
  f6afc: { path: "M480 0 C480 64 720 25.6 720 72", color: "#BFE3DC" },
};

export function LandingDesktopRoute({
  file,
  width,
  height,
  className,
}: {
  file: string;
  width: number;
  height: number;
  className: string;
}) {
  const route = routes[file];
  return (
    <svg
      aria-hidden="true"
      data-motion-route
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={className}
      fill="none"
    >
      <path
        d={route.path}
        stroke={route.color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="2 9"
      />
    </svg>
  );
}
