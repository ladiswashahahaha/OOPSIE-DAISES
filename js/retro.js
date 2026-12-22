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
      uniforms: this.uniforms = { picture: { value: this.target.texture }, impact: { value: 0 }, middle: { value: new THREE.Vector2(0.5, 0.5) }, shape: { value: 1 } },
      vertexShader: 'varying vec2 at; void main(){ at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D picture; uniform float impact, shape; uniform vec2 middle; varying vec2 at;
        float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
        float bayer4(vec2 a){ return bayer2(.5 * a) * .25 + bayer2(a); }
        void main(){
          vec3 c = texture2D(picture, at).rgb;
          c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
          c = mix(c, smoothstep(0., 1., c), .35);               // a bit more punch
          vec2 v = at - .5; c *= 1. - dot(v, v) * .55;           // darker corners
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
  }
  /** The parry's impact frame. look: 0 off, 1 black and white, 2 all white. x, y: where the spark is, 0 to 1. */
  setImpact(look, x = 0.5, y = 0.5) {
    this.uniforms.impact.value = look;
    this.uniforms.middle.value.set(x, y);
    this.uniforms.shape.value = this.target.width / this.target.height;
  }
  begin() { this.renderer.setRenderTarget(this.target); this.renderer.clear(); }
  end() { this.renderer.setRenderTarget(null); this.renderer.render(this.scene, this.camera); }
}
