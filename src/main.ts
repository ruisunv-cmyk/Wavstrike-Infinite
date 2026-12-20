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
scene.background = new THREE.Color('#090d16')
scene.fog = new THREE.FogExp2('#101a29', 0.025)

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 180)
camera.position.set(0, 2.1, 13)

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
renderer.setSize(innerWidth, innerHeight)
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.15

scene.add(new THREE.HemisphereLight('#b9d9ee', '#111522', 1.45))
const keyLight = new THREE.DirectionalLight('#d9efff', 3.2)
keyLight.position.set(-5, 8, 7)
scene.add(keyLight)
const rimLight = new THREE.PointLight('#70b9df', 22, 35)
rimLight.position.set(4, 1, -4)
scene.add(rimLight)

const world = new THREE.Group()
scene.add(world)

const stone = new THREE.MeshStandardMaterial({ color: '#8799a8', metalness: 0.48, roughness: 0.32 })
const brightStone = new THREE.MeshStandardMaterial({ color: '#d4e0e8', metalness: 0.62, roughness: 0.24 })
const darkStone = new THREE.MeshStandardMaterial({ color: '#263747', metalness: 0.72, roughness: 0.3 })

function block(w: number, h: number, d: number, x: number, y: number, z: number, material = stone) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  world.add(mesh)
  return mesh
}

// Monumental gate: layered, deliberately asymmetric architectural geometry.
const gate = new THREE.Group()
world.add(gate)
const left = block(0.72, 7.2, 0.9, -2.35, 0.4, 0, brightStone)
const right = block(0.52, 6.1, 0.82, 2.2, 0.0, -0.2, stone)
const lintel = block(5.2, 0.55, 0.92, -0.05, 3.95, 0, brightStone)
const base = block(5.6, 0.32, 1.3, 0, -3.25, 0, darkStone)
gate.add(left, right, lintel, base)
const innerFrame = new THREE.Mesh(new THREE.BoxGeometry(3.45, 5.25, 0.12), darkStone)
innerFrame.position.set(-0.05, 0.1, -0.52)
gate.add(innerFrame)

for (let i = 0; i < 7; i++) {
  const rib = block(0.07, 5.4 - i * 0.12, 0.12, -1.6 + i * 0.53, 0.05, -0.64, i % 2 ? stone : brightStone)
  gate.add(rib)
}

const portalMaterial = new THREE.ShaderMaterial({
  vertexShader: portalVertexShader,
  fragmentShader: portalFragmentShader,
  uniforms: { uTime: { value: 0 }, uMouse: { value: new THREE.Vector2() } },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
})
const portal = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 5.1, 1, 1), portalMaterial)
portal.position.set(-0.05, 0.1, -0.42)
gate.add(portal)

// Floating monoliths frame the gate and give the camera a sense of scale.
const monoliths: THREE.Mesh[] = []
for (let i = 0; i < 18; i++) {
  const height = 0.8 + Math.random() * 3.2
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.16 + Math.random() * 0.55, height, 0.2 + Math.random() * 0.5),
    i % 3 === 0 ? brightStone : stone,
  )
  const side = i % 2 ? 1 : -1
  mesh.position.set(side * (3.7 + Math.random() * 5.5), -2.7 + height / 2 + Math.random() * 1.1, -3 - Math.random() * 13)
  mesh.rotation.z = (Math.random() - 0.5) * 0.16
  world.add(mesh)
  monoliths.push(mesh)
}

// A large dark reflective plane anchors the architecture.
const ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshStandardMaterial({ color: '#101a26', metalness: 0.35, roughness: 0.48 }))
ground.rotation.x = -Math.PI / 2
ground.position.y = -3.45
world.add(ground)

// GPU-rendered point cloud. CPU updates are limited to a small interaction field.
const particleCount = 12000
const positions = new Float32Array(particleCount * 3)
const basePositions = new Float32Array(particleCount * 3)
const sizes = new Float32Array(particleCount)
for (let i = 0; i < particleCount; i++) {
  const i3 = i * 3
  const radius = 3 + Math.random() * 13
  const angle = Math.random() * Math.PI * 2
  positions[i3] = Math.cos(angle) * radius
  positions[i3 + 1] = (Math.random() - 0.5) * 11
  positions[i3 + 2] = -Math.random() * 20
  basePositions.set(positions.slice(i3, i3 + 3), i3)
  sizes[i] = 0.5 + Math.random() * 1.5
}
const particleGeometry = new THREE.BufferGeometry()
particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
particleGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
const particleMaterial = new THREE.PointsMaterial({ color: '#a9d6e9', size: 0.035, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })
const particles = new THREE.Points(particleGeometry, particleMaterial)
world.add(particles)

const mouse = new THREE.Vector2()
const targetMouse = new THREE.Vector2()
const raycaster = new THREE.Raycaster()
const pointerPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
const pointerWorld = new THREE.Vector3()
let entered = false
let scrollProgress = 0
let targetScroll = 0
let soundOn = false
let audioContext: AudioContext | null = null

addEventListener('pointermove', (event) => {
  targetMouse.x = (event.clientX / innerWidth) * 2 - 1
  targetMouse.y = -(event.clientY / innerHeight) * 2 + 1
})
addEventListener('scroll', () => {
  targetScroll = Math.min(scrollY / Math.max(innerHeight * 1.3, 1), 1)
}, { passive: true })

enterButton.addEventListener('click', () => {
  entered = true
  gsap.to(window, { duration: 2.2, scrollTo: { y: innerHeight * 1.3 }, ease: 'power3.inOut' })
  headline.innerHTML = 'BEYOND<br /><em>THE KNOWN</em>'
  eyebrow.textContent = 'A NEW DIMENSION AWAITS'
  intro.textContent = 'The threshold is only the beginning.'
  enterButton.innerHTML = '<span>CONTINUE DESCENDING</span><i>↘</i>'
  scrollHint.classList.add('visible')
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
    gain.gain.value = 0.018
    oscillator.connect(gain).connect(audioContext.destination)
    oscillator.start()
    oscillator.stop(audioContext.currentTime + 0.18)
  }
})

const clock = new THREE.Clock()
function animate() {
  requestAnimationFrame(animate)
  const elapsed = clock.getElapsedTime()
  const delta = Math.min(clock.getDelta(), 0.04)
  mouse.lerp(targetMouse, 0.055)
  portalMaterial.uniforms.uTime.value = elapsed
  portalMaterial.uniforms.uMouse.value.copy(mouse)

  camera.position.x += (mouse.x * 0.72 - camera.position.x) * 0.025
  camera.position.y += (2.1 + mouse.y * 0.38 - camera.position.y) * 0.025
  scrollProgress += (targetScroll - scrollProgress) * 0.035
  camera.position.z = 13 - scrollProgress * 7.8
  camera.rotation.x = -0.035 - scrollProgress * 0.075
  camera.lookAt(0, -0.05 - scrollProgress * 0.8, -2.0 - scrollProgress * 3.5)

  gate.rotation.y = Math.sin(elapsed * 0.18) * 0.018
  gate.position.y = Math.sin(elapsed * 0.32) * 0.045
  monoliths.forEach((mesh, i) => {
    mesh.position.y += Math.sin(elapsed * 0.45 + i) * delta * 0.025
  })

  // Soft mouse repulsion in the near-field particle cloud.
  raycaster.setFromCamera(mouse, camera)
  raycaster.ray.intersectPlane(pointerPlane, pointerWorld)
  const attribute = particleGeometry.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < particleCount; i++) {
    const i3 = i * 3
    const dx = positions[i3] - pointerWorld.x
    const dy = positions[i3 + 1] - pointerWorld.y
    const distanceSq = dx * dx + dy * dy
    if (distanceSq < 3.2) {
      const force = (1 - Math.sqrt(distanceSq) / 1.8) * 0.018
      positions[i3] += dx * force
      positions[i3 + 1] += dy * force
    }
    positions[i3] += (basePositions[i3] - positions[i3]) * 0.012
    positions[i3 + 1] += (basePositions[i3 + 1] - positions[i3 + 1]) * 0.012
  }
  attribute.needsUpdate = true
  renderer.render(scene, camera)
  progressBar.style.transform = `scaleX(${Math.max(scrollProgress, entered ? 0.04 : 0)})`
}
animate()

function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 720 ? 1.25 : 1.75))
  renderer.setSize(innerWidth, innerHeight)
}
addEventListener('resize', resize)

gsap.to(loader, { opacity: 0, duration: 0.8, delay: 0.7, onComplete: () => loader.remove() })
gsap.from('.overlay > *', { y: 24, opacity: 0, duration: 1.1, stagger: 0.12, delay: 0.85, ease: 'power3.out' })
