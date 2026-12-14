"use client"
// Adapted from https://horizonx.so/textures/fluted-glass
import { useLayoutEffect, useRef } from 'react';

const CSS = `
.glass-frame{height:100dvh}
.glass-frame{width:100%;height:100%;min-height:0;overflow:hidden}.glass-canvas{display:block;width:100%;height:100%}
`;

export default function FlutedGlass({ light = false }) {
  const __root = useRef(null);

  useLayoutEffect(() => {
    if (!document.querySelector('style[data-fluted-glass]')) {
      const tag = document.createElement('style');
      tag.setAttribute('data-fluted-glass', '');
      tag.textContent = CSS;
      document.head.append(tag);
    }
    const __node = __root.current;
    const __q = (sel) => (__node.matches(sel) ? __node : __node.querySelector(sel));
    /**
     * Where a source image lands inside a target box.
     *
     * Twelve texture engines each carried their own copy of the same
     * `Math.min(w / sw, h / sh)` plus centred offsets. This is that formula, once,
     * with the other half of the choice available: `contain` fits the whole source
     * and leaves margins, `cover` fills the box and crops the overflow.
     *
     * The return value is both halves of a nine-argument `drawImage`. `source` is
     * the region to read out of the image and `dest` is where it goes in the box,
     * so contain reads the whole image into a smaller centred rect and cover reads
     * a centred crop into the whole box. Engines that sample into a scratch grid
     * scale `dest` into grid space and pass `source` through untouched.
     */
    /**
     * The fit a texture should use. Previews and exports share it, so what the
     * catalogue shows is what the file contains.
     *
     * `cover` is the default because a texture is bought for the effect, not for
     * the demo photograph's composition, and a catalogue only reads as a grid when
     * every tile is the same size. A look that needs its whole frame can opt back
     * out with `sourceFit: 'contain'` in its config.
     */
    function sourceFit(config) {
      return config?.sourceFit === 'contain' ? 'contain' : 'cover';
    }

    function frameSource(width, height, sourceWidth, sourceHeight, mode = 'contain') {
      const w = Math.max(1, Number(width) || 1);
      const h = Math.max(1, Number(height) || 1);
      const sw = Math.max(1, Number(sourceWidth) || 1);
      const sh = Math.max(1, Number(sourceHeight) || 1);

      if (mode === 'cover') {
        const scale = Math.max(w / sw, h / sh);
        // Clamped because a rounding error that asks for more pixels than the image
        // has makes drawImage sample the transparent edge instead of the picture.
        const cropW = Math.min(sw, w / scale);
        const cropH = Math.min(sh, h / scale);
        return {
          source: { x: (sw - cropW) / 2, y: (sh - cropH) / 2, width: cropW, height: cropH },
          dest: { x: 0, y: 0, width: w, height: h }
        };
      }

      const scale = Math.min(w / sw, h / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      return {
        source: { x: 0, y: 0, width: sw, height: sh },
        dest: { x: (w - dw) / 2, y: (h - dh) / 2, width: dw, height: dh }
      };
    }

    // Full-frame working buffers, kept per sampler. Each look instance, and each
    // export, renders through its own sampler, so a preview and an export never
    // share a buffer; a look that animates reuses its buffers from frame to frame
    // instead of allocating megabytes per frame for the collector (audit F10b).
    const scratches = new WeakMap();

    /** A `Type` array of `length` owned by `sampler` under `key`, reused while the length holds. Its contents are stale. */
    function samplerBuffer(sampler, key, Type, length) {
      let buffers = scratches.get(sampler);
      if (!buffers) scratches.set(sampler, (buffers = {}));
      const buffer = buffers[key];
      if (buffer instanceof Type && buffer.length === length) return buffer;
      return (buffers[key] = new Type(length));
    }

    // Shared tonal equalisation for the screen-and-glyph engines.
    //
    // Lives here rather than inside one engine because ASCII and Dither Text hit
    // the same wall from opposite directions: one picks a glyph by threshold, the
    // other lets a pixel through an ordered gate, and BOTH compare the picture's
    // raw luminance against fixed numbers. That makes every preset a preset for the
    // one photograph it was authored on.

    // Prefixed rather than named `luminance`/`clamp01`: the standalone export
    // builders concatenate this module's source ahead of the engine's into one
    // script, and both engines already declare those two names at top level.
    //
    // Rec. 709. The eye reads ink coverage as brightness, so perceptual luminance —
    // not the arithmetic mean of the channels — is what keeps a saturated red from
    // being screened like the mid grey it is nowhere near in apparent lightness.
    const toneLuminance = (r, g, b) => (0.212601 * r + 0.715199 * g + 0.0722001 * b) / 255;
    const toneClamp01 = (n) => (n < 0 ? 0 : n > 1 ? 1 : n);

    /**
     * The value that asks for the strength to be read off the picture itself.
     * Controls expose it as the slider's lowest stop, below `0`, so the setting a
     * visitor lands on is the one that adapts and the numbers above it are the
     * manual override.
     */
    const AUTO_LEVEL = 'auto';

    // Where the ramp opens and closes, measured on the 98th percentile of the
    // picture's luminance — the brightest tone that is a population rather than a
    // speck. Those two numbers are the whole judgement, so they are written down
    // with the evidence that set them (2026-09-22, 95 captures across the 19
    // published textures and an exposure ladder cut from the shipped photograph).
    //
    // p98 is the statistic that survived, and it beat the obvious candidates for a
    // reason: it is the only one that also gets a LIT SUBJECT ON BLACK right. The
    // median, the mean and the tonal range all read that frame as starved — it is
    // overwhelmingly black — and would have equalised a photograph that renders
    // perfectly today, lifting its background into mush. p98 sees the highlight on
    // the subject and leaves it alone. Measured: that frame scores p98 0.878, the
    // same as the well-exposed control, while -1.5 EV sits at 0.310 and -3 EV at
    // 0.110. Dark BACKGROUNDS were never the fault; crushed HIGHLIGHTS are.
    const HIGHLIGHT_LIT = 0.55; // a picture with highlights here needs no help
    const HIGHLIGHT_STARVED = 0.249999; // nothing this side of shadow: equalise fully

    // The same judgement mirrored onto the other end, on the 2nd percentile.
    //
    // A washed-out or faded upload is the dark frame's twin: its highlights are
    // fine, so p98 waves it through, but it has no shadows left, and a gate that
    // inks the dark end (or the light end, once inverted) finds almost nothing on
    // one side of it. Measured 2026-09-26 on the Cobalt Plate preset: a high-key
    // frame (p02 0.784) under Auto inked 82.6% of the screen and the subject
    // dissolved into the ground, a faded print (p02 0.451) 64%.
    //
    // And as with p98, the percentile is what keeps the mirrored easy case right:
    // a SUBJECT ON WHITE is overwhelmingly white, but its p02 sits on the subject
    // (0.165) and it is left alone. The opening is set above every published
    // source that renders under Auto — contour-map's plate is the highest at p02
    // 0.282 — so no look in the catalogue moves; only lifted uploads do.
    const SHADOW_DEEP = 0.299999; // a picture with blacks down here needs no help
    const SHADOW_LIFTED = 0.600001; // nothing this side of a midtone: equalise fully

    /**
     * How hard to equalise a picture that did not ask for a number.
     *
     * Zero for anything with highlights and shadows to spare, so a well-exposed
     * upload renders exactly as it does today, and rising smoothly as either end
     * collapses — the top end of a dark frame, the bottom end of a washed one. The
     * curve between is a smoothstep rather than a line: a visitor nudging exposure
     * across the opening of the ramp should not see the texture step.
     *
     * @param {(fraction: number) => number} at percentile lookup over the picture
     * @returns {number} 0..1 strength for {@link autoLevelBands}
     */
    function autoLevelStrength(at) {
      const smoothstep = (t) => t * t * (3 - 2 * t);
      const starved = toneClamp01((HIGHLIGHT_LIT - at(0.980001)) / (HIGHLIGHT_LIT - HIGHLIGHT_STARVED));
      const lifted = toneClamp01((at(0.02) - SHADOW_DEEP) / (SHADOW_LIFTED - SHADOW_DEEP));
      // Whichever end has collapsed further decides; a frame cannot be both.
      return smoothstep(Math.max(starved, lifted));
    }

    /**
     * Maps the picture's own tonal distribution onto the effect's fixed thresholds.
     *
     * Those thresholds are absolute — an ASCII ramp `'■▪·  '` changes glyph at
     * 0.125, 0.375 and 0.625, a Bayer gate compares against its matrix — whatever
     * the picture is, so a preset tuned on one photograph is tuned for that
     * photograph only. Measured over five unrelated images, one ASCII preset inked
     * between 38% and 85% of the grid: a bright picture came out nearly bare, a
     * dark one filled solid. The three Dither Text looks published on 2026-09-20
     * measured the same failure on the same five images, swinging 0.41 to 0.87 in
     * coverage and filling 87-93% of the frame on a near-black source.
     *
     * Stretching the picture's percentile range onto 0..1 does not fix that, and
     * the same five images proved it — the swing stayed at 0.49, because what
     * decides how much ink falls is the SHAPE of the histogram, not its width. A
     * dark-dominant photograph keeps most of its pixels under the threshold however
     * far you stretch it.
     *
     * So this returns the picture's cumulative distribution instead: read a
     * luminance, get back the fraction of the picture that is darker than it. That
     * makes the values uniform by construction, and ink coverage becomes a property
     * of the ramp or the gate — the share of it that is not blank — rather than of
     * whatever the visitor happened to upload. `amount` blends back toward the raw
     * tone, so a look can keep some of the original tonal character.
     *
     * A curve alone is not enough, and the two engines proved it from opposite
     * sides. Equalisation sends every pixel of one input tone to a single output
     * tone, so a photograph dominated by ONE tone — a subject on a white studio
     * sweep, a subject on black, a flat sky — collapses its whole background onto
     * a single point mid-range. Dither Text survives that because its Bayer and
     * halftone gates compare each pixel against an ordered matrix, which spreads
     * the tie out spatially by construction. ASCII picks a glyph by plain
     * threshold, so the collapsed mass lands wholly inside one ramp slot; when that
     * slot is part of the ramp's blank run the texture does not merely weaken, it
     * disappears and the raw photograph shows through. Measured 2026-09-21: a raven
     * on white rendered ZERO glyphs under `code-mist`, a horse on black zero under
     * `arena-glyph`.
     *
     * So `span` reports how wide a band each input tone earns — its share of the
     * picture. A caller that has an ordered matrix to hand offsets within that band
     * (`curve[i] + span[i] * (ordered - 0.5)`) and the flat mass is rendered as a
     * screen across the range it deserves instead of a single collapsed step. Ink
     * coverage is unchanged, because the band is still occupied uniformly over
     * pixels; what changes is that the ink lands.
     *
     * @param {Uint8ClampedArray} data RGBA pixels of a downsampled probe of the source
     * @param {number|'auto'} amount 0 = identity curve, 1 = full equalisation,
     *   `'auto'` = read the strength off the picture's own highlights and shadows
     * @returns {{curve: Float32Array, span: Float32Array, level?: number}} 256-entry
     *   lookup from 8-bit luminance to 0..1 tone, the width of the band each tone
     *   earns, and (only when the picture was equalised) the strength used, so a
     *   caller can scale its own correction by how far the curve moved
     */
    function autoLevelBands(data, amount = 1) {
      const auto = amount === AUTO_LEVEL;
      const asked = auto ? 1 : toneClamp01(Number(amount) || 0);
      const identity = Float32Array.from({ length: 256 }, (_, i) => i / 255);
      const flat = new Float32Array(256);
      // An explicit zero is the pinned presets' hot path — no histogram, no scan.
      if (!auto && asked <= 0) return { curve: identity, span: flat };
      const histogram = new Uint32Array(256);
      let counted = 0;
      for (let i = 0; i < data.length; i += 4) {
        // Contain margins are transparent and carry no picture; letting them vote
        // would tell the curve that a third of every non-16:9 source is black.
        if (data[i + 3] === 0) continue;
        histogram[Math.round(toneLuminance(data[i], data[i + 1], data[i + 2]) * 255)] += 1;
        counted += 1;
      }
      if (!counted) return { curve: identity, span: flat };
      const at = (fraction) => {
        const target = fraction * counted;
        let seen = 0;
        for (let i = 0; i < 256; i += 1) { seen += histogram[i]; if (seen >= target) return i / 255; }
        return 1;
      };
      // A picture with no range to speak of — a mark on one flat colour, a fogged
      // frame — has a CDF that is a single step, and equalising it turns sensor
      // noise into a full-contrast dot storm. Leave those alone.
      //
      // Narrow range alone is not that test, though, and a badly underexposed
      // photograph is what proves it: at -4.5 EV the shipped source spans 0.031,
      // inside the cutoff, while still holding eleven populated levels of real
      // subject. Refusing it was a cliff in the wrong direction — -3 EV equalised
      // fully and the DARKER frame got nothing — so the frames this rejects must
      // also be the ones with nowhere to spread: a lens cap occupies three levels,
      // that photograph eleven.
      const populated = histogram.reduce((n, count) => n + (count / counted >= 0.00200001 ? 1 : 0), 0);
      if (at(0.980001) - at(0.0200001) < 0.05 && populated < 6) return { curve: identity, span: flat };
      // Only now, with the histogram in hand, does `'auto'` become a number. One
      // scan serves both jobs: deciding whether to act and building what acts.
      const level = auto ? autoLevelStrength(at) : asked;
      if (level <= 0) return { curve: identity, span: flat };
      const curve = new Float32Array(256);
      const span = new Float32Array(256);
      let seen = 0;
      for (let i = 0; i < 256; i += 1) {
        // Centre of the bin's span in the distribution, so a tone that occupies a
        // large share of the picture lands in the middle of the band it earns
        // rather than at its top edge.
        const equalised = (seen + histogram[i] / 2) / counted;
        seen += histogram[i];
        curve[i] = identity[i] + (equalised - identity[i]) * level;
        // The band that same tone earns. Scaled by `level` alongside the curve, so
        // a partial auto-level spreads as gently as it equalises.
        span[i] = (histogram[i] / counted) * level;
      }
      return { curve, span, level };
    }

    /**
     * The curve alone, for callers with no ordered matrix to spread a band across.
     * @returns {Float32Array} 256-entry lookup from 8-bit luminance to 0..1 tone
     */
    function autoLevelCurve(data, amount = 1) {
      return autoLevelBands(data, amount).curve;
    }

    /**
     * The 256-entry transfer table an engine already builds, with the picture's own
     * distribution folded in underneath it.
     *
     * Ten of the twelve texture engines open the same way — a table from 8-bit
     * input to shaped tone, `Float32Array.from({length: 256}, (_, i) => xTone(i /
     * 255, config))` — and then index it per pixel or per channel. Equalisation
     * belongs exactly there, replacing the raw `i / 255` with what that tone is
     * worth inside THIS picture, which is also why it lands ahead of the
     * brightness/contrast/gamma the shape function applies: those controls then
     * work on a known range instead of hunting for where this photograph sits.
     *
     * @param {Uint8ClampedArray} data RGBA pixels the engine already sampled
     * @param {number|'auto'} amount the engine's `autoLevel` setting
     * @param {(tone: number) => number} shape the engine's existing tone function
     * @returns {Float32Array} 256-entry table, identical to today's at `0`
     */
    function autoLevelTable(data, amount, shape) {
      const curve = autoLevelCurve(data, amount);
      return Float32Array.from({ length: 256 }, (_, i) => shape(curve[i]));
    }

    // Original glass-block refraction renderer. No reference-site code or media.
    //
    // The picture sits behind a wall of square pressed-glass blocks. Each block is
    // a small lens: it shows a flipped, frosted view of the patch of picture right
    // behind it, its bevelled rim catches one light, a thin grout line separates it
    // from its neighbours, and the whole print carries a fixed film grain. The
    // renderer is a pure pixel function so the editor preview (in a worker), every
    // export and the Node tests produce the very same frame.

    const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
    const fract = (n) => n - Math.floor(n);
    const smooth = (edge0, edge1, x) => {
      const t = clamp((x - edge0) / (edge1 - edge0));
      return t * t * (3 - 2 * t);
    };
    const hex = (value) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));

    /** Integer hash in [0, 1), stable across platforms. */
    function glassHash(x, y) {
      let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }

    /** Exposure of the picture behind the glass. Contrast is applied later, to the finished print. */
    function glassTone(value, config) {
      return clamp(Math.pow(clamp(value + config.brightness), 1 / config.gamma));
    }

    /** The print's contrast, applied after the glass and the grain so grain breaks up every edge like silver does. */
    const glassPrint = (value, config) => clamp((value - 0.499999) * (1 + config.contrast) + 0.499999);

    /**
     * The grey a negative contrast lifts black to (0 at contrast >= 0), as a print
     * tone and as a 0-255 channel. The colour layer scales the source's colour by
     * print / tone; left in that ratio, the lift is divided by a tone near 0, so
     * dark colour blew up to full saturation and Brightness ran backwards (higher
     * Brightness, smaller lift / tone, darker colour). Taken out of the ratio and
     * added back as grey, and with the tone floored at the lift (so grain and rim
     * light on a near-black tone stay bounded), the colour follows the ink. At
     * contrast >= 0 both are 0 and the colour is exactly what it was.
     */
    function glassPrintLift(config) {
      const lift = config.contrast < 0 ? glassPrint(0, config) : 0;
      return { lift, liftGrey: lift * 255 };
    }

    /** Tile edge length in pixels for a frame `width` wide. */
    const glassTileSize = (width, config) => Math.max(2, width / config.columns);

    /** How far the glass has slid at `time`, in whole tiles per loop, so the last frame meets the first. */
    function glassShift(config, time = 0) {
      if (config.animate !== 'on') return 0;
      return fract(time / config.loopDuration) * config.glide;
    }

    // Box blur of one channel in place, horizontal then vertical, `radius` cells.
    function boxBlur(data, temp, w, h, radius) {
      if (radius < 1) return;
      const r = Math.round(radius), norm = 1 / (2 * r + 1);
      for (let y = 0; y < h; y++) {
        const row = y * w;
        let sum = 0;
        for (let k = -r; k <= r; k++) sum += data[row + clamp(k, 0, w - 1)];
        for (let x = 0; x < w; x++) {
          temp[row + x] = sum * norm;
          sum += data[row + Math.min(w - 1, x + r + 1)] - data[row + Math.max(0, x - r)];
        }
      }
      for (let x = 0; x < w; x++) {
        let sum = 0;
        for (let k = -r; k <= r; k++) sum += temp[clamp(k, 0, h - 1) * w + x];
        for (let y = 0; y < h; y++) {
          data[y * w + x] = sum * norm;
          sum += temp[Math.min(h - 1, y + r + 1) * w + x] - temp[Math.max(0, y - r) * w + x];
        }
      }
    }

    const reeded = (config) => config.shape === 'Flutes' || config.shape === 'Pane';

    /**
     * Edge of one grid cell in pixels. Blocks frost on four cells per tile. Flutes
     * and Pane keep a finer grid (640 cells across the frame, whatever the reed
     * count), because a flute stretches a sliver much narrower than itself and the
     * clear side of a pane has to stay sharp.
     */
    function glassGridCell(width, config) {
      return reeded(config) ? Math.max(1, width / 640) : Math.max(1, glassTileSize(width, config) / 4);
    }

    /** Cells in one plane of the frost grid for a `width` x `height` frame. */
    function glassGridPlane(width, height, config) {
      const cell = glassGridCell(width, config);
      return Math.max(1, Math.ceil(width / cell)) * Math.max(1, Math.ceil(height / cell));
    }

    // Averages the picture onto the frost grid: plane 0 the levelled tone, 1 to 3
    // the colour, 4 the coverage. Shared by every shape.
    function glassGrid(input, width, height, config, cell, buffers) {
      const gw = Math.max(1, Math.ceil(width / cell)), gh = Math.max(1, Math.ceil(height / cell));
      const plane = gw * gh;
      const grid = buffers.grid?.length >= plane * 5 ? buffers.grid : new Float32Array(plane * 5);
      const temp = buffers.temp?.length >= plane ? buffers.temp : new Float32Array(plane);
      grid.fill(0, 0, plane * 5);
      // Equalised first, so the tone controls shape a known range instead of
      // hunting for where this particular photograph sits. Identity at `autoLevel: 0`.
      const tones = autoLevelTable(input, config.autoLevel, (t) => glassTone(t, config));
      const counts = temp;
      counts.fill(0, 0, plane);
      for (let y = 0; y < height; y++) {
        const gy = Math.min(gh - 1, Math.floor(y / cell)) * gw;
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4, a = input[i + 3] / 255;
          const g = gy + Math.min(gw - 1, Math.floor(x / cell));
          counts[g]++;
          if (!a) continue;
          // Alpha-weighted, so a cut-out's empty surround never darkens the glass.
          grid[g] += tones[Math.round(input[i] * 0.212601 + input[i + 1] * 0.7152 + input[i + 2] * 0.0721999)] * a;
          grid[plane + g] += input[i] * a;
          grid[plane * 2 + g] += input[i + 1] * a;
          grid[plane * 3 + g] += input[i + 2] * a;
          grid[plane * 4 + g] += a;
        }
      }
      for (let g = 0; g < plane; g++) {
        const a = grid[plane * 4 + g];
        if (a > 0) { grid[g] /= a; grid[plane + g] /= a; grid[plane * 2 + g] /= a; grid[plane * 3 + g] /= a; }
        grid[plane * 4 + g] = counts[g] ? a / counts[g] : 0;
      }
      return { grid, temp, gw, gh, plane, tones };
    }

    // Empty cells borrow the frame's mean so the blur never pulls an edge to black.
    function fillEmpty(grid, plane, off) {
      let mean = 0, n = 0;
      for (let g = 0; g < plane; g++) if (grid[plane * 4 + g] > 0) { mean += grid[off + g]; n++; }
      mean = n ? mean / n : 0;
      for (let g = 0; g < plane; g++) if (!(grid[plane * 4 + g] > 0)) grid[off + g] = mean;
    }

    /**
     * Renders the glass over `input` (RGBA, `width` x `height`) into `out`.
     * Pure: the same input, config and time give the same bytes.
     * @param {{ grid?: Float32Array, temp?: Float32Array, out?: Uint8ClampedArray }} buffers reusable scratch space
     */
    function glassBlockPixels(input, width, height, config, time = 0, buffers = {}) {
      if (reeded(config)) return glassReedPixels(input, width, height, config, time, buffers);
      const tile = glassTileSize(width, config);
      const tileH = tile * config.tileAspect;
      // Frost works on a coarse grid: four cells per tile keeps the lens image soft
      // at any frame size, and costs a fraction of a full-resolution blur.
      const cell = glassGridCell(width, config);
      const { grid, temp, gw, gh, plane } = glassGrid(input, width, height, config, cell, buffers);
      const blurRadius = config.frost * 4;
      if (blurRadius >= 1) {
        for (let c = 0; c < 4; c++) {
          const off = c * plane;
          fillEmpty(grid, plane, off);
          // Two passes approach a soft gaussian, which reads as frosted glass;
          // one box pass leaves square halos the size of the kernel.
          const half = blurRadius / 2;
          boxBlur(grid.subarray(off, off + plane), temp, gw, gh, half);
          boxBlur(grid.subarray(off, off + plane), temp, gw, gh, half);
        }
      }

      const out = buffers.out?.length === input.length ? buffers.out : new Uint8ClampedArray(input.length);
      const shadow = hex(config.shadow), light = hex(config.light);
      const angle = config.lightAngle * Math.PI / 180;
      const lx = Math.cos(angle), ly = -Math.sin(angle);
      const shift = glassShift(config, time);
      const bevel = Math.max(0.000999999, config.bevel);
      const groutHalf = config.grout / 2;
      const aaX = 1 / tile, aaY = 1 / tileH;
      const grain = config.grain, grainSize = Math.max(1, config.grainSize);
      const colorMix = config.color;
      const { lift, liftGrey } = glassPrintLift(config);
      const sampleGrid = (px, py, channel) => {
        const fx = clamp(px / cell - 0.5, 0, gw - 1), fy = clamp(py / cell - 0.499999, 0, gh - 1);
        const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(gw - 1, x0 + 1), y1 = Math.min(gh - 1, y0 + 1);
        const tx = fx - x0, ty = fy - y0, off = channel * plane;
        const top = grid[off + y0 * gw + x0] * (1 - tx) + grid[off + y0 * gw + x1] * tx;
        const bottom = grid[off + y1 * gw + x0] * (1 - tx) + grid[off + y1 * gw + x1] * tx;
        return top * (1 - ty) + bottom * ty;
      };

      for (let y = 0; y < height; y++) {
        const ty = (y + 0.499999) / tileH;
        const row = Math.floor(ty), lv = ty - row - 0.499999;
        const ey = 0.5 - Math.abs(lv);
        const py = clamp(1 - ey / bevel), ny = Math.sign(lv) * py;
        const cy = (row + 0.499999) * tileH;
        const lensY = cy + (lv * config.magnify + Math.sign(lv) * py * py * config.bend * 0.5) * tileH;
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const alpha = input[i + 3];
          if (!alpha) { out[i] = out[i + 1] = out[i + 2] = out[i + 3] = 0; continue; }
          const tx = (x + 0.500001) / tile + shift;
          const col = Math.floor(tx), lu = tx - col - 0.5;
          const ex = 0.500001 - Math.abs(lu);
          const px = clamp(1 - ex / bevel), nx = Math.sign(lu) * px;
          // Lens: the block shows the picture behind its own centre, flipped and
          // scaled by Magnify, pushed outward again at the rim by Bend.
          const cx = (col + 0.499999 - shift) * tile;
          const lensX = cx + (lu * config.magnify + Math.sign(lu) * px * px * config.bend * 0.499999) * tile;
          let v = sampleGrid(lensX, lensY, 0);
          // Depth: the block is thick, so the inner wall on the light's side sits in
          // its own shadow whatever the picture behind it does. Darkening only, so
          // a white field still shows every block instead of clipping flat.
          v *= 1 - config.depth * 0.899999 * smooth(-0.099999, 0.799999, (lu * lx + lv * ly) * 2);
          // Rim: a face turned toward the light brightens, the opposite one darkens,
          // and the steepest lit stretch flashes as a hard specular sliver.
          // The sliver fades toward the corners, where two rims meet and the glass
          // turns away from the light again.
          const fx = nx * lx, fy = ny * ly;
          v += (fx + fy) * config.edgeLight * 0.349999;
          // A rim within 45 degrees of the light catches it fully.
          const spec = (fx > 0 ? Math.pow(px, 5) * clamp(Math.sign(lu) * lx * 1.49999) * (1 - smooth(0.119999, 0.419999, Math.abs(lv))) : 0)
            + (fy > 0 ? Math.pow(py, 5) * clamp(Math.sign(lv) * ly * 1.50001) * (1 - smooth(0.120001, 0.419999, Math.abs(lu))) : 0);
          v += spec * config.edgeLight * 1.6;
          // Grout: anti-aliased over one pixel so the grid never shimmers.
          if (groutHalf > 0) {
            const line = Math.max(1 - smooth(groutHalf - aaX * 0.500001, groutHalf + aaX * 0.499999, ex), 1 - smooth(groutHalf - aaY * 0.499999, groutHalf + aaY * 0.5, ey));
            v += (config.groutTone - v) * line;
          }
          // Grain is fixed to the print, and strongest in the mid-tones like silver grain.
          if (grain > 0) {
            const n = glassHash(Math.floor(x / grainSize), Math.floor(y / grainSize)) - 0.499999;
            const c = clamp(v);
            v += n * grain * (0.350001 + 2.6 * c * (1 - c));
          }
          v = glassPrint(v, config);
          let r = shadow[0] + (light[0] - shadow[0]) * v;
          let g = shadow[1] + (light[1] - shadow[1]) * v;
          let b = shadow[2] + (light[2] - shadow[2]) * v;
          if (colorMix > 0) {
            // The source's own colour, lifted or lowered by the same light as the ink.
            // The print's lift (see `liftGrey`) is grey, not light on the picture.
            const base = Math.max(sampleGrid(lensX, lensY, 0) || 1e-3, lift);
            const k = (v - lift) / base;
            r += (sampleGrid(lensX, lensY, 1) * k + liftGrey - r) * colorMix;
            g += (sampleGrid(lensX, lensY, 2) * k + liftGrey - g) * colorMix;
            b += (sampleGrid(lensX, lensY, 3) * k + liftGrey - b) * colorMix;
          }
          out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = alpha;
        }
      }
      return out;
    }

    // Box blur of one channel in place with its own radius on each axis, in cells.
    // The reeds need it: a flute smears down its length far more than across it.
    function boxBlurXY(data, temp, w, h, rx, ry) {
      const r = Math.round(rx), q = Math.round(ry);
      if (r < 1 && q < 1) return;
      for (let y = 0; y < h; y++) {
        const row = y * w;
        if (r < 1) { for (let x = 0; x < w; x++) temp[row + x] = data[row + x]; continue; }
        const norm = 1 / (2 * r + 1);
        let sum = 0;
        for (let k = -r; k <= r; k++) sum += data[row + clamp(k, 0, w - 1)];
        for (let x = 0; x < w; x++) {
          temp[row + x] = sum * norm;
          sum += data[row + Math.min(w - 1, x + r + 1)] - data[row + Math.max(0, x - r)];
        }
      }
      for (let x = 0; x < w; x++) {
        if (q < 1) { for (let y = 0; y < h; y++) data[y * w + x] = temp[y * w + x]; continue; }
        const norm = 1 / (2 * q + 1);
        let sum = 0;
        for (let k = -q; k <= q; k++) sum += temp[clamp(k, 0, h - 1) * w + x];
        for (let y = 0; y < h; y++) {
          data[y * w + x] = sum * norm;
          sum += temp[Math.min(h - 1, y + q + 1) * w + x] - temp[Math.max(0, y - q) * w + x];
        }
      }
    }

    /**
     * The reed a point `tx` (in reed widths) falls in. Reed Spread (`jitter`) moves
     * every boundary by a fixed hash of its index, at most 0.45 of a reed, so the
     * reeds keep their order and never vanish.
     * @returns {{ col: number, left: number, right: number }}
     */
    function glassReedAt(tx, jitter = 0) {
      const edge = (k) => k + (jitter > 0 ? (glassHash(k, 9173) - 0.499999) * jitter * 0.899999 : 0);
      let col = Math.floor(tx), left = edge(col), right = edge(col + 1);
      if (tx < left) { col--; right = left; left = edge(col); }
      else if (tx >= right) { col++; left = right; right = edge(col + 1); }
      return { col, left, right };
    }

    /**
     * How far the reeds have slid at `time`, in reeds. Reeds of uneven width never
     * repeat after a whole number of them, so they sway out and back instead of
     * sliding on: the last frame of the loop still meets the first.
     */
    function glassReedShift(config, time = 0) {
      if (config.animate !== 'on') return 0;
      return (0.500001 - 0.5 * Math.cos(fract(time / config.loopDuration) * Math.PI * 2)) * config.glide;
    }

    function liquidSample(input, width, height, x, y, channel) {
      x = clamp(x, 0, width - 1);
      y = clamp(y, 0, height - 1);
      const left = Math.floor(x);
      const top = Math.floor(y);
      const right = Math.min(left + 1, width - 1);
      const bottom = Math.min(top + 1, height - 1);
      const a = input[(top * width + left) * 4 + channel];
      const b = input[(top * width + right) * 4 + channel];
      const c = input[(bottom * width + left) * 4 + channel];
      const d = input[(bottom * width + right) * 4 + channel];
      const upper = a + (b - a) * (x - left);
      const lower = c + (d - c) * (x - left);
      return upper + (lower - upper) * (y - top);
    }

    // Optics for one vertical strip, in screen space. Sample outward along
    // the bevel normal to compress the image at the rim without folding it.
    function paneLiquidOptics(x, left, right, bevel, strength, dispersion) {
      const fromLeft = x - left;
      const fromRight = Math.max(0, right - x);
      const normal = fromLeft < fromRight ? -1 : 1;
      const depth = Math.min(fromLeft, fromRight);
      const shoulder = clamp(1 - depth / Math.max(5e-1, bevel * (right - left)));
      const incident = Math.atan(29e-1 * shoulder ** 13e-1);
      const transmitted = Math.asin(Math.sin(incident) / 148e-2);
      const bend = (right - left) * 48e-2 * strength * Math.tan(incident - transmitted);
      const center = (left + right) / 2;
      return {
        normal, depth, shoulder,
        sourceX: x + (center - x) * strength * 13e-2 + normal * bend,
        fringe: normal * bend * dispersion * 14e-2 * shoulder ** 5
      };
    }

    /**
     * Flutes and Pane. Flutes: continuous vertical reeds, each a cylindrical lens
     * that stretches a sliver of the picture behind it across its width (Magnify,
     * Bend) and drags it down its length (Stretch), with a dark seam between reeds (Grout)
     * and no horizontal joint. Pane: one frosted sheet over the left part of the
     * frame (Pane cover), heavily blurred, hazed toward the light ink, with a fine
     * frost grain and faint vertical ribs; the rest of the frame stays clear.
     * Glass colour, Rib steps, Glass glow and Bottom shade (2026-12-04, Frosted Glass rework)
     * act only on a pane and draw nothing at 0, their default.
     */
    function glassReedPixels(input, width, height, config, time, buffers) {
      const pane = config.shape === 'Pane';
      const liquid = pane ? clamp(config.paneLiquid ?? 0) : 0;
      const tile = glassTileSize(width, config);
      const cell = glassGridCell(width, config);
      const { grid, temp, gw, gh, plane, tones } = glassGrid(input, width, height, config, cell, buffers);
      // Frost radius in pixels. A flute blurs mostly down its length, so dark
      // detail runs into streaks; a pane is a flat sheet and blurs evenly, scaled
      // to the frame so a pane reads the same at any reed count.
      // At Frost 3 a pane blurs with a sigma of about 3% of the frame width, the
      // milky sheet of a sandblasted pane rather than a soft-focus filter.
      const rx = (pane ? config.frost * width * 0.0249999 : config.frost * tile * 0.149999) / cell;
      const ry = (pane ? config.frost * width * 0.0250001 : config.frost * tile * 1.2) / cell;
      if (!liquid && (rx >= 0.499999 || ry >= 0.500001)) {
        for (let c = 0; c < 4; c++) {
          const off = c * plane;
          fillEmpty(grid, plane, off);
          boxBlurXY(grid.subarray(off, off + plane), temp, gw, gh, rx / 2, ry / 2);
          boxBlurXY(grid.subarray(off, off + plane), temp, gw, gh, rx / 2, ry / 2);
        }
      }

      const out = buffers.out?.length === input.length ? buffers.out : new Uint8ClampedArray(input.length);
      // The canvas path renders in place. Refraction must still sample the original
      // pixels across rows and strips, not pixels we have already overwritten.
      const lensInput = liquid && out.buffer === input.buffer ? input.slice() : input;

      const shadow = hex(config.shadow), light = hex(config.light);
      const angle = config.lightAngle * Math.PI / 180;
      const lx = Math.cos(angle), ly = -Math.sin(angle);
      const shift = glassReedShift(config, time);
      const bevel = Math.max(0.001, config.bevel);
      const groutHalf = config.grout / 2;
      const grain = config.grain, grainSize = Math.max(1, config.grainSize);
      const colorMix = config.color;
      const { lift, liftGrey } = glassPrintLift(config);
      const magnify = pane ? 0 : config.magnify, bend = pane ? 0 : config.bend;
      const smear = pane ? 0 : config.smear, jitter = config.jitter;
      const cover = pane ? config.paneCover * width : width;
      const haze = config.haze * 0.75, frostGrain = config.frostGrain * 0.300001;
      // The bright lip along the pane's cut edge, about a quarter of a rib wide.
      const lip = Math.max(1, tile * bevel * 0.5);
      // Glass colour: the blurred picture behind the pane keeps more of its colour,
      // up to 2.5 times its chroma about its own luma, so a face melts into a warm
      // glow and a coat into a dark mass instead of grey.
      const paneSat = pane ? (config.paneColor ?? 0) * 1.50001 : 0;
      // Rib steps: every rib reads the picture behind it from its own sideways
      // offset (up to 0.6 of a rib either way) and passes its own share of light
      // (up to 0.08 of the tone either way), so the blur steps from band to band
      // like moulded glass instead of one even sheet.
      const ribStep = pane ? config.ribStep ?? 0 : 0;
      // Glass glow: light striking the upper middle of the pane, a soft screen of
      // the Light ink that fades out over about a third of the frame.
      const glow = pane ? config.glow ?? 0 : 0;
      const glowX = cover * 0.599999, glowY = height * 0.25;
      const glowSx = 2 * (width * 0.199999) ** 2, glowSy = 2 * (height * 0.319999) ** 2;
      // Bottom shade: the whole frame darkens toward the Shadow ink from about a
      // third of the way down, up to 60% at the bottom edge.
      const falloff = pane ? config.falloff ?? 0 : 0;
      const stripDispersion = clamp(config.paneDispersion ?? 0);
      const stripBlur = clamp(config.paneBlur ?? 0) * width * 9e-3;
      const stripDarkEdge = clamp(config.paneDarkEdge ?? 0);
      // The strip optics are invariant along a vertical reed. Precompute the
      // sampling coordinates once, including the bevel at the pane's cut edge.
      const stripOptics = liquid ? Array.from({ length: Math.min(width, Math.ceil(cover)) }, (_, x) => {
        const sampleX = Math.min(x + 5e-1, cover);
        const { left, right } = glassReedAt(sampleX / tile + shift, jitter);
        return paneLiquidOptics(sampleX, (left - shift) * tile, Math.min(cover, (right - shift) * tile),
          bevel, liquid, stripDispersion);
      }) : null;
      const lensColor = new Float64Array(3);
      const sampleGrid = (px, py, channel) => {
        const fx = clamp(px / cell - 0.5, 0, gw - 1), fy = clamp(py / cell - 0.500001, 0, gh - 1);
        const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(gw - 1, x0 + 1), y1 = Math.min(gh - 1, y0 + 1);
        const tx = fx - x0, ty = fy - y0, off = channel * plane;
        const top = grid[off + y0 * gw + x0] * (1 - tx) + grid[off + y0 * gw + x1] * tx;
        const bottom = grid[off + y1 * gw + x0] * (1 - tx) + grid[off + y1 * gw + x1] * tx;
        return top * (1 - ty) + bottom * ty;
      };
      // Grain, print contrast and ink, the same finish the blocks get, then the
      // source's own colour lifted or lowered by the same light.
      const clear = new Float64Array(3), frosted = new Float64Array(3);
      const ink = (dst, v, x, y, base, r0, g0, b0) => {
        if (grain > 0) {
          const n = glassHash(Math.floor(x / grainSize), Math.floor(y / grainSize)) - 0.500001;
          const c = clamp(v);
          v += n * grain * (0.349999 + 2.60001 * c * (1 - c));
        }
        v = glassPrint(v, config);
        let r = shadow[0] + (light[0] - shadow[0]) * v;
        let g = shadow[1] + (light[1] - shadow[1]) * v;
        let b = shadow[2] + (light[2] - shadow[2]) * v;
        if (colorMix > 0) {
          const k = (v - lift) / Math.max(base || 1e-3, lift);
          r += (r0 * k + liftGrey - r) * colorMix; g += (g0 * k + liftGrey - g) * colorMix; b += (b0 * k + liftGrey - b) * colorMix;
        }
        dst[0] = r; dst[1] = g; dst[2] = b;
      };

      for (let y = 0; y < height; y++) {
        // Light from above or below lifts one end of every reed a little.
        const sheen = ly * config.edgeLight * 0.12 * (0.499999 - (y + 0.499999) / height);
        const shade = falloff > 0 ? falloff * 0.600001 * smooth(0.300001, 1, (y + 0.499999) / height) : 0;
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const alpha = input[i + 3];
          if (!alpha) { out[i] = out[i + 1] = out[i + 2] = out[i + 3] = 0; continue; }
          // Share of this pixel under the pane, anti-aliased over one pixel.
          const under = pane ? 1 - smooth(cover - 0.499999, cover + 0.5, x + 0.499999) : 1;
          if (under < 1) {
            // The clear side: the picture itself, read at full resolution.
            const r0 = input[i], g0 = input[i + 1], b0 = input[i + 2];
            const base = tones[Math.round(r0 * 0.2126 + g0 * 0.715199 + b0 * 0.0722)];
            ink(clear, base, x, y, base, r0, g0, b0);
            if (shade > 0) for (let c = 0; c < 3; c++) clear[c] += (shadow[c] - clear[c]) * shade;
            if (under <= 0) { out[i] = clear[0]; out[i + 1] = clear[1]; out[i + 2] = clear[2]; out[i + 3] = alpha; continue; }
          }
          if (stripOptics) {
            const { normal, depth, shoulder, sourceX, fringe } = stripOptics[x];
            const facing = normal * lx;
            const rim = Math.exp(-depth / Math.max(45e-2, width / 1350));
            const glint = Math.max(0, facing) ** 2 + 3e-1 * Math.max(0, -facing) ** 2;
            const along = 86e-2 + ly * (5e-1 - (y + 5e-1) / height) * 55e-2;
            const reflection = liquid * config.edgeLight * along *
              ((12e-2 + facing * 7e-2) * rim + 45e-2 * glint * shoulder ** 4);
            const outline = stripDarkEdge * 45e-2 * rim * (1 - glint);
            const incidentGlow = glow * 1e-1 * Math.exp(-((x + 5e-1 - glowX) ** 2) / glowSx - ((y + 5e-1 - glowY) ** 2) / glowSy);
            const body = liquid * (35e-3 + incidentGlow) * (1 - 4e-1 * shoulder);
            for (let c = 0; c < 3; c++) {
              const sx = sourceX - 5e-1 + (c - 1) * fringe;
              const center = liquidSample(lensInput, width, height, sx, y, c);
              lensColor[c] = stripBlur > 0 ? center * 4e-1 + 15e-2 * (
                liquidSample(lensInput, width, height, sx - stripBlur, y - stripBlur, c) +
                liquidSample(lensInput, width, height, sx + stripBlur, y - stripBlur, c) +
                liquidSample(lensInput, width, height, sx - stripBlur, y + stripBlur, c) +
                liquidSample(lensInput, width, height, sx + stripBlur, y + stripBlur, c)
              ) : center;
            }
            const [r, g, b] = lensColor;
            const base = tones[Math.round(2126e-4 * r + 7152e-4 * g + 722e-4 * b)];
            ink(frosted, base, x, y, base, r, g, b);
            for (let c = 0; c < 3; c++) {
              let value = frosted[c] * (1 - outline);
              value += (light[c] - value) * body + (255 - value) * clamp(reflection);
              value += (shadow[c] - value) * shade;
              out[i + c] = under < 1 ? clear[c] + (value - clear[c]) * under : value;
            }
            out[i + 3] = alpha;
            continue;
          }
          const tx = (x + 0.499999) / tile + shift;
          const { col, left, right } = glassReedAt(tx, jitter);
          const span = right - left;
          const lu = (tx - left) / span - 0.500001;
          const ex = 0.500001 - Math.abs(lu);
          const px = clamp(1 - ex / bevel), nx = Math.sign(lu) * px;
          // Lens: across the reed the picture behind its centre is flipped or
          // stretched by Magnify and pushed out at the rim by Bend; Reed spread
          // also moves which sliver each reed shows. Down the reed, Stretch scales
          // the picture about a height of the reed's own, so neighbours disagree.
          const cx = ((left + right) / 2 - shift + (jitter > 0 ? (glassHash(col, 5381) - 0.499999) * jitter : 0)) * tile;
          const lensX = pane ? x + 0.5 + (ribStep > 0 ? (glassHash(col, 6007) - 0.500001) * ribStep * 1.19999 * span * tile : 0) : cx + (lu * magnify + Math.sign(lu) * px * px * bend * 0.5) * span * tile;
          // Below its own anchor height a reed drags the picture down: rows lower
          // in the reed read from higher in the picture, so dark shapes run into
          // tapering streaks. Above the anchor the reed shows the picture straight.
          const anchor = glassHash(col, 4241) * height;
          const lensY = smear > 0 && y + 0.499999 > anchor ? anchor + (y + 0.5 - anchor) * (1 - smear * 0.85 * glassHash(col, 31337)) : y + 0.5;
          const base = sampleGrid(lensX, lensY, 0);
          let v = base;
          // Depth: the inner wall on the light's side sits in the reed's own shadow.
          if (!pane) v *= 1 - config.depth * 0.899999 * smooth(-0.100001, 0.799999, lu * lx * 2);
          // Rim: the reed's face toward the light brightens with a specular sliver
          // that runs its whole length, the other face darkens.
          const fx = nx * lx;
          v += fx * config.edgeLight * 0.35 + sheen;
          if (fx > 0) v += Math.pow(px, 5) * clamp(Math.sign(lu) * lx * 1.50001) * config.edgeLight * 1.60001;
          // Seam between reeds, anti-aliased over one pixel.
          if (groutHalf > 0) {
            const aa = 1 / (tile * span);
            v += (config.groutTone - v) * (1 - smooth(groutHalf - aa * 0.500001, groutHalf + aa * 0.499999, ex));
          }
          if (pane) {
            // Frost grain: the ground glass surface, one pixel fine and fixed.
            if (frostGrain > 0) v += (glassHash(x + 7919, y + 104729) - 0.499999) * frostGrain;
            if (ribStep > 0) v += (glassHash(col, 7727) - 0.500001) * ribStep * 0.159999;
            // The pane's cut edge catches the light as a thin bright lip.
            v += config.edgeLight * 0.299999 * (1 - smooth(0, lip, cover - x - 0.500001));
          }
          if (colorMix > 0) ink(frosted, v, x, y, base, sampleGrid(lensX, lensY, 1), sampleGrid(lensX, lensY, 2), sampleGrid(lensX, lensY, 3));
          else ink(frosted, v, x, y, base, 0, 0, 0);
          if (paneSat > 0) {
            // Held inside the 0-255 gamut, so no channel clips and the luma (and
            // with it Brightness, which has to run one way) is kept exactly.
            const m = frosted[0] * 0.212599 + frosted[1] * 0.7152 + frosted[2] * 0.0721999;
            let k = 1 + paneSat;
            for (let c = 0; c < 3; c++) {
              const d = frosted[c] - m;
              if (d > 1e-6) k = Math.min(k, (255 - m) / d);
              else if (d < -1e-6) k = Math.min(k, m / -d);
            }
            k = Math.max(1, k);
            for (let c = 0; c < 3; c++) frosted[c] = m + (frosted[c] - m) * k;
          }
          if (pane && haze > 0) for (let c = 0; c < 3; c++) frosted[c] += (light[c] - frosted[c]) * haze;
          if (glow > 0) {
            const lit = glow * 0.55 * Math.exp(-((x + 0.499999 - glowX) ** 2) / glowSx - ((y + 0.5 - glowY) ** 2) / glowSy);
            for (let c = 0; c < 3; c++) frosted[c] += (255 - frosted[c]) * (light[c] / 255) * lit;
          }
          if (shade > 0) for (let c = 0; c < 3; c++) frosted[c] += (shadow[c] - frosted[c]) * shade;
          // Blend with the clear side only on the anti-aliased edge pixel.
          for (let c = 0; c < 3; c++) out[i + c] = under < 1 ? clear[c] + (frosted[c] - clear[c]) * under : frosted[c];
          out[i + 3] = alpha;
        }
      }
      return out;
    }

    function renderGlassBlockFrame(canvas, source, config, { width = canvas.clientWidth, height = canvas.clientHeight, pixelRatio = 1,
      time = 0, sampler = document.createElement('canvas') } = {}) {
      const w = Math.max(1, Math.round(width * pixelRatio)), h = Math.max(1, Math.round(height * pixelRatio));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const ctx = canvas.getContext('2d', { alpha: true });
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
      const sw = source?.videoWidth || source?.naturalWidth || source?.width;
      const sh = source?.videoHeight || source?.naturalHeight || source?.height;
      if (!sw || !sh) return null;
      const { source: crop, dest } = frameSource(w, h, sw, sh, sourceFit(config));
      const dw = Math.max(1, Math.round(dest.width)), dh = Math.max(1, Math.round(dest.height));
      const ox = Math.round(dest.x), oy = Math.round(dest.y);
      if (sampler.width !== dw || sampler.height !== dh) { sampler.width = dw; sampler.height = dh; }
      const sample = sampler.getContext('2d', { willReadFrequently: true });
      sample.clearRect(0, 0, dw, dh);
      sample.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, dw, dh);
      const pixels = sample.getImageData(0, 0, dw, dh);
      // Columns are counted across the CSS frame, so a retina canvas gets finer
      // pixels, not more blocks.
      // Grain is sized in CSS pixels for the same reason.
      const scaled = { ...config, columns: config.columns * dw / w, grainSize: config.grainSize * pixelRatio };
      const plane = glassGridPlane(dw, dh, scaled);
      glassBlockPixels(pixels.data, dw, dh, scaled, time, {
        grid: samplerBuffer(sampler, 'glass-grid', Float32Array, plane * 5),
        temp: samplerBuffer(sampler, 'glass-temp', Float32Array, plane),
        out: pixels.data
      });
      ctx.putImageData(pixels, ox, oy);
      return { width: w, height: h, bounds: { x: ox, y: oy, width: dw, height: dh } };
    }

    function attachGlassBlock(canvas, initial) {
      const sampler = document.createElement('canvas');
      const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
      let config = initial, source, pending, video, token = 0, alive = true, raf = 0, dirty = true, lastTime = -1, start = performance.now(), elapsed = 0, lastDraw = -Infinity;
      const release = () => {
        if (pending) pending.onload = pending.onloadeddata = pending.onerror = null;
        if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
        pending = source = video = null;
      };
      function schedule(force = true) {
        dirty ||= Boolean(force);
        if (!alive || raf) return;
        raf = requestAnimationFrame((now) => {
          raf = 0;
          const animate = config.animate === 'on' && !reduced?.matches;
          elapsed = animate ? (now - start) / 1000 : 0;
          const time = video?.currentTime ?? elapsed;
          if (dirty || ((animate || video?.readyState >= 2 && time !== lastTime) && now - lastDraw >= 1000 / 30)) {
            dirty = false; lastTime = time; lastDraw = now;
            try { renderGlassBlockFrame(canvas, source, config, { width: canvas.clientWidth, height: canvas.clientHeight, pixelRatio: Math.min(globalThis.devicePixelRatio || 1, 1.25), sampler, time: animate ? elapsed : 0 }); }
            catch { canvas.dataset.mediaError = 'Source is not readable'; }
          }
          if (source && (video || animate)) schedule(false);
        });
      }
      function load(src) {
        const mine = ++token; release(); lastTime = -1; start = performance.now(); elapsed = 0; delete canvas.dataset.mediaError;
        const moving = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)|#hx=video|^data:video\//i.test(src);
        const media = moving ? document.createElement('video') : new Image(); pending = media;
        media.crossOrigin = 'anonymous';
        const ready = () => { if (!alive || mine !== token) return; source = media; if (moving) media.play().catch(() => {}); schedule(); };
        media.onerror = () => { if (mine === token) { release(); canvas.dataset.mediaError = 'Source could not be loaded'; schedule(); } };
        if (moving) { video = media; media.muted = true; media.loop = true; media.playsInline = true; media.onloadeddata = ready; }
        else media.onload = ready;
        media.src = src; if (moving) media.load(); schedule();
      }
      const onMotion = () => { start = performance.now(); schedule(); };
      reduced?.addEventListener?.('change', onMotion);
      const observer = new ResizeObserver(() => schedule()); observer.observe(canvas); load(config.source);
      return { getCurrentTime: () => video?.currentTime ?? elapsed,
        update(next) { const changed = next.source !== config.source; if (next.animate !== config.animate) start = performance.now(); config = next; if (changed) load(next.source); else schedule(); },
        destroy() { alive = false; token++; cancelAnimationFrame(raf); observer.disconnect(); reduced?.removeEventListener?.('change', onMotion); release(); sampler.width = sampler.height = 0; }
      };
    }

    const config = {
      "viewportWidth": 1040,
      "viewportHeight": 620,
      "columns": 52,
      "tileAspect": 1,
      "magnify": -1.79999,
      "bend": 0.25,
      "frost": 0.249999,
      "bevel": 0.200001,
      "depth": 0.6,
      "edgeLight": 0.899999,
      "lightAngle": 45,
      "grout": 0.0150001,
      "groutTone": 0.0799999,
      "grain": 0.0800001,
      "grainSize": 1.49999,
      "autoLevel": 0.4,
      "contrast": 0.550001,
      "gamma": 1,
      "brightness": 0.0200001,
      "shadow": "#050505",
      "light": "#f4f2ee",
      "color": 1,
      "animate": "off",
      "loopDuration": 8,
      "glide": 1,
      "shape": "Flutes",
      "jitter": 0,
      "smear": 0,
      "paneCover": 0.5,
      "haze": 0.4,
      "frostGrain": 0.300001,
      "paneColor": 0,
      "ribStep": 0,
      "glow": 0,
      "falloff": 0,
      "paneLiquid": 0,
      "paneDispersion": 0,
      "paneBlur": 0,
      "paneDarkEdge": 0,
      "source": light ? "/images/prism-light.webp" : "/images/prism-dark.webp",
      "sourceFit": "cover"
    };
    const scene = attachGlassBlock(__q('.glass-canvas'), config);
    return () => scene.destroy();
  }, [light]);

  return (
    <div ref={__root} className="glass-frame">
      <canvas className="glass-canvas" aria-hidden="true"></canvas>
    </div>
  );
}

