import gsap from "gsap";
import {
  Mesh,
  Camera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from "three";

const fragmentShader = `
  varying vec2 coord;
  uniform float seconds, aspect, pixel, daylight;
  float bell(float x) { return exp(-x*x); }

  // The paths stay fixed in space. Energy travels towards the focal point
  // at slightly different times, joining into one continuous shaft.
  vec3 ray(float x, float y, float slope, float lag, vec3 tint) {
    float offset = y - slope*x;
    float width = .008+.084*x;
    float phase = seconds-.84*(1.-x)-lag;
    float leading = bell((phase-.12)*6.8);
    float tail = smoothstep(-.16,.34,phase);
    float field = bell(offset/width);
    float fringe = bell(offset/(width*.14));
    float haze = bell(offset/(width*2.35));
    return tint*((.64*field+.104*haze+.09*fringe)*(.085+.915*tail)
                 + leading*(.55*field+.61*fringe));
  }

  void main() {
    float x = coord.x-.49, y = coord.y-.5;
    float distanceIn = max(0.,-x/.49);
    float d = x*aspect;
    float gain = bell((seconds-1.11)*4.7);
    float focus = smoothstep(.72,1.22,seconds);
    vec3 incoming = vec3(0.);
    if (x < .012) {
      float u = distanceIn;
      incoming += ray(u,y,-.273,.055,vec3(1.,.092,.024));
      incoming += ray(u,y,-.196,.139,vec3(1.,.47,.038));
      incoming += ray(u,y,-.109,.091,vec3(.88,.81,.063));
      incoming += ray(u,y,-.015,.181,vec3(.11,.88,.36));
      incoming += ray(u,y, .064,.042,vec3(.032,.64,1.));
      incoming += ray(u,y, .162,.108,vec3(.061,.21,1.));
      incoming += ray(u,y, .254,.204,vec3(.51,.085,1.));
      float a = y/max(.035,u);
      float silk = sin(188.*a+sin(54.*a))*sin(104.*a-4.);
      incoming *= (1.+.085*silk*smoothstep(.08,.4,u))*(1.-smoothstep(-.009,.011,x));
    }

    // Diffraction at the focus, with separate physical and screen-space widths.
    float r = length(vec2(d,y));
    float fire = (exp(-r*36.)+.19*exp(-r*7.))*(focus+gain*2.);
    float spikes = bell(y*325.)*exp(-abs(d)*3.)+bell(d*184.)*exp(-abs(y)*20.);
    spikes += .26*bell((d+y)*180.)*exp(-abs(y)*16.);
    float local = seconds-1.025-max(0.,x)*1.28;
    float pulse = bell((local-.067)*7.5);
    float energy = smoothstep(-.10,.17,local);
    float core = bell(y/max(pixel*.84,.0026));
    float shaft = smoothstep(-.006,.003,x)*(1.-.7*x)*
      (core*(energy+1.6*pulse) + .27*bell(y*70.)*(energy+pulse)
      + .105*bell(y*16.)*(energy+.75*pulse));
    float lens = bell(y*125.)*bell(d*1.6)*(.32*focus+.42*gain);
    float flash = fire+spikes*(.55*focus+.85*gain)+lens;
    vec3 beam = vec3(.79,.88,1.)*(shaft+flash);
    vec3 night = vec3(.0353,.0353,.0431)+incoming*.94+beam;
    vec3 paper = vec3(.965,.953,.929);
    float peak = max(incoming.r,max(incoming.g,incoming.b));
    vec3 day = paper-(peak-incoming)*.89;
    day -= vec3(.38,.32,.24)*bell(y*27.)*smoothstep(-.025,.006,x)*energy*(1.-x);
    day += beam*.77;
    vec3 result = mix(night,day,daylight);
    float fade = 1.-smoothstep(.34,.495,abs(y));
    gl_FragColor = vec4(mix(mix(vec3(.0353,.0353,.0431),paper,daylight),result,fade),1.);
  }`;

export function createConvergence(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!context) return;
  const renderer = new WebGLRenderer({ canvas, context });
  const stage = canvas.parentElement!;
  const uniforms = {
    seconds: { value: 0 },
    pixel: { value: 0 },
    aspect: { value: 1 },
    daylight: { value: 0 },
  };
  const shader = new ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = vec2(uv.x,1.-uv.y);
        gl_Position = vec4(position.xy,0.,1.);
      }`,
    fragmentShader,
  });
  const scene = new Scene(),
    camera = new Camera();
  const geometry = new PlaneGeometry(2, 2);
  const mesh = new Mesh(geometry, shader);
  mesh.frustumCulled = false;
  scene.add(mesh);

  function draw() {
    uniforms.daylight.value = document.documentElement.classList.contains(
      "dark",
    )
      ? 0
      : 1;
    renderer.render(scene, camera);
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const density = Math.min(2, devicePixelRatio, 2800 / w);
    renderer.setDrawingBufferSize(w, h, density);
    uniforms.aspect.value = w / h;
    uniforms.pixel.value = 1 / (h * density);
    draw();
  }
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const end = 2.14;
  const tween = gsap.to(uniforms.seconds, {
    value: end,
    duration: end,
    ease: "none",
    paused: true,
    onUpdate: draw,
  });
  let visible = false;
  function playback() {
    if (motion.matches || navigator.hardwareConcurrency <= 2)
      tween.pause().progress(1);
    else if (visible && !document.hidden) tween.play();
    else tween.pause();
  }
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible && entry.boundingClientRect.top >= innerHeight) tween.pause(0);
    playback();
  });
  const size = new ResizeObserver(resize);
  const theme = new MutationObserver(draw);
  resize();
  playback();
  stage.dataset.rendered = "ready";
  theme.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  size.observe(stage);
  viewport.observe(stage);
  motion.addEventListener("change", playback);
  document.addEventListener("visibilitychange", playback);
  return () => {
    viewport.disconnect();
    size.disconnect();
    theme.disconnect();
    motion.removeEventListener("change", playback);
    document.removeEventListener("visibilitychange", playback);
    tween.kill();
    geometry.dispose();
    shader.dispose();
    renderer.dispose();
  };
}
