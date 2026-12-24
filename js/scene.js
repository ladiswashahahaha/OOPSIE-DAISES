// Turns a generated map into something to look at: pixel tiles over a sea of lava.
import * as THREE from 'three';
import { buildSurfaces } from './build.js';

export const LAVA_LEVEL = -60;
const HAZE = '#54151d';
const MOODS = {
  // The campaign's, one for each level that doesn't borrow one from below.
  vault: { haze: '#2a2036', sea: '#7d7490', middle: '#171225', sunTop: '#ffd9a0', sunLow: '#b8542c', glow: '#5a3340', below: '#8a5a7a', sun: '#ffcf9a', ember: '#ffbe70' },
  office: { haze: '#757058', sea: '#c9c2ac', middle: '#3f3d48', sunTop: '#fffbe0', sunLow: '#d9c078', glow: '#8a8058', below: '#c8bd90', sun: '#fff0c8', ember: '#f6f0dc', lamps: '#fff2b8' },
  bin: { haze: '#46503a', sea: '#b4b49a', middle: '#20303a', sunTop: '#f6f6c8', sunLow: '#a8a848', glow: '#5e6a34', below: '#a8c060', sun: '#eef0c0', ember: '#e8f0a0', lamps: '#ffd27a' },
  blaze: { haze: '#7a2412', middle: '#3a0f1c', sunTop: '#fff2a0', sunLow: '#ff6a1a', glow: '#d0501a', below: '#ff7a2c', sun: '#ffb070', ember: '#ffe27a' },
  update: { haze: '#aca8c0', sea: '#d8d5e6', middle: '#6f6a94', sunTop: '#ffffff', sunLow: '#ffd0e0', glow: '#c0a8c8', below: '#e0d8f0', sun: '#fff4f0', ember: '#ffffff', lamps: '#ffe0b0' },
  dawn: { haze: '#c4687a', sea: '#d8a8b0', middle: '#40306e', sunTop: '#fffbd0', sunLow: '#ff8a5a', glow: '#e8804a', below: '#ff9a8a', sun: '#ffd8a8', ember: '#ffe9b0', lamps: '#ffe0a0' },
  lava: { haze: HAZE, middle: '#5f1d3c', sunTop: '#ffbc62', sunLow: '#e13831', glow: '#a03f27', below: '#ff6a3c', sun: '#ffc591', ember: '#ffad59' },
  void: { haze: '#1b1a22', middle: '#0d0c13', sunTop: '#050408', sunLow: '#020203', glow: '#8d8a9c', below: '#3a3946', sun: '#a9abc0', ember: '#e8e6f0', sea: '#24232d', lamps: '#24232c' }, // the nightmare
  tar: { haze: '#4d3a24', middle: '#33283a', sunTop: '#fff0b8', sunLow: '#d98a2c', glow: '#80592a', below: '#ffb04a', sun: '#ffd9a0', ember: '#ffd27a' },
  storm: { haze: '#2c1c52', sea: '#9a92b0', middle: '#1b1646', sunTop: '#ffffff', sunLow: '#a274ff', glow: '#5a35a0', below: '#9a5cff', sun: '#dccbff', ember: '#cda8ff', lamps: '#d9b8ff' },
  bath: { haze: '#6d3346', sea: '#a9bcbc', middle: '#3f2a55', sunTop: '#fff4ea', sunLow: '#ff86a4', glow: '#a04a62', below: '#5fe0c8', sun: '#ffd9cf', ember: '#d8fff4', lamps: '#ffe0b0' }, // somebody's bathroom
  belly: { haze: '#7a1f33', middle: '#4a0f26', sunTop: '#ff9ab0', sunLow: '#8a1230', glow: '#7a1c34', below: '#8dff4a', sun: '#ffd0c4', ember: '#d8ff7a', lamps: '#ff8a9a' },
  mist: { haze: '#16283a', sea: '#4a5866', middle: '#0f1730', sunTop: '#ffffff', sunLow: '#8fc4e0', glow: '#2f5a78', below: '#3f9ac0', sun: '#c8e4ff', ember: '#9ff0ff', lamps: '#8fe8ff' },
  pond: { haze: '#1c2e30', sea: '#7a9484', middle: '#141c38', sunTop: '#f4f6e8', sunLow: '#a8b8a0', glow: '#33564a', below: '#3f8a5a', sun: '#d4e4dc', ember: '#c8f07a', lamps: '#ffd98a' }, // a warm night, with fireflies
  larder: { haze: '#120608', sea: '#2a0c0c', middle: '#0c0406', sunTop: '#1a0a08', sunLow: '#0c0404', glow: '#1c0808', below: '#5a1c14', sun: '#d8a888', ember: '#a87860', lamps: '#ffc27a' }, // nobody has ever opened a window in here
  acid: { haze: '#23481a', middle: '#123a2c', sunTop: '#f0ffb0', sunLow: '#6fae2a', glow: '#3f6a22', below: '#8dff4a', sun: '#e6ffc8', ember: '#a8ff59' },
};

/** The end of a long day: the sun on its way down, whatever the light was before. */
const EVENING = { haze: '#d8683c', sea: '#e8a070', middle: '#7a3a68', sunTop: '#fff4bc', sunLow: '#ff7a3a', glow: '#ff8a4a', below: '#ff9a5a', sun: '#ffb878', ember: '#ffe6a8', lamps: '#ffd98a' };
const SUN = [0.3, 0.035]; // how high it stands, and how low it gets

const EMBERS = 260;

/** Other ruins of the fortress, too far away to reach. Same shape as a map, so it is drawn the same way. */
function farIslands() {
  const map = { solids: [], pads: [], cells: [], scenery: [] };
  const box = (x, z, w, y0, y1, kind, d = w) => map.solids.push({ x0: x - w / 2, x1: x + w / 2, y0, y1, z0: z - d / 2, z1: z + d / 2, kind, ramp: null });
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2 + Math.random() * 0.25, r = 135 + (i % 3) * 45 + Math.random() * 20;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, top = -22 + Math.random() * 34, wide = 16 + Math.random() * 16;
    let y = top;
    for (const [k, h] of [[1, 4], [0.82, 5], [0.6, 7], [0.36, 8], [0.16, 7]]) { box(x + k * 3, z - k * 2, wide * k, y - h, y, 'rock'); y -= h; }
    const tall = 8 + Math.random() * 16, side = (Math.random() - 0.5) * wide * 0.4;
    box(x, z, wide * 0.62, top, top + 5, 'wall');
    box(x + side, z - side, 5, top + 5, top + 5 + tall, 'turret');
    if (i % 2) { box(x - side - 4, z + 4, 2.5, top + 5, top + 14, 'column'); box(x - side + 4, z + 4, 2.5, top + 5, top + 14, 'column'); box(x - side, z + 4, 13, top + 14, top + 16, 'slab', 4); }
  }
  return map;
}

/** Sky, light, lava sea and far-off towers: the parts that stay the same on every map. */
export function createBackdrop(scene, tiles) {
  scene.fog = new THREE.Fog(HAZE, 70, 420);
  const light = { haze: { value: new THREE.Color() }, middle: { value: new THREE.Color() }, sunTop: { value: new THREE.Color() }, sunLow: { value: new THREE.Color() }, glow: { value: new THREE.Color() } };
  const dim = { value: 1 }, sunAt = { value: new THREE.Vector3() };
  let warm = 0, low = 0, natural = MOODS.lava;
  let gloom = 0, mood = MOODS.lava;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(700, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { ...light, dim, sunAt },
      vertexShader: 'varying vec3 dir; void main(){ dir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float dim; uniform vec3 sunAt; uniform vec3 haze, middle, sunTop, sunLow, glow; varying vec3 dir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec3 d = normalize(dir);
          float h = max(d.y, 0.);
          vec3 c = mix(haze, middle, smoothstep(0., .22, h));
          c = mix(c, vec3(.012, .006, .028), smoothstep(.15, .7, h));
          // a huge blocky red sun
          vec3 s = normalize(sunAt);
          vec3 r = normalize(cross(s, vec3(0., 1., 0.))), u = cross(r, s);
          vec2 p = floor(vec2(dot(d, r), dot(d, u)) * 90.) / 90.;
          float l = length(p);
          if (dot(d, s) > 0.) {
            if (l < .17) c = mix(sunTop, sunLow, smoothstep(.1, -.16, p.y));
            else c += glow * exp(-(l - .17) * 9.);
          }
          vec2 cell = floor(vec2(atan(d.z, d.x) * 90., d.y * 110.));
          if (h > .15 && l > .2 && hash(cell) > .9965) c += vec3(.55, .45, .6) * smoothstep(.15, .5, h);
          gl_FragColor = vec4(c * dim, 1.);
        }`,
    }),
  );
  scene.add(sky);

  const ambient = new THREE.HemisphereLight('#a9a6e6', '#ff6a3c', 2.5);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight('#ffc591', 5.2);
  sun.position.set(75, 95, -60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 0;
  Object.assign(sun.shadow.camera, { left: -92, right: 92, top: 92, bottom: -92, near: 10, far: 280 });
  sun.shadow.normalBias = 0.12;
  sun.shadow.bias = -0.0006;
  sun.shadow.autoUpdate = false; // the arena never moves, so draw its shadows once
  scene.add(sun);

  const flow = (tile) => { const m = tiles[tile].map.clone(); m.wrapS = m.wrapT = THREE.MirroredRepeatWrapping; m.repeat.set(120, 120); return m; };
  /** The lava again in other colours, from dark to bright. */
  const dyed = (...ramp) => {
    const m = flow('lava'), from = m.image, c = document.createElement('canvas'), stops = ramp.map((r) => new THREE.Color(r).getRGB({}, THREE.SRGBColorSpace));
    c.width = from.width; c.height = from.height;
    const g = c.getContext('2d'); g.drawImage(from, 0, 0);
    const p = g.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < p.data.length; i += 4) {
      const v = Math.min(0.999, (p.data[i] + p.data[i + 1] * 2) / 620) * (stops.length - 1), n = Math.floor(v), k = v - n;
      ['r', 'g', 'b'].forEach((ch, j) => { p.data[i + j] = (stops[n][ch] + (stops[n + 1][ch] - stops[n][ch]) * k) * 255; });
    }
    g.putImageData(p, 0, 0);
    m.source = new THREE.Source(c); m.needsUpdate = true; // its own source: setting m.image would repaint the lava itself too
    return m;
  };
  const seas = { lava: flow('lava'), acid: flow('acid'), tar: dyed('#0d090c', '#1c1310', '#3a2413', '#8a5a1e', '#ffc65a'), storm: dyed('#120a2a', '#24124e', '#4a259a', '#8d5cf0', '#f0e2ff'), bath: dyed('#1f6f74', '#2f9c98', '#5cc9ba', '#b4f2e4', '#ffffff'), mist: dyed('#050a14', '#0c1a2c', '#1c3a52', '#4d8aa6', '#d4f6ff'), pond: dyed('#04100c', '#0a2018', '#16402c', '#3f7a4a', '#c8f0a8') }, windows = new THREE.MeshBasicMaterial({ color: '#ffa040' });
  Object.assign(seas, { vault: dyed('#07060c', '#120e1c', '#241a34', '#4a3560', '#c89060'), office: dyed('#5a5648', '#8a846e', '#b8b196', '#dcd6bc', '#ffffff'), bin: dyed('#1c2014', '#34381f', '#5c6030', '#98984a', '#ececa8'), update: dyed('#8a86a8', '#b0acc8', '#d0cce2', '#eceaf6', '#ffffff'), dawn: dyed('#2a1a3a', '#5a2a4e', '#a04660', '#e88060', '#fff0b8') });
  seas.void = seas.larder = seas.blaze = seas.lava; seas.belly = seas.acid;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: seas.lava }));
  sea.position.y = LAVA_LEVEL;
  scene.add(sea);

  const far = buildSurfaces(farIslands());
  for (const [tile, geometry] of Object.entries(far)) {
    const material = tile === 'glow' ? windows : tiles[tile].clone();
    material.vertexColors = tile !== 'glow';
    scene.add(new THREE.Mesh(geometry, material));
  }

  // Embers drifting up from the lava, all around you.
  const embers = new THREE.BufferGeometry(), spots = new Float32Array(EMBERS * 3);
  for (let i = 0; i < spots.length; i++) spots[i] = Math.random() * 90;
  embers.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  const drift = { time: { value: 0 }, eye: { value: new THREE.Vector3() }, colour: { value: new THREE.Color() } };
  const sparks = new THREE.Points(embers, new THREE.ShaderMaterial({
    uniforms: drift, transparent: true, depthWrite: false,
    vertexShader: `uniform float time; uniform vec3 eye; varying float glow;
      void main(){
        vec3 p = position + vec3(sin(time * .5 + position.y) * 2., time * (1.5 + fract(position.x) * 2.), cos(time * .4 + position.x) * 2.);
        p = mod(p - eye + 45., 90.) - 45.;
        float far = length(p);
        glow = smoothstep(45., 25., far) * smoothstep(2., 5., far) * (.5 + .5 * sin(time * 4. + position.z * 9.));
        gl_Position = projectionMatrix * viewMatrix * vec4(p + eye, 1.);
        gl_PointSize = clamp(26. / far, 1., 3.);
      }`,
    fragmentShader: 'uniform vec3 colour; varying float glow; void main(){ gl_FragColor = vec4(colour, glow); }',
  }));
  sparks.frustumCulled = false;
  scene.add(sparks);
  return {
    sky, sun,
    /** kind: a name from MOODS. Changes the light and the sky along with it. */
    setSea(y, kind = 'lava') {
      natural = MOODS[kind]; warm = -1;
      sea.position.y = y;
      sea.material.map = seas[kind];
      this.setEvening(0, 0);
    },
    /** warm: from 0, the light that belongs here, to 1, a sunset. sinks: how far the sun has gone down, from 0 to 1. */
    setEvening(k, sinks) {
      if (k === warm && sinks === low) return;
      const was = gloom; warm = k; low = sinks;
      mood = k ? Object.fromEntries(Object.keys(EVENING).map((name) => [name, new THREE.Color(natural[name] ?? (name === 'lamps' ? '#ffa040' : '#ffffff')).lerp(new THREE.Color(EVENING[name]), k)])) : natural;
      sunAt.value.set(0.62, SUN[0] + (SUN[1] - SUN[0]) * sinks, -0.72);
      for (const name of Object.keys(light)) light[name].value.set(mood[name]);
      ambient.groundColor.set(mood.below); sun.color.set(mood.sun); drift.colour.value.set(mood.ember);
      gloom = -1; this.setGloom(Math.max(0, was));
    },
    /** The dark closing in: from 0, as it always is, to 1, where you can't see your own feet. What glows by itself still does. */
    setGloom(k) {
      if (k === gloom) return;
      gloom = k; const left = 1 - k;
      ambient.intensity = 2.5 * (0.05 + 0.95 * left * left); sun.intensity = 5.2 * (0.03 + 0.97 * left); dim.value = 0.015 + 0.985 * left;
      scene.fog.near = 70 * left * left + 5; scene.fog.far = 420 * left * left + 46; scene.fog.color.set(mood.haze).multiplyScalar(dim.value);
      sea.material.color.set(mood.sea ?? '#ffffff').multiplyScalar(dim.value); windows.color.set(mood.lamps ?? '#ffa040').multiplyScalar(dim.value);
    },
    update(time, eye) {
      drift.time.value = time; drift.eye.value.copy(eye);
      sea.material.map.offset.set(Math.floor(time * 6) / 512, Math.floor(Math.sin(time * 0.3) * 40) / 512);
    },
  };
}

/** Builds the arena. Returns { group, update(time), dispose() }. */
export function buildArena(map, tiles) {
  const group = new THREE.Group();
  const own = []; // things made just for this map, thrown away with it
  const keep = (thing) => { own.push(thing); return thing; };
  const dead = map.sea === 'void'; // the nightmare: every lamp is out and the lava has gone cold
  const glowAmber = keep(new THREE.MeshBasicMaterial({ color: dead ? '#24232c' : '#ffa040' }));
  for (const [tile, geometry] of Object.entries(buildSurfaces(map.slabs ? { ...map, solids: map.solids.filter((s) => !s.slab), pads: [] } : map))) {
    let material = glowAmber;
    if (tile !== 'glow') { material = keep(tiles[tile].clone()); material.vertexColors = true; if (dead && tile === 'lava') material.color.set('#3a3946'); }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = tile !== 'lava' && tile !== 'glow' && !(map.sea === 'belly' && tile === 'flesh'); // that one is a roof too, and it would be night
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const m = new THREE.Matrix4();
  const copies = (geometry, material, places) => {
    if (!places.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, places.length);
    places.forEach(([x, y, z], i) => mesh.setMatrixAt(i, m.makeTranslation(x, y, z)));
    mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    own.push(mesh);
    return mesh;
  };
  const glowBlue = keep(new THREE.MeshBasicMaterial({ color: '#4fd0ff' }));
  const dark = keep(new THREE.MeshLambertMaterial({ color: '#5b586e', flatShading: true }));
  const red = keep(new THREE.MeshLambertMaterial({ color: '#d0303a', flatShading: true }));
  const middles = (kind) => map.solids.filter((s) => s.kind === kind).map((s) => [(s.x0 + s.x1) / 2, s.y0, (s.z0 + s.z1) / 2]);
  copies(keep(new THREE.CylinderGeometry(0.45, 0.45, 1.25, 8).translate(0, 0.625, 0)), dark, middles('barrel'));
  copies(keep(new THREE.CylinderGeometry(0.48, 0.48, 0.4, 8).translate(0, 0.62, 0)), red, middles('barrel'));
  copies(keep(new THREE.BoxGeometry(1.16, 2, 0.26).translate(0, 2.2, 0)), glowAmber, middles('pylon'));
  copies(keep(new THREE.BoxGeometry(0.26, 2, 1.16).translate(0, 2.2, 0)), glowAmber, middles('pylon'));
  copies(keep(new THREE.BoxGeometry(1.6, 0.4, 1.6).translate(0, 0.2, 0)), dark, middles('pylon'));

  // Jump pads: a dark slab with a blue light strip and a rising square.
  const still = map.pads.filter((p) => !p.slab), pads = still.map((p) => [p.x, p.y, p.z]);
  copies(keep(new THREE.CylinderGeometry(1.25, 1.45, 0.2, 8).translate(0, 0.1, 0)), dark, pads);
  copies(keep(new THREE.CylinderGeometry(1.4, 1.4, 0.07, 8).translate(0, 0.13, 0)), glowBlue, pads);
  copies(keep(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 8).translate(0, 0.21, 0)), glowBlue, pads);
  const ringGeometry = keep(new THREE.TorusGeometry(1, 0.06, 4, 8).rotateX(Math.PI / 2));
  const rings = still.map((p, i) => {
    const ring = new THREE.Mesh(ringGeometry, glowBlue);
    ring.position.set(p.x, p.y, p.z);
    ring.userData = { y: p.y, phase: i * 0.37 };
    group.add(ring);
    return ring;
  });

  // Slabs that can be eaten are little arenas of their own, moved up and down as a whole.
  const slabs = (map.slabs ?? []).map((s) => {
    const part = buildArena({ boss: map.boss, sea: map.sea, cells: [], solids: s.solids.map((o) => ({ ...o, slab: null })), pads: s.pads.map((p) => ({ ...p, slab: null })) }, tiles);
    group.add(part.group);
    return { s, part, was: 0 };
  });
  // Lava pouring off the islands into the sea below.
  const falling = keep(tiles.lava.map.clone());
  const fallMaterial = keep(new THREE.MeshBasicMaterial({ map: falling, side: THREE.DoubleSide, color: dead ? '#3a3946' : '#ffffff' }));
  for (const f of map.falls ?? []) {
    const tall = f.y - LAVA_LEVEL;
    const sheet = new THREE.PlaneGeometry(f.width, tall).translate(0, -tall / 2, 0);
    const uv = sheet.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * f.width / 5, uv.getY(i) * tall / 9);
    const mesh = new THREE.Mesh(sheet, fallMaterial);
    mesh.position.set(f.x + f.dx * 0.25, f.y + 0.05, f.z + f.dz * 0.25);
    mesh.rotation.y = Math.atan2(f.dx, f.dz);
    group.add(mesh);
  }

  if (map.dream) { // the same place again, upside down in the sky
    const above = group.clone();
    above.traverse((o) => { o.castShadow = o.receiveShadow = false; });
    above.scale.y = -1; above.position.y = 78; above.rotation.y = 0.35;
    group.add(above);
  }

  const painted = own.filter((o) => o.isMeshLambertMaterial && o.map), moss = new THREE.Color('#86c25e'); let green = 0;
  return {
    group,
    /** How overgrown everything is, from 0 to 1: see overgrowth.js. */
    tint(k) { if (k === green) return; green = k; for (const o of painted) o.color.set(dead && o.map === tiles.lava.map ? '#3a3946' : '#ffffff').lerp(moss, k * 0.8); },
    /** Returns true when something moved, so its shadow has to be drawn again. */
    update(time) {
      let moved = false;
      for (const b of slabs) {
        b.part.update(time);
        b.part.group.visible = b.s.drop > -40;
        b.part.group.position.y = b.s.drop;
        moved ||= b.was !== b.s.drop; b.was = b.s.drop;
      }
      falling.offset.y = Math.floor(time * 26) / 32 % 1;
      for (const r of rings) {
        const k = (time * 1.1 + r.userData.phase) % 1;
        r.position.y = r.userData.y + 0.2 + k * 1.5;
        r.scale.setScalar(1 - k * 0.5);
      }
      return moved;
    },
    dispose() {
      for (const b of slabs) b.part.dispose();
      group.removeFromParent();
      group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.geometry.dispose(); });
      for (const thing of own) thing.dispose();
    },
  };
}

/** Draws the map from above for the menu. Higher is brighter. */
export function drawMinimap(canvas, map) {
  const g = canvas.getContext('2d');
  const solids = map.solids.filter((s) => s.kind !== 'rock' && s.kind !== 'veil').sort((a, b) => a.y1 - b.y1);
  const reach = Math.max(...solids.map((s) => Math.max(Math.abs(s.x0), s.x1, Math.abs(s.z0), s.z1))) + 2;
  const scale = canvas.width / 2 / reach, at = (v) => canvas.width / 2 + v * scale;
  g.clearRect(0, 0, canvas.width, canvas.height);
  for (const s of solids) {
    const k = Math.max(0, Math.min(1, (s.y1 + 8) / 26));
    g.fillStyle = s.kind === 'lava' ? '#ff5a1f' : s.kind === 'spire' || s.kind === 'pylon' ? '#ffa040' : `hsl(${262 + k * 60} ${18 + k * 14}% ${20 + k * 58}%)`;
    g.fillRect(at(s.x0), at(s.z0), (s.x1 - s.x0) * scale, (s.z1 - s.z0) * scale);
  }
  g.fillStyle = '#4fd0ff';
  for (const p of map.pads) { g.beginPath(); g.arc(at(p.x), at(p.z), 1.6 * scale, 0, 7); g.fill(); }
}
