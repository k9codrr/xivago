/**
 * <liquid-glass>: WebGL liquid glass with real Snell refraction, no CSS blur.
 *
 *   <liquid-glass backdrop="page" dim="0.28" sheen="0.82">
 *     <div glass style="--glass-dome:.22; border-radius:36px">…</div>
 *   </liquid-glass>
 *
 * Every [glass] descendant (up to 8) is a slab of glass. Per pixel the shader
 * builds a rounded-rect height field (flat clear centre, curved rim), takes its
 * normal, bends the view ray with Snell's law (GLSL refract, one IOR per colour
 * channel for dispersion) and samples the backdrop where the ray lands. Then it
 * adds a specular sheen, a Fresnel rim and a contact shadow.
 *
 * backdrop:
 * - "page": a still copy of the viewport (for modal sheets: the page behind
 *   is locked while they're open). The copy is taken once the sheet has settled
 *   and the main thread is idle, so it never stalls the opening animation.
 * - "page-scroll": live glass for floating bars. The page shows straight through
 *   (always current, nothing copied) and the shader draws the rim light, sheen,
 *   edge line and contact shadow on top. Copying a scrolling page on the main
 *   thread made scrolling and drawers stutter and left stale content stuck
 *   inside the glass, so this mode never copies.
 * - any other value: an image URL drawn as the stage, cover-fit to the element.
 *
 * Page copies come from html2canvas-pro. Until one is ready the glass shows the
 * page straight through, so it never flashes frost or grey.
 *
 * Tokens, read from each [glass] element's computed style:
 *   --glass-dome   rim share of the half-size (0.22: flat centre, curved rim)
 *   --glass-depth  slab thickness relative to the rim width
 *   --glass-ior    index of refraction
 *   --glass-chroma IOR spread between red and blue
 *   --glass-pull   gooey merge radius between slabs (0: razor sharp)
 *   --glass-shadow contact shadow strength
 *   --glass-tint   rgba laid over the refraction (keep alpha 0 for clarity)
 *   --glass-frost  ignored: use the element's frost attribute instead
 *
 * A [glass] element with no size (transform: scale(0), display: none) is not
 * drawn, so hidden glass leaves no ghost outline.
 *
 * frost: blur radius in CSS px for what is seen through the glass (default 0,
 * perfectly clear). It is full across the flat middle and lighter on the rim, so
 * the refraction there still reads as liquid. Content on top stays sharp.
 *
 * Mark nodes to leave out of page copies with data-glass-skip.
 */

import type { CSSProperties } from "react";

const MAX_SHAPES = 8;

/** Waits until the main thread is free (or `timeout` ms pass). */
function whenIdle(timeout: number): Promise<void> {
  return new Promise((resolve) => {
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
      .requestIdleCallback;
    if (ric) ric(() => resolve(), { timeout });
    else window.setTimeout(resolve, 50);
  });
}

/** How long a modal sheet takes to slide in; the page copy waits for it. */
const SETTLE_MS = 520;

/** Server rendering has no DOM classes; the element is only defined in the browser. */
const ElementBase = (typeof HTMLElement === "undefined" ? class {} : HTMLElement) as typeof HTMLElement;

type Snap = {
  source: TexImageSource;
  /** Document-space rect the image covers, in CSS px. */
  x: number;
  y: number;
  w: number;
  h: number;
};

type Shape = {
  el: HTMLElement;
  tokens: number[]; // dome, depth, ior, chroma, pull, shadow
  tint: [number, number, number, number];
  /** border-top-left-radius as computed: "12px" or "50%". */
  radius: string;
  tokensAt: number;
};

const VERT = `
attribute vec2 aPos;
uniform vec2 uSize;
varying vec2 vLocal;
void main() {
  vec2 uv = aPos * 0.5 + 0.5;
  vLocal = vec2(uv.x, 1.0 - uv.y) * uSize;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
varying vec2 vLocal;
uniform vec2 uOrigin;      // viewport px of the canvas's top-left
uniform sampler2D uTex;
uniform vec4 uTexRect;     // viewport px rect the texture covers
uniform float uTexOn;      // 0..1: how much of the refraction is shown
uniform float uStage;      // 1: draw the backdrop outside the glass too
uniform vec3 uGround;      // stage ground colour
uniform float uDim;
uniform float uSheen;
uniform float uFrost;      // blur radius (CSS px) of the view through the glass
uniform float uPx;         // one device pixel, in CSS px
uniform int uCount;
uniform vec4 uRect[${MAX_SHAPES}];  // centre x, y, half w, half h (viewport px)
uniform vec4 uP0[${MAX_SHAPES}];    // radius, dome, depth, ior
uniform vec4 uP1[${MAX_SHAPES}];    // chroma, pull, shadow, -
uniform vec4 uTint[${MAX_SHAPES}];

float sdRR(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float smin(float a, float b, float k) {
  if (k <= 0.0) return min(a, b);
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// Distance to the union of slabs; also reports the nearest one.
float field(vec2 p, out int nearest) {
  float d = 1e5;
  float best = 1e5;
  nearest = 0;
  for (int i = 0; i < ${MAX_SHAPES}; i++) {
    if (i >= uCount) break;
    vec4 r = uRect[i];
    float di = sdRR(p - r.xy, r.zw, uP0[i].x);
    if (di < best) { best = di; nearest = i; }
    d = smin(d, di, uP1[i].y);
  }
  return d;
}

float fieldOnly(vec2 p) { int n; return field(p, n); }

// Height of the slab: flat top, quarter-circle rim of width rimW.
float heightAt(vec2 p, float rimW, float depth) {
  float t = -fieldOnly(p);
  if (t <= 0.0) return 0.0;
  float s = clamp(t / rimW, 0.0, 1.0);
  float u = 1.0 - s;
  return depth * rimW * sqrt(max(1.0 - u * u, 0.0));
}

vec3 backdrop(vec2 q) {
  vec2 uv = (q - uTexRect.xy) / uTexRect.zw;
  return texture2D(uTex, clamp(uv, vec2(0.0), vec2(1.0))).rgb;
}

// Frosted view: a jittered golden-angle disc around q. The per-pixel rotation turns
// the taps' ghost copies into fine grain, like real frosted glass.
vec3 frosted(vec2 q, float radius) {
  vec3 acc = backdrop(q);
  if (radius < 0.5) return acc;
  float total = 1.0;
  float spin = fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
  for (int i = 0; i < 16; i++) {
    float fi = float(i) + 0.5;
    float r = radius * sqrt(fi / 16.0);
    float a = fi * 2.3999632 + spin;
    float w = 1.0 - 0.55 * fi / 16.0;
    acc += backdrop(q + vec2(cos(a), sin(a)) * r) * w;
    total += w;
  }
  return acc / total;
}

vec4 over(vec4 top, vec4 under) { return top + under * (1.0 - top.a); }

void main() {
  vec2 p = uOrigin + vLocal;
  int idx;
  float d = field(p, idx);

  vec4 rect = vec4(0.0); vec4 p0 = vec4(0.0); vec4 p1 = vec4(0.0); vec4 tint = vec4(0.0);
  for (int i = 0; i < ${MAX_SHAPES}; i++) {
    if (i == idx) { rect = uRect[i]; p0 = uP0[i]; p1 = uP1[i]; tint = uTint[i]; }
  }

  // Outside: the stage (image mode) or nothing, plus the contact shadow.
  vec4 outside = vec4(0.0);
  if (uStage > 0.5) outside = vec4(mix(uGround, backdrop(p), uTexOn) * (1.0 - uDim), 1.0);
  float sd = fieldOnly(p - vec2(0.0, 5.0));
  float shadow = p1.z * 0.42 * exp(-max(sd, 0.0) / 11.0) * step(0.0, d);
  outside = over(vec4(0.0, 0.0, 0.0, shadow), outside);

  float cover = clamp(0.5 - d / uPx, 0.0, 1.0);
  if (cover <= 0.0) { gl_FragColor = outside; return; }

  float halfMin = min(rect.z, rect.w);
  float rimW = max(p0.y * halfMin, 3.0);
  float depth = p0.z;
  float e = 0.75;
  float hx = heightAt(p + vec2(e, 0.0), rimW, depth) - heightAt(p - vec2(e, 0.0), rimW, depth);
  float hy = heightAt(p + vec2(0.0, e), rimW, depth) - heightAt(p - vec2(0.0, e), rimW, depth);
  float h = heightAt(p, rimW, depth);
  vec3 n = normalize(vec3(-hx / (2.0 * e), -hy / (2.0 * e), 1.0));

  // Snell: the view ray enters the top face and travels to the backdrop plane
  // under the slab. One IOR per channel splits colour at the rim.
  vec3 I = vec3(0.0, 0.0, -1.0);
  float travel = h + depth * rimW * 0.5;
  float ior = p0.w;
  float chroma = p1.x;
  vec3 rr = refract(I, n, 1.0 / (ior * (1.0 - chroma)));
  vec3 rg = refract(I, n, 1.0 / ior);
  vec3 rb = refract(I, n, 1.0 / (ior * (1.0 + chroma)));
  float lim = rimW * 1.6;
  vec2 orr = clamp(rr.xy * travel / max(-rr.z, 0.05), -lim, lim);
  vec2 org = clamp(rg.xy * travel / max(-rg.z, 0.05), -lim, lim);
  vec2 orb = clamp(rb.xy * travel / max(-rb.z, 0.05), -lim, lim);
  // Blur the green ray's view, then add back the red/blue split so the rim keeps
  // its dispersion (the split is zero across the flat middle).
  float frostHere = uFrost * mix(0.35, 1.0, smoothstep(0.55, 0.98, n.z));
  vec3 g0 = backdrop(p + org);
  vec3 refr = frosted(p + org, frostHere)
    + vec3(backdrop(p + orr).r - g0.r, 0.0, backdrop(p + orb).b - g0.b);
  // The dim darkens the flat middle (where content sits) and eases off on the
  // curved rim, so the bending there stays bright and liquid.
  float dimHere = uDim * mix(0.5, 1.0, smoothstep(0.55, 0.98, n.z));
  refr = mix(refr, tint.rgb, tint.a) * (1.0 - dimHere);

  // Before a copy is ready the page shows straight through, only dimmed.
  vec4 body = mix(vec4(0.0, 0.0, 0.0, dimHere), vec4(refr, 1.0), uTexOn);
  if (uStage > 0.5) body = vec4(refr, 1.0);

  // Light from the top left: specular glint, Fresnel rim, razor edge line.
  vec3 L = normalize(vec3(-0.45, -0.75, 0.55));
  // Broad glint along the lit rim (a tight one reads as a speck in the corner).
  float spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 10.0) * (1.0 - n.z);
  float fres = pow(1.0 - n.z, 2.2);
  vec2 g = normalize(vec2(fieldOnly(p + vec2(1.0, 0.0)) - fieldOnly(p - vec2(1.0, 0.0)),
                          fieldOnly(p + vec2(0.0, 1.0)) - fieldOnly(p - vec2(0.0, 1.0))) + 1e-5);
  float facing = 0.35 + 0.65 * max(dot(g, L.xy), 0.0) + 0.45 * max(dot(-g, L.xy), 0.0);
  float edge = (1.0 - smoothstep(0.0, 1.6, abs(d + 0.9))) * facing;
  float lit = clamp((spec * 0.9 + fres * 0.32 + edge * 0.55) * uSheen, 0.0, 1.0);
  // A faint dark seam on the shadow side gives the slab its thickness.
  float seam = (1.0 - smoothstep(0.0, 2.5, abs(d + 2.2))) * max(dot(-g, L.xy), 0.0) * 0.18;
  body.rgb *= 1.0 - seam;
  body = over(vec4(vec3(lit), lit), body);

  gl_FragColor = mix(outside, body, cover);
}`;

function num(v: string, fallback: number) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : fallback;
}

function parseRgba(v: string): [number, number, number, number] {
  const m = v.match(/rgba?\(([^)]+)\)/);
  if (!m) return [0, 0, 0, 0];
  const parts = m[1]!.split(/[\s,/]+/).filter(Boolean).map(parseFloat);
  const [r = 0, g = 0, b = 0, a = 1] = parts;
  return [r / 255, g / 255, b / 255, a];
}

function cssColorToRgb(v: string): [number, number, number] {
  const [r, g, b] = parseRgba(v);
  return [r, g, b];
}

// ── Page copies ──────────────────────────────────────────────────────────────

let queue: Promise<unknown> = Promise.resolve();

/** Copies part of the document (document-space CSS px). One capture at a time. */
function capturePage(x: number, y: number, w: number, h: number): Promise<Snap | null> {
  const run = async (): Promise<Snap | null> => {
    try {
      const { default: html2canvas } = await import("html2canvas-pro");
      const bodyBg = getComputedStyle(document.body).backgroundColor;
      const htmlBg = getComputedStyle(document.documentElement).backgroundColor;
      const clear = (c: string) => !c || c === "transparent" || c === "rgba(0, 0, 0, 0)";
      const canvas = await html2canvas(document.body, {
        x,
        y,
        width: w,
        height: h,
        windowWidth: document.documentElement.clientWidth,
        windowHeight: window.innerHeight,
        scale: Math.min(window.devicePixelRatio || 1, 2),
        useCORS: true,
        logging: false,
        backgroundColor: clear(bodyBg) ? (clear(htmlBg) ? "#000" : htmlBg) : bodyBg,
        // The clone restarts CSS animations at frame 0, where entrance
        // animations are still invisible: show everything in its settled state.
        onclone: (doc) => {
          const style = doc.createElement("style");
          style.textContent =
            "*,*::before,*::after{animation:none!important;transition:none!important}";
          doc.head.appendChild(style);
        },
        ignoreElements: (el) => el.tagName === "LIQUID-GLASS" || el.hasAttribute("data-glass-skip"),
      });
      return { source: canvas, x, y, w, h };
    } catch {
      return null;
    }
  };
  const next = queue.then(run, run);
  queue = next;
  return next;
}

// ── The element ──────────────────────────────────────────────────────────────

class LiquidGlassElement extends ElementBase {
  static observedAttributes = ["backdrop", "dim", "sheen", "bleed", "frost"];

  private canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private tex: WebGLTexture | null = null;
  private loc: Record<string, WebGLUniformLocation | null> = {};
  private frame = 0;
  private snap: Snap | null = null;
  private snapVersion = 0;
  private uploadedVersion = -1;
  private texOn = 0;
  private capturing = false;
  private lastKey = "";
  private shapes = new Map<HTMLElement, Shape>();
  private ground: [number, number, number] = [8 / 255, 9 / 255, 12 / 255];
  private groundAt = -Infinity;
  private settleTimer = 0;
  private resizeTimer = 0;
  private image: HTMLImageElement | null = null;
  private connected = false;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
      :host { display: block; position: relative; isolation: isolate; background: transparent; }
      canvas { position: absolute; z-index: -1; pointer-events: none; display: block; }
    </style><canvas part="canvas" aria-hidden="true"></canvas><slot></slot>`;
    this.canvas = root.querySelector("canvas")!;
  }

  private get mode(): "page" | "page-scroll" | "image" {
    const b = this.getAttribute("backdrop") ?? "page";
    return b === "page" || b === "page-scroll" ? b : "image";
  }

  connectedCallback() {
    this.connected = true;
    if (!this.initGL()) return;
    this.loadBackdrop();
    window.addEventListener("resize", this.onResize);
    this.frame = requestAnimationFrame(this.tick);
  }

  disconnectedCallback() {
    this.connected = false;
    cancelAnimationFrame(this.frame);
    window.removeEventListener("resize", this.onResize);
    window.clearTimeout(this.settleTimer);
    window.clearTimeout(this.resizeTimer);
    const lose = this.gl?.getExtension("WEBGL_lose_context");
    lose?.loseContext();
    this.gl = null;
    this.snap = null;
    this.uploadedVersion = -1;
  }

  attributeChangedCallback(name: string, prev: string | null, next: string | null) {
    if (!this.connected || prev === next) return;
    if (name === "backdrop") this.loadBackdrop();
    this.lastKey = "";
  }

  // ── Backdrop ─────────────────────────────────────────────────────────────

  private loadBackdrop() {
    window.clearTimeout(this.settleTimer);
    this.snap = null;
    this.texOn = 0;
    const mode = this.mode;
    if (mode === "image") {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = () => {
        if (this.image !== img) return;
        this.snap = { source: img, x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
        this.snapVersion++;
      };
      img.src = this.getAttribute("backdrop")!;
      this.image = img;
      return;
    }
    this.image = null;
    // Live glass: nothing to copy.
    if (mode === "page-scroll") return;
    // Let the sheet finish sliding in before copying the page behind it: the copy
    // runs on the main thread and would make the opening animation stutter.
    this.settleTimer = window.setTimeout(() => {
      void whenIdle(400).then(() => this.capture());
    }, SETTLE_MS);
  }

  private async capture() {
    if (this.capturing || !this.connected || this.mode !== "page") return;
    this.capturing = true;
    const snap = await capturePage(
      window.scrollX,
      window.scrollY,
      document.documentElement.clientWidth,
      window.innerHeight,
    );
    this.capturing = false;
    if (!this.connected || !snap || this.mode !== "page") return;
    this.snap = snap;
    this.snapVersion++;
  }

  private onResize = () => {
    if (this.mode !== "page") return;
    window.clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => void whenIdle(400).then(() => this.capture()), 300);
  };

  // ── WebGL ────────────────────────────────────────────────────────────────

  private initGL() {
    const gl = this.canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) return false;
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      return s;
    };
    try {
      const prog = gl.createProgram()!;
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? "link");
      gl.useProgram(prog);
      this.prog = prog;
    } catch (err) {
      console.warn("[liquid-glass]", err);
      return false;
    }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(this.prog!, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

    for (const name of [
      "uSize", "uOrigin", "uTex", "uTexRect", "uTexOn", "uStage", "uGround", "uDim", "uSheen", "uFrost", "uPx", "uCount",
      "uRect", "uP0", "uP1", "uTint",
    ]) {
      this.loc[name] = gl.getUniformLocation(this.prog!, name);
    }
    gl.uniform1i(this.loc.uTex!, 0);
    this.gl = gl;
    return true;
  }

  private glassEls(): HTMLElement[] {
    return Array.from(this.querySelectorAll<HTMLElement>("[glass]")).slice(0, MAX_SHAPES);
  }

  private shapeFor(el: HTMLElement, now: number): Shape {
    let s = this.shapes.get(el);
    if (!s || now - s.tokensAt > 500) {
      const cs = getComputedStyle(el);
      const v = (name: string, f: number) => num(cs.getPropertyValue(name), f);
      s = {
        el,
        tokens: [
          v("--glass-dome", 0.22),
          v("--glass-depth", 1.08),
          v("--glass-ior", 1.48),
          v("--glass-chroma", 0.015),
          v("--glass-pull", 0),
          v("--glass-shadow", 0.95),
        ],
        tint: parseRgba(cs.getPropertyValue("--glass-tint") || "rgba(0,0,0,0)"),
        radius: cs.borderTopLeftRadius,
        tokensAt: now,
      };
      this.shapes.set(el, s);
    }
    return s;
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const gl = this.gl;
    if (!gl) return;

    const host = this.getBoundingClientRect();
    // Hidden (a kept-alive tab in the background): nothing to draw, skip the work.
    if (host.width < 1 && host.height < 1) {
      if (this.lastKey !== "hidden") {
        this.lastKey = "hidden";
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      return;
    }
    const bleed = num(this.getAttribute("bleed") ?? "", 24);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // The bleed (shadow, rim glow) must not reach past the screen's left/right
    // edge: a canvas poking out there widens the page and lets it pan sideways.
    // The shader works in viewport px (uOrigin), so trimming the canvas to the
    // screen only drops pixels nobody could see.
    const vw = document.documentElement.clientWidth;
    const x0 = Math.min(Math.max(Math.round(host.left - bleed), 0), vw - 1);
    const x1 = Math.min(Math.round(host.right + bleed), vw);
    const cw = Math.max(1, x1 - x0);
    const ch = Math.max(1, Math.round(host.height + bleed * 2));
    const ox = x0;
    const oy = host.top - bleed;
    const canvasLeft = `${Math.round(x0 - host.left)}px`;

    // Slabs, in viewport px. Collapsed (scale(0) / display:none) ones are skipped.
    const rects: number[] = [];
    const p0: number[] = [];
    const p1: number[] = [];
    const tints: number[] = [];
    for (const el of this.glassEls()) {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const s = this.shapeFor(el, now);
      const [dome, depth, ior, chroma, pull, shadow] = s.tokens as [number, number, number, number, number, number];
      const half = Math.min(r.width, r.height) / 2;
      const rawRadius = s.radius;
      const radius = Math.min(
        rawRadius.endsWith("%") ? (parseFloat(rawRadius) / 100) * Math.min(r.width, r.height) : num(rawRadius, 0),
        half,
      );
      rects.push(r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2);
      p0.push(radius, dome, depth, ior);
      p1.push(chroma, pull * 40, shadow, 0);
      tints.push(...s.tint);
    }
    const count = rects.length / 4;
    while (rects.length < MAX_SHAPES * 4) {
      rects.push(-1e4, -1e4, 0, 0);
      p0.push(0, 0.22, 1, 1.48);
      p1.push(0, 0, 0, 0);
      tints.push(0, 0, 0, 0);
    }

    // Texture: upload a new copy, and fade refraction in where it applies.
    if (this.snap && this.uploadedVersion !== this.snapVersion) {
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.snap.source);
        this.uploadedVersion = this.snapVersion;
      } catch {
        this.snap = null; // cross-origin image: stay in pass-through mode
      }
    }
    const mode = this.mode;
    const ready = this.uploadedVersion >= 0 && this.snap != null;
    const target = ready ? 1 : 0;
    this.texOn += (target - this.texOn) * (target > this.texOn ? 0.18 : 0.5);
    if (Math.abs(target - this.texOn) < 0.002) this.texOn = target;

    let texRect: [number, number, number, number] = [0, 0, 1, 1];
    const s = this.snap;
    if (s) {
      if (mode === "image") {
        // Cover-fit the image to the element.
        const scale = Math.max(host.width / s.w, host.height / s.h);
        const w = s.w * scale;
        const h = s.h * scale;
        texRect = [host.left + (host.width - w) / 2, host.top + (host.height - h) / 2, w, h];
      } else {
        texRect = [s.x - window.scrollX, s.y - window.scrollY, s.w, s.h];
      }
    }

    const dim = num(this.getAttribute("dim") ?? "", 0.28);
    const sheen = num(this.getAttribute("sheen") ?? "", 0.82);
    const frost = Math.max(0, num(this.getAttribute("frost") ?? "", 0));
    const key = [cw, ch, ox, oy, dpr, count, rects.slice(0, count * 4).join(), p0.join(), p1.join(), tints.join(),
      texRect.join(), this.texOn, this.uploadedVersion, dim, sheen, frost, canvasLeft].join("|");
    if (key === this.lastKey) return;
    this.lastKey = key;

    const style = this.canvas.style;
    if (style.left !== canvasLeft) style.left = canvasLeft;
    const top = `${-bleed}px`;
    if (style.top !== top) style.top = top;
    if (style.width !== `${cw}px` || style.height !== `${ch}px`) {
      style.width = `${cw}px`;
      style.height = `${ch}px`;
    }
    const bw = Math.round(cw * dpr);
    const bh = Math.round(ch * dpr);
    if (this.canvas.width !== bw || this.canvas.height !== bh) {
      this.canvas.width = bw;
      this.canvas.height = bh;
    }

    gl.viewport(0, 0, bw, bh);
    const l = this.loc;
    gl.uniform2f(l.uSize!, cw, ch);
    gl.uniform2f(l.uOrigin!, ox, oy);
    gl.uniform4f(l.uTexRect!, ...texRect);
    gl.uniform1f(l.uTexOn!, this.texOn);
    gl.uniform1f(l.uStage!, mode === "image" ? 1 : 0);
    if (now - this.groundAt > 1000) {
      this.ground = cssColorToRgb(getComputedStyle(this).getPropertyValue("--glass-ground") || "rgb(8, 9, 12)");
      this.groundAt = now;
    }
    gl.uniform3f(l.uGround!, ...this.ground);
    gl.uniform1f(l.uDim!, dim);
    gl.uniform1f(l.uSheen!, sheen);
    gl.uniform1f(l.uFrost!, frost);
    gl.uniform1f(l.uPx!, 1 / dpr);
    gl.uniform1i(l.uCount!, count);
    gl.uniform4fv(l.uRect!, rects);
    gl.uniform4fv(l.uP0!, p0);
    gl.uniform4fv(l.uP1!, p1);
    gl.uniform4fv(l.uTint!, tints);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}

/** Registers <liquid-glass> once, in the browser only. */
export function defineLiquidGlass() {
  if (typeof window === "undefined" || customElements.get("liquid-glass")) return;
  customElements.define("liquid-glass", LiquidGlassElement);
}

/** The blown-crystal token set for [glass] elements. */
export const CRYSTAL_GLASS = {
  background: "transparent",
  border: "none",
  outline: "none",
  "--glass-frost": "0",
  "--glass-tint": "rgba(0, 0, 0, 0)",
  "--glass-dome": "0.22",
  "--glass-depth": "1.08",
  "--glass-ior": "1.48",
  "--glass-chroma": "0.015",
  "--glass-pull": "0",
  "--glass-shadow": "0.95",
} as CSSProperties;
