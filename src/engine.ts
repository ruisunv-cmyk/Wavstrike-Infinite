import * as THREE from 'three'
import { gsap } from 'gsap'
import './engine.css'

const canvas = document.querySelector<HTMLCanvasElement>('#world-canvas')!
const loader = document.querySelector<HTMLElement>('#world-loader')!
const copy = document.querySelector<HTMLElement>('#world-copy')!
const enter = document.querySelector<HTMLButtonElement>('#world-enter')!
const scrollLabel = document.querySelector<HTMLElement>('#world-scroll')!

const scene = new THREE.Scene()
scene.background = new THREE.Color('#080b12')
const camera = new THREE.PerspectiveCamera(43, innerWidth / innerHeight, 0.1, 520)
camera.position.set(0, 7.2, 20)
const lookTarget = new THREE.Vector3(0, 1.1, -48)

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65))
renderer.setSize(innerWidth, innerHeight)
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.12

const ambient = new THREE.HemisphereLight('#a5b9bd', '#08090d', 0.72)
scene.add(ambient)
const key = new THREE.DirectionalLight('#d8d2c5', 1.45)
key.position.set(-38, 52, 16)
scene.add(key)
const warmRim = new THREE.PointLight('#c18c67', 22, 125, 2)
warmRim.position.set(-16, 4, -58)
scene.add(warmRim)
const tealHaze = new THREE.PointLight('#2b8887', 34, 170, 2)
tealHaze.position.set(0, 10, -118)
scene.add(tealHaze)

const world = new THREE.Group()
scene.add(world)

function terrainHeight(x: number, z: number) {
  const broad = Math.sin(x * 0.026 + z * 0.012) * 3.8
  const cross = Math.cos(x * 0.043 - z * 0.019) * 2.25
  const long = Math.sin(z * 0.018 + Math.sin(x * 0.019) * 1.8) * 2.7
  const fine = Math.sin(x * 0.105 + z * 0.073) * 0.34 + Math.cos(x * 0.081 - z * 0.091) * 0.25
  const ridge = Math.pow(Math.max(0, Math.sin(x * 0.014 + z * 0.022)), 3) * 1.7
  return broad + cross + long + fine + ridge
}

const terrainW = 230, terrainD = 300, terrainZ = -105
const geometry = new THREE.PlaneGeometry(terrainW, terrainD, 300, 360)
const pos = geometry.attributes.position as THREE.BufferAttribute
const colors: number[] = []
const color = new THREE.Color()
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), z = pos.getY(i)
  const h = terrainHeight(x, z)
  pos.setZ(i, h)
  const mineral = THREE.MathUtils.clamp((h + 7) / 18, 0, 1)
  const grain = (Math.sin(x * 0.7 + z * 0.41) * Math.cos(z * 0.63 - x * 0.22) + 1) * 0.5
  color.set('#17191d').lerp(new THREE.Color('#303137'), mineral * 0.48)
  color.lerp(new THREE.Color('#393039'), Math.pow(grain, 8) * 0.10)
  colors.push(color.r, color.g, color.b)
}
geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
geometry.computeVertexNormals()
const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.19, roughness: 0.84 })
const ground = new THREE.Mesh(geometry, groundMat)
ground.rotation.x = -Math.PI / 2
ground.position.set(0, -3.8, terrainZ)
ground.receiveShadow = true
world.add(ground)

// Horizon atmosphere: a seamless gradient dome, not a flat colour backdrop.
const sky = new THREE.Mesh(new THREE.SphereGeometry(260, 64, 40), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  vertexShader: `varying vec3 vWorld; void main(){vec4 p=modelMatrix*vec4(position,1.0);vWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader: `varying vec3 vWorld; void main(){vec3 d=normalize(vWorld-cameraPosition);float h=clamp(d.y,-0.2,1.0);vec3 low=vec3(0.018,0.105,0.112);vec3 mid=vec3(0.018,0.052,0.075);vec3 high=vec3(0.012,0.016,0.029);float a=smoothstep(-0.08,0.22,h);vec3 c=mix(low,mid,a);c=mix(c,high,smoothstep(0.16,0.78,h));float glow=exp(-pow((h-0.025)*10.0,2.0));c+=vec3(0.0,0.075,0.074)*glow;gl_FragColor=vec4(c,1.0);}`
}))
sky.position.set(0, 0, terrainZ)
scene.add(sky)

// Veins are embedded into the displaced surface, with a fine warm core and broad restrained bloom.
const goldCore = new THREE.MeshBasicMaterial({ color: '#d5a36d', transparent: true, opacity: 0.82, depthWrite: false, toneMapped: false })
const roseCore = new THREE.MeshBasicMaterial({ color: '#98758d', transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false })
const goldAura = new THREE.MeshBasicMaterial({ color: '#e0b17a', transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
const roseAura = new THREE.MeshBasicMaterial({ color: '#ad7f9a', transparent: true, opacity: 0.10, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })

function addVein(seed: number, rose: boolean, branch = false) {
  const pts: THREE.Vector3[] = []
  const phase = seed * 1.83
  const count = branch ? 52 : 180
  const baseX = -96 + (seed % 17) * 12
  const startZ = -145 + (seed % 11) * 8.5
  const span = branch ? 42 : 250
  for (let i = 0; i <= count; i++) {
    const t = i / count
    const z = startZ + (t - 0.5) * span
    const x = baseX + Math.sin(t * 7.4 + phase) * (4.2 + seed % 4) + Math.sin(t * 18 + phase) * 1.1 + (branch ? (t - .5) * (seed % 2 ? 13 : -13) : 0)
    pts.push(new THREE.Vector3(x, -3.8 + terrainHeight(x, z) + 0.055, terrainZ - z))
  }
  const curve = new THREE.CatmullRomCurve3(pts)
  world.add(new THREE.Mesh(new THREE.TubeGeometry(curve, count, branch ? .012 : .018, 5, false), rose ? roseAura : goldAura))
  world.add(new THREE.Mesh(new THREE.TubeGeometry(curve, count, branch ? .004 : .0065, 5, false), rose ? roseCore : goldCore))
}
for (let i = 0; i < 24; i++) addVein(i * 7 + 2, i % 4 === 1)
for (let i = 0; i < 16; i++) addVein(i * 9 + 5, i % 2 === 0, true)

// Dust motes at several depths create parallax and give the horizon scale.
const dustCount = 7200
const dustPositions = new Float32Array(dustCount * 3)
const dustSeed = new Float32Array(dustCount)
for (let i = 0; i < dustCount; i++) {
  const r = 18 + Math.random() * 145, a = Math.random() * Math.PI * 2
  dustPositions[i * 3] = Math.cos(a) * r
  dustPositions[i * 3 + 1] = Math.random() * 32 - 3
  dustPositions[i * 3 + 2] = -Math.random() * 230
  dustSeed[i] = Math.random()
}
const dustGeo = new THREE.BufferGeometry()
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3))
dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1))
const dustMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uPixelRatio: { value: renderer.getPixelRatio() }, uMouse: { value: new THREE.Vector2() } },
  vertexShader: `attribute float aSeed;uniform float uTime;uniform float uPixelRatio;uniform vec2 uMouse;varying float vA;void main(){vec3 p=position;p.x+=sin(uTime*.12+aSeed*45.)*.18;p.y+=cos(uTime*.16+aSeed*31.)*.12;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp((.7+aSeed*1.6)*uPixelRatio*(28./-mv.z),.7,3.2);vA=(.08+aSeed*.22)*smoothstep(0.,12.,-mv.z);}`,
  fragmentShader: `varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=(1.-smoothstep(.12,.5,d))*vA;gl_FragColor=vec4(.65,.76,.78,a);}`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
})
const dust = new THREE.Points(dustGeo, dustMat)
scene.add(dust)

const mouse = new THREE.Vector2()
const targetMouse = new THREE.Vector2()
let scroll = 0, targetScroll = 0, entered = false, audioOn = false
let audio: AudioContext | null = null

addEventListener('pointermove', e => {
  targetMouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1)
})
addEventListener('wheel', e => {
  targetScroll = THREE.MathUtils.clamp(targetScroll + e.deltaY * .00034, 0, 1)
}, { passive: true })

enter.addEventListener('click', () => {
  if (entered) return
  entered = true
  enter.disabled = true
  gsap.to(copy, { opacity: 0, y: 28, duration: 1.1, ease: 'power2.in' })
  gsap.to(camera.position, { x: 0, y: 2.4, z: -40, duration: 7.5, ease: 'power3.inOut' })
  gsap.to(lookTarget, { x: 0, y: 0, z: -112, duration: 7.5, ease: 'power3.inOut' })
  gsap.to(warmRim, { intensity: 42, duration: 4 })
  gsap.delayedCall(7.6, () => {
    copy.innerHTML = '<p class="world-kicker">WORLD 002 / YOU HAVE CROSSED OVER</p><h1>NO MAPS.<br /><em>NO EDGES.</em></h1><p class="world-description">The horizon is not a destination.<br />It is an invitation to keep going.</p>'
    gsap.fromTo(copy, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1.5, ease: 'power3.out' })
  })
})

document.querySelector<HTMLButtonElement>('#world-audio')!.addEventListener('click', () => {
  audioOn = !audioOn
  const b = document.querySelector<HTMLButtonElement>('#world-audio')!
  b.innerHTML = audioOn ? 'SOUND <b>ON</b>' : 'SOUND <b>OFF</b>'
  if (audioOn) {
    audio ??= new AudioContext()
    void audio.resume()
    const osc = audio.createOscillator(), gain = audio.createGain()
    osc.type = 'sine'; osc.frequency.value = 48; gain.gain.value = .006
    osc.connect(gain).connect(audio.destination); osc.start(); osc.stop(audio.currentTime + .3)
  }
})

const clock = new THREE.Clock()
function render() {
  requestAnimationFrame(render)
  const t = clock.getElapsedTime()
  mouse.lerp(targetMouse, .035)
  scroll += (targetScroll - scroll) * .025
  if (!entered) {
    camera.position.x += (mouse.x * 1.65 - camera.position.x) * .018
    camera.position.y += (7.2 + mouse.y * .55 - camera.position.y) * .018
    camera.position.z += ((20 - scroll * 27) - camera.position.z) * .025
    lookTarget.set(mouse.x * 2.4, 1.1 - scroll * 1.4, -48 - scroll * 42)
  } else {
    camera.position.x += (mouse.x * .38 - camera.position.x) * .008
  }
  camera.lookAt(lookTarget)
  dustMat.uniforms.uTime.value = t
  dustMat.uniforms.uMouse.value.copy(mouse)
  warmRim.intensity = entered ? 38 + Math.sin(t * .3) * 4 : 18 + Math.sin(t * .35) * 3
  tealHaze.intensity = 30 + Math.sin(t * .2) * 4
  renderer.render(scene, camera)
}
render()

function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 700 ? 1.1 : 1.65))
  renderer.setSize(innerWidth, innerHeight)
  dustMat.uniforms.uPixelRatio.value = renderer.getPixelRatio()
}
addEventListener('resize', resize)
gsap.to(loader, { opacity: 0, duration: .9, delay: .8, onComplete: () => loader.remove() })
gsap.from('.world-copy > *', { opacity: 0, y: 24, duration: 1.1, stagger: .13, delay: 1, ease: 'power3.out' })
