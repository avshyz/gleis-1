// Tilt-shift chain, hand-rolled so it stays cheap on a phone.
//   scene -> HDR target
//   bright pass -> blur -> bloom (the lamps need it at blue hour)
//   half-res blur, twice -> the out-of-focus field
//   composite: focus band, bloom, vignette, grade, ACES, sRGB, a little grain
import {
  WebGLRenderTarget, HalfFloatType, LinearFilter, ClampToEdgeWrapping, RGBAFormat,
  OrthographicCamera, Scene, Mesh, PlaneGeometry, ShaderMaterial, Vector2,
  LinearSRGBColorSpace, NoToneMapping,
} from 'three';

const QUAD = new PlaneGeometry(2, 2);

function makeRT(w, h) {
  const rt = new WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), {
    minFilter: LinearFilter, magFilter: LinearFilter,
    wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping,
    format: RGBAFormat, type: HalfFloatType,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
  });
  rt.texture.colorSpace = LinearSRGBColorSpace;
  return rt;
}

const VERT = /* glsl */`
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// 9-tap separable blur with linear-sampled pairs: 5 fetches for a 9-tap kernel.
const BLUR = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tDiffuse;
  uniform vec2 uDir;          // texel-sized step
  void main(){
    vec4 c = texture2D(tDiffuse, vUv) * 0.2270270270;
    vec2 o1 = uDir * 1.3846153846;
    vec2 o2 = uDir * 3.2307692308;
    c += texture2D(tDiffuse, vUv + o1) * 0.3162162162;
    c += texture2D(tDiffuse, vUv - o1) * 0.3162162162;
    c += texture2D(tDiffuse, vUv + o2) * 0.0702702703;
    c += texture2D(tDiffuse, vUv - o2) * 0.0702702703;
    gl_FragColor = c;
  }
`;

const BRIGHT = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tDiffuse;
  uniform float uThreshold;
  uniform float uKnee;
  void main(){
    vec3 c = texture2D(tDiffuse, vUv).rgb;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float s = max(0.0, l - uThreshold);
    s = s / (s + uKnee);
    gl_FragColor = vec4(c * s, 1.0);
  }
`;

const COMPOSITE = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tSharp;
  uniform sampler2D tBlur;
  uniform sampler2D tBloom;
  uniform vec2  uRes;
  uniform float uFocus;       // screen-space focus line, 0 bottom .. 1 top
  uniform float uBand;        // half-height of the sharp band
  uniform float uFall;        // falloff distance beyond the band
  uniform float uTiltSkew;    // rotates the focus line a little
  uniform float uBloom;
  uniform float uVignette;
  uniform float uGrain;
  uniform float uExposure;
  uniform float uSat;
  uniform float uTime;
  uniform float uFade;
  uniform float uWarm;

  // ACES filmic, Narkowicz fit
  vec3 aces(vec3 x){
    const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  float hash(vec2 p){
    p = fract(p * vec2(443.8975, 397.2973));
    p += dot(p, p + 19.19);
    return fract(p.x * p.y);
  }

  void main(){
    vec2 uv = vUv;
    float line = uFocus + (uv.x - 0.5) * uTiltSkew;
    float d = abs(uv.y - line);
    float coc = smoothstep(uBand, uBand + uFall, d);
    coc = pow(coc, 1.25);

    vec3 sharp = texture2D(tSharp, uv).rgb;
    vec3 blur  = texture2D(tBlur, uv).rgb;
    vec3 col = mix(sharp, blur, coc);

    col += texture2D(tBloom, uv).rgb * uBloom;

    col *= uExposure;
    col = aces(col);

    // Grade. Blue hour is cold, but snow at blue hour is far less SATURATED than a naive
    // render makes it: the shadows get a small blue lift, the midtones a small warm one,
    // and the deepest blues are pulled back toward neutral so the frame is not one hue.
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(l), col, uSat);
    float shadow = smoothstep(0.35, 0.0, l);
    float mid = smoothstep(0.08, 0.42, l) * smoothstep(0.95, 0.5, l);
    col += vec3(-0.004, 0.002, 0.016) * shadow;
    col += vec3(0.030, 0.016, -0.008) * mid * uWarm;
    // pull the most saturated blues back toward neutral
    float blueness = clamp((col.b - max(col.r, col.g)) * 2.4, 0.0, 1.0);
    col = mix(col, vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), blueness * 0.12);
    col *= vec3(1.02, 1.0, 0.982);

    // vignette
    vec2 q = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
    float v = 1.0 - uVignette * dot(q, q) * 1.15;
    col *= clamp(v, 0.0, 1.0);

    // film grain, a touch more in the blurred field so it does not look like plastic
    float g = hash(uv * uRes + fract(uTime) * 311.7) - 0.5;
    col += g * uGrain * (1.0 - coc * 0.82);

    col *= uFade;

    // sRGB out
    col = max(col, vec3(0.0));
    vec3 lo = col * 12.92;
    vec3 hi = 1.055 * pow(col, vec3(1.0 / 2.4)) - 0.055;
    gl_FragColor = vec4(mix(hi, lo, step(col, vec3(0.0031308))), 1.0);
  }
`;

export function makePostFX(renderer, opts = {}) {
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const scn = new Scene();
  const quad = new Mesh(QUAD, null);
  quad.frustumCulled = false;
  scn.add(quad);

  const blurMat = new ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uDir: { value: new Vector2() } },
    vertexShader: VERT, fragmentShader: BLUR, depthTest: false, depthWrite: false,
  });
  const brightMat = new ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uThreshold: { value: 0.75 }, uKnee: { value: 0.45 } },
    vertexShader: VERT, fragmentShader: BRIGHT, depthTest: false, depthWrite: false,
  });
  const compMat = new ShaderMaterial({
    uniforms: {
      tSharp: { value: null }, tBlur: { value: null }, tBloom: { value: null },
      uRes: { value: new Vector2(1, 1) },
      uFocus: { value: 0.47 }, uBand: { value: 0.1 }, uFall: { value: 0.3 },
      uTiltSkew: { value: 0.0 }, uBloom: { value: 0.55 }, uVignette: { value: 0.42 },
      uGrain: { value: 0.016 }, uExposure: { value: 1.0 }, uSat: { value: 1.1 },
      uTime: { value: 0 }, uFade: { value: 1 }, uWarm: { value: 1 },
    },
    vertexShader: VERT, fragmentShader: COMPOSITE, depthTest: false, depthWrite: false,
  });

  let rtScene = null, rtHalfA = null, rtHalfB = null, rtBrightA = null, rtBrightB = null;
  let W = 0, H = 0, dofDiv = 2, bloomDiv = 4, msaa = 4;

  function setSize(w, h, { dofDivisor = 2, bloomDivisor = 4, samples = 4 } = {}) {
    msaa = samples;
    W = Math.max(2, w | 0); H = Math.max(2, h | 0);
    dofDiv = dofDivisor; bloomDiv = bloomDivisor;
    for (const rt of [rtScene, rtHalfA, rtHalfB, rtBrightA, rtBrightB]) rt && rt.dispose();
    rtScene = new WebGLRenderTarget(W, H, {
      minFilter: LinearFilter, magFilter: LinearFilter, format: RGBAFormat,
      type: HalfFloatType, depthBuffer: true, stencilBuffer: false, generateMipmaps: false,
      samples: msaa,
    });
    rtScene.texture.colorSpace = LinearSRGBColorSpace;
    rtHalfA = makeRT(W / dofDiv, H / dofDiv);
    rtHalfB = makeRT(W / dofDiv, H / dofDiv);
    rtBrightA = makeRT(W / bloomDiv, H / bloomDiv);
    rtBrightB = makeRT(W / bloomDiv, H / bloomDiv);
    compMat.uniforms.uRes.value.set(W, H);
  }

  function pass(mat, target) {
    quad.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(scn, cam);
  }

  function blur(src, a, b, radius) {
    blurMat.uniforms.tDiffuse.value = src.texture;
    blurMat.uniforms.uDir.value.set(radius / a.width, 0);
    pass(blurMat, a);
    blurMat.uniforms.tDiffuse.value = a.texture;
    blurMat.uniforms.uDir.value.set(0, radius / a.height);
    pass(blurMat, b);
  }

  const stats = { calls: 0, triangles: 0 };

  const params = {
    focus: 0.47, band: 0.1, fall: 0.3, skew: 0.0,
    bloom: 0.55, vignette: 0.42, grain: 0.016, exposure: 1.0, sat: 1.1, warm: 1.0,
    dofRadius: 1.9, dofIterations: 2, bloomRadius: 2.2, fade: 1,
  };

  function render(scene, camera, time) {
    const prevTone = renderer.toneMapping;
    renderer.toneMapping = NoToneMapping;      // the composite does ACES itself
    renderer.setRenderTarget(rtScene);
    renderer.clear();
    renderer.render(scene, camera);
    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
    renderer.toneMapping = prevTone;

    // bloom
    if (params.bloom > 0.001) {
      brightMat.uniforms.tDiffuse.value = rtScene.texture;
      pass(brightMat, rtBrightA);
      blur(rtBrightA, rtBrightB, rtBrightA, params.bloomRadius);
      blur(rtBrightA, rtBrightB, rtBrightA, params.bloomRadius * 1.9);
    }

    // defocus field
    blurMat.uniforms.tDiffuse.value = rtScene.texture;
    blurMat.uniforms.uDir.value.set(params.dofRadius / rtHalfA.width, 0);
    pass(blurMat, rtHalfA);
    blurMat.uniforms.tDiffuse.value = rtHalfA.texture;
    blurMat.uniforms.uDir.value.set(0, params.dofRadius / rtHalfA.height);
    pass(blurMat, rtHalfB);
    for (let i = 1; i < params.dofIterations; i++) {
      blur(rtHalfB, rtHalfA, rtHalfB, params.dofRadius * (1 + i * 0.9));
    }

    const u = compMat.uniforms;
    u.tSharp.value = rtScene.texture;
    u.tBlur.value = rtHalfB.texture;
    u.tBloom.value = rtBrightA.texture;
    u.uFocus.value = params.focus; u.uBand.value = params.band;
    u.uFall.value = params.fall; u.uTiltSkew.value = params.skew;
    u.uBloom.value = params.bloom; u.uVignette.value = params.vignette;
    u.uGrain.value = params.grain; u.uExposure.value = params.exposure;
    u.uSat.value = params.sat; u.uTime.value = time; u.uFade.value = params.fade;
    u.uWarm.value = params.warm;
    pass(compMat, null);
  }

  function dispose() {
    for (const rt of [rtScene, rtHalfA, rtHalfB, rtBrightA, rtBrightB]) rt && rt.dispose();
    blurMat.dispose(); brightMat.dispose(); compMat.dispose();
  }

  return { setSize, render, params, stats, dispose };
}
