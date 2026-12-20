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
    vec2 p = vUv - 0.5;
    float radius = length(p);
    float angle = atan(p.y, p.x);
    float ripple = sin(radius * 35.0 - uTime * 1.4 + noise(p * 5.0) * 3.0) * 0.5 + 0.5;
    float edge = smoothstep(0.49, 0.08, radius);
    float ring = exp(-abs(radius - (0.29 + sin(angle * 3.0 + uTime * 0.25) * 0.012)) * 75.0);
    float grain = noise(vUv * 180.0 + uTime * 0.1);
    float mouseGlow = exp(-length(vUv - (uMouse * 0.5 + 0.5)) * 5.0);
    vec3 deep = vec3(0.035, 0.075, 0.13);
    vec3 ice = vec3(0.40, 0.70, 0.83);
    vec3 light = vec3(0.82, 0.91, 0.96);
    vec3 color = mix(deep, ice, ripple * 0.28 + ring * 0.75);
    color += light * (ring * 0.65 + mouseGlow * 0.12);
    color += grain * 0.025;
    gl_FragColor = vec4(color * edge, edge * 0.88);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`