/* ============================================================
   Пост-обработка: bloom (сияние на светлините), винетка и лека
   цветова корекция. Собствена реализация без добавки.
   ============================================================ */
(function (G) {
  'use strict';
  const P = { strength: 0.3, enabled: true };
  let renderer, rtScene, rtBright, rtA, rtB, quad, quadScene, quadCam, mBright, mBlur, mComp, w = 1, h = 1, bw = 1, bh = 1, scale = 0.5, iterations = 2;

  const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const FRAG_BRIGHT = `uniform sampler2D tDiffuse; uniform float threshold; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = max(c.r, max(c.g, c.b)); float k = max(0.0, l - threshold) / max(l, 0.0001); gl_FragColor = vec4(c.rgb * k, 1.0); }`;
  const FRAG_BLUR = `uniform sampler2D tDiffuse; uniform vec2 dir; varying vec2 vUv;
    void main(){ vec3 s = texture2D(tDiffuse, vUv).rgb * 0.227027;
      s += texture2D(tDiffuse, vUv + dir * 1.3846).rgb * 0.316216; s += texture2D(tDiffuse, vUv - dir * 1.3846).rgb * 0.316216;
      s += texture2D(tDiffuse, vUv + dir * 3.2308).rgb * 0.070270; s += texture2D(tDiffuse, vUv - dir * 3.2308).rgb * 0.070270;
      gl_FragColor = vec4(s, 1.0); }`;
  const FRAG_COMP = `uniform sampler2D tScene; uniform sampler2D tBloom; uniform float strength; uniform float vignette; uniform float saturation; uniform float contrast; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tScene, vUv).rgb;
      c += texture2D(tBloom, vUv).rgb * strength;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, saturation);
      c = (c - 0.5) * contrast + 0.5;
      vec2 d = vUv - 0.5; float v = smoothstep(0.85, 0.25, length(d) * 1.3);
      c *= mix(1.0, v, vignette);
      gl_FragColor = vec4(c, 1.0);
      #include <encodings_fragment>
    }`;

  function rt(width, height, samples) {
    const t = new THREE.WebGLRenderTarget(width, height, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false });
    if (samples) t.samples = samples;
    return t;
  }
  function mat(frag, uniforms) {
    return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
  }

  P.init = function (r, mobile) {
    renderer = r;
    scale = mobile ? 0.25 : 0.5; iterations = mobile ? 1 : 2;
    quadScene = new THREE.Scene(); quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    quad.frustumCulled = false; quadScene.add(quad);
    mBright = mat(FRAG_BRIGHT, { tDiffuse: { value: null }, threshold: { value: 0.72 } });
    mBlur = mat(FRAG_BLUR, { tDiffuse: { value: null }, dir: { value: new THREE.Vector2() } });
    mComp = mat(FRAG_COMP, { tScene: { value: null }, tBloom: { value: null }, strength: { value: P.strength }, vignette: { value: 0.45 }, saturation: { value: 1.16 }, contrast: { value: 1.04 } });
    P.resize();
  };

  P.resize = function () {
    if (!renderer) return;
    const size = new THREE.Vector2(); renderer.getSize(size);
    const pr = renderer.getPixelRatio();
    w = Math.max(2, Math.floor(size.x * pr)); h = Math.max(2, Math.floor(size.y * pr));
    bw = Math.max(2, Math.floor(w * scale)); bh = Math.max(2, Math.floor(h * scale));
    [rtScene, rtBright, rtA, rtB].forEach(t => { if (t) t.dispose(); });
    rtScene = rt(w, h, G.IsMobile ? 0 : 4);
    rtBright = rt(bw, bh, 0); rtA = rt(bw, bh, 0); rtB = rt(bw, bh, 0);
  };

  function pass(m, target) {
    quad.material = m;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCam);
  }

  P.render = function (scene, camera, night) {
    if (!P.enabled) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    renderer.setRenderTarget(rtScene);
    renderer.clear();
    renderer.render(scene, camera);
    mBright.uniforms.tDiffuse.value = rtScene.texture;
    pass(mBright, rtBright);
    let src = rtBright;
    for (let i = 0; i < iterations; i++) {
      mBlur.uniforms.tDiffuse.value = src.texture; mBlur.uniforms.dir.value.set(1 / bw * (1 + i), 0); pass(mBlur, rtA);
      mBlur.uniforms.tDiffuse.value = rtA.texture; mBlur.uniforms.dir.value.set(0, 1 / bh * (1 + i)); pass(mBlur, rtB);
      src = rtB;
    }
    mComp.uniforms.tScene.value = rtScene.texture;
    mComp.uniforms.tBloom.value = src.texture;
    mComp.uniforms.strength.value = 0.22 + night * 0.5;
    pass(mComp, null);
  };

  G.Post = P;
})(window.G);
