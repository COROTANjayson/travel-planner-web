// The cover drawings, copied from figma-plugin/trip-templates/plugin.src.js so they match the design.
// Each is SVG markup in a 684 × 196 box from x 440 to 1124; the hills taper to the left so text can sit there.
// Static drawing data only: nothing here comes from users.

export type Palette = {
  sky: string;
  hills: string[];
  sun: string;
  line: string;
};
export const SCENES = {
  temple: {
    sky: "#fbeedb",
    hills: ["#c6dfd9", "#9dc6bf", "#6ea69f", "#28686a"],
    sun: "#ffc979",
    line: "#123c40",
  },
  coast: {
    sky: "#fde9dc",
    hills: ["#8fc3c4", "#5fa3a8", "#2f7c84"],
    sun: "#ffb98a",
    line: "#123c40",
  },
  market: {
    sky: "#f9dfc8",
    hills: ["#efc6a2", "#dd9f7c", "#bd735f", "#7d4140"],
    sun: "#ffd08a",
    line: "#6b3a35",
  },
  terraces: {
    sky: "#f3f0d2",
    hills: ["#d5dfa6", "#b9cf8c", "#97b873", "#74a062", "#4f8455", "#2f6449"],
    sun: "#ffd778",
    line: "#2f6449",
  },
  peaks: {
    sky: "#dcebf3",
    hills: ["#b9d0dc", "#86a9b8", "#4f8178", "#2b6470"],
    sun: "#fff6df",
    line: "#234e5c",
  },
  river: {
    sky: "#e6dcef",
    hills: ["#c3b3d4", "#8f7dab", "#5c4d80"],
    sun: "#fff0c9",
    line: "#3f3658",
  },
  pines: {
    sky: "#e3efe6",
    hills: ["#c2dbcd", "#93bda9", "#5d9480", "#2f6454"],
    sun: "#fff3cf",
    line: "#1d4a40",
  },
  city: {
    sky: "#fbe3d6",
    hills: ["#e3bfc0", "#b98fa3", "#6f5f86", "#3b3c63"],
    sun: "#ffc27a",
    line: "#3b3c63",
  },
  desert: {
    sky: "#fdeccb",
    hills: ["#f0c692", "#e3a56c", "#cf8350", "#a9603c"],
    sun: "#fff6df",
    line: "#7a4128",
  },
  snow: {
    sky: "#cfe0ee",
    hills: ["#e4eef6", "#f3f8fb", "#ffffff", "#dbe8f1"],
    sun: "#fff6df",
    line: "#3c5f78",
  },
  countryside: {
    sky: "#e4f0f2",
    hills: ["#cfe0a8", "#e9d488", "#a9c878", "#6f9c58"],
    sun: "#ffd778",
    line: "#4c7340",
  },
  hills: {
    sky: "#e6f1ec",
    hills: ["#c6dfd9", "#9dc6bf", "#6ea69f", "#28686a"],
    sun: "#fff0d7",
    line: "#123c40",
  },
} satisfies Record<string, Palette>;
const HILLS = [
  "M470 196C560 150 620 96 700 96S820 140 880 128S1000 62 1060 62Q1096 62 1124 74V196Z",
  "M520 196C620 176 680 134 770 136S900 168 970 150S1080 112 1124 112V196Z",
  "M440 196C580 190 680 164 790 170S960 190 1124 152V196Z",
  "M620 196C760 182 900 204 1124 180V196Z",
];
const shape = (d: string, color: string, more = "") =>
  `<path d="${d}" fill="${color}" ${more}/>`;
const stroke = (d: string, color: string, w: number, more = "") =>
  `<path d="${d}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const disc = (x: number, y: number, r: number, color: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const dotted = (d: string, color: string) =>
  stroke(d, color, 2.6, 'stroke-dasharray="1 8"');
const tree = (x: number, y: number, s: number, c: string) =>
  shape(`M${x - 1.2 * s} ${y - 14 * s}h${2.4 * s}v${16 * s}h${-2.4 * s}z`, c) +
  `<ellipse cx="${x}" cy="${y - 18 * s}" rx="${8 * s}" ry="${10 * s}" fill="${c}"/>`;
const pine = (x: number, y: number, s: number, c: string) =>
  shape(
    `M${x} ${y - 40 * s}l${7 * s} ${13 * s}h${-3 * s}l${6 * s} ${11 * s}h${-3.5 * s}l${6.5 * s} ${13 * s}h${-26 * s}l${6.5 * s} ${-13 * s}h${-3.5 * s}l${6 * s} ${-11 * s}h${-3 * s}z`,
    c,
  ) + shape(`M${x - 1.3 * s} ${y - 4 * s}h${2.6 * s}v${7 * s}h${-2.6 * s}z`, c);
// Gabled house: wall, roof, one or two lit windows.
const house = (
  x: number,
  y: number,
  w: number,
  h: number,
  wall: string,
  roof: string,
  lit: string,
) =>
  shape(`M${x} ${y}v${-h}h${w}v${h}z`, wall) +
  shape(
    `M${x - 4} ${y - h}L${x + w * 0.22} ${y - h - 9}H${x + w * 0.78}L${x + w + 4} ${y - h}z`,
    roof,
  ) +
  (w > 20 ? [0.22, 0.62] : [0.38])
    .map((k) => shape(`M${x + w * k} ${y - h + 5}h4v5h-4z`, lit))
    .join("");
function pagoda(x: number, y: number, wood: string, roof: string) {
  let s = shape(`M${x - 24} ${y}h48v5h-48z`, roof),
    at = y;
  for (let i = 0; i < 4; i++) {
    const w = 30 - i * 4,
      eave = w / 2 + 12 - i;
    s +=
      shape(`M${x - w / 2} ${at}v-12h${w}v12z`, wood) +
      shape(`M${x - 1.5} ${at}v-9h3v9z`, roof);
    at -= 12;
    s += shape(
      `M${x - eave} ${at - 1}Q${x - eave * 0.55} ${at - 2} ${x - w / 2 + 3} ${at - 8}H${x + w / 2 - 3}Q${x + eave * 0.55} ${at - 2} ${x + eave} ${at - 1}L${x + eave - 2} ${at + 2}H${x - eave + 2}z`,
      roof,
    );
    at -= 7;
  }
  return (
    s + shape(`M${x - 1} ${at}v-16h2v16z`, roof) + disc(x, at - 17, 2, roof)
  );
}
const torii = (x: number, y: number, s: number, c: string) =>
  stroke(
    `M${x - 11 * s} ${y}L${x - 9.5 * s} ${y - 26 * s}M${x + 11 * s} ${y}L${x + 9.5 * s} ${y - 26 * s}M${x - 12 * s} ${y - 19 * s}H${x + 12 * s}`,
    c,
    2.8 * s,
  ) +
  stroke(
    `M${x - 16 * s} ${y - 28.5 * s}Q${x} ${y - 25 * s} ${x + 16 * s} ${y - 28.5 * s}`,
    c,
    4 * s,
  );
const lamp = (x: number, y: number, c: string, line: string) =>
  shape(`M${x - 0.75} ${y}h1.5v6h-1.5z`, line) +
  `<ellipse cx="${x}" cy="${y + 14}" rx="8" ry="9" fill="${c}"/>` +
  shape(`M${x - 4} ${y + 4.5}h8v2.4h-8zM${x - 4} ${y + 21.5}h8v2.4h-8z`, line);
const bird = (x: number, y: number, s: number, c: string) =>
  stroke(
    `M${x - 7 * s} ${y - 2 * s}Q${x - 3 * s} ${y - 6 * s} ${x} ${y}Q${x + 3 * s} ${y - 6 * s} ${x + 7 * s} ${y - 2 * s}`,
    c,
    1.6,
  );
const boat = (x: number, y: number, hull: string, sail: string) =>
  shape(`M${x - 22} ${y}h44l-8 11h-29z`, hull) +
  shape(
    `M${x - 1} ${y - 4}V${y - 42}L${x - 20} ${y - 4}zM${x + 3} ${y - 4}V${y - 34}L${x + 18} ${y - 4}z`,
    sail,
  );

const ART: Record<SceneKind, (p: Palette) => string> = {
  temple(p) {
    const [, , , dark] = p.hills;
    return (
      disc(820, 74, 38, p.sun) +
      bird(918, 30, 1.1, p.line) +
      bird(940, 44, 0.8, p.line) +
      shape(HILLS[0], p.hills[0]) +
      tree(1096, 72, 0.7, p.hills[1]) +
      tree(1108, 74, 0.9, p.hills[1]) +
      shape(HILLS[1], p.hills[1]) +
      [736, 748, 1078, 1092]
        .map((x, i) =>
          tree(x, i < 2 ? 140 : 124, 0.8 + (i % 2) * 0.3, p.hills[2]),
        )
        .join("") +
      pagoda(1022, 145, "#d9694f", p.line) +
      house(944, 166, 26, 13, "#fff6e6", p.line, "#ffb95e") +
      house(966, 170, 18, 11, "#f3dcc0", dark, "#d9694f") +
      house(1056, 164, 28, 14, "#fff6e6", p.line, "#ffb95e") +
      shape(HILLS[2], p.hills[2]) +
      torii(872, 183, 1.05, "#d9694f") +
      dotted("M690 178C740 168 790 186 836 184S880 190 902 189", p.line) +
      tree(916, 188, 1.1, dark) +
      tree(934, 189, 0.8, dark) +
      tree(1102, 168, 1.4, dark) +
      tree(1082, 172, 1, dark) +
      shape(HILLS[3], dark)
    );
  },
  coast(p) {
    const isle = (d: string, light?: boolean) =>
      shape(d, light ? "#8db39a" : "#3f7a68");
    return (
      disc(800, 112, 40, p.sun) +
      bird(720, 56, 1, p.line) +
      bird(742, 46, 0.8, p.line) +
      isle(
        "M868 124C872 92 882 74 896 78C904 56 922 58 926 84C938 82 946 104 950 124Z",
        true,
      ) +
      shape(
        "M440 196C520 126 640 122 760 124S1000 120 1124 124V196Z",
        p.hills[0],
      ) +
      isle(
        "M962 140C964 104 974 70 994 74C1002 38 1030 34 1038 66C1052 56 1066 78 1070 104C1086 100 1098 120 1102 140Z",
      ) +
      shape("M954 140h156q-8 8-34 7h-94q-22 0-28-7z", "#f6e3c3") +
      stroke("M1004 84q6 18 2 34M1040 84q8 16 4 32", "#2c5f52", 2) +
      shape(
        "M470 196C560 154 680 150 800 154S1010 146 1124 152V196Z",
        p.hills[1],
      ) +
      stroke("M712 166h30M860 170h42M930 160h22", p.hills[0], 2) +
      boat(806, 148, p.line, "#ffffff") +
      shape(
        "M520 196C620 180 760 176 860 180S1040 172 1124 178V196Z",
        p.hills[2],
      )
    );
  },
  market(p) {
    const at = (t: number): [number, number] => {
      const u = 1 - t,
        q = (a: number, b: number, c: number, d: number) =>
          u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
      return [q(430, 640, 900, 1130), q(-28, 34, 34, -40)];
    };
    const stall = (x: number, y: number, w: number, c: string) => {
      let s =
        shape(`M${x + 4} ${y}v-34h${w - 8}v34z`, p.hills[3]) +
        shape(`M${x + 9} ${y - 12}v-14h${w - 18}v14z`, "#ffc979") +
        shape(`M${x + 1} ${y}v-12h${w - 2}v12z`, "#fff1dd");
      const n = 6,
        k = w / n;
      for (let i = 0; i < n; i++)
        s += shape(
          `M${x + i * k} ${y - 44}h${k}v14a${k / 2} ${k / 2} 0 0 1 ${-k} 0z`,
          i % 2 ? "#fff6e6" : c,
        );
      return s;
    };
    return (
      disc(720, 98, 30, p.sun) +
      shape(HILLS[0], p.hills[0]) +
      shape(HILLS[1], p.hills[1]) +
      shape("M440 196C580 190 680 172 790 172H1124V196Z", p.hills[2]) +
      stall(790, 178, 74, "#d9694f") +
      stall(884, 178, 88, "#28686a") +
      stall(994, 178, 78, "#d9694f") +
      stroke("M836 122q-5-6 0-12t0-12M930 122q-5-6 0-12t0-12", "#fff6e6", 2.4) +
      shape("M560 196C700 176 860 178 1124 178V196Z", p.hills[3]) +
      stroke("M430 -28C640 34 900 34 1130 -40", p.line, 1.6) +
      [0.27, 0.4, 0.53, 0.66, 0.79, 0.92]
        .map((t, i) => lamp(...at(t), i % 2 ? "#ffb95e" : "#d9694f", p.line))
        .join("")
    );
  },
  terraces(p) {
    const step = (i: number) => {
      const y = 74 + i * 20,
        l = 700 - i * 44;
      return `M${l - 40} 196C${l + 20} ${y + 30} ${l + 90} ${y + 6} ${l + 170} ${y + 10}S${980 - i * 14} ${y + 26} 1124 ${y - 6}V196Z`;
    };
    const palm = (x: number, y: number, s: number) =>
      stroke(
        `M${x} ${y}Q${x + 3 * s} ${y - 20 * s} ${x - 2 * s} ${y - 38 * s}`,
        p.line,
        2.6 * s,
      ) +
      stroke(
        [
          [-16, 2],
          [-13, -9],
          [2, -13],
          [14, -7],
          [15, 4],
        ]
          .map(
            ([a, b]) =>
              `M${x - 2 * s} ${y - 38 * s}q${a * 0.5 * s} ${(b - 8) * 0.7 * s} ${a * s} ${b * s}`,
          )
          .join(""),
        p.line,
        3.2 * s,
      );
    return (
      disc(766, 64, 32, p.sun) +
      p.hills
        .map(
          (c, i) =>
            shape(step(i), c) +
            (i
              ? stroke(
                  step(i)
                    .split("V")[0]
                    .replace(/^M[^C]*C\S+ \S+ \S+ \S+ (\S+) (\S+)/, "M$1 $2"),
                  "#f3f0d2",
                  1.4,
                )
              : "") +
            (i === 1 ? palm(1078, 98, 0.9) + palm(1096, 98, 1.15) : "") +
            (i === 2
              ? shape("M930 128v-14h30v14z", "#fff6e6") +
                shape("M922 115l23-19 23 19z", "#a9645a")
              : ""),
        )
        .join("") +
      palm(836, 186, 1.2)
    );
  },
  peaks(p) {
    return (
      disc(742, 52, 28, p.sun) +
      shape(
        "M560 196L690 96L742 128L838 40L900 98L972 22L1052 92L1124 50V196Z",
        p.hills[0],
      ) +
      shape(
        "M600 196L720 134L792 158L880 92L956 146L1040 78L1124 128V196Z",
        p.hills[1],
      ) +
      shape(
        "M640 196C740 172 800 150 870 156S1010 108 1124 120V196Z",
        p.hills[2],
      ) +
      [
        [906, 160, 18],
        [934, 156, 22],
        [968, 150, 18],
        [1000, 146, 24],
        [1040, 142, 18],
        [1068, 146, 22],
        [952, 170, 20],
        [986, 166, 22],
        [1026, 162, 20],
      ]
        .map(([x, y, w]) => house(x, y, w, 11, "#ffffff", "#d9694f", "#86a9b8"))
        .join("") +
      shape(
        "M440 196C580 176 760 170 880 174S1040 166 1124 170V196Z",
        p.hills[3],
      ) +
      stroke("M720 184h34M850 186h46M980 182h28", "#5f93a0", 2)
    );
  },
  river(p) {
    const walls = [
      "#f3c566",
      "#f6d88e",
      "#e9a95a",
      "#f3c566",
      "#f6d88e",
      "#e9a95a",
    ];
    let row = "",
      x = 800;
    walls.forEach((w, i) => {
      const wd = [46, 40, 52, 44, 48, 60][i],
        h = [40, 50, 36, 46, 38, 52][i];
      row +=
        house(x, 146, wd, h, w, i % 2 ? "#8a4a4a" : "#6d3b48", "#5c4d80") +
        shape(`M${x + wd / 2 - 5} 146v-15h10v15z`, "#5c4d80");
      x += wd + 4;
    });
    const glow = (x: number, c: string) =>
      stroke(`M${x - 6} 165h12M${x - 4} 172h8`, c, 2.4);
    return (
      disc(716, 60, 30, p.sun) +
      shape(HILLS[0], p.hills[0]) +
      row +
      shape("M560 196C650 148 720 144 800 144H1124V196Z", p.hills[1]) +
      shape(
        "M480 196C600 166 700 158 800 158S1000 158 1124 156V196Z",
        p.hills[2],
      ) +
      stroke("M740 172h40M880 186h30M1050 178h36", p.hills[1], 2) +
      glow(822, "#ffc979") +
      glow(908, "#ffb95e") +
      glow(1002, "#ffc979") +
      glow(1090, "#ffb95e") +
      shape("M930 178q34 10 72 0l-10 11h-50z", "#2c2444") +
      shape("M950 178q14-17 32 0z", "#f6d88e")
    );
  },
  pines(p) {
    const row = (list: number[][], c: string) =>
      list.map(([x, y, s]) => pine(x, y, s, c)).join("");
    return (
      disc(790, 66, 34, p.sun) +
      shape(HILLS[0], p.hills[0]) +
      row(
        [
          [1010, 84, 0.7],
          [1030, 76, 0.9],
          [1052, 72, 0.75],
          [1080, 72, 1],
          [1106, 76, 0.8],
        ],
        p.hills[1],
      ) +
      shape(HILLS[1], p.hills[1]) +
      row(
        [
          [700, 150, 0.8],
          [722, 146, 1.05],
          [746, 143, 0.8],
          [980, 152, 0.9],
          [1004, 146, 1.2],
          [1090, 122, 1],
        ],
        p.hills[2],
      ) +
      shape(HILLS[2], p.hills[2]) +
      house(858, 178, 34, 17, "#fff6e6", "#a9645a", "#ffb95e") +
      stroke("M884 150q-6-7 0-14t1-13", "#ffffff", 2.4) +
      row(
        [
          [822, 180, 1],
          [842, 183, 0.75],
          [916, 186, 1.2],
          [1046, 176, 1.3],
          [1072, 172, 1.7],
          [1104, 168, 1.4],
        ],
        p.hills[3],
      ) +
      shape(HILLS[3], p.hills[3])
    );
  },
  city(p) {
    // [x, width, height, roof]: roof 0 flat, 1 stepped, 2 spire
    const towers = (list: number[][], y: number, c: string, lit?: string) =>
      list
        .map(([x, w, h, roof]) => {
          let s = shape(`M${x} ${y}v${-h}h${w}v${h}z`, c);
          if (roof === 1)
            s += shape(`M${x + w * 0.22} ${y - h}v-9h${w * 0.56}v9z`, c);
          if (roof === 2)
            s +=
              shape(
                `M${x + w * 0.2} ${y - h}l${w * 0.3}-16l${w * 0.3} 16z`,
                c,
              ) + stroke(`M${x + w / 2} ${y - h - 14}v-14`, c, 2);
          if (lit)
            for (let r = 0, yy = y - h + 9; yy < y - 14; yy += 12, r++)
              for (let k = 0, xx = x + 6; xx < x + w - 8; xx += 9, k++)
                if ((r * 3 + k * 5 + x) % 4)
                  s += shape(`M${xx} ${yy}h4v5h-4z`, lit);
          return s;
        })
        .join("");
    return (
      disc(748, 84, 36, p.sun) +
      towers(
        [
          [640, 30, 44, 0],
          [676, 24, 66, 1],
          [796, 28, 72, 0],
          [830, 34, 98, 2],
          [890, 26, 80, 1],
          [940, 36, 112, 0],
          [990, 28, 92, 2],
          [1040, 34, 120, 1],
          [1090, 40, 86, 0],
        ],
        196,
        p.hills[0],
      ) +
      towers(
        [
          [700, 34, 44, 0],
          [742, 28, 58, 1],
          [806, 40, 70, 0],
          [870, 34, 96, 1],
          [930, 30, 74, 0],
          [976, 42, 104, 2],
          [1062, 38, 84, 1],
        ],
        196,
        p.hills[1],
      ) +
      towers(
        [
          [772, 36, 46, 0],
          [844, 44, 62, 1],
          [902, 34, 50, 0],
          [954, 40, 78, 0],
          [1016, 44, 66, 1],
          [1078, 50, 58, 0],
        ],
        190,
        p.hills[2],
        "#ffd9a0",
      ) +
      shape("M440 196C580 184 700 178 820 178H1124V196Z", p.hills[3]) +
      shape("M852 178v-15q0-4 4-4h62q4 0 4 4v15z", "#d9694f") +
      [858, 873, 888, 903]
        .map((x) => shape(`M${x} 170v-7h11v7z`, "#fff1dd"))
        .join("") +
      disc(866, 179, 3, p.hills[0]) +
      disc(908, 179, 3, p.hills[0])
    );
  },
  desert(p) {
    const cactus = (x: number, y: number, s: number) =>
      stroke(
        `M${x} ${y}v${-34 * s}M${x} ${y - 12 * s}h${-9 * s}v${-10 * s}M${x} ${y - 17 * s}h${9 * s}v${-9 * s}`,
        "#4f7a56",
        5.5 * s,
      );
    return (
      disc(780, 64, 34, p.sun) +
      shape(
        "M900 130l12-50h44l6 14h22l10 36zM1034 130l10-38h52l12 38z",
        p.hills[2],
        'opacity="0.55"',
      ) +
      shape(
        "M470 196C580 134 680 118 780 128S960 130 1124 112V196Z",
        p.hills[0],
      ) +
      shape(
        "M560 196C660 150 760 138 850 152S1000 108 1124 146V196Z",
        p.hills[1],
      ) +
      shape(
        "M936 141C970 124 1000 118 1032 124C1000 134 1006 150 1050 164C1000 158 960 152 936 141Z",
        p.hills[2],
      ) +
      shape(
        "M500 196C640 170 760 166 880 176S1040 154 1124 170V196Z",
        p.hills[2],
      ) +
      cactus(822, 174, 1) +
      cactus(1064, 170, 1.35) +
      cactus(1092, 172, 0.8) +
      shape("M640 196C780 184 920 188 1124 184V196Z", p.hills[3])
    );
  },
  snow(p) {
    const fir = (x: number, y: number, s: number) =>
      pine(x, y, s, "#4f7f86") +
      shape(
        `M${x} ${y - 40 * s}l${7 * s} ${13 * s}q${-7 * s} ${-5 * s} ${-14 * s} 0z`,
        "#ffffff",
      );
    return (
      disc(762, 54, 26, p.sun) +
      shape(
        "M560 196L700 92L760 134L850 58L918 116L990 48L1070 112L1124 78V196Z",
        "#a9c4d8",
      ) +
      shape(
        "M850 58l25 22-14 7-11-8-13 9-10-10zM990 48l26 22-14 8-12-9-14 9-10-10zM700 92l22 16-13 5-10-6-12 6-9-4z",
        "#ffffff",
      ) +
      shape(HILLS[1], p.hills[0]) +
      fir(760, 142, 0.7) +
      fir(778, 142, 0.9) +
      fir(1076, 122, 0.9) +
      fir(1098, 120, 1.1) +
      shape(HILLS[2], p.hills[1]) +
      house(948, 182, 48, 21, "#b5644a", "#ffffff", "#ffc979") +
      shape("M982 152h7v-12h-7z", "#7f4636") +
      stroke("M985 134q-6-7 0-13t0-12", "#ffffff", 2.4) +
      fir(906, 184, 1.2) +
      fir(928, 185, 0.85) +
      fir(1030, 178, 1.3) +
      fir(1056, 174, 1) +
      shape(HILLS[3], p.hills[3]) +
      [
        [660, 30],
        [708, 58],
        [802, 24],
        [826, 104],
        [888, 34],
        [930, 70],
        [1040, 26],
        [1084, 58],
        [1108, 20],
      ]
        .map(([x, y]) => disc(x, y, 2.4, "#ffffff"))
        .join("")
    );
  },
  countryside(p) {
    const bale = (x: number, y: number, r: number) =>
      disc(x, y, r, "#d9a94e") +
      `<circle cx="${x}" cy="${y}" r="${r * 0.55}" stroke="#b5823a" stroke-width="1.5"/>`;
    return (
      disc(764, 60, 32, p.sun) +
      shape(HILLS[0], p.hills[0]) +
      [1010, 1026, 1090, 1104]
        .map((x, i) => tree(x, i < 2 ? 74 : 72, 0.7 + (i % 2) * 0.2, "#8fb573"))
        .join("") +
      shape(HILLS[1], p.hills[1]) +
      stroke(
        "M720 140Q700 166 660 192M766 138Q760 166 740 192M812 142Q822 166 826 192M858 152Q884 172 902 192",
        "#d9bf66",
        2,
      ) +
      shape("M1004 150v-26l20-15 20 15v26z", "#b5452d") +
      shape("M1000 126l24-19 24 19-3 3-21-16-21 16z", "#fff6e6") +
      shape("M1016 150v-16h16v16z", "#fff6e6") +
      shape("M1052 150v-38q0-8 8-8t8 8v38z", "#c9d3d0") +
      shape(HILLS[2], p.hills[2]) +
      bale(866, 178, 9) +
      bale(890, 181, 7) +
      bale(968, 178, 8) +
      tree(1090, 172, 1.5, p.line) +
      tree(1112, 168, 1.1, p.line) +
      tree(812, 176, 1, p.line) +
      shape(HILLS[3], p.hills[3])
    );
  },
  hills(p) {
    return (
      disc(846, 78, 34, p.sun) +
      HILLS.map((d, i) => shape(d, p.hills[i])).join("") +
      dotted(
        "M664 170C710 150 742 182 790 168S838 126 890 138S936 146 962 116S1004 76 1034 70",
        p.line,
      ) +
      shape(
        "M1040 70C1029 55 1023 48 1023 39a17 17 0 0 1 34 0C1057 48 1051 55 1040 70Z",
        "#d9694f",
      ) +
      disc(1040, 39, 6, "#ffffff") +
      tree(1082, 168, 1.1, p.hills[3]) +
      tree(1100, 164, 0.8, p.hills[3])
    );
  },
};

export type SceneKind = keyof typeof SCENES;
export const sceneArt = (kind: SceneKind) => ART[kind](SCENES[kind]);
