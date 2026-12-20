export const portalVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const portalFragmentShader = `
  uniform float uTime;
  uniform vec2 uMouse;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  void main() {
    vec2 p = (vUv - 0.5) * vec2(1.0, 0.72);
    float r = length(p);
    float a = atan(p.y, p.x);
    vec2 warped = p;
    warped += 0.035 * vec2(cos(a * 3.0 + uTime * 0.35), sin(a * 4.0 - uTime * 0.22));
    float n1 = noise(warped * 8.0 + vec2(0.0, -uTime * 0.18));
    float n2 = noise(warped * 17.0 - uTime * 0.11);
    float flow = sin(r * 48.0 - uTime * 1.8 + n1 * 5.0) * 0.5 + 0.5;
    float aperture = 1.0 - smoothstep(0.43, 0.50, r);
    float innerDepth = 1.0 - smoothstep(0.05, 0.48, r);
    float ringA = exp(-abs(r - (0.30 + sin(a * 5.0 + uTime * 0.28) * 0.012)) * 48.0);
    float ringB = exp(-abs(r - (0.19 + n1 * 0.018)) * 32.0);
    float center = exp(-r * 8.0);
    float mouseGlow = exp(-length(vUv - (uMouse * 0.5 + 0.5)) * 7.0);
    vec3 abyss = vec3(0.012, 0.026, 0.045);
    vec3 blue = vec3(0.18, 0.43, 0.60);
    vec3 ice = vec3(0.72, 0.88, 0.96);
    vec3 color = mix(abyss, blue, flow * 0.30 + n2 * 0.12);
    color += ice * (ringA * 0.55 + ringB * 0.22 + center * 0.12);
    color += vec3(0.25, 0.55, 0.72) * mouseGlow * 0.18;
    color *= innerDepth;
    color += ice * aperture * 0.035;
    float alpha = aperture * (0.84 + flow * 0.12);
    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
