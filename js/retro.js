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
      uniforms: { picture: { value: this.target.texture } },
      vertexShader: 'varying vec2 at; void main(){ at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D picture; varying vec2 at;
        float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
        float bayer4(vec2 a){ return bayer2(.5 * a) * .25 + bayer2(a); }
        void main(){
          vec3 c = texture2D(picture, at).rgb;
          c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
          c = mix(c, smoothstep(0., 1., c), .35);               // a bit more punch
          vec2 v = at - .5; c *= 1. - dot(v, v) * .55;           // darker corners
          c = floor(c * 31. + bayer4(gl_FragCoord.xy)) / 31.;    // 32 shades per colour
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
  begin() { this.renderer.setRenderTarget(this.target); this.renderer.clear(); }
  end() { this.renderer.setRenderTarget(null); this.renderer.render(this.scene, this.camera); }
}
