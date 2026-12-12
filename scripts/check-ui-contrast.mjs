// Run with: node scripts/check-ui-contrast.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

const css = fs.readFileSync("src/app/globals.css", "utf8");
const categoryColors = fs.readFileSync("src/lib/itinerary.ts", "utf8");
const lightTheme = css.match(/:root\s*\{([^}]+)\}/)[1];
const token = (name) => {
  const value = lightTheme.match(
    new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i"),
  );
  assert.ok(value, `Expected a hex color for ${name}`);
  return value[1];
};
function luminance(hex) {
  const channels = hex
    .slice(1)
    .match(/../g)
    .map((channel) => {
      const value = parseInt(channel, 16) / 255;
      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function check(foreground, background, minimum = 4.5) {
  const values = [luminance(foreground), luminance(background)].sort(
    (a, b) => a - b,
  );
  const ratio = (values[1] + 0.05) / (values[0] + 0.05);
  assert.ok(
    ratio >= minimum,
    `${foreground} on ${background}: ${ratio.toFixed(2)} < ${minimum}`,
  );
}
for (const background of [
  token("background"),
  "#ffffff",
  token("muted"),
  token("secondary"),
  token("accent"),
]) {
  check(token("foreground"), background);
  check(token("muted-foreground"), background);
  check(token("primary"), background);
  check(token("destructive"), background);
  check(token("ring"), background, 3);
  check(token("input"), background, 3);
}
check(token("primary-foreground"), token("primary"));
check(token("secondary-foreground"), token("secondary"));
check(token("accent-foreground"), token("accent"));
check(token("primary"), token("secondary"));
// Primary hover darkens toward the foreground rather than fading into the page.
const mix = (a, b, weight) =>
  "#" +
  a
    .slice(1)
    .match(/../g)
    .map((channel, index) =>
      Math.round(
        parseInt(channel, 16) * (1 - weight) +
          parseInt(b.slice(1 + index * 2, 3 + index * 2), 16) * weight,
      )
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
check(
  token("primary-foreground"),
  mix(token("primary"), token("foreground"), 0.12),
);
check(
  token("destructive"),
  mix(token("background"), token("destructive"), 0.1),
);
check(
  token("destructive"),
  mix(token("background"), token("destructive"), 0.2),
);
// Opaque ocean navigation has its own foreground and selected surface.
check(token("ocean-text"), token("ocean"));
// Amount-panel errors and required markers stay readable on ocean.
check("#ffd5ca", token("ocean"));
check(token("ocean"), token("aqua"));
check(token("aqua"), token("ocean"), 3);
for (const surface of ["trip-sea", "trip-sand", "trip-mist"]) {
  check(token("foreground"), token(surface));
  check(token("muted-foreground"), token(surface));
}
// The custom split's balancing link sits on the sand mismatch surface.
check(token("primary"), token("trip-sand"));
check("#625333", "#e5ddbf");
// Trip header and list cards (trip-phase.tsx): details on the card and the back
// hill, then badges.
for (const [meta, card, hill] of [
  ["#4a5f6e", "#e6ecf2", "#d3dde7"],
  ["#6a5344", "#f9ead6", "#f2d6ba"],
  ["#3f5a53", token("trip-sea"), "#c6dfd9"],
  ["#5b5369", "#e4e0ec", "#d0c9de"],
]) {
  for (const surface of [card, hill]) {
    check(meta, surface);
    check(token("foreground"), surface);
  }
}
// The hovered trip name on each list card; past rows sit on the page background.
for (const card of ["#e6ecf2", "#f9ead6", token("trip-sea")])
  check(token("primary"), card);
check("#3d5566", "#ffffff");
check("#ffffff", "#b24a33");
check("#ffffff", token("ocean"));
check("#51475f", "#ffffff");
// Past rows in the trips list (trip-card.tsx).
check("#51475f", "#e4e0ec");
const categoryBadges = [
  ...categoryColors.matchAll(
    /(\w+): "bg-\[(#[0-9a-f]{6})\] text-\[(#[0-9a-f]{6})\]"/gi,
  ),
];
assert.deepEqual(
  categoryBadges.map((badge) => badge[1]),
  ["Rest", "Eating", "Travel", "Activity"],
);
for (const badge of categoryBadges) check(badge[3], badge[2]);
console.log(
  "Light-theme text, input boundaries, and focus color contrast passed.",
);
