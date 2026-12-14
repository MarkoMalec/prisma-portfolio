import { exposure } from "./exposure";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from "three";

// Project motes around the incident ray onto its photographic focal plane.
// The prism's entry point in the two registered plates is (46.4%, 35.5%).
export function createBeam(
  canvas: HTMLCanvasElement,
  replay: HTMLButtonElement,
  loaded: () => void,
) {
  const stage = canvas.parentElement!;
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!context) return;
  const renderer = new WebGLRenderer({ canvas, context, alpha: true });
  const scene = new Scene(),
    camera = new PerspectiveCamera(45, 1, 0.1, 15);
  camera.position.z = 3;
  const light = () => document.documentElement.classList.contains("light");
  const shot = exposure();
  scene.add(shot.mesh);
  let disposed = false,
    loading = false;
  async function play() {
    if (loading || shot.mesh.visible) return;
    loading = true;
    const day = light();
    const img = new Image();
    img.src = day ? "/images/prism-light.webp" : "/images/prism-dark.webp";
    try {
      await img.decode();
    } catch {
      if (!disposed) {
        loaded();
        stage.dataset.ready = "static";
      }
      return;
    } finally {
      loading = false;
    }
    if (disposed) return;
    if (light() !== day) {
      void play();
      return;
    }
    loaded();
    shot.start(img, day, !!stage.dataset.ready);
    replay.setAttribute("aria-disabled", "true");
    replay.hidden = false;
  }
  replay.addEventListener("click", play);
  if (stage.dataset.ready) {
    loaded();
    replay.hidden = false;
  } else void play();
  const count = 310,
    positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() + Math.random() - 1) * 0.43;
    positions[i * 3 + 1] = Math.random() * 0.92;
    positions[i * 3 + 2] = Math.random() * 1.7 - 0.85;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  const uniforms = {
    time: { value: 0 },
    pixel: { value: 1 },
    lit: { value: stage.dataset.ready ? 1 : 0 },
  };
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms,
    vertexShader: `
 uniform float time,pixel,lit;
 varying float alpha;
 void main(){
  vec3 p=position;
  float t=time*(.2+.06*p.z)+p.z*50.;
  p.y=mod(p.y+time*(.008+.003*p.z),.92);
  p.x+=sin(t+p.y*5.)*.023;
  float r=abs(p.x);
  alpha=smoothstep(1.-lit,1.14-lit,p.y+.13)*(1.-smoothstep(.0,.32,r))*(.44+.32*sin(t*3.))*smoothstep(0.,.05,p.y);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_Position.xy+=vec2(-.072,.29)*gl_Position.w;
  gl_PointSize=(1.8+pow(abs(p.z),3.)*5.)*pixel;
 }`,
    fragmentShader: `
 varying float alpha;
 void main(){
  float d=distance(gl_PointCoord,vec2(.5));
  gl_FragColor=vec4(.76,.87,1.,alpha*(1.-smoothstep(0.,.5,d)));
 }`,
  });
  const motes = new Points(geometry, material);
  motes.frustumCulled = false;
  scene.add(motes);
  let x = 0,
    y = 0,
    last = 0,
    frame = 0,
    visible = false;
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    uniforms.pixel.value = Math.min(1.5, devicePixelRatio, 1600 / w);
    // Resizing clears WebGL's buffer. Repaint before the browser composites it.
    renderer.setDrawingBufferSize(w, h, uniforms.pixel.value);
    if (shot.mesh.visible) renderer.render(scene, camera);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    if (!shot.mesh.visible && now - last < 32) return;
    if (shot.mesh.visible) {
      uniforms.lit.value = shot.step(
        last === 0 ? 0 : Math.min(0.1, (now - last) / 1000),
        light(),
      );
      if (!shot.mesh.visible) {
        // Swap the canvas for the matching photograph in the same paint.
        stage.dataset.ready = "lit";
        replay.removeAttribute("aria-disabled");
      }
    }
    uniforms.time.value += Math.min(0.06, (now - last) / 1000);
    last = now;
    motes.rotation.y += (x - motes.rotation.y) * 0.055;
    motes.rotation.x += (y - motes.rotation.x) * 0.055;
    renderer.render(scene, camera);
  }
  function update() {
    cancelAnimationFrame(frame);
    last = 0;
    if (visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function move(e: PointerEvent) {
    x = (e.clientX / innerWidth - 0.5) * 0.24;
    y = (e.clientY / innerHeight - 0.5) * 0.09;
  }
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  viewport.observe(canvas);
  document.addEventListener("visibilitychange", update);
  window.addEventListener("pointermove", move, { passive: true });
  return () => {
    disposed = true;
    replay.removeEventListener("click", play);
    shot.dispose();
    viewport.disconnect();
    observer.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", move);
    document.removeEventListener("visibilitychange", update);
    geometry.dispose();
    material.dispose();
    renderer.dispose();
    context.clear(context.COLOR_BUFFER_BIT);
  };
}
