import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  Camera,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
  WebGLRenderTarget,
  LinearMipmapLinearFilter,
  PlaneGeometry,
} from "three";

// Sweep one polished cross section along each side of the triangular mark.
// Each pair is the radius of the triangle and the depth of the cut.
const profile = [
  [1, -0.12],
  [1, -0.012],
  [0.975, 0],
  [0.89, 0],
  [0.866, -0.012],
  [0.866, -0.105],
  [0.89, -0.12],
];

function frames() {
  const positions: number[] = [];
  const facets: number[] = [];
  const indices: number[] = [];
  for (let ring = 0; ring < 19; ring++) {
    for (let side = 0; side < 3; side++) {
      for (let edge = 0; edge < profile.length; edge++) {
        const start = positions.length / 3;
        for (const [radius, depth] of [
          profile[edge],
          profile[(edge + 1) % profile.length],
        ]) {
          for (const direction of [-1, 1]) {
            positions.push(direction * radius, radius, depth);
            facets.push(side, ring, edge);
          }
        }
        for (const i of [0, 1, 2, 2, 1, 3]) indices.push(start + i);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("facet", new Float32BufferAttribute(facets, 3));
  geo.setIndex(indices);
  return geo;
}

const vertexShader = `
  attribute vec3 facet;
  uniform float seconds, selection;
  uniform vec2 pointer;
  varying vec3 local;
  varying vec3 face;

  void main() {
    float layer = facet.y;
    float opening = 1. - smoothstep(.08+.027*layer,1.52+.023*layer,seconds);
    float pitch = .127 + .025*sin(seconds*.41) + .032*pointer.y + .008*selection;
    float turn = layer*pitch + seconds*.055 + pointer.x*.33 + selection*.195
      + opening*(.36 + layer*.06) - .22;
    float angle = facet.x * 2.0943951 + turn;
    vec2 axis = vec2(cos(angle),sin(angle));
    vec2 p = mat2(axis, -axis.y,axis.x) * (position.xy*vec2(.8660254,-.5));
    float size = 1.76 * exp(-layer*.147) * (1. + opening*.38);
    float w = 1. - position.z + .08*dot(pointer,p);
    vec2 offset = pointer*.12*(1.-size);
    gl_Position = vec4(p*size+offset, (layer-7.-position.z*5.)*.055*w, w);
    face = vec3(angle,layer,facet.z);
    local = vec3(position.x/position.y, (1.-position.y)/.134,-position.z/.12);
  }
`;

const fragmentShader = `
  uniform float seconds, daylight, selection, emphasis;
  varying vec3 local;
  varying vec3 face;
  float bell(float v) { return exp(-v*v); }
  vec3 spectrum(float v) {
    return .54+.46*cos(6.283185*(v-vec3(.0,.32,.65)));
  }
  void main() {
    float a=face.x, layer=face.y, cut=face.z;
    float s=local.x, t=local.y, z=local.z;
    float bevel=step(abs(cut-1.),.2)+step(abs(cut-3.),.2);
    float front=step(abs(cut-2.),.2);
    float side=1.-front-bevel;
    float u=s*.66+sin(a+.3)*.95+layer*.038;
    float v=t+z*.91;
    float bend=sin(a*3.+t*1.6)*.18;
    float strip=u + (t-.5)*.24 + z*.24 + bend + .24*sin(seconds*.58);
    float gloss=.025+.17*bell(strip*3.)+.31*bell((strip-.69)*4.);
    gloss+=.95*bell((strip-.74)*27.)+.55*bell((strip+.39)*15.);
    gloss+=.23*bell((strip+1.24)*5.);
    gloss+=.48*bell((strip+1.26)*49.);
    gloss+=.21*pow(abs(s),8.);
    float edge = min(abs(t-.18),abs(t-.82));
    gloss *= .62 + .5*front + .7*bevel;
    gloss+=bevel*(.12+.55*pow(abs(cos(a+.5)),8.));
    // Widen sub-pixel reflections on the inner rings to keep them from sparkling.
    float pixel = max(.013,.6*fwidth(t));
    float seam = max(.023,.6*fwidth(z));
    gloss+=(.010*bell(edge/pixel)+.012*bell(min(t,1.-t)/pixel)*(1.-side))/pixel;
    gloss+=side*.011*bell((z-.43)/seam)/seam;
    float wave = bell((layer+2.-seconds*12.)*.38);
    gloss+=wave*(.16+.5*bevel);
    float band = sin(a*1.5+s*1.16+.38*sin(seconds*.45)) + .29*(v-.5);
    float light = bell(band*2.3) + .48*bell((strip-.4)*6.) + wave*.32;
    float phase=.28+band*.67+.095*v+.032*layer;
    vec3 hue=spectrum(phase);
    vec3 accent=spectrum(.005+selection*.2-.085*bell((selection-1.)*2.));
    hue=mix(hue,accent,emphasis*.82);
    vec3 carbon=vec3(.035,.035,.043);
    vec3 chalk=vec3(.965,.953,.929);
    vec3 night=carbon + vec3(.83,.9,1.)*gloss + hue*light*(.76+.42*bevel);
    vec3 day=chalk - vec3(.86,.87,.85)*(.21+.26*side+.18*cos(strip*7.)) +
      gloss*.74 - (1.-hue)*light*.81;
    vec3 bg=mix(carbon,chalk,daylight);
    vec3 col=mix(night,day,daylight);
    float depth=1.-.86*smoothstep(8.,20.,layer);
    gl_FragColor=vec4(mix(bg,col,depth),1.);
  }`;

// Use the smaller mip levels of the optical pass as a diffusion filter.
// The outer edges split into three channels, leaving the focal point sharp.
const lensShader = `
  uniform sampler2D glass;
  uniform float daylight;
  varying vec2 coord;
  void main() {
    vec2 shift=(coord-.5)*.003;
    vec3 clear=vec3(texture2D(glass,coord-shift).r, texture2D(glass,coord).g,
                    texture2D(glass,coord+shift).b);
    vec3 glow=textureLod(glass,coord,3.).rgb*.56+textureLod(glass,coord,5.).rgb*.44;
    vec3 light=max(vec3(0.),glow-.095);
    vec3 dark=max(vec3(0.),.91-glow);
    vec3 night=clear*.9+light*light*.45+light*.31;
    vec3 day=clear*.87+.13-dark*.24;
    gl_FragColor=vec4(mix(night,day,daylight),1.);
  }`;

export function createMenuPrism(
  canvas: HTMLCanvasElement,
  selected: () => number | null,
) {
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!context) return;
  const renderer = new WebGLRenderer({ canvas, context });
  const uniforms = {
    seconds: { value: 0 },
    selection: { value: 0 },
    emphasis: { value: 0 },
    pointer: { value: [0, 0] },
    daylight: { value: 0 },
  };
  const shader = new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    side: DoubleSide,
  });
  const geometry = frames();
  const scene = new Scene(),
    camera = new Camera();
  const mesh = new Mesh(geometry, shader);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const glass = new WebGLRenderTarget(1, 1, {
    samples: 4,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
  });
  const lens = new ShaderMaterial({
    uniforms: { glass: { value: glass.texture }, daylight: uniforms.daylight },
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 coord;
      void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: lensShader,
  });
  const screen = new Mesh(new PlaneGeometry(2, 2), lens);
  screen.frustumCulled = false;
  const target = [0, 0];
  // A finger can scrub the spectrum continuously across the glass.
  let touch: number | null = null;
  const art = canvas.parentElement!.parentElement!;
  function press(e: PointerEvent) {
    if (e.pointerType !== "touch") return;
    art.setPointerCapture(e.pointerId);
    touch = 0;
    move(e);
  }
  function release() {
    touch = null;
  }
  function move(e: PointerEvent) {
    if (touch !== null)
      touch = Math.min(4, Math.max(0, (4 * e.clientX) / innerWidth));
    target[0] = (e.clientX / innerWidth) * 2 - 1;
    target[1] = 1 - (e.clientY / innerHeight) * 2;
  }
  function resize() {
    const size = canvas.parentElement!.clientWidth;
    if (!size) return;
    const pixels = Math.round(
      Math.min(size * devicePixelRatio, innerWidth < 760 ? 990 : 1440),
    );
    renderer.setDrawingBufferSize(pixels, pixels, 1);
    glass.setSize(pixels, pixels);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement!);
  resize();
  let last = performance.now();
  function draw(now: number) {
    const dt = Math.max(0, Math.min(0.06, (now - last) / 1000));
    last = now;
    uniforms.seconds.value += dt;
    const k = 1 - Math.exp(-dt * 5);
    const pointer = uniforms.pointer.value;
    for (let i = 0; i < 2; i++) pointer[i] += (target[i] - pointer[i]) * k;
    const index = touch ?? selected();
    const focus = uniforms.emphasis;
    focus.value += ((index === null ? 0 : 1) - focus.value) * k;
    const turn = uniforms.selection;
    turn.value += ((index ?? 0) - turn.value) * k;
    const dark = document.documentElement.classList.contains("dark");
    uniforms.daylight.value = dark ? 0 : 1;
    renderer.setClearColor(dark ? 0x09090b : 0xf6f3ed);
    renderer.setRenderTarget(glass);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(screen, camera);
  }
  art.addEventListener("pointerdown", press);
  art.addEventListener("lostpointercapture", release);
  window.addEventListener("pointermove", move);
  renderer.setAnimationLoop(draw);
  return () => {
    art.removeEventListener("pointerdown", press);
    art.removeEventListener("lostpointercapture", release);
    window.removeEventListener("pointermove", move);
    observer.disconnect();
    renderer.setAnimationLoop(null);
    glass.dispose();
    screen.geometry.dispose();
    lens.dispose();
    geometry.dispose();
    shader.dispose();
    renderer.dispose();
  };
}
