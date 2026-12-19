// 画质管线。流畅：直接渲染，阴影只算一次。高画质：地面倒影、环境光遮蔽、泛光，阴影每帧更新。
// 高画质下如果帧率持续偏低，会自动逐级降低开销。
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// 抛光石材的倒影：越斜视越清楚，离物体越远越模糊；砖缝处没有倒影
const FLOOR = {
  name: 'PolishedFloor',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, strength: { value: 0.5 } },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 vUv; varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float strength;
    varying vec4 vUv; varying vec3 vWorld;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 uv = vUv.xy / vUv.w;
      vec3 eye = normalize(cameraPosition - vWorld);
      float fresnel = pow(1.0 - clamp(eye.y, 0.0, 1.0), 2.6);
      float jitter = hash(gl_FragCoord.xy) - 0.5;
      vec3 sum = vec3(0.0); float total = 0.0;
      for (int i = -5; i <= 5; i++) {
        float f = (float(i) + jitter) / 5.0;
        float w = exp(-f * f * 2.2);
        sum += min(texture2D(tDiffuse, uv + vec2(f * 0.0035 * sin(float(i) * 2.4), f * 0.016)).rgb, vec3(3.0)) * w;
        total += w;
      }
      vec2 tile = abs(fract(vWorld.xz / 0.9 + 0.5) - 0.5) * 0.9;
      float seam = smoothstep(0.004, 0.014, min(tile.x, tile.y));
      gl_FragColor = vec4(sum / total, mix(0.07, 0.78, fresnel) * strength * mix(0.35, 1.0, seam));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function createEffects(renderer, scene, camera, { size, onDowngrade }) {
  let composer = null, gtao = null, mirror = null;
  let quality = 'low', level = 0, width = 1, height = 1;
  let slow = 0, frames = 0, spent = 0;

  function build() {
    mirror = new Reflector(new THREE.PlaneGeometry(...size), { shader: FLOOR, textureWidth: 512, textureHeight: 512, multisample: 0, clipBias: 0.002 });
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.y = 0.012;
    mirror.material.transparent = true;
    mirror.material.depthWrite = false;
    mirror.renderOrder = 2;
    scene.add(mirror);

    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType }));
    composer.addPass(new RenderPass(scene, camera));
    gtao = new GTAOPass(scene, camera, 1, 1);
    gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
    gtao.blendIntensity = 0.95;
    // 遮蔽只需半分辨率；玻璃和倒影不参与，否则会把后面的物体挡掉
    const resize = gtao.setSize.bind(gtao);
    gtao.setSize = (w, h) => resize(Math.ceil(w / 2), Math.ceil(h / 2));
    const render = gtao.render.bind(gtao);
    gtao.render = (...args) => {
      const hidden = [];
      scene.traverseVisible(o => { if (o === mirror || (o.isMesh && o.material.transparent)) hidden.push(o); });
      hidden.forEach(o => { o.visible = false; });
      render(...args);
      hidden.forEach(o => { o.visible = true; });
    };
    composer.addPass(gtao);
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.16, 0.45, 2.4));
    composer.addPass(new OutputPass());
  }

  function apply() {
    const high = quality === 'high';
    if (high && !composer) build();
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, high && level < 2 ? 1.75 : 1));
    renderer.setSize(width, height, false);
    if (mirror) mirror.visible = high;
    if (!high) return;
    gtao.enabled = level < 1;
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(width, height);
    const k = renderer.getPixelRatio() * (level < 2 ? 0.6 : 0.4);
    mirror.getRenderTarget().setSize(Math.ceil(width * k), Math.ceil(height * k));
  }

  return {
    get high() { return quality === 'high'; },
    setSize(w, h) { width = w; height = h; apply(); },
    setQuality(q) { quality = q; level = 0; slow = frames = spent = 0; renderer.shadowMap.needsUpdate = true; apply(); },
    render(dt, interval) {
      if (quality !== 'high') { renderer.render(scene, camera); return; }
      renderer.shadowMap.needsUpdate = true;
      composer.render(dt);
      // 每 60 帧统计一次；连续三次低于约 28 帧/秒就降一级
      spent += interval;
      if (++frames < 60) return;
      slow = spent / frames > 36 ? slow + 1 : 0;
      frames = spent = 0;
      if (slow < 3) return;
      slow = 0;
      if (level < 2) { level++; apply(); } else onDowngrade?.();
    },
    dispose() {
      mirror?.dispose();
      composer?.passes.forEach(p => p.dispose?.());
      composer?.dispose();
    },
  };
}
