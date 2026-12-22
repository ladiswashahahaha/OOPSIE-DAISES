// The old-console look: draw small, limit the colours, then scale up with hard pixels.
import * as THREE from 'three';

export class RetroScreen {
  constructor(renderer) {
    this.renderer = renderer;
    this.target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, fog: false,
      uniforms: this.uniforms = { picture: { value: this.target.texture }, impact: { value: 0 }, sad: { value: 0 }, glitch: { value: 0 }, faint: { value: 0 }, clock: { value: 0 }, middle: { value: new THREE.Vector2(0.5, 0.5) }, shape: { value: 1 }, scope: { value: 0 }, size: { value: new THREE.Vector2(1, 1) } },
      vertexShader: 'varying vec2 at; void main(){ at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D picture; uniform float impact, shape, scope, sad, glitch, faint, clock; uniform vec2 middle, size; varying vec2 at;
        float hash(float n){ return fract(sin(n * 127.1) * 43758.5453); }
        float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
        float bayer4(vec2 a){ return bayer2(.5 * a) * .25 + bayer2(a); }
        void main(){
          vec2 from = at;
          if (glitch > 0.) {                                      // strips of the picture that slip sideways
            float tick = floor(clock * 16.), strip = floor(at.y * 26. + hash(tick) * 9.);
            if (hash(strip + tick * 3.7) > 1. - glitch * .45) from.x += (hash(strip * 1.7 + tick) - .5) * .22 * glitch;
          }
          vec2 split = vec2(.007 * glitch, 0.);
          vec3 c = vec3(texture2D(picture, from + split).r, texture2D(picture, from).g, texture2D(picture, from - split).b);
          c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
          if (sad > 0.) {                                         // the nightmare: only blood red, daisy gold and jump pads keep their colour
            float grey = dot(c, vec3(.3, .55, .15));
            float red = smoothstep(.16, .34, c.r - max(c.g, c.b)) * (1. - smoothstep(.1, .2, c.g - c.b));
            float gold = step(.68, c.g) * smoothstep(.2, .35, c.g - c.b), blue = step(.6, c.b) * smoothstep(.25, .4, c.b - c.r);
            c = mix(c, mix(grey * vec3(.9, .92, 1.04), c, max(red, max(gold, blue))), sad);
          }
          c = mix(c, smoothstep(0., 1., c), .35);               // a bit more punch
          vec2 v = at - .5; c *= 1. - dot(v, v) * .55;           // darker corners
          c *= 1. - faint * smoothstep(.05, .75, length(v)) - faint * .15;   // your eyes closing
          if (scope > 0.) {                                       // looking through a scope, one screen pixel at a time
            vec2 p = floor(gl_FragCoord.xy) - floor(size * .5), q = abs(p);
            float glass = floor(size.y * .43), r = length(p), far = max(q.x, q.y), thin = min(q.x, q.y);
            c *= 1. - .45 * smoothstep(glass * .72, glass, r);     // the glass gets darker towards its edge
            if (thin < 1. && far > 5.) c = vec3(.04, .02, .05);    // hairs, thicker further out
            if (thin < 3. && far > glass * .55) c = vec3(.04, .02, .05);
            float mark = floor(glass * .11);
            if (thin < 4. && far > 5. && far < glass * .5 && mod(far, mark) < 1.) c = vec3(.04, .02, .05);
            if (q.x + q.y < 2.) c = vec3(1., .16, .12);            // the red dot is where the shot goes
            if (r > glass) c = vec3(.05, .035, .065);
            if (r > glass && r < glass + 4.) c = p.y > r * .5 ? vec3(.45, .41, .5) : vec3(.2, .17, .24); // the ring, lit from above
            c = mix(vec3(0.), c, scope);
          }
          c = floor(c * 31. + bayer4(gl_FragCoord.xy)) / 31.;    // 32 shades per colour
          if (impact > 0.) {                                      // a parry: one frame of pure black and white
            vec2 d = (at - middle) * vec2(shape, 1.); float r = length(d), a = atan(d.y, d.x);
            float light = dot(c, vec3(.45, .4, .15)) + .12 * (1. - smoothstep(0., .9, r));
            float ink = step(.3, light);
            float n = floor(a * 11.5), ray = fract(sin(n * 91.7) * 437.5);        // speed lines rushing in from the edges
            if (abs(fract(a * 11.5) - .5) < .42 * smoothstep(.3 + ray * .5, 1.3, r)) ink = 1. - ink;
            float star = .035 + .11 * pow(abs(cos(a * 2. + .5)), 14.) + .06 * pow(abs(cos(a * 3. - .4)), 20.);
            if (r < star * 2.) ink = 0.;
            if (r < star * 1.45) ink = 1.;                                       // the spark where fist meets shot
            c = vec3(impact > 1.5 ? 1. : ink);
          }
          gl_FragColor = vec4(c, 1.);
        }`,
    })));
  }
  setSize(width, height, pixelSize) {
    const w = Math.max(2, Math.round(width / pixelSize)), h = Math.max(2, Math.round(height / pixelSize));
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.target.setSize(w, h);
    this.uniforms.size.value.set(w, h);
  }
  /** The parry's impact frame. look: 0 off, 1 black and white, 2 all white. x, y: where the spark is, 0 to 1. */
  setImpact(look, x = 0.5, y = 0.5) {
    this.uniforms.impact.value = look;
    this.uniforms.middle.value.set(x, y);
    this.uniforms.shape.value = this.target.width / this.target.height;
  }
  /** sad: how far the colours are gone. glitch: how broken the picture is. faint: how close you are to passing out. All 0 to 1. */
  setMood({ sad = 0, glitch = 0, faint = 0, clock = 0 } = {}) { this.uniforms.sad.value = sad; this.uniforms.glitch.value = glitch; this.uniforms.faint.value = faint; this.uniforms.clock.value = clock % 60; }
  /** Looking through a scope. on: 0 no, up to 1 yes; in between, the glass is still dark. */
  setScope(on) { this.uniforms.scope.value = on; }
  begin() { this.renderer.setRenderTarget(this.target); this.renderer.clear(); }
  end() { this.renderer.setRenderTarget(null); this.renderer.render(this.scene, this.camera); }
}
