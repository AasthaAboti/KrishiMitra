// A strip of grass, sprouts and wheat along the bottom of the welcome, login and signup pages.
// Drawn as one SVG from seeded random numbers, so it looks natural but identical on every load.

const W = 1600; // drawing width; wider screens crop the sides instead of stretching the grass
const H = 120;
const GRASS = ["#14532d", "#166534", "#1f7a3f", "#2f8f4e", "#3fa65f", "#57b872"];
const WHEAT = "#c9a640";

function rng(seed: number) {
  // Small deterministic random generator (mulberry32).
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Blade = { d: string; fill: string };

function blades(): Blade[] {
  const r = rng(7);
  const out: Blade[] = [];
  // Three layers: dark and short at the back, brighter and taller at the front.
  for (const [layer, count, minH, maxH] of [[0, 260, 18, 45], [1, 200, 28, 70], [2, 150, 35, 95]] as const) {
    for (let i = 0; i < count; i++) {
      const x = r() * W;
      const h = minH + r() * (maxH - minH);
      const w = 3 + r() * 4;
      const bend = (r() - 0.5) * h * 0.9; // how far the tip leans
      const tipX = x + bend;
      const tipY = H - h;
      // A blade: two curves from the base meeting at a pointed tip.
      const d = `M${x - w / 2},${H} Q${x - w / 4 + bend * 0.3},${H - h * 0.55} ${tipX},${tipY} Q${x + w / 4 + bend * 0.35},${H - h * 0.5} ${x + w / 2},${H} Z`;
      const shade = GRASS[Math.min(GRASS.length - 1, layer * 2 + Math.floor(r() * 2))];
      out.push({ d, fill: shade });
    }
  }
  return out;
}

function wheat(): { x: number; h: number; lean: number }[] {
  const r = rng(21);
  return Array.from({ length: 16 }, () => ({ x: 40 + r() * (W - 80), h: 70 + r() * 35, lean: (r() - 0.5) * 18 }));
}

function sprouts(): { x: number; s: number }[] {
  const r = rng(99);
  return Array.from({ length: 14 }, () => ({ x: 20 + r() * (W - 40), s: 0.8 + r() * 0.7 }));
}

const BLADES = blades();
const WHEAT_STALKS = wheat();
const SPROUTS = sprouts();

export function GrassBorder() {
  return (
    <div aria-hidden className="pointer-events-none mt-auto h-24 w-full shrink-0 overflow-hidden sm:h-28">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" className="h-full w-full">
        {/* Wheat stalks behind the front grass */}
        {WHEAT_STALKS.map(({ x, h, lean }, i) => {
          const topX = x + lean;
          const topY = H - h;
          return (
            <g key={`w${i}`}>
              <path d={`M${x},${H} Q${x + lean * 0.3},${H - h * 0.5} ${topX},${topY}`} stroke="#8f7a2e" strokeWidth={2} fill="none" />
              {/* grains: pairs of small ovals up the head of the stalk */}
              {Array.from({ length: 6 }, (_, k) => {
                const t = k / 6;
                const gx = topX - lean * 0.05 * k;
                const gy = topY + 4 + t * 26;
                return (
                  <g key={k}>
                    <ellipse cx={gx - 3} cy={gy} rx={2.4} ry={4.5} fill={WHEAT} transform={`rotate(-25 ${gx - 3} ${gy})`} />
                    <ellipse cx={gx + 3} cy={gy} rx={2.4} ry={4.5} fill={WHEAT} transform={`rotate(25 ${gx + 3} ${gy})`} />
                  </g>
                );
              })}
              <ellipse cx={topX} cy={topY} rx={2} ry={4} fill={WHEAT} />
            </g>
          );
        })}

        {BLADES.map((b, i) => (
          <path key={i} d={b.d} fill={b.fill} />
        ))}

        {/* Little two-leaf sprouts in front */}
        {SPROUTS.map(({ x, s }, i) => (
          <g key={`s${i}`} transform={`translate(${x} ${H}) scale(${s})`}>
            <path d="M0,0 Q-1,-14 0,-26" stroke="#7ee2a0" strokeWidth={2.2} fill="none" />
            <path d="M0,-20 Q-14,-30 -18,-20 Q-10,-14 0,-20 Z" fill="#7ee2a0" />
            <path d="M0,-24 Q14,-36 19,-26 Q10,-18 0,-24 Z" fill="#5fcf88" />
          </g>
        ))}
      </svg>
    </div>
  );
}
