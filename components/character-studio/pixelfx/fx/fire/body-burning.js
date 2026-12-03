// Project adaptation: a continuous flame envelope attached to the struck body.
import { fit, PAL, smooth, noise2 } from "../../core/index.js";
import { noiseFor, burn, hotFirst } from "./_lib.js";

export const meta = {
  name: "Body burning",
  duration: 3,
  loop: false,
  options: { seed: 1, palette: PAL.fire },
};

// Overlapping volumes, rather than separate tongues, wrap the torso, arms and
// head. Negative distance is inside the body; the noisy boundary is the flame.
function bodyDistance(x, y) {
  const ellipse = (cx, cy, rx, ry) =>
    (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry);
  return Math.min(
    ellipse(0, -43, 15, 23),
    ellipse(0, -53, 26, 10),
    ellipse(0, -70, 13, 14),
    ellipse(0, -17, 9, 20),
    ellipse(0, -2, 19, 5),
  );
}

export function create(o) {
  const C = fit(o.palette, 8), H = hotFirst(C), D = 4, NL = noiseFor(D);
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const fade = p.fade;
      p.fade *= smooth(0, 0.16, t + 0.05) * (1 - smooth(2.4, 3, t));
      const clock = Math.floor((t + 0.4) * 20) / 20;
      // Advected heat travels UP the body. Broad cells join into rolling sheets;
      // smaller cells tear holes and hot pockets into the sheet, never stripes.
      for (let y = -98; y < 3; y += 2) {
        for (let x = -34; x <= 34; x += 2) {
          const flow = noise2(x / 8, (y + clock * 38) / 10, o.seed);
          const detail = noise2(x / 3.5, (y + clock * 51) / 5, o.seed + 27);
          const warp = flow * 5 + detail * 1.5;
          const d = bodyDistance(x + flow * 2, y + Math.max(0, flow) * 8);
          const edge = 3 + warp - d;
          if (edge < 0) continue;
          const inside = d < -4;
          // Keep a few changing windows through the flames to read the target.
          if (inside && flow < -0.2 && detail < 0.25) continue;
          const heat = flow * 0.65 + detail * 0.35;
          const color = edge < 2 ? C[2] : heat > 0.42 ? C[7] : heat > 0.14 ? C[6] : heat > -0.13 ? C[5] : C[4];
          const alpha = inside ? 0.65 : 0.95;
          for (let dy = 0; dy < 2; dy++)
            for (let dx = 0; dx < 2; dx++)
              p.blend(x + dx, y + dy, color, alpha);
        }
      }
      // Only smoke, embers and warm light use the original helper here. The
      // empty tongue list deliberately prevents independent vertical streaks.
      burn(p, clock, [], {
        H, D, NL, S: o.seed, height: 34,
        y: -46, spread: 18, smoke: 6, smokeSize: 2.6,
        smokeLife: [0.5, 1], embers: 13,
        glow: 0.25, glowR: 27,
      });
      p.fade = fade;
    },
  };
}
