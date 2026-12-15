import * as THREE from "./three.module.min.js";

let renderer, scene, camera, detach;
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const uniforms = {
  bass: { value: 0 },
  time: { value: 0 },
  pointer: { value: new THREE.Vector2() },
  density: { value: 1 },
};
function init() {
  renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  renderer.domElement.setAttribute("aria-hidden", "true");
  scene = new THREE.Scene();
  camera = new THREE.Camera();
  const geometry = new THREE.BufferGeometry(),
    points = [];
  for (let i = 0; i < 230; i++)
    for (let j = 0; j < 36; j++) points.push(i / 229, j / 35, 0);
  for (let k = 0; k < 175; k++)
    points.push(Math.random(), Math.random(), 1 + Math.random());
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(points, 3),
  );
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
 uniform float time,density,bass;
 uniform vec2 pointer;
 varying float intensity, hue, dust;
 void main(){
 float u=position.x,v=position.y,z=position.z,t=time*.58;
 float a=u*10.0-t+v*2.45;
 float y=.48+.21*sin(a)+.075*cos(u*17.+t*.7-v*3.)+.30*(v-.5);
 float x=u+.014*sin(v*4.+t);
 float depth=.5+.5*cos(a+v*2.);
 intensity=(.16+.64*depth)*(.64+.36*sin(u*22.-t*2.+v));
 hue=.5+.5*sin(u*5.+v*3.+t*.55);
 dust=step(.5,z);
 float size=1.45+depth*1.65;
 if(z>.5){
 x=u+.025*sin(t*z+v*18.);
 y=fract(v+t*.018*z);
 size=2.+(z-1.)*5.;
 intensity=.23+.18*sin(t*2.+u*120.);
 }
 y+=bass*(.058*sin(a*1.6)+.12*(v-.5)); intensity*=1.+bass*1.25; size*=1.+bass*.42; hue=mix(hue,1.,bass*.44);
 vec2 pos=vec2(x,y)*2.-1.+pointer*vec2(.04,.12)*(depth+z*.4);
 gl_Position=vec4(pos,0.,1.);
 gl_PointSize=size*density;
 }`,
    fragmentShader: `
 varying float intensity,hue,dust;
 void main(){
 float r=length(gl_PointCoord-.5)*2.;
 float alpha=mix(1.-smoothstep(.22,1.,r),exp(-5.*r*r),dust);
 vec3 tint=mix(vec3(.24,.92,.46),vec3(.84,1.,.16),hue);
 gl_FragColor=vec4(tint,alpha*intensity);
 }`,
  });
  const mesh = new THREE.Points(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
}
export function attach(hero) {
  if (hero && !hero.isConnected) return;
  detach?.();
  if (!hero) return;
  const host = hero.querySelector(".sound");
  const target = new THREE.Vector2();
  let frame = 0,
    last = 0,
    visible = false;
  function draw() {
    frame = 0;
    if (motion.matches) {
      host.replaceChildren();
      host.classList.remove("live");
      return;
    }
    if (!visible || document.hidden) return;
    const now = performance.now();
    if (now - last >= 32) {
      uniforms.time.value += Math.min(0.06, (now - last) / 1000);
      last = now;
      uniforms.pointer.value.lerp(target, 0.075);
      uniforms.bass.value = readBass();
      renderer.render(scene, camera);
    }
    frame = requestAnimationFrame(draw);
  }
  function size() {
    const w = host.clientWidth,
      h = host.clientHeight;
    const scale = Math.min(devicePixelRatio, 1.5);
    uniforms.density.value = scale * Math.min(1.15, Math.max(0.54, w / 1100));
    renderer.setSize(Math.round(w * scale), Math.round(h * scale), false);
    last = 0;
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (motion.matches) {
      host.classList.remove("live");
      host.replaceChildren();
      return;
    }
    if (!renderer) init();
    if (!host.firstChild) {
      host.append(renderer.domElement);
      host.classList.add("live");
      size();
    }
    draw();
  }
  function move(e) {
    const b = hero.getBoundingClientRect();
    target.set(
      (e.clientX - b.left) / b.width - 0.5,
      0.5 - (e.clientY - b.top) / b.height,
    );
  }
  function reset() {
    target.set(0, 0);
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (!host.isConnected) return;
    visible = entry.isIntersecting;
    sync();
  });
  const resize = new ResizeObserver(() => {
    if (host.firstChild) size();
  });
  detach = () => {
    if (renderer) {
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer = null;
    }
    cancelAnimationFrame(frame);
    observer.disconnect();
    resize.disconnect();
    hero.removeEventListener("pointermove", move);
    hero.removeEventListener("pointerleave", reset);
    document.removeEventListener("visibilitychange", sync);
    motion.removeEventListener("change", sync);
  };
  sync();
  observer.observe(host);
  resize.observe(host);
  hero.addEventListener("pointermove", move);
  hero.addEventListener("pointerleave", reset);
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", sync);
}
