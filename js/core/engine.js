/* ============================================================
   Ядро: рендерър, сцена, камера, светлини, небе, цикъл ден/нощ.
   ============================================================ */
(function (G) {
  'use strict';
  const E = {};
  let renderer, scene, camera, hemi, sun, skyDome, sunDisc, moonDisc, stars;
  const C = () => new THREE.Color();
  const tmpA = C(), tmpB = C();

  /* Ключови палитри по часове (sRGB hex) */
  const NIGHT = { top: 0x0c1228, bot: 0x1e2748, fog: 0x171d36, sun: 0x9fb4ff, sunI: 0.42, hSky: 0x5668a0, hGnd: 0x34343f, hI: 0.95 };
  const KEYS = [
    Object.assign({ h: 0 }, NIGHT),
    Object.assign({ h: 5 }, NIGHT),
    { h: 6.5, top: 0x3f5f9a, bot: 0xf2a65a, fog: 0xd9a070, sun: 0xffb070, sunI: 0.75, hSky: 0x7f8fb0, hGnd: 0x4a3a2a, hI: 0.7 },
    { h: 8,   top: 0x4a8fd8, bot: 0xcfe3f5, fog: 0xcfdbe8, sun: 0xfff0d0, sunI: 1.15, hSky: 0xbfd9ff, hGnd: 0x6b6a5a, hI: 0.9 },
    { h: 13,  top: 0x2f7fd0, bot: 0xd6e9f7, fog: 0xd2dfe9, sun: 0xffffff, sunI: 1.25, hSky: 0xcfe4ff, hGnd: 0x77765f, hI: 0.95 },
    { h: 17.5,top: 0x3d84c8, bot: 0xe6d8b8, fog: 0xd8cdb6, sun: 0xffe6b8, sunI: 1.05, hSky: 0xc6d8f0, hGnd: 0x6f6656, hI: 0.85 },
    { h: 19.5,top: 0x4a5a9a, bot: 0xf08a4a, fog: 0xc88868, sun: 0xff9a50, sunI: 0.55, hSky: 0x8a7fa8, hGnd: 0x4a3a30, hI: 0.65 },
    Object.assign({ h: 21 }, NIGHT),
    Object.assign({ h: 24 }, NIGHT)
  ];
  const lerp = (a, b, t) => a + (b - a) * t;
  function lerpHex(a, b, t, out) { tmpA.setHex(a); tmpB.setHex(b); out.copy(tmpA).lerp(tmpB, t); return out; }

  E.init = function (canvas) {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, G.IsMobile ? 1.25 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (G.Tex) G.Tex.setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xd2dfe9, 70, 340);
    camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 700);
    scene.add(camera);

    hemi = new THREE.HemisphereLight(0xcfe4ff, 0x77765f, 0.95);
    scene.add(hemi);
    sun = new THREE.DirectionalLight(0xffffff, 1.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(G.IsMobile ? 1024 : 2048, G.IsMobile ? 1024 : 2048);
    sun.shadow.camera.left = -42; sun.shadow.camera.right = 42;
    sun.shadow.camera.top = 42; sun.shadow.camera.bottom = -42;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 260;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 2;
    scene.add(sun); scene.add(sun.target);

    // Небе
    skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(520, 24, 12),
      new THREE.ShaderMaterial({
        uniforms: { top: { value: new THREE.Color(0x2f7fd0) }, bottom: { value: new THREE.Color(0xd6e9f7) }, offset: { value: 20 }, exponent: { value: 0.7 },
          sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color(0xfff0c0) }, glow: { value: 0.6 } },
        vertexShader: 'varying vec3 vWorldPosition; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWorldPosition = wp.xyz - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform float offset; uniform float exponent; uniform vec3 sunDir; uniform vec3 sunColor; uniform float glow; varying vec3 vWorldPosition;
          void main(){ vec3 d = normalize(vWorldPosition); float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
            vec3 c = mix(bottom, top, max(pow(max(h, 0.0), exponent), 0.0));
            float g = pow(max(dot(d, sunDir), 0.0), 18.0); c += sunColor * g * glow * 0.35; c += sunColor * pow(max(dot(d, sunDir), 0.0), 3.0) * glow * 0.08;
            gl_FragColor = vec4(pow(c, vec3(2.2)), 1.0); }`,
        side: THREE.BackSide, depthWrite: false, fog: false
      })
    );
    skyDome.renderOrder = -10;
    scene.add(skyDome);

    sunDisc = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff1b8, fog: false }));
    scene.add(sunDisc);
    moonDisc = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 12), new THREE.MeshBasicMaterial({ color: 0xe8eeff, fog: false }));
    scene.add(moonDisc);

    const starPos = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI * 0.5 + 0.05, r = 500;
      starPos[i * 3] = Math.cos(a) * Math.cos(e) * r; starPos[i * 3 + 1] = Math.sin(e) * r; starPos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    scene.add(stars);

    // облаци — сплескани низкополигонални топчета, бавно се движат
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1, emissive: new THREE.Color(0x6a7080), emissiveIntensity: 0.35 });
    const cg = new THREE.IcosahedronGeometry(1, 1); cg.scale(1, 0.42, 1);
    E.clouds = new THREE.InstancedMesh(cg, cloudMat, 240);
    const cm = new THREE.Matrix4(), cq = new THREE.Quaternion(), cp = new THREE.Vector3(), cs = new THREE.Vector3();
    E.cloudData = [];
    let ci = 0;
    for (let k = 0; k < 70 && ci < 240; k++) {
      const cx = (Math.random() - 0.5) * 900, cz = (Math.random() - 0.5) * 900, cy = 110 + Math.random() * 50, base = 14 + Math.random() * 22;
      const n = 2 + ((Math.random() * 3) | 0);
      for (let j = 0; j < n && ci < 240; j++) {
        cp.set(cx + (Math.random() - 0.5) * base * 2.2, cy + (Math.random() - 0.5) * 4, cz + (Math.random() - 0.5) * base * 1.2);
        cs.set(base * (0.6 + Math.random() * 0.8), base * (0.5 + Math.random() * 0.5), base * (0.6 + Math.random() * 0.8));
        cq.setFromEuler(new THREE.Euler(0, Math.random() * 6.28, 0));
        cm.compose(cp, cq, cs); E.clouds.setMatrixAt(ci, cm); ci++;
      }
      E.cloudData.push({ x: cx, z: cz, n });
    }
    E.clouds.count = ci; E.clouds.instanceMatrix.needsUpdate = true;
    E.clouds.castShadow = false; E.clouds.receiveShadow = false; E.clouds.frustumCulled = false;
    scene.add(E.clouds);
    E.clouds2 = E.clouds.clone(); E.clouds2.frustumCulled = false; scene.add(E.clouds2);   // втора копие за безшевно повтаряне
    E.cloudMat = cloudMat;

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      if (G.Post) G.Post.resize();
    });
    E.renderer = renderer;
  };

  /* Обновява светлината и небето за даден час (0..24) и позиция на играча */
  E.update = function (hour, playerPos, camPos) {
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].h <= hour) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const t = Math.max(0, Math.min(1, (hour - a.h) / (b.h - a.h)));

    const u = skyDome.material.uniforms;
    lerpHex(a.top, b.top, t, u.top.value);
    lerpHex(a.bot, b.bot, t, u.bottom.value);
    scene.fog.color.setHex(a.fog).lerp(tmpB.setHex(b.fog), t).convertSRGBToLinear();
    scene.background = null;

    sun.color.setHex(a.sun).lerp(tmpB.setHex(b.sun), t);
    const sunI = lerp(a.sunI, b.sunI, t);
    hemi.color.setHex(a.hSky).lerp(tmpB.setHex(b.hSky), t);
    hemi.groundColor.setHex(a.hGnd).lerp(tmpB.setHex(b.hGnd), t);
    hemi.intensity = lerp(a.hI, b.hI, t);

    // Посока на слънцето: изток (+X) в 6:00, запад (−X) в 18:00
    const th = (hour - 6) / 12 * Math.PI;
    const sx = Math.cos(th), sy = Math.sin(th) * 0.9 + 0.02;
    const night = Math.max(0, Math.min(1, (0.06 - sy) / 0.16));
    let dir;
    if (sy > -0.04) dir = new THREE.Vector3(sx, Math.max(sy, 0.03), -0.45).normalize();
    else dir = new THREE.Vector3(-sx, Math.max(-sy, 0.25), 0.4).normalize();
    sun.intensity = sunI;
    sun.position.set(playerPos.x + dir.x * 110, dir.y * 110, playerPos.z + dir.z * 110);
    sun.target.position.set(playerPos.x, 0, playerPos.z);
    sun.target.updateMatrixWorld();

    skyDome.position.copy(camPos); stars.position.copy(camPos);
    sunDisc.position.set(camPos.x + sx * 480, sy * 480, camPos.z - 0.45 * 480);
    moonDisc.position.set(camPos.x - sx * 480, -sy * 480, camPos.z + 0.4 * 480);
    sunDisc.visible = sy > -0.08; moonDisc.visible = sy < 0.08;
    u.sunDir.value.set(sx, sy, -0.45).normalize(); u.glow.value = sy > 0 ? 0.8 : 0.1;
    u.sunColor.value.setHex(0xfff0c0).lerp(tmpB.setHex(0xff8a3a), Math.max(0, 1 - sy * 4));
    sunDisc.material.color.setHex(0xfff1b8).lerp(tmpB.setHex(0xff9a4a), Math.max(0, 1 - sy * 3));
    stars.material.opacity = night;
    stars.visible = night > 0.02;

    E.nightFactor = night; E.sunDir = dir;
    // облаци: по-тъмни нощем, плуват бавно
    E.cloudMat.emissiveIntensity = 0.35 * (1 - night) + 0.04;
    E.cloudMat.color.setHex(0xffffff).lerp(tmpB.setHex(0x30384a), night);
    return night;
  };
  E.updateClouds = function (dt, camPos) {
    E.clouds.position.x = ((performance.now() * 0.0018) % 900) - 450 + camPos.x;
    E.clouds.position.z = camPos.z;
    E.clouds2.position.x = E.clouds.position.x - 900; E.clouds2.position.z = camPos.z;
  };

  /* Адаптивно качество: сваля pixelRatio/пост-обработка/сенки при нисък FPS */
  E.quality = 2; E._fpsAcc = 0; E._fpsN = 0; E._fpsT = 0;
  E.adapt = function (dt) {
    if (!G.IsMobile) return;
    E._fpsAcc += dt; E._fpsN++; E._fpsT += dt;
    if (E._fpsT < 2.5) return;
    const fps = E._fpsN / E._fpsAcc; E._fpsAcc = 0; E._fpsN = 0; E._fpsT = 0;
    if (fps < 27 && E.quality > 0) {
      E.quality--;
      if (E.quality === 1) { renderer.setPixelRatio(1); if (G.Post) G.Post.resize(); }
      if (E.quality === 0) { if (G.Post) G.Post.enabled = false; sun.castShadow = false; }
    } else if (fps > 55 && E.quality < 2) {
      E.quality++;
      if (E.quality === 1) { sun.castShadow = true; }
      if (E.quality === 2) { renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25)); if (G.Post) { G.Post.enabled = true; G.Post.resize(); } }
    }
  };
  E.render = function (night) {
    if (G.Post && G.Post.enabled) G.Post.render(scene, camera, night || 0);
    else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
  };
  E.scene = function () { return scene; };
  E.camera = function () { return camera; };
  G.Engine = E;
})(window.G);
