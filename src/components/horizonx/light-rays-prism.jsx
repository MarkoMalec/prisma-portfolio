"use client"
// Adapted from https://horizonx.so/tools/light-rays-prism
import { useLayoutEffect, useRef } from 'react';

const CSS = `
.lr-export{width:100%;height:100%}
.lr-export .lr-root{width:100%;height:100%}
.lr-host{width:100%;height:100%}
.lr-frame{display:grid;place-items:center;width:100%;height:100%;overflow:hidden;background:var(--lr-bg)}
.lr-root{position:relative;width:min(100%,var(--lr-w));height:min(100%,var(--lr-h));overflow:hidden;background:var(--lr-bg);container-type:size}
.lr-canvas{position:absolute;inset:0;display:block;width:100%;height:100%}
.lr-copy{position:absolute;left:var(--lr-zx);top:var(--lr-zy);width:var(--lr-zw);height:var(--lr-zh);display:flex;flex-direction:column;justify-content:center;align-items:var(--lr-za);text-align:var(--lr-za);gap:0.8em;color:var(--lr-ink);pointer-events:none;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
.lr-host [hidden]{display:none!important}
.lr-headline{margin:0;font-weight:600;letter-spacing:-0.028em;line-height:1.02;font-size:clamp(14px,min(4.4cqw,7cqh),72px);max-width:16ch;text-wrap:balance}
.lr-subline{margin:0;font-size:clamp(10px,min(1.25cqw,2.4cqh),18px);line-height:1.5;max-width:42ch;opacity:0.86}
@container (max-width: 699px){
.lr-copy{left:var(--lr-mx);top:var(--lr-my);width:var(--lr-mw);height:var(--lr-mh);align-items:var(--lr-ma);text-align:var(--lr-ma)}
.lr-headline{font-size:clamp(14px,min(8.2cqw,6cqh),40px)}
.lr-subline{font-size:clamp(10px,min(3.8cqw,2.6cqh),16px)}
}
`;

export default function LightRaysPrism({ light = false }) {
  const __root = useRef(null);

  useLayoutEffect(() => {
    if (!document.querySelector('style[data-light-rays-prism]')) {
      const tag = document.createElement('style');
      tag.setAttribute('data-light-rays-prism', '');
      tag.textContent = CSS;
      document.head.append(tag);
    }
    const __node = __root.current;
    const __q = (sel) => (__node.matches(sel) ? __node : __node.querySelector(sel));
    // Chromatic family v2: colour with a physical reason, filmed through atmosphere.
    // Original shading (clean-room). Light is summed in linear HDR (gamma 2 working space), tone
    // mapped with the core shoulder (lr_tonemap), then composited over the background, so hot
    // cores open to white and overlapping colours mix by energy.
    //
    // Looks (param `look`):
    //   0 prism   a glass prism (SDF, anti-aliased edges, internal glow). A soft white beam enters
    //             with a bloom; the dispersion fan is an analytic spectrum: red, green, blue and a
    //             red tail (violet) are Gaussian beams that deviate by wavelength and widen with
    //             distance (beam width plus spectral width, energy conserved), so the colours grow
    //             continuously out of white. No discrete lobes, so no stripes.
    //   1 aurora  three depth layers of folded curtains: a soft, wavy lower border (the brightest
    //             line), slanted ray striations with their own heights, patchy segments and fold
    //             bands, parallax drift; sparse stars that twinkle slower than the shimmer.
    //   2 neon    two cone spots from off frame with hot cores, widening penumbra, irregular filler
    //             shafts and drifting haze; their overlap adds up toward white; a slow beat.
    //   3 ember   a warm bed of light below, irregular rising shafts bent by a heat-shimmer domain
    //             warp, smoke, and soft round sparks with short motion trails that cool as they rise.

    const GLSL = /* glsl */ `
    const float CR_TAU = 6.2831853;
    const vec3 CR_LUMA = vec3(0.2126, 0.7152, 0.0722);

    vec3 cr_lin(vec3 c) { return c * c; }
    float cr_g(float x) { return exp(-x * x); }
    // 1 at a, 0 at b (a < b): a falling smoothstep without reversed edges.
    float cr_fall(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }

    // Cheap integer hashes (multiply, xor-shift), 0..1.
    float cr_h1(float x) {
      uint h = uint(int(x) + 262144) * 0x9E3779B1u;
      h ^= h >> 15u;
      h *= 0x846CA68Bu;
      h ^= h >> 13u;
      return float(h) * (1.0 / 4294967295.0);
    }
    float cr_h2(vec2 c) {
      uvec2 q = uvec2(ivec2(c) + 40000);
      uint h = q.x * 0x9E3779B1u ^ q.y * 0x7FEB352Du;
      h ^= h >> 15u;
      h *= 0x846CA68Bu;
      h ^= h >> 13u;
      return float(h) * (1.0 / 4294967295.0);
    }
    float cr_n1(float x) {
      float i = floor(x);
      float f = fract(x);
      return mix(cr_h1(i), cr_h1(i + 1.0), f * f * (3.0 - 2.0 * f));
    }
    float cr_n2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(cr_h2(i), cr_h2(i + vec2(1.0, 0.0)), u.x),
                 mix(cr_h2(i + vec2(0.0, 1.0)), cr_h2(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    // Volumetric haze: slow domain-warped value noise, 0..1 (mean about 0.5), drifting on two clocks.
    float cr_haze(vec2 p, float t) {
      vec2 q = p * 2.4;
      float w = cr_n2(q * 0.5 + vec2(t * 0.031, 3.7 - t * 0.017));
      float a = cr_n2(q + vec2(w * 1.7 - t * 0.052, t * 0.021));
      float b = cr_n2(q * 2.27 + vec2(9.3 + t * 0.083, w * 1.3 - t * 0.03));
      return 0.5 + (0.64 * a + 0.36 * b - 0.5) * 2.0 * u_haze;
    }

    // ---- prism ------------------------------------------------------------------------------
    // One spectral bump: a Gaussian beam centred at sy * (lc - 0.5) across the fan, width grows
    // with the beam (w) and the spectral width (sy * sc). w0 / W keeps its energy constant.
    float cr_bump(float y, float sy, float w, float w0, float lc, float sc) {
      float W = sqrt(w * w + sy * sy * sc * sc);
      return (w0 / W) * cr_g((y - sy * (lc - 0.5)) / W);
    }
    // lambda 0 = red .. 1 = violet. White balanced: with no dispersion the sum is neutral.
    vec3 cr_spectral(float y, float sy, float w, float w0) {
      float r = 0.78 * cr_bump(y, sy, w, w0, 0.10, 0.20) + 0.22 * cr_bump(y, sy, w, w0, 0.99, 0.09);
      float g = cr_bump(y, sy, w, w0, 0.47, 0.19);
      float b = cr_bump(y, sy, w, w0, 0.80, 0.17);
      return vec3(r, g, b);
    }
    // Distance from the triangle centre to its boundary along d (convex, inradius ri).
    float cr_exitT(vec2 d, vec2 n0, vec2 n1, vec2 n2, float ri) {
      vec3 c = vec3(dot(n0, d), dot(n1, d), dot(n2, d));
      vec3 tt = ri / max(c, vec3(1e-4));
      return min(min(tt.x, tt.y), tt.z);
    }

    vec3 cr_prism(vec2 p, vec2 px, float aspect, float pf, float t, float pxu, float hz) {
      vec2 k = vec2(aspect, 1.0);
      vec2 C = mix(u_origin, u_originM, pf) * k;
      float ri = 0.5 * u_size * mix(1.0, 0.82, pf);
      float sw = lr_sway(t, 0.31);
      float lean = u_follow * uPointerActive * (uPointer.x - 0.5);
      float ai = radians(mix(u_entry, u_entryM, pf) + 0.8 * sw) + lean * 0.5;
      float ao = radians(mix(u_aim, u_aimM, pf) + 1.3 * sw) + lean * 0.8;
      vec2 din = vec2(cos(ai), sin(ai));
      vec2 dout = vec2(cos(ao), sin(ao));
      float rot = radians(u_tilt - 90.0);
      vec2 n0 = vec2(cos(rot), sin(rot));
      vec2 n1 = vec2(cos(rot + 2.0943951), sin(rot + 2.0943951));
      vec2 n2 = vec2(cos(rot + 4.1887902), sin(rot + 4.1887902));
      vec2 E = C - din * cr_exitT(-din, n0, n1, n2, ri);
      vec2 X = C + dout * cr_exitT(dout, n0, n1, n2, ri);
      vec2 q = p - C;
      float sd = max(max(dot(n0, q), dot(n1, q)), dot(n2, q)) - ri;
      vec3 white = vec3(1.0, 0.975, 0.94);
      vec3 light = vec3(0.0);

      // 1. incoming white beam: soft core, halo and forward-scatter skirt, thickened by the haze.
      // Each layer ends with a cap as soft as the layer is wide, so its glow rounds off at the glass
      // instead of being sliced flat across the beam (a flat cut on a wide halo reads as a box).
      vec2 vE = p - E;
      float sI = dot(vE, din);
      float dI = abs(dot(vE, vec2(-din.y, din.x)));
      float sIn = max(sI, 0.0);
      float beamEnd = cr_fall(-0.006, 0.012, sI);
      float haloEnd = cr_g(sIn / 0.03);
      float skirtEnd = cr_g(sIn / 0.055);
      float core = cr_g(dI / 0.014);
      float halo = cr_g(dI / 0.04);
      float beam = 0.6 * core * (0.88 + 0.24 * hz) * beamEnd
        + (0.22 * halo * haloEnd + 0.012 * exp(-dI / 0.07) * skirtEnd) * (0.6 + 0.8 * hz);
      light += white * beam * u_inbeam;

      // 2. bloom where the beam enters the glass, and a softer one where it leaves
      float dE = length(p - E);
      float dX = length(p - X);
      light += white * u_glow * (0.9 * exp(-dE * dE / 0.00028) + 0.12 * exp(-dE / 0.04) + 0.01 * exp(-dE / 0.16));
      light += white * u_glow * 0.35 * exp(-dX * dX / 0.0002);

      // 3. glass: faint body, inner fresnel, internal beam and scatter, anti-aliased edges
      float inside = cr_fall(-1.2 * pxu, 1.2 * pxu, sd);
      vec2 ex = X - E;
      float hS = clamp(dot(p - E, ex) / dot(ex, ex), 0.0, 1.0);
      float dS = length(p - E - ex * hS);
      float inner = 0.5 * cr_g(dS / 0.012) * (0.8 + 0.2 * hS) + 0.1 * exp(-dS / 0.03) + 0.004 + 0.03 * exp(sd / 0.016);
      light += vec3(0.9, 0.95, 1.0) * inner * inside;
      // The edges catch the entry bloom only close to it: a long, bright pickup turned the two
      // edges beside the entry point into straight glowing spikes.
      float eb = 0.018 + 0.04 * exp(-dE / 0.025) + 0.025 * exp(-dX / 0.03);
      light += vec3(0.88, 0.94, 1.0) * eb * cr_g(sd / (2.6 * pxu));

      // 4. dispersion fan
      vec2 vX = p - X;
      float s = dot(vX, dout);
      vec3 fan = vec3(0.0);
      if (s > -0.03) {
        float y = dot(vX, vec2(dout.y, -dout.x));
        float sp = max(s, 0.0);
        float D = u_dispersion * (1.0 + 0.04 * sin(t * 0.23 + 1.0));
        float sy = sp * D;
        float w0 = 0.011;
        float w = w0 + u_spread * sp;
        float along = smoothstep(-0.012, 0.05, s) * exp(-sp / u_length);
        vec3 spec = cr_spectral(y, sy, w, w0);
        spec = max(mix(vec3(dot(spec, CR_LUMA)), spec, u_chroma), 0.0);
        // volume: haze plus faint filaments flowing outward along the fan
        float fil = cr_n2(vec2(sp * 2.2 - t * 0.12, y / (w + sy * 0.25) * 0.7 + 5.0));
        // The scatter leaves the glass as narrow as the beam and widens with distance, so it grows
        // out of the exit point. Starting it at full width made its fade-in a flat edge across X.
        // Past sp 0.25 the width is the old w * 2.2 + 0.02 again, so the far fan is unchanged.
        vec3 scatter = cr_spectral(y, sy, w0 + (w - w0) * 2.2 + (0.02 + 1.2 * w0) * smoothstep(0.0, 0.25, sp), w0);
        fan = (spec * (0.6 + 0.8 * hz) * (0.85 + 0.3 * fil) + 0.22 * scatter * (0.7 + 0.6 * hz)) * along * u_fan;
        light += fan;
      }

      // 5. dust motes glinting in the beam and the fan
      float dm = core * 0.5 * beamEnd + halo * 0.3 * haloEnd + dot(fan, CR_LUMA) * 0.25;
      if (u_dust > 0.0 && dm > 0.01) {
        light += (white * (core * beamEnd + halo * haloEnd) + fan * 0.6) * 0.45 * lr_dust(px, 48.0, u_dust, vec2(7.0, 4.0), t, 0.17);
      }
      // room light: the haze around the prism catches a little of everything
      light += vec3(0.75, 0.8, 1.0) * 0.004 * exp(-length(q) / 0.3) * (0.6 + 0.8 * hz);
      return light;
    }

    // ---- aurora -----------------------------------------------------------------------------
    vec3 cr_aurora(vec2 p, vec2 uv, vec2 px, float pf, float t, float hz) {
      vec3 cA = cr_lin(u_colorA);
      vec3 cB = cr_lin(u_colorB);
      float base = mix(u_origin.y, u_originM.y, pf);
      vec3 light = vec3(0.0);
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        float depth = 1.0 - fi * 0.5;            // 1 far .. 0 near
        float sc = mix(1.0, 1.9, depth);         // far curtains are smaller
        float x = p.x * sc + fi * 3.7 + t * (0.012 + 0.01 * fi);
        // the folded lower border: a slow swell, a fold and a noisy wander
        float yb = base - depth * 0.13
          + 0.03 * sin(x * 1.9 + t * 0.19 + fi * 2.0)
          + 0.018 * sin(x * 6.3 - t * 0.27 + fi * 4.1)
          + 0.05 * (cr_n1(x * 1.4 + t * 0.08 + fi * 11.0) - 0.5);
        float h = yb - p.y;                      // height above the border (y is down)
        if (h < -0.16 || h > 0.8) continue;
        float seg = smoothstep(0.2, 0.7, cr_n1(x * 0.75 + fi * 5.0 - t * 0.035));
        float fold = cr_n1(x * 3.3 + fi * 17.0 + t * 0.05);
        fold = 0.5 + 1.1 * fold * fold;
        // slanted ray striations, each with its own height, shimmering slowly along the sheet
        float xr = x + h * (0.3 - 0.1 * fi) + 0.01 * sin(h * 9.0 + x * 2.0);
        float st = 0.65 * cr_n1(xr * 26.0 + fi * 13.0) + 0.35 * cr_n1(xr * 60.0 - t * 0.6);
        float rays = smoothstep(0.15, 0.9, st);
        float H = u_length * mix(1.0, 0.6, depth) * (0.45 + 1.1 * cr_n1(xr * 17.0 + fi * 3.0 + t * 0.04));
        float up = exp(-max(h, 0.0) / H);
        float below = cr_g(min(h, 0.0) / 0.045);
        float rim = 1.0 + 0.5 * exp(-max(h, 0.0) / 0.035);
        float I = below * up * rim * seg * fold * (0.5 + 0.5 * rays) * mix(1.0, 0.38, depth);
        float hue = clamp(smoothstep(0.0, 0.24, h) * 0.85 + depth * 0.35, 0.0, 1.0);
        light += mix(cA, cB, hue) * I;
      }
      // airglow: the atmosphere under and around the curtains
      light += mix(cA, cB, 0.4) * 0.035 * exp(-abs(p.y - (base - 0.08)) / 0.16) * (0.6 + 0.8 * hz);
      // sparse stars, slow twinkle, dimmer toward the horizon
      if (u_dust > 0.0) {
        float cell = 22.0;
        vec2 c = floor(px / cell);
        float hs = cr_h2(c + 71.0);
        if (hs < u_dust * 0.25) {
          vec2 o = vec2(cr_h2(c + vec2(13.0, 7.0)), cr_h2(c + vec2(5.0, 29.0)));
          vec2 ctr = (c + 0.25 + 0.5 * o) * cell;
          float d = length(px - ctr);
          float r = 0.6 + 0.6 * o.x;
          float m = cr_h2(c + 3.0);
          float mag = 0.03 + 0.2 * m * m * m;
          float tw = 0.85 + 0.15 * sin(t * 0.5 + hs * 200.0);
          light += vec3(0.85, 0.9, 1.0) * mag * exp(-d * d / (r * r)) * tw * (1.0 - 0.55 * smoothstep(0.45, 0.75, uv.y));
        }
      }
      return light;
    }

    // ---- neon -------------------------------------------------------------------------------
    vec3 cr_spot(vec2 p, vec2 O, vec2 dir, float t, float seed, vec3 col, float hz) {
      vec2 v = p - O;
      float s = dot(v, dir);
      float r = length(v);
      vec3 glow = col * u_glow * (0.9 * exp(-r * r / 0.004) + 0.12 * exp(-r / 0.14));
      if (s < -0.05) return glow;
      float d = dot(v, vec2(-dir.y, dir.x));
      float sp = max(s, 0.0);
      float W = 0.016 + u_spread * sp;
      float x = d / W;
      float prof = 0.78 * exp(-x * x * 2.0) + 0.2 * exp(-abs(x) * 1.4);
      float core = exp(-x * x * 9.0);
      float fan = cr_n1(d / (sp + 0.06) * 22.0 + seed * 31.0 + sin(t * 0.13 + seed) * 0.6);
      fan *= fan * 1.6;
      float along = smoothstep(-0.02, 0.12, s) * exp(-sp / u_length);
      float energy = sqrt(0.016 / W);
      float body = along * energy * prof * (0.5 + 0.5 * fan) * (0.55 + 0.9 * hz);
      float hot = along * energy * core * 0.55;
      return col * (body + hot) + vec3(1.0) * hot * 0.22 + glow;
    }
    float cr_beat(float t, float ph) {
      float c = 0.5 + 0.5 * cos(CR_TAU * (t / 2.4 + ph));
      c *= c;
      return c * c;
    }
    vec3 cr_neon(vec2 p, float aspect, float pf, float t, float hz) {
      vec2 k = vec2(aspect, 1.0);
      vec2 OA = mix(u_origin, u_originM, pf) * k;
      vec2 OB = vec2(aspect - OA.x, OA.y);
      float sw = lr_sway(t, 0.62);
      float lean = u_follow * uPointerActive * (uPointer.x - 0.5);
      float a = radians(mix(u_aim, u_aimM, pf) + 1.6 * sw) + lean;
      float b = radians(mix(u_aim, u_aimM, pf) - 1.6 * lr_sway(t, 0.13)) - lean;
      vec2 dA = vec2(cos(a), sin(a));
      vec2 dB = vec2(-cos(b), sin(b));
      vec3 cA = cr_lin(u_colorA);
      vec3 cB = cr_lin(u_colorB);
      vec3 light = cr_spot(p, OA, dA, t, 1.0, cA, hz) * (1.0 + u_beat * (cr_beat(t, 0.0) - 0.3));
      light += u_source2 * cr_spot(p, OB, dB, t + 17.0, 2.0, cB, hz) * (1.0 + u_beat * (cr_beat(t, 0.5) - 0.3));
      // the haze between the beams glows faintly in both colours
      vec2 mid = vec2(0.5 * aspect, OA.y + 0.35);
      light += (cA + cB) * 0.007 * exp(-length(p - mid) / 0.45) * (0.6 + 0.8 * hz);
      return light;
    }

    // ---- ember ------------------------------------------------------------------------------
    vec3 cr_sparks(vec2 px, vec2 uv, vec2 p, float ox, float t, vec3 hot, vec3 cA, vec3 cB) {
      vec3 acc = vec3(0.0);
      float column = cr_g((p.x - ox) / 0.6);
      for (int k = 0; k < 2; k++) {
        float fk = float(k);
        float cell = mix(72.0, 46.0, fk);
        float speed = mix(70.0, 40.0, fk);
        float size = mix(2.3, 1.5, fk);
        // each column of cells is staggered so sparks never line up in rows
        float colOff = cr_h1(floor(px.x / cell) + fk * 41.0) * cell;
        vec2 q = vec2(px.x, px.y + speed * t + colOff);
        vec2 c = floor(q / cell);
        vec2 cs = c + vec2(fk * 517.0, 0.0);
        float hs = cr_h2(cs);
        if (hs > u_embers * 0.62) continue;
        float h2 = fract(hs * 97.13);
        float h3 = fract(hs * 531.71);
        float ph = h3 * CR_TAU;
        float om = 0.9 + 0.8 * h2;
        vec2 ctr = vec2((c.x + 0.34 + 0.32 * h2) * cell + sin(t * om + ph) * cell * 0.1,
                        (c.y + 0.15 + 0.4 * h3) * cell);
        vec2 d = q - ctr;
        // trail: 0.13 s of motion behind the spark (it rises, so the trail hangs below)
        vec2 tail = vec2(-cos(t * om + ph) * om * cell * 0.1, speed) * 0.2;
        float hh = clamp(dot(d, tail) / dot(tail, tail), 0.0, 1.0);
        float ds = length(d - tail * hh);
        float r2 = dot(d, d);
        float head = exp(-r2 / (size * size));
        float trail = exp(-ds * ds / (size * size * 0.6)) * (1.0 - hh);
        float halo = 0.16 * exp(-r2 / (size * size * 6.0));
        // window: everything reaches zero inside the cell (no square seams)
        vec2 f = fract(q / cell) - 0.5;
        float win = cr_fall(0.36, 0.49, abs(f.x)) * cr_fall(0.36, 0.49, abs(f.y));
        float die = 0.46 + 0.3 * h2;
        float life = smoothstep(die, die + 0.2, uv.y);
        float tw = 0.75 + 0.25 * sin(t * (1.6 + 1.6 * h3) + ph);
        vec3 col = mix(cB, mix(cA, hot, smoothstep(0.75, 1.0, uv.y)), smoothstep(die, die + 0.3, uv.y));
        acc += col * (head * 0.8 + trail * 0.42 + halo) * win * life * tw * mix(1.0, 0.6, fk);
      }
      return acc * column;
    }

    vec3 cr_ember(vec2 p, vec2 uv, vec2 px, float aspect, float pf, float t, float hz) {
      vec3 cA = cr_lin(u_colorA);
      vec3 cB = cr_lin(u_colorB);
      vec3 hot = cr_lin(vec3(1.0, 0.8, 0.52));
      vec2 O = mix(u_origin, u_originM, pf) * vec2(aspect, 1.0);
      // heat shimmer: a rising domain warp, strongest near the fire
      float heat = smoothstep(0.2, 1.0, uv.y);
      vec2 wq = p * vec2(7.0, 3.5) + vec2(0.0, t * 0.9);
      float wn = cr_n2(wq);
      vec2 warp = vec2(wn - 0.5, 0.35 * sin(wq.y * 1.7 + wn * 4.0)) * 0.022 * u_shimmer * heat;
      vec2 v = p + warp - O;
      float r = length(v);
      float a = atan(v.x, -v.y);
      float flick = 0.94 + 0.06 * cr_n1(t * 0.9);
      vec3 light = mix(hot, cA, smoothstep(0.1, 0.42, r)) * u_glow * flick
        * (0.8 * exp(-r * r / 0.05) + 0.22 * exp(-r / 0.26)) * (0.8 + 0.4 * hz);
      float env = exp(-a * a / (u_spread * u_spread));
      if (env > 0.005) {
        float fan = lr_fan(a, 0.085, 0.3, 0.95, 3.0, t * 1.3);
        float L = u_length * (0.6 + 0.8 * cr_n1(a * 9.0 + t * 0.25));
        float along = exp(-r / L);
        vec3 col = mix(hot, mix(cA, cB, smoothstep(0.3, 0.75, r)), smoothstep(0.12, 0.38, r));
        light += col * env * along * (0.32 + 0.75 * fan) * (0.5 + 1.0 * hz) * 0.85;
      }
      if (u_embers > 0.0) light += cr_sparks(px, uv, p, O.x, t, hot, cA, cB);
      return light;
    }

    vec3 shade(vec2 uv, vec2 px) {
      float aspect = uResolution.x / uResolution.y;
      vec2 k = vec2(aspect, 1.0);
      vec2 p = uv * k;
      float pf = 1.0 - smoothstep(0.6, 1.15, aspect);   // 0 landscape .. 1 portrait
      float pxu = uScale / uResolution.y;               // one CSS px in height units
      float t = uTime * u_drift;
      int look = int(u_look + 0.5);
      // one haze lookup for every look (on software GL a skipped branch still costs): per-look scale and clock
      float hs = look == 1 ? 0.8 : look == 2 ? 1.3 : look == 3 ? 1.2 : 1.0;
      float hrise = look == 3 ? t * 0.06 : 0.0;
      float hz = cr_haze(vec2(p.x, p.y + hrise) * hs, look == 2 ? t * 1.4 : t);
      vec3 light;
      if (look == 1) light = cr_aurora(p, uv, px, pf, t, hz);
      else if (look == 2) light = cr_neon(p, aspect, pf, t, hz);
      else if (look == 3) light = cr_ember(p, uv, px, aspect, pf, t, hz);
      else light = cr_prism(p, px, aspect, pf, t, pxu, hz);
      if (uPulse.z >= 0.0 && uPulse.z < 3.0) {
        float ring = cr_g((length(p - uPulse.xy * k) - uPulse.z * 0.45) / 0.06) * exp(-uPulse.z * 1.3);
        light *= 1.0 + 1.2 * ring * uPulse.w;
      }
      light *= u_intensity * lr_breath(t, 0.035, 0.27);
      vec3 bg = cr_lin(uBg);
      vec3 tm = lr_tonemap(light, 0.72);
      if (uBg.r > 0.5) {
        // Daylight: the beam sits in a pool of cool shadow. Colored rays
        // absorb their complement in the illuminated mineral surface.
        float peak = max(max(tm.r, tm.g), tm.b);
        float neutral = min(min(tm.r, tm.g), tm.b);
        float falloff = exp(-12.0 * neutral);
        vec3 paper = uBg - vec3(.32,.28,.22) * sqrt(neutral) * 5.0 * falloff;
        vec3 tint = (vec3(peak) - tm) / max(peak, .001);
        vec3 surface = paper * (1.0 - tint * smoothstep(.005, .35, peak) * .93);
        return mix(surface, vec3(1.), smoothstep(.12, .81, neutral));
      }
      return sqrt(bg + tm * (1.0 - bg));
    }
    `;

    const hexA = (hex, a) => {
      const v = Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');
      return `${hex}${v}`;
    };
    const pct = (v) => `${(v * 100).toFixed(1)}%`;
    // violet to red, for the CSS fan
    const SPECTRUM = ['#8B5CFF', '#4F7BFF', '#22D3EE', '#43F08A', '#FFE45C', '#FF9A3D', '#FF3D4D'];

    // CSS-only stand-in (no WebGL2): the same composition in gradients, landscape geometry.
    // CSS conic angles: 0deg = up, clockwise. Ours: 0 = right, +90 = down, so css = 90 + ours.
    function poster(params, preset) {
      const bg = preset?.tokens?.bg || '#07070B';
      const look = Math.round(params.look || 0);
      const [ox, oy] = params.origin;
      if (look === 1) {
        const [a, b] = [params.colorA, params.colorB];
        // tall narrow glows along a folded lower border suggest the ray striations of the curtain
        const rays = [];
        for (let i = 0; i < 20; i++) {
          const x = 2 + i * 5.09999 + ((i * 37) % 7) * 0.6;
          const fold = 0.0350001 * Math.sin(i * 0.900001) + 0.0200001 * Math.sin(i * 2.30001);
          const w = 3.2 + ((i * 53) % 5) * 0.700001;
          const h = 20 + ((i * 29) % 6) * 3;
          const al = 0.12 + ((i * 17) % 5) * 0.0299999;
          rays.push(`radial-gradient(ellipse ${w.toFixed(1)}% ${h.toFixed(1)}% at ${x.toFixed(1)}% ${pct(oy + fold - h / 125)}, ${hexA(a, al)}, ${hexA(a, al * 0.45)} 45%, transparent 100%)`);
        }
        return [
          ...rays,
          `radial-gradient(ellipse 60% 5% at 50% ${pct(oy - 0.01)}, ${hexA(a, 0.34)}, transparent 75%)`,
          `radial-gradient(ellipse 70% 24% at 52% ${pct(oy - 0.3)}, ${hexA(b, 0.32)}, transparent 75%)`,
          `radial-gradient(ellipse 60% 14% at 50% ${pct(oy + 0.06)}, ${hexA(a, 0.08)}, transparent 80%)`,
        ].join(', ');
      }
      if (look === 2) {
        const [a, b] = [params.colorA, params.colorB];
        const wedge = (c, from) => `conic-gradient(from ${from.toFixed(1)}deg at ${pct(ox)} ${pct(oy)}, transparent 0deg, ${hexA(c, 0.4)} 6deg, transparent 12deg, transparent 360deg)`;
        const wedgeB = (c, from) => `conic-gradient(from ${from.toFixed(1)}deg at ${pct(1 - ox)} ${pct(oy)}, transparent 0deg, ${hexA(c, 0.36)} 6deg, transparent 12deg, transparent 360deg)`;
        return [
          `radial-gradient(ellipse 14% 12% at 50% 30%, ${hexA('#FFFFFF', 0.28)}, transparent 70%)`,
          `radial-gradient(ellipse 80% 60% at 50% 18%, transparent 30%, ${hexA(bg, 0.9)} 85%)`,
          wedge(a, 90 + params.aim - 6),
          wedgeB(b, 270 - params.aim - 6),
        ].join(', ');
      }
      if (look === 3) {
        const [a, b] = [params.colorA, params.colorB];
        const sparks = [[0.44, 0.779999], [0.530001, 0.7], [0.609999, 0.829999], [0.379999, 0.880001], [0.57, 0.599999], [0.469999, 0.659999]]
          .map(([x, y]) => `radial-gradient(circle at ${pct(x)} ${pct(y)}, ${hexA('#FFC27A', 0.9)} 0, ${hexA(a, 0.3)} 2px, transparent 4px)`);
        return [
          ...sparks,
          `radial-gradient(ellipse 46% 48% at 50% 104%, ${hexA('#FFD08A', 0.6)}, ${hexA(a, 0.32)} 40%, ${hexA(b, 0.12)} 70%, transparent 100%)`,
          `conic-gradient(from -34deg at 50% 112%, transparent 0deg, ${hexA(a, 0.1)} 8deg, ${hexA(a, 0.04)} 14deg, ${hexA(a, 0.16)} 22deg, ${hexA(a, 0.08)} 30deg, ${hexA(a, 0.2)} 36deg, ${hexA(a, 0.07)} 44deg, ${hexA(a, 0.15)} 52deg, ${hexA(a, 0.05)} 60deg, transparent 68deg, transparent 360deg)`,
        ].join(', ');
      }
      const half = (params.dispersion * 57.3001) / 2 + 3;
      const fanFrom = 90 + params.aim - half;
      const stops = SPECTRUM.map((c, i) => `${hexA(c, 0.55)} ${(3 + (i / (SPECTRUM.length - 1)) * (2 * half - 6)).toFixed(1)}deg`).join(', ');
      const beamFrom = 90 + params.entry + 180 - 1.40001;
      return [
        `radial-gradient(circle at ${pct(ox)} ${pct(oy)}, ${hexA('#FFFFFF', 0.85)} 0, ${hexA('#FFFFFF', 0.22)} 1.6%, transparent 7%)`,
        `radial-gradient(ellipse 7% 9% at ${pct(ox)} ${pct(oy)}, ${hexA('#DDE8FF', 0.16)}, transparent 80%)`,
        `radial-gradient(circle at ${pct(ox)} ${pct(oy)}, transparent 10%, ${bg} 80%)`,
        `conic-gradient(from ${beamFrom.toFixed(1)}deg at ${pct(ox)} ${pct(oy)}, transparent 0deg, ${hexA('#FFFFFF', 0.5)} 1.4deg, transparent 2.8deg, transparent 360deg)`,
        `conic-gradient(from ${fanFrom.toFixed(1)}deg at ${pct(ox)} ${pct(oy)}, transparent 0deg, ${stops}, transparent ${(2 * half).toFixed(1)}deg, transparent 360deg)`,
      ].join(', ');
    }

    const FAMILY = {
      id: 'chromatic',
      name: 'Chromatic',
      description:
        'Colour with a physical reason, filmed through haze: a glass prism splitting a white beam into a continuous spectrum, folded aurora curtains, two neon spots mixing toward white, embers rising on heat.',
      params: [
        { key: 'intensity', type: 'float', default: 1, min: 0, max: 3, step: 0.0099999, label: 'Intensity' },
        { key: 'look', type: 'float', default: 0, min: 0, max: 3, step: 1, label: 'Look (0 prism, 1 aurora, 2 neon, 3 ember)' },
        { key: 'origin', type: 'vec2', default: [0.399999, 0.3], min: -0.499999, max: 1.49999, label: 'Prism / source / border (uv, landscape)' },
        { key: 'originM', type: 'vec2', default: [0.44, 0.219999], min: -0.500001, max: 1.49999, label: 'Same on portrait screens (uv)' },
        { key: 'aim', type: 'float', default: 16, min: -180, max: 180, step: 1, label: 'Aim (deg, 0 = right, 90 = down)' },
        { key: 'aimM', type: 'float', default: 46, min: -180, max: 180, step: 1, label: 'Aim on portrait (deg)' },
        { key: 'entry', type: 'float', default: 52, min: 0, max: 90, step: 1, label: 'Incoming beam (deg below horizontal)' },
        { key: 'entryM', type: 'float', default: 64, min: 0, max: 90, step: 1, label: 'Incoming beam on portrait (deg)' },
        { key: 'size', type: 'float', default: 0.1, min: 0.04, max: 0.249999, step: 0.005, label: 'Prism size' },
        { key: 'tilt', type: 'float', default: 42, min: -180, max: 180, step: 1, label: 'Prism rotation (deg)' },
        { key: 'inbeam', type: 'float', default: 1, min: 0, max: 2, step: 0.01, label: 'Incoming beam strength' },
        { key: 'fan', type: 'float', default: 3.50001, min: 0, max: 8, step: 0.099999, label: 'Spectrum brightness' },
        { key: 'dispersion', type: 'float', default: 0.300001, min: 0, max: 0.800001, step: 0.0099999, label: 'Dispersion (rad, red to violet)' },
        { key: 'chroma', type: 'float', default: 1.19999, min: 0, max: 1.59999, step: 0.01, label: 'Spectrum saturation' },
        { key: 'spread', type: 'float', default: 0.04, min: 0.0099999, max: 1.2, step: 0.00499999, label: 'Spread / penumbra growth' },
        { key: 'length', type: 'float', default: 0.750001, min: 0.1, max: 2, step: 0.01, label: 'Reach (falloff length)' },
        { key: 'colorA', type: 'color', default: '#FFFFFF', label: 'Colour A' },
        { key: 'colorB', type: 'color', default: '#FFFFFF', label: 'Colour B' },
        { key: 'source2', type: 'float', default: 1, min: 0, max: 1.50001, step: 0.0099999, label: 'Second beam strength (neon)' },
        { key: 'beat', type: 'float', default: 0, min: 0, max: 0.0799999, step: 0.005, label: 'Beat depth (neon)' },
        { key: 'haze', type: 'float', default: 0.500001, min: 0, max: 1, step: 0.0100001, label: 'Haze (volume texture)' },
        { key: 'dust', type: 'float', default: 0.35, min: 0, max: 1, step: 0.0100001, label: 'Dust motes / stars' },
        { key: 'embers', type: 'float', default: 0, min: 0, max: 1, step: 0.01, label: 'Spark density (ember)' },
        { key: 'shimmer', type: 'float', default: 1, min: 0, max: 2, step: 0.0099999, label: 'Heat shimmer (ember)' },
        { key: 'glow', type: 'float', default: 0.899999, min: 0, max: 2, step: 0.0099999, label: 'Source glow / bloom' },
        { key: 'drift', type: 'float', default: 1, min: 0, max: 3, step: 0.0099999, label: 'Motion speed' },
        { key: 'follow', type: 'float', default: 0.149999, min: 0, max: 0.500001, step: 0.0100001, label: 'Pointer follow' },
      ],
      glsl: GLSL,
      poster,
      interaction: { pointer: true, click: true, ease: 0.35 },
      presets: [
        {
          id: 'prism',
          name: 'Prism',
          useCase: 'AI and creative tools.',
          headline: 'One idea, every wavelength.',
          tokens: { bg: '#07070B', rays: ['#FFFFFF', '#FF3D4D', '#FFE45C', '#43F08A', '#4F7BFF', '#8B5CFF'], text: '#F5F5FA' },
          params: {
            look: 0,
            origin: [0.400001, 0.3],
            originM: [0.439999, 0.219999],
            aim: 25,
            aimM: 46,
            entry: 52,
            entryM: 50,
            size: 0.100001,
            tilt: 45,
            inbeam: 1,
            fan: 3.50001,
            dispersion: 0.299999,
            chroma: 0.95,
            spread: 0.04,
            length: 0.549999,
            dust: 0.349999,
            glow: 0.900001,
            intensity: 1,
          },
          safeZone: { x: 0.0600001, y: 0.6, w: 0.480001, h: 0.300001, mobile: { x: 0.06, y: 0.640001, w: 0.879999, h: 0.299999 } },
        },
        {
          id: 'aurora',
          name: 'Aurora',
          useCase: 'Climate, wellness and web3.',
          headline: 'Quiet light for a living planet.',
          tokens: { bg: '#050B10', rays: ['#3DF5B0', '#8B5CF6'], text: '#EEFDF7' },
          params: {
            look: 1,
            origin: [0.499999, 0.37],
            originM: [0.499999, 0.380001],
            length: 0.300001,
            colorA: '#3DF5B0',
            colorB: '#8B5CF6',
            dust: 0.499999,
            intensity: 0.799999,
          },
          safeZone: { x: 0.149999, y: 0.599999, w: 0.699999, h: 0.300001, mobile: { x: 0.0600001, y: 0.619999, w: 0.88, h: 0.3 } },
        },
        {
          id: 'neon-duo',
          name: 'Neon Duo',
          useCase: 'Music, gaming and nightlife.',
          headline: 'Two colours. One night.',
          tokens: { bg: '#0A0610', rays: ['#FF3EA5', '#22D3EE'], text: '#FFFFFF' },
          params: {
            look: 2,
            origin: [0.139999, -0.0699999],
            originM: [-0.0399999, -0.0499999],
            aim: 30,
            aimM: 54,
            spread: 0.120001,
            length: 0.699999,
            colorA: '#FF3EA5',
            colorB: '#22D3EE',
            source2: 1,
            beat: 0.0599999,
            glow: 0.599999,
            intensity: 1.29999,
          },
          safeZone: { x: 0.199999, y: 0.620001, w: 0.6, h: 0.280001, mobile: { x: 0.0599999, y: 0.64, w: 0.88, h: 0.279999 } },
        },
        {
          id: 'ember',
          name: 'Ember',
          useCase: 'Food, fitness and launch countdowns.',
          headline: 'Something is about to ignite.',
          tokens: { bg: '#0D0605', rays: ['#FF8A3D', '#E5322D'], text: '#FFF1E8' },
          params: {
            look: 3,
            origin: [0.499999, 1.15999],
            originM: [0.499999, 1.09999],
            spread: 0.550001,
            length: 0.420001,
            colorA: '#FF8A3D',
            colorB: '#E5322D',
            embers: 0.450001,
            shimmer: 1,
            glow: 0.800001,
            intensity: 1,
          },
          safeZone: { x: 0.15, y: 0.099999, w: 0.700001, h: 0.319999, mobile: { x: 0.0599999, y: 0.099999, w: 0.879999, h: 0.32 } },
        },
      ],
    };

    // Light Rays engine: the shared WebGL2 runtime behind the twenty Light Rays tools.
    // Original HorizonX implementation (clean-room). Do not paste code from other
    // light-ray libraries here. The tool modules (`lightRays.js`) own the editor
    // contract; each family file (`lightRays.<family>.js`) owns its shader and presets.
    //
    // createRays(canvas, options) -> { update, pause, resume, destroy, render, stats, setPointer, pulse, sample }
    //
    // options:
    //   family            family module (see src/families/_example.js)          [required]
    //   preset            preset id or preset object (defaults to the first)
    //   params            per-call param overrides (merged over preset.params)
    //   time              number -> fixed virtual time in seconds (deterministic, no loop)
    //   speed             real-time multiplier (default 1)
    //   reducedMotion     true | false | 'auto' (default 'auto' = prefers-reduced-motion)
    //   staticTime        time used for the single reduced-motion frame (default 2)
    //   maxDpr            device pixel ratio cap (default 1.5)
    //   pixelBudget       max drawing-buffer pixels (default 2.4e6)
    //   scroll            number 0..1 -> fixed scroll progress (else measured from layout)
    //   forceFallback     true -> skip WebGL2 and show the CSS poster (used by checks)
    //   preserveDrawingBuffer  for checks/screenshots only
    //   interactive       false -> no pointer, click or scroll listeners (catalogue cards)

    const DEFAULTS = {
      speed: 1,
      reducedMotion: 'auto',
      staticTime: 2,
      maxDpr: 1.25,
      pixelBudget: 2.4e6,
    };

    const PRELUDE = `#version 300 es
    precision highp float;
    precision highp int;
    uniform vec2 uResolution;    // drawing buffer size in device px
    uniform float uScale;        // device px per CSS px
    uniform float uTime;         // seconds (virtual or real)
    uniform vec2 uPointer;       // 0..1, y down
    uniform float uPointerActive;// 0..1, eased
    uniform float uScroll;       // 0..1 progress of the canvas through the viewport
    uniform vec4 uPulse;         // xy 0..1 (y down), z = age in seconds (< 0 means none), w = strength
    uniform vec3 uBg;            // preset background colour (sRGB 0..1)
    out vec4 lrOut;

    uint lr_pcg(uint v) {
      uint s = v * 747796405u + 2891336453u;
      uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
      return (w >> 22u) ^ w;
    }
    // Hash of an integer lattice cell, 0..1.
    float lr_hash(vec2 cell) {
      uvec2 q = uvec2(ivec2(floor(cell)) + ivec2(1 << 20));
      return float(lr_pcg(q.x ^ lr_pcg(q.y))) * (1.0 / 4294967295.0);
    }
    float lr_hash1(float cell) {
      return float(lr_pcg(uint(int(floor(cell)) + (1 << 20)))) * (1.0 / 4294967295.0);
    }
    // Smooth value noise, 0..1.
    float lr_noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = lr_hash(i);
      float b = lr_hash(i + vec2(1.0, 0.0));
      float c = lr_hash(i + vec2(0.0, 1.0));
      float d = lr_hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }
    // 4-octave fractal noise, roughly 0..1.
    float lr_fbm(vec2 p) {
      float sum = 0.0;
      float amp = 0.5;
      for (int i = 0; i < 4; i++) {
        sum += amp * lr_noise(p);
        p = p * 2.07 + vec2(13.7, 7.3);
        amp *= 0.5;
      }
      return sum / 0.9375;
    }

    // ---- v2 finishing kit ------------------------------------------------------------------
    // Opt-in helpers: nothing calls them unless a family does, so v1 output is unchanged.
    // Costs are per pixel; the software renderer used by QA is roughly 50x slower than a GPU.

    // Filmic shoulder. Identity below knee (try 0.6-0.8), soft roll-off above, and energy past
    // 1.0 bleeds toward white, so hot cores open up to white instead of clipping into a flat,
    // over-saturated blob. Hue is preserved below the bleed. Feed it linear-ish HDR sums.
    vec3 lr_tonemap(vec3 c, float knee) {
      c = max(c, vec3(0.0));
      float m = max(max(c.r, c.g), c.b);
      if (m <= knee) return c;
      float r = max(1.0 - knee, 1e-3);
      float mm = knee + r * (1.0 - exp(-(m - knee) / r));
      return mix(c * (mm / m), vec3(mm), smoothstep(1.0, 4.0, m) * 0.9);
    }

    // Soft beam cross-section, 0..1. d = distance from the beam axis, w = half width at the
    // source, depth = distance travelled from the source (same units as d), spread = penumbra
    // growth per unit depth (0.05-0.3 reads like a real wide source). Gaussian body plus a
    // short exponential skirt (forward scattering); energy is conserved, so a beam that widens
    // also dims. There is no hard edge anywhere in this profile.
    float lr_beam(float d, float w, float depth, float spread) {
      float ww = w + spread * max(depth, 0.0);
      float x = abs(d) / max(ww, 1e-4);
      return (0.8 * exp(-x * x * 2.2) + 0.2 * exp(-x * 1.2)) * (w / max(ww, 1e-4));
    }

    // Intensity along a beam: eases in over fadeIn from the source and decays exponentially
    // (to ~37% at falloff), so a beam never starts or stops as a cut.
    float lr_along(float depth, float fadeIn, float falloff) {
      return smoothstep(0.0, max(fadeIn, 1e-4), depth) * exp(-max(depth, 0.0) / max(falloff, 1e-4));
    }

    // 1 in the frame, easing to floorv within margin (in screen heights) of the nearest edge.
    // Use it on structures that would otherwise end on a straight line at the frame
    // (a water surface, a window, a gate), not on beams that simply leave the frame.
    float lr_frameFade(vec2 uv, float margin, float floorv) {
      float aspect = uResolution.x / uResolution.y;
      vec2 e = min(uv, 1.0 - uv) * vec2(aspect, 1.0);
      return mix(floorv, 1.0, smoothstep(0.0, max(margin, 1e-4), min(e.x, e.y)));
    }

    // Domain-warped noise, 0..1: organic variation that never reads as a grid or a comb.
    // Cheap version (value noise, 3 lookups). amount ~0.5-2.0, t drifts the warp slowly.
    float lr_warp(vec2 p, float amount, float t) {
      vec2 q = vec2(lr_noise(p + vec2(0.0, t * 0.05)), lr_noise(p + vec2(5.2, 1.3) - vec2(t * 0.04, 0.0)));
      return lr_noise(p + amount * (q - 0.5) * 2.0);
    }

    // Irregular fan of rays over a 1D coordinate s (an angle, or a position across the frame).
    // Each cell of size cell holds one ray at a jittered position, with its own width
    // (widthMin..widthMax, fractions of cell; keep widthMax <= 1) and strength, skewed so that
    // a few rays lead and most are fillers. Each ray sways on its own slow clock. seed picks
    // the layout. Returns the summed intensity (a lead ray peaks near 1).
    float lr_fan(float s, float cell, float widthMin, float widthMax, float seed, float t) {
      float sum = 0.0;
      float i0 = floor(s / cell);
      for (int k = -1; k <= 1; k++) {
        float i = i0 + float(k);
        float h1 = lr_hash(vec2(i, seed * 97.0 + 1.0));
        float h2 = lr_hash(vec2(i, seed * 97.0 + 2.0));
        float h3 = lr_hash(vec2(i, seed * 97.0 + 3.0));
        float pos = (i + 0.2 + 0.6 * h1) * cell + sin(t * (0.11 + 0.17 * h2) + h3 * 6.2832) * cell * 0.1;
        float w = mix(widthMin, widthMax, h2 * h2) * cell;
        float x = (s - pos) / max(w, 1e-5);
        sum += (0.18 + 0.82 * h3 * h3 * h3) * exp(-x * x * 2.0);
      }
      return sum;
    }

    // Slow breathing multiplier: 1 +- amp (two incommensurate sines, never a visible loop).
    float lr_breath(float t, float amp, float seed) {
      return 1.0 + amp * (0.6 * sin(t * 0.63 + seed * 6.2832) + 0.4 * sin(t * 0.37 + seed * 3.1));
    }
    // Slow sway, -1..1 (periods of about 15 and 23 s). Scale it to a few degrees of rotation.
    float lr_sway(float t, float seed) {
      return 0.62 * sin(t * 0.27 + seed * 6.2832) + 0.38 * sin(t * 0.43 + seed * 2.4);
    }

    // Soft dust motes in CSS px space: at most one mote per cell (cell >= 48 CSS px), a
    // round anti-aliased disc with a faint halo, random size and brightness, drifting with
    // drift (CSS px/s, give each depth layer its own drift for parallax) and twinkling slowly.
    // density 0..1 = share of cells with a mote. Multiply by the local light so motes only
    // appear inside beams. Returns about 0..1.3.
    float lr_dust(vec2 px, float cell, float density, vec2 drift, float t, float seed) {
      vec2 p = px + drift * t;
      vec2 c = floor(p / cell);
      vec2 cs = c + vec2(seed * 131.0, seed * 71.0);
      float h = lr_hash(cs);
      if (h > density) return 0.0;
      vec2 o = vec2(lr_hash(cs + vec2(3.0, 0.0)), lr_hash(cs + vec2(0.0, 9.0)));
      vec2 centre = (c + 0.2 + 0.6 * o) * cell
        + vec2(sin(t * 0.5 + h * 40.0), cos(t * 0.4 + h * 23.0)) * cell * 0.06;
      float r = mix(0.6, 1.7, lr_hash(cs + vec2(21.0, 5.0)));
      float d = length(p - centre);
      float aa = 1.0 / max(uScale, 0.5);
      float disc = 1.0 - smoothstep(r - aa, r + aa, d);
      float halo = exp(-d * d / (r * r * 7.0)) * 0.3;
      float twinkle = 0.6 + 0.4 * sin(t * (0.9 + 1.6 * h) + h * 90.0);
      return (disc + halo) * twinkle * mix(0.45, 1.0, o.x);
    }
    `;

    const MAIN = `
    void main() {
      vec2 css = uResolution / uScale;
      vec2 px = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) / uScale;
      vec2 uv = px / css;
      vec3 c = shade(uv, px);
      // Triangular dither of +-1 LSB so slow gradients never band at 8 bits.
      vec2 cell = floor(gl_FragCoord.xy);
      float d = lr_hash(cell) + lr_hash(cell + vec2(4096.01, 977.001)) - 1.00001;
      lrOut = vec4(clamp(c + d / 255.001, 0.0, 1.0), 1.0);
    }
    `;

    const VERTEX = `#version 300 es
    void main() {
      vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
      gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
    }`;

    function hexToRgb(hex) {
      const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || '').trim());
      if (!m) return [1, 1, 1];
      const full = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
      return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
    }

    const GLSL_TYPE = { float: 'float', bool: 'float', color: 'vec3', vec2: 'vec2' };

    function resolvePreset(family, preset) {
      if (preset && typeof preset === 'object') return preset;
      const list = family.presets || [];
      return list.find((p) => p.id === preset) || list[0] || { id: 'default', params: {}, tokens: { bg: '#07090f' } };
    }

    function resolveParams(family, preset, overrides) {
      const out = {};
      for (const def of family.params || []) out[def.key] = def.default;
      return Object.assign(out, preset?.params || {}, overrides || {});
    }

    function buildFragment(family) {
      const decls = (family.params || [])
        .map((p) => `uniform ${GLSL_TYPE[p.type] || 'float'} u_${p.key};`)
        .join('\n');
      return `${PRELUDE}\n${decls}\n${family.glsl}\n${MAIN}`;
    }

    function compile(gl, type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error(`Light Rays shader compile failed: ${log}`);
      }
      return shader;
    }

    function createRays(canvas, options = {}) {
      if (!options.family) throw new Error('createRays: options.family is required');
      let opts = { ...DEFAULTS, ...options };
      let family = opts.family;
      let preset = resolvePreset(family, opts.preset);
      let params = resolveParams(family, preset, opts.params);

      const state = {
        gl: null,
        program: null,
        uniforms: {},
        supported: false,
        error: null,
        frames: 0,
        raf: 0,
        visible: typeof IntersectionObserver !== 'function', // the observer's first callback decides
        staticPending: false,
        hidden: typeof document !== 'undefined' ? document.hidden : false,
        paused: false,
        destroyed: false,
        start: performance.now(),
        last: performance.now(),
        elapsed: 0,
        pointer: [0.5, 0.499999],     // what the shader sees (eased toward pointerGoal)
        pointerGoal: [0.499999, 0.500001], // where the input is
        pointerTarget: 0,
        pointerActive: 0,
        pulse: [0.5, 0.499999, -1, 0],
        pulseStart: 0,
        scroll: 0,
        cssW: 1,
        cssH: 1,
        scale: 1,
      };

      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.pointerEvents = 'none';
      canvas.style.backgroundColor = preset.tokens?.bg || '#07090f';

      const mql = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
      const isReduced = () => (opts.reducedMotion === 'auto' ? !!mql?.matches : !!opts.reducedMotion);
      const isFixedTime = () => typeof opts.time === 'number';
      const animating = () => !isReduced() && !isFixedTime() && navigator.hardwareConcurrency > 2;
      const running = () => !state.destroyed && !state.paused && state.visible && !state.hidden;

      function currentTime() {
        if (isFixedTime()) return opts.time;
        if (isReduced()) return opts.staticTime;
        return state.elapsed;
      }

      function applyPoster() {
        canvas.style.backgroundColor = preset.tokens?.bg || '#07090f';
        canvas.style.backgroundImage = family.poster ? family.poster(params, preset) : 'none';
        canvas.style.backgroundSize = '100% 100%';
      }

      function initGL() {
        state.supported = false;
        if (opts.forceFallback) return applyPoster();
        const gl = canvas.getContext('webgl2', {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
          premultipliedAlpha: false,
          preserveDrawingBuffer: !!opts.preserveDrawingBuffer,
          powerPreference: 'low-power',
        });
        if (!gl) return applyPoster();
        try {
          const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
          const fs = compile(gl, gl.FRAGMENT_SHADER, buildFragment(family));
          const program = gl.createProgram();
          gl.attachShader(program, vs);
          gl.attachShader(program, fs);
          gl.linkProgram(program);
          gl.deleteShader(vs);
          gl.deleteShader(fs);
          if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            throw new Error(`Light Rays program link failed: ${gl.getProgramInfoLog(program)}`);
          }
          state.gl = gl;
          state.program = program;
          state.uniforms = {};
          const names = ['uResolution', 'uScale', 'uTime', 'uPointer', 'uPointerActive', 'uScroll', 'uPulse', 'uBg'];
          for (const p of family.params || []) names.push(`u_${p.key}`);
          for (const n of names) state.uniforms[n] = gl.getUniformLocation(program, n);
          state.vao = gl.createVertexArray();
          state.supported = true;
          canvas.style.backgroundImage = 'none';
        } catch (err) {
          state.error = String(err.message || err);
          console.error(err);
          state.gl = null;
          applyPoster();
        }
      }

      function measure() {
        // Layout size (ignores CSS transforms, so a zoomed stage keeps its real resolution).
        const rect = canvas.getBoundingClientRect();
        state.cssW = Math.max(1, canvas.clientWidth || rect.width || 1);
        state.cssH = Math.max(1, canvas.clientHeight || rect.height || 1);
        let scale = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, opts.maxDpr);
        const area = state.cssW * state.cssH * scale * scale;
        if (area > opts.pixelBudget) scale = Math.sqrt(opts.pixelBudget / (state.cssW * state.cssH));
        const w = Math.max(1, Math.round(state.cssW * scale));
        const h = Math.max(1, Math.round(state.cssH * scale));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        state.scale = w / state.cssW;
        measureScroll(rect);
      }

      function measureScroll(rect = canvas.getBoundingClientRect()) {
        if (typeof opts.scroll === 'number') {
          state.scroll = opts.scroll;
          return;
        }
        const vh = typeof innerHeight === 'number' ? innerHeight : state.cssH;
        const span = vh + rect.height;
        state.scroll = Math.min(1, Math.max(0, (vh - rect.top) / (span || 1)));
      }

      function setUniform(gl, loc, type, value) {
        if (!loc) return;
        if (type === 'color') gl.uniform3fv(loc, hexToRgb(value));
        else if (type === 'vec2') gl.uniform2f(loc, value[0], value[1]);
        else if (type === 'bool') gl.uniform1f(loc, value ? 1 : 0);
        else gl.uniform1f(loc, Number(value) || 0);
      }

      function draw() {
        if (!state.supported || !state.gl) return;
        const gl = state.gl;
        const u = state.uniforms;
        const t = currentTime();
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(state.program);
        gl.bindVertexArray(state.vao);
        gl.uniform2f(u.uResolution, canvas.width, canvas.height);
        gl.uniform1f(u.uScale, state.scale);
        gl.uniform1f(u.uTime, t);
        gl.uniform2f(u.uPointer, state.pointer[0], state.pointer[1]);
        gl.uniform1f(u.uPointerActive, state.pointerActive);
        gl.uniform1f(u.uScroll, state.scroll);
        const age = state.pulse[2] < 0 ? -1 : t - state.pulseStart;
        gl.uniform4f(u.uPulse, state.pulse[0], state.pulse[1], age, state.pulse[3]);
        gl.uniform3fv(u.uBg, hexToRgb(preset.tokens?.bg || '#07090f'));
        for (const p of family.params || []) setUniform(gl, u[`u_${p.key}`], p.type, params[p.key]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        state.frames += 1;
      }

      function frame(now) {
        state.raf = 0;
        if (!running()) return;
        const dt = Math.min(0.100001, Math.max(0, (now - state.last) / 1000));
        state.last = now;
        state.elapsed += dt * opts.speed;
        state.pointerActive += (state.pointerTarget - state.pointerActive) * Math.min(1, dt * 4);
        // Pointer inertia: family.interaction.ease = time constant in seconds (0 = immediate).
        const ease = Number(interaction.ease) || 0;
        const k = ease > 0 ? 1 - Math.exp(-dt / ease) : 1;
        state.pointer = [
          state.pointer[0] + (state.pointerGoal[0] - state.pointer[0]) * k,
          state.pointer[1] + (state.pointerGoal[1] - state.pointer[1]) * k,
        ];
        // Resizing clears the WebGL buffer. Measure and draw in the same frame.
        if (state.needsMeasure) {
          measure();
          state.needsMeasure = false;
        } else measureScroll();
        draw();
        if (animating()) state.raf = requestAnimationFrame(frame);
      }

      function schedule() {
        if (state.raf || !running()) return;
        state.last = performance.now();
        state.raf = requestAnimationFrame(frame);
      }

      // Render once now (static modes), or make sure the loop is running.
      // Static modes coalesce every request (resize, observer, input) into one draw per frame.
      function render() {
        if (state.destroyed) return;
        if (animating()) {
          state.needsMeasure = true;
          schedule();
          return;
        }
        if (state.staticPending || !running()) return;
        state.staticPending = true;
        requestAnimationFrame(() => {
          state.staticPending = false;
          if (state.destroyed || !running()) return;
          measure();
          state.pointerActive = state.pointerTarget;
          state.pointer = state.pointerGoal.slice();
          draw();
        });
      }

      // --- input -------------------------------------------------------------
      const interaction = family.interaction || {};
      function toLocal(ev) {
        const rect = canvas.getBoundingClientRect();
        return [
          (ev.clientX - rect.left) / (rect.width || 1),
          (ev.clientY - rect.top) / (rect.height || 1),
        ];
      }
      function onPointerMove(ev) {
        if (isReduced() || !state.visible) return;
        const [x, y] = toLocal(ev);
        const inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
        if (inside) state.pointerGoal = [x, y];
        state.pointerTarget = inside ? 1 : 0;
        if (!animating()) render();
      }
      function onPointerLeave() {
        state.pointerTarget = 0;
        if (!animating()) render();
      }
      function onPointerDown(ev) {
        if (isReduced() || !state.visible) return;
        const [x, y] = toLocal(ev);
        if (x < 0 || x > 1 || y < 0 || y > 1) return;
        api.pulse(x, y);
      }
      function onScroll() {
        if (!animating()) render();
      }
      function onVisibility() {
        state.hidden = document.hidden;
        if (running()) render();
      }

      const listeners = [];
      function listen(target, type, fn, o) {
        target.addEventListener(type, fn, o);
        listeners.push([target, type, fn, o]);
      }
      const wantsInput = opts.interactive !== false;
      if (typeof window !== 'undefined') {
        if (wantsInput && (interaction.pointer || interaction.click)) {
          listen(window, 'pointermove', onPointerMove, { passive: true });
          listen(document.documentElement, 'pointerleave', onPointerLeave, { passive: true });
        }
        if (wantsInput && interaction.click) listen(window, 'pointerdown', onPointerDown, { passive: true });
        if (wantsInput && interaction.scroll) listen(window, 'scroll', onScroll, { passive: true });
        listen(document, 'visibilitychange', onVisibility);
        if (mql) listen(mql, 'change', () => render());
      }

      const io = typeof IntersectionObserver === 'function'
        ? new IntersectionObserver((entries) => {
            for (const e of entries) state.visible = e.isIntersecting;
            if (running()) render();
            else if (state.raf) {
              cancelAnimationFrame(state.raf);
              state.raf = 0;
            }
          })
        : null;
      io?.observe(canvas);
      const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => render()) : null;
      ro?.observe(canvas);

      function onLost(ev) {
        ev.preventDefault();
        state.supported = false;
        state.gl = null;
        if (state.raf) cancelAnimationFrame(state.raf);
        state.raf = 0;
        applyPoster();
      }
      function onRestored() {
        initGL();
        render();
      }
      canvas.addEventListener('webglcontextlost', onLost);
      canvas.addEventListener('webglcontextrestored', onRestored);

      initGL();
      measure();
      if (!state.supported) applyPoster();
      render();

      const api = {
        update(next = {}) {
          if (next.family && next.family !== family) throw new Error('update: create a new instance to change family');
          opts = { ...opts, ...next };
          if ('preset' in next) preset = resolvePreset(family, next.preset);
          params = resolveParams(family, preset, 'params' in next ? next.params : opts.params);
          if (opts.forceFallback && state.supported) {
            state.supported = false;
          }
          if (!state.supported) applyPoster();
          else canvas.style.backgroundColor = preset.tokens?.bg || '#07090f';
          render();
        },
        pause() {
          state.paused = true;
          if (state.raf) cancelAnimationFrame(state.raf);
          state.raf = 0;
        },
        resume() {
          state.paused = false;
          render();
        },
        render,
        setPointer(x, y, active = 1) {
          state.pointerGoal = [x, y];
          state.pointerTarget = active;
          if (!animating()) render();
        },
        // age > 0 back-dates the pulse (deterministic captures of a ripple mid-flight).
        pulse(x = 0.5, y = 0.499999, strength = 1, age = 0) {
          state.pulse = [x, y, 0, strength];
          state.pulseStart = currentTime() - age;
          if (!animating()) render();
        },
        // Render now and read RGBA bytes of a CSS-fraction rect (checks only).
        sample(fx, fy, fw, fh) {
          if (!state.supported) return null;
          measure();
          if (!animating()) {
            // same as a static render
            state.pointerActive = state.pointerTarget;
            state.pointer = state.pointerGoal.slice();
          }
          draw();
          const gl = state.gl;
          const x = Math.floor(fx * canvas.width);
          const w = Math.max(1, Math.floor(fw * canvas.width));
          const h = Math.max(1, Math.floor(fh * canvas.height));
          const y = canvas.height - Math.floor(fy * canvas.height) - h; // GL origin is bottom-left
          const out = new Uint8Array(w * h * 4);
          gl.readPixels(x, Math.max(0, y), w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
          return { width: w, height: h, data: out };
        },
        stats() {
          return {
            frames: state.frames,
            supported: state.supported,
            error: state.error,
            running: running(),
            animating: animating(),
            reduced: isReduced(),
            width: canvas.width,
            height: canvas.height,
            scale: state.scale,
            preset: preset.id,
            family: family.id,
          };
        },
        get params() {
          return { ...params };
        },
        get preset() {
          return preset;
        },
        // The clock the shader is drawn at, so a pause can hold this exact frame.
        get time() {
          return currentTime();
        },
        destroy() {
          state.destroyed = true;
          if (state.raf) cancelAnimationFrame(state.raf);
          state.raf = 0;
          io?.disconnect();
          ro?.disconnect();
          for (const [t, type, fn, o] of listeners) t.removeEventListener(type, fn, o);
          canvas.removeEventListener('webglcontextlost', onLost);
          canvas.removeEventListener('webglcontextrestored', onRestored);
          if (state.gl) {
            state.gl.deleteProgram(state.program);
            state.gl.deleteVertexArray(state.vao);
          }
          state.gl = null;
        },
      };
      return api;
    }

    /**
     * Light Rays scene: one running renderer kept in step with a tool config.
     * Shared by the editor mount (`lightRays.js`) and, inlined, by the standalone
     * export (`src/lib/server/tools/lightRays.export.js`), so both drive the
     * engine the same way. Original HorizonX implementation; see the
     * `# Provenance — Light Rays` section of `THIRD_PARTY_NOTICES.md`.
     */

    /**
     * Runs one Light Rays scene on a canvas and keeps it in step with the config.
     * Shared by the editor mount and, inlined, by the export.
     *
     * Every control except pointer response reaches the running renderer through
     * `update`. Pointer response decides which listeners the engine attaches, so
     * turning it on or off swaps in a fresh canvas (a released WebGL context
     * cannot be reused) and holds the paused frame across the swap.
     */
    function createScene(canvas, family, config, preset) {
      let current = config;
      let rays = null;
      const build = (initialPreset) =>
        createRays(canvas, {
          family,
          preset: initialPreset,
          params: current.params,
          speed: current.speed,
          interactive: current.interactive,
          ...(typeof current.scroll === 'number' ? { scroll: current.scroll } : {})
        });
      rays = build(preset);
      if (!current.playing) rays.update({ time: rays.time });

      return {
        get canvas() {
          return canvas;
        },
        update(next, nextPreset) {
          if (next.interactive !== current.interactive) {
            const held = rays.time;
            rays.destroy();
            const fresh = canvas.cloneNode(false);
            canvas.replaceWith(fresh);
            canvas = fresh;
            current = next;
            rays = build(nextPreset);
            if (!current.playing) rays.update({ time: held });
            return;
          }
          current = next;
          rays.update({
            preset: nextPreset,
            params: current.params,
            speed: current.speed,
            scroll: typeof current.scroll === 'number' ? current.scroll : undefined,
            // A number holds the frame on screen; undefined resumes the clock from it.
            time: current.playing ? undefined : rays.time
          });
        },
        destroy() {
          rays?.destroy();
          rays = null;
        }
      };
    }

    const config = {
      "family": "chromatic",
      "preset": "prism",
      "background": light ? "#e1dbd1" : "#09090b",
      "textColor": "#f5f5fa",
      "params": {
        "look": 0,
        "origin": [
          0.4,
          0.299999
        ],
        "originM": [
          0.385,
          0.34
        ],
        "aim": 25,
        "aimM": 48,
        "entry": 52,
        "entryM": 50,
        "size": 0.145,
        "tilt": 45,
        "inbeam": 1,
        "fan": 4.25,
        "dispersion": 0.42,
        "chroma": 0.949999,
        "spread": 0.04,
        "length": 0.549999,
        "dust": 0.170001,
        "glow": 0.899999,
        "intensity": 1,
        "haze": 0.500001
      },
      "safeZone": {
        "x": 0.06,
        "y": 0.599999,
        "w": 0.480001,
        "h": 0.300001,
        "mobile": {
          "x": 0.0599999,
          "y": 0.639999,
          "w": 0.880001,
          "h": 0.300001
        }
      },
      "copy": null,
      "speed": 0.3,
      "playing": true,
      "interactive": true,
      "scroll": null
    };
    const authored = FAMILY.presets.find((p) => p.id === config.preset);
    const preset = { ...authored, tokens: { ...authored.tokens, bg: config.background, text: config.textColor } };
    const scene = createScene(__q('.lr-canvas'), FAMILY, config, preset);
    const cleanup = () => scene.destroy();
    return cleanup;
  }, [light]);

  return (
    <div ref={__root} className="lr-host lr-export">
      <div className="lr-frame" style={{ '--lr-w': '1440px', '--lr-h': '900px', '--lr-bg': light ? '#e1dbd1' : '#09090b', '--lr-ink': '#f5f5fa' }}>
        <div className="lr-root">
          <canvas className="lr-canvas" aria-hidden="true"></canvas>
        </div>
      </div>
    </div>
  );
}

