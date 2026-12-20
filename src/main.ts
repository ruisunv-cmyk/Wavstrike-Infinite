import * as THREE from 'three'
import { gsap } from 'gsap'
import { portalVertexShader, portalFragmentShader } from './shaders/portal'
import './style.css'

const canvas = document.querySelector<HTMLCanvasElement>('#universe')!
const loader = document.querySelector<HTMLElement>('#loader')!
const progressBar = document.querySelector<HTMLElement>('#progress-bar')!
const enterButton = document.querySelector<HTMLButtonElement>('#enter-button')!
const headline = document.querySelector<HTMLElement>('#headline')!
const intro = document.querySelector<HTMLElement>('#intro')!
const eyebrow = document.querySelector<HTMLElement>('#eyebrow')!
const scrollHint = document.querySelector<HTMLElement>('#scroll-hint')!

const scene = new THREE.Scene()
scene.background = new THREE.Color('#070b12')
scene.fog = new THREE.FogExp2('#111c2a', 0.018)
const sceneFog = scene.fog as THREE.FogExp2

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 220)
camera.position.set(1.15, 1.8, 15.5)

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65))
renderer.setSize(innerWidth, innerHeight)
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.22

scene.add(new THREE.HemisphereLight('#c9e3f0', '#101722', 1.25))
const keyLight = new THREE.DirectionalLight('#e3f1f7', 3.4)
keyLight.position.set(-4, 9, 8)
scene.add(keyLight)
const rimLight = new THREE.PointLight('#69b9df', 34, 42)
rimLight.position.set(5, 2, -4)
scene.add(rimLight)
const portalLight = new THREE.PointLight('#8acbe8', 26, 15)
portalLight.position.set(1.6, 0.2, -1.2)
scene.add(portalLight)

const world = new THREE.Group()
scene.add(world)

const materials = {
  pale: new THREE.MeshStandardMaterial({ color: '#aebfca', metalness: 0.34, roughness: 0.28 }),
  silver: new THREE.MeshStandardMaterial({ color: '#d1dce2', metalness: 0.58, roughness: 0.22 }),
  shadow: new THREE.MeshStandardMaterial({ color: '#263746', metalness: 0.62, roughness: 0.31 }),
  dark: new THREE.MeshStandardMaterial({ color: '#101b27', metalness: 0.48, roughness: 0.36 }),
  edge: new THREE.MeshStandardMaterial({ color: '#7894a5', metalness: 0.72, roughness: 0.2 }),
}

function architecturalBlock(parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material, bevel = false) {
  const geometry = bevel
    ? new THREE.BoxGeometry(w, h, d, 2, 2, 2)
    : new THREE.BoxGeometry(w, h, d)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

// THE FIRST GATE: an asymmetrical monumental structure with layered reveals.
const gate = new THREE.Group()
gate.position.x = 1.75
world.add(gate)

architecturalBlock(gate, 0.82, 8.0, 1.15, -2.0, 0.0, 0.0, materials.silver)
architecturalBlock(gate, 0.58, 6.65, 1.0, 2.05, -0.28, -0.28, materials.pale)
architecturalBlock(gate, 5.05, 0.72, 1.22, -0.05, 4.05, 0.0, materials.silver)
architecturalBlock(gate, 5.75, 0.34, 1.65, 0.0, -4.05, 0.15, materials.shadow)
architecturalBlock(gate, 0.18, 5.7, 0.35, -1.34, -0.02, -0.69, materials.edge)
architecturalBlock(gate, 0.16, 5.35, 0.34, 1.36, -0.22, -0.67, materials.edge)
architecturalBlock(gate, 3.6, 0.12, 0.34, 0.0, 3.38, -0.68, materials.edge)

// Deep inset layers create an architectural threshold rather than a flat doorway.
architecturalBlock(gate, 3.7, 5.65, 0.16, 0.0, -0.05, -1.12, materials.dark)
// Keep the aperture unobstructed: the portal is the focal point, not a barred threshold.

// Floating cut-stone fins and distant monoliths establish scale and perspective.
const fins: THREE.Mesh[] = []
for (let i = 0; i < 24; i++) {
  const side = i % 2 === 0 ? -1 : 1
  const depth = -2.5 - Math.random() * 18
  const height = 0.9 + Math.random() * 4.2
  const width = 0.12 + Math.random() * 0.62
  const fin = architecturalBlock(world, width, height, 0.28 + Math.random() * 0.55,
    gate.position.x + side * (3.1 + Math.random() * 6.5), -3.35 + height / 2 + Math.random() * 0.8,
    depth, i % 4 === 0 ? materials.silver : materials.pale)
  fin.rotation.z = (Math.random() - 0.5) * 0.12
  fin.rotation.y = (Math.random() - 0.5) * 0.18
  fins.push(fin)
}

// A few enormous distant slabs are deliberately softened by atmospheric fog.
for (let i = 0; i < 7; i++) {
  const slab = architecturalBlock(world, 0.28 + Math.random() * 0.8, 4 + Math.random() * 5, 0.35,
    gate.position.x + (Math.random() - 0.5) * 20, -1.2, -18 - Math.random() * 25,
    materials.shadow)
  slab.rotation.z = (Math.random() - 0.5) * 0.08
}

// Portal surface: shader-generated depth, turbulence and a soft elliptical aperture.
const portalMaterial = new THREE.ShaderMaterial({
  vertexShader: portalVertexShader,
  fragmentShader: portalFragmentShader,
  uniforms: { uTime: { value: 0 }, uMouse: { value: new THREE.Vector2() } },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
})
const portal = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 5.65, 1, 1), portalMaterial)
portal.position.set(0, -0.05, -0.98)
gate.add(portal)

const haloMaterial = new THREE.MeshBasicMaterial({ color: '#83c8e8', transparent: true, opacity: 0.22, side: THREE.DoubleSide })
const halo = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.035, 12, 100), haloMaterial)
halo.scale.y = 1.62
halo.position.set(0, -0.05, -0.88)
gate.add(halo)

// Reflective dark ground with a restrained pool of portal light.
const groundMaterial = new THREE.MeshStandardMaterial({ color: '#0b1520', metalness: 0.42, roughness: 0.28 })
const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), groundMaterial)
ground.rotation.x = -Math.PI / 2
ground.position.y = -4.12
world.add(ground)

// WORLD II — THE PALE HORIZON.
// A traversable environment, not a second graphic layered over the first scene.
const beyondWorld = new THREE.Group()
beyondWorld.visible = true
scene.add(beyondWorld)

// WORLD II — THE PALE HORIZON: dark mineral dunes, luminous geological seams,
// and a teal atmospheric horizon. This replaces the previous monolith/ring composition.
const terrainWidth = 190
const terrainDepth = 250
const terrainCenterX = 1.75
const terrainCenterZ = -100
const terrainBaseY = -4.08

function terrainHeight(x: number, z: number) {
  const broad = Math.sin(x * 0.031 + z * 0.014) * 2.8
  const rolling = Math.cos(x * 0.052 - z * 0.021) * 1.9
  const longWave = Math.sin(z * 0.018 + Math.sin(x * 0.022) * 1.7) * 2.1
  const detail = Math.sin(x * 0.115 + z * 0.061) * 0.28
    + Math.cos(x * 0.083 - z * 0.097) * 0.22
  const ridge = Math.pow(Math.max(0, Math.sin(x * 0.018 + z * 0.027)), 3) * 1.35
  return broad + rolling + longWave + detail + ridge
}

const terrainGeometry = new THREE.PlaneGeometry(terrainWidth, terrainDepth, 220, 280)
const terrainPositions = terrainGeometry.attributes.position as THREE.BufferAttribute
for (let i = 0; i < terrainPositions.count; i++) {
  const x = terrainPositions.getX(i)
  const z = terrainPositions.getY(i)
  terrainPositions.setZ(i, terrainHeight(x, z))
}
terrainGeometry.computeVertexNormals()

const horizonFloorMaterial = new THREE.MeshStandardMaterial({
  color: '#11151b',
  metalness: 0.16,
  roughness: 0.91,
  emissive: '#080d13',
  emissiveIntensity: 0.12,
})
const horizonFloor = new THREE.Mesh(terrainGeometry, horizonFloorMaterial)
horizonFloor.rotation.x = -Math.PI / 2
horizonFloor.position.set(terrainCenterX, terrainBaseY, terrainCenterZ)
horizonFloor.receiveShadow = true
beyondWorld.add(horizonFloor)

// Atmospheric dome: deep indigo overhead, fading to a restrained petroleum-teal horizon.
const horizonSky = new THREE.Mesh(
  new THREE.SphereGeometry(215, 48, 32),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorldPosition = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec3 ray = normalize(vWorldPosition - cameraPosition);
        float h = clamp(ray.y, -0.12, 1.0);
        vec3 horizon = vec3(0.025, 0.19, 0.21);
        vec3 midSky = vec3(0.018, 0.075, 0.105);
        vec3 zenith = vec3(0.012, 0.016, 0.032);
        float band = smoothstep(-0.10, 0.20, h);
        vec3 col = mix(horizon, midSky, band);
        col = mix(col, zenith, smoothstep(0.12, 0.78, h));
        float haze = exp(-pow((h - 0.035) * 13.0, 2.0));
        col += vec3(0.0, 0.055, 0.065) * haze;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
)
horizonSky.position.set(terrainCenterX, 0, terrainCenterZ)
beyondWorld.add(horizonSky)

// Cold grazing light reveals the dune relief without washing the surface blue.
const horizonFill = new THREE.HemisphereLight('#8fb8c2', '#080b11', 0.22)
beyondWorld.add(horizonFill)
const horizonKey = new THREE.DirectionalLight('#b5c4c5', 1.05)
horizonKey.position.set(-34, 28, -78)
beyondWorld.add(horizonKey)
const horizonRim = new THREE.PointLight('#3b9b9c', 18, 145, 2)
horizonRim.position.set(0, 5, -105)
beyondWorld.add(horizonRim)

// Fine geological seams follow the actual displaced terrain instead of floating above it.
const veinGold = new THREE.MeshBasicMaterial({
  color: '#d9a45d', transparent: true, opacity: 0.78,
  blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
})
const veinRose = new THREE.MeshBasicMaterial({
  color: '#a87898', transparent: true, opacity: 0.55,
  blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
})
const veinGlowGold = new THREE.MeshBasicMaterial({
  color: '#e9b66e', transparent: true, opacity: 0.13,
  blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
})
const veinGlowRose = new THREE.MeshBasicMaterial({
  color: '#b782a3', transparent: true, opacity: 0.10,
  blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
})

function addTerrainVein(seed: number, rose = false, branch = false) {
  const points: THREE.Vector3[] = []
  const startZ = -112 + (seed % 9) * 5.4
  const span = branch ? 48 : 190
  const count = branch ? 42 : 112
  const phase = seed * 1.713
  const drift = 3.5 + (seed % 5) * 1.35
  const baseX = -78 + (seed % 13) * 12.4
  for (let j = 0; j <= count; j++) {
    const t = j / count
    const localZ = startZ + (t - 0.5) * span
    const localX = baseX
      + Math.sin(t * 8.2 + phase) * drift
      + Math.sin(t * 19.0 + phase * 0.7) * 1.15
      + (branch ? t * (seed % 2 ? 9 : -9) : 0)
    const y = terrainBaseY + terrainHeight(localX, localZ) + 0.035
    points.push(new THREE.Vector3(
      terrainCenterX + localX,
      y,
      terrainCenterZ - localZ
    ))
  }
  const curve = new THREE.CatmullRomCurve3(points)
  const coreMaterial = rose ? veinRose : veinGold
  const glowMaterial = rose ? veinGlowRose : veinGlowGold
  const glow = new THREE.Mesh(new THREE.TubeGeometry(curve, count, branch ? 0.035 : 0.052, 5, false), glowMaterial)
  const core = new THREE.Mesh(new THREE.TubeGeometry(curve, count, branch ? 0.009 : 0.014, 5, false), coreMaterial)
  beyondWorld.add(glow, core)
}

for (let i = 0; i < 19; i++) {
  addTerrainVein(i * 7 + 3, i % 3 === 1)
}
for (let i = 0; i < 12; i++) {
  addTerrainVein(i * 11 + 5, i % 2 === 0, true)
}

// Sparse mineral glints sit close to the surface; they are not a starfield.
const glintPositions: number[] = []
for (let i = 0; i < 520; i++) {
  const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * (terrainWidth - 8) - terrainWidth / 2
  const z = (Math.cos(i * 37.3) * 0.5 + 0.5) * (terrainDepth - 8) - terrainDepth / 2
  glintPositions.push(terrainCenterX + x, terrainBaseY + terrainHeight(x, z) + 0.07, terrainCenterZ - z)
}
const glintGeometry = new THREE.BufferGeometry()
glintGeometry.setAttribute('position', new THREE.Float32BufferAttribute(glintPositions, 3))
const glints = new THREE.Points(glintGeometry, new THREE.PointsMaterial({
  color: '#d6c3a0', size: 0.055, transparent: true, opacity: 0.48,
  blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
}))
beyondWorld.add(glints)

const horizonLight = new THREE.PointLight('#69b7b4', 7, 120, 2)
horizonLight.position.set(terrainCenterX, 2.5, terrainCenterZ - 12)
beyondWorld.add(horizonLight)

// Fine atmospheric points: positions remain static; all motion and mouse response run in the vertex shader.
const particleCount = 18000
const positions = new Float32Array(particleCount * 3)
const seeds = new Float32Array(particleCount)
for (let i = 0; i < particleCount; i++) {
  const i3 = i * 3
  const radius = 4 + Math.random() * 23
  const angle = Math.random() * Math.PI * 2
  positions[i3] = gate.position.x + Math.cos(angle) * radius
  positions[i3 + 1] = (Math.random() - 0.5) * 15
  positions[i3 + 2] = -Math.random() * 38
  seeds[i] = Math.random()
}
const particleGeometry = new THREE.BufferGeometry()
particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
particleGeometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
const particleMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uPixelRatio: { value: renderer.getPixelRatio() },
  },
  vertexShader: `
    attribute float aSeed;
    uniform float uTime;
    uniform float uPixelRatio;
    uniform vec2 uMouse;
    varying float vAlpha;
    void main() {
      vec3 p = position;
      float drift = sin(uTime * (0.12 + aSeed * 0.18) + aSeed * 50.0);
      p.x += drift * 0.12;
      p.y += cos(uTime * 0.16 + aSeed * 42.0) * 0.10;
      vec2 screen = (modelViewMatrix * vec4(p, 1.0)).xy;
      float influence = exp(-length(screen - uMouse * 7.0) * 0.42);
      p.xy += normalize(p.xy - uMouse * 7.0) * influence * 0.18;
      vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      gl_PointSize = clamp((1.1 + aSeed * 1.5) * uPixelRatio * (18.0 / -mvPosition.z), 1.0, 4.0);
      vAlpha = (0.18 + aSeed * 0.42) * smoothstep(0.0, 5.0, -mvPosition.z);
    }
  `,
  fragmentShader: `
    varying float vAlpha;
    void main() {
      vec2 p = gl_PointCoord - 0.5;
      float d = length(p);
      float alpha = (1.0 - smoothstep(0.12, 0.5, d)) * vAlpha;
      gl_FragColor = vec4(0.62, 0.82, 0.93, alpha);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
})
const particles = new THREE.Points(particleGeometry, particleMaterial)
world.add(particles)

const mouse = new THREE.Vector2()
const targetMouse = new THREE.Vector2()
let scrollProgress = 0
let targetScroll = 0
let soundOn = false
let audioContext: AudioContext | null = null
let isTraversing = false
let hasEntered = false
const cameraTarget = new THREE.Vector3(1.25, -0.1, -2.0)

addEventListener('pointermove', (event) => {
  targetMouse.x = (event.clientX / innerWidth) * 2 - 1
  targetMouse.y = -(event.clientY / innerHeight) * 2 + 1
})
addEventListener('wheel', (event) => {
  targetScroll = THREE.MathUtils.clamp(targetScroll + event.deltaY * 0.0005, 0, 1)
}, { passive: true })

enterButton.addEventListener('click', () => {
  if (isTraversing || hasEntered) return
  isTraversing = true
  hasEntered = true
  enterButton.disabled = true
  document.body.classList.add('is-traversing')
  gsap.to(sceneFog, { density: 0.0045, duration: 4.5, ease: 'power2.out' })
  eyebrow.textContent = 'THRESHOLD BREACHED'
  headline.innerHTML = 'BEYOND<br /><em>THE KNOWN</em>'
  intro.textContent = 'The first world falls away. Something vast is waiting beyond it.'
  enterButton.innerHTML = '<span>ENTERING THE PALE HORIZON</span><i>↘</i>'
  scrollHint.classList.add('visible')

  gsap.to(portalMaterial.uniforms.uTime, { value: 100, duration: 0.1 })
  gsap.to(camera.position, {
    x: 1.75,
    y: 0.15,
    z: -47,
    duration: 9.5,
    ease: 'power3.inOut',
  })
  gsap.to(cameraTarget, {
    x: 1.75,
    y: 0.15,
    z: -62,
    duration: 9.5,
    ease: 'power3.inOut',
  })
  gsap.to(portalLight, { intensity: 65, distance: 30, duration: 2.2, ease: 'power2.out' })
  gsap.to(portalMaterial.uniforms.uMouse.value, { x: 0, y: 0, duration: 1.2 })
  gsap.delayedCall(9.5, () => {
    // Remove the First Gate's large reflective floor; it otherwise occludes the new terrain.
    ground.visible = false
    sceneFog.density = 0.0022
    isTraversing = false
    eyebrow.textContent = 'WORLD 002 / THE PALE HORIZON'
    headline.innerHTML = 'THE PALE<br /><em>HORIZON</em>'
    intro.textContent = 'You have crossed the threshold. The universe continues.'
    enterButton.innerHTML = '<span>YOU ARE SOMEWHERE ELSE</span><i>∞</i>'
    enterButton.disabled = true
    scrollHint.classList.remove('visible')
  })
})

document.querySelector('#sound-toggle')?.addEventListener('click', () => {
  soundOn = !soundOn
  const button = document.querySelector<HTMLButtonElement>('#sound-toggle')!
  button.textContent = soundOn ? 'SOUND ON' : 'SOUND OFF'
  button.setAttribute('aria-pressed', String(soundOn))
  if (soundOn) {
    audioContext ??= new AudioContext()
    void audioContext.resume()
    const oscillator = audioContext.createOscillator()
    const gain = audioContext.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = 54
    gain.gain.value = 0.012
    oscillator.connect(gain).connect(audioContext.destination)
    oscillator.start()
    oscillator.stop(audioContext.currentTime + 0.25)
  }
})

const clock = new THREE.Clock()
function animate() {
  requestAnimationFrame(animate)
  const elapsed = clock.getElapsedTime()
  mouse.lerp(targetMouse, 0.045)
  portalMaterial.uniforms.uTime.value = elapsed
  portalMaterial.uniforms.uMouse.value.copy(mouse)
  particleMaterial.uniforms.uTime.value = elapsed
  particleMaterial.uniforms.uMouse.value.copy(mouse)

  if (!isTraversing && !hasEntered) {
    camera.position.x += (1.15 + mouse.x * 0.52 - camera.position.x) * 0.022
    camera.position.y += (1.8 + mouse.y * 0.28 - camera.position.y) * 0.022
    scrollProgress += (targetScroll - scrollProgress) * 0.025
    camera.position.z = 15.5 - scrollProgress * 8.6
    cameraTarget.set(1.25, -0.1 - scrollProgress * 1.1, -2.0 - scrollProgress * 5.2)
  } else if (hasEntered && !isTraversing) {
    camera.position.x += (1.75 + mouse.x * 0.12 - camera.position.x) * 0.008
    camera.position.y += (0.15 + mouse.y * 0.08 - camera.position.y) * 0.008
  }
  camera.lookAt(cameraTarget)

  gate.rotation.y = Math.sin(elapsed * 0.12) * 0.012
  gate.position.y = Math.sin(elapsed * 0.22) * 0.035
  halo.rotation.z = elapsed * 0.045
  haloMaterial.opacity = 0.16 + Math.sin(elapsed * 0.7) * 0.045
  portalLight.intensity = 22 + Math.sin(elapsed * 0.8) * 4
  fins.forEach((mesh, i) => {
    mesh.position.y += Math.sin(elapsed * 0.22 + i * 0.7) * 0.0009
  })
  horizonLight.intensity = 6.5 + Math.sin(elapsed * 0.22) * 0.7
  glints.material.opacity = 0.36 + Math.sin(elapsed * 0.35) * 0.08

  renderer.render(scene, camera)
  progressBar.style.transform = `scaleX(${scrollProgress})`
}
animate()

function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 720 ? 1.15 : 1.65))
  renderer.setSize(innerWidth, innerHeight)
  particleMaterial.uniforms.uPixelRatio.value = renderer.getPixelRatio()
}
addEventListener('resize', resize)

gsap.to(loader, { opacity: 0, duration: 0.8, delay: 0.65, onComplete: () => loader.remove() })
gsap.from('.overlay > *', { y: 22, opacity: 0, duration: 1.1, stagger: 0.12, delay: 0.8, ease: 'power3.out' })
