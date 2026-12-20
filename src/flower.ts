import * as THREE from 'three'
import { gsap } from 'gsap'
import './flower.css'

const canvas = document.querySelector<HTMLCanvasElement>('#desert-canvas')!
const scene = new THREE.Scene()
scene.background = new THREE.Color('#05060b')
scene.fog = new THREE.FogExp2('#11101a', 0.008)

// A procedural studio environment gives the glass petals something real to reflect.
const envCanvas = document.createElement('canvas')
envCanvas.width = 1024
envCanvas.height = 512
const envCtx = envCanvas.getContext('2d')!
const envGradient = envCtx.createLinearGradient(0, 0, 0, 512)
envGradient.addColorStop(0, '#111629')
envGradient.addColorStop(0.42, '#55505d')
envGradient.addColorStop(0.58, '#d2b69a')
envGradient.addColorStop(1, '#17131a')
envCtx.fillStyle = envGradient
envCtx.fillRect(0, 0, 1024, 512)
const softboxes = [
  [105, 110, 44, 150, 'rgba(205,224,255,.78)'],
  [365, 85, 26, 118, 'rgba(255,224,190,.9)'],
  [690, 105, 52, 170, 'rgba(255,246,229,.72)'],
  [910, 160, 22, 100, 'rgba(182,178,255,.55)'],
]
for (const [x, y, w, h, color] of softboxes as [number, number, number, number, string][]) {
  const glow = envCtx.createRadialGradient(x, y, 2, x, y, h)
  glow.addColorStop(0, color)
  glow.addColorStop(1, 'rgba(255,255,255,0)')
  envCtx.fillStyle = glow
  envCtx.fillRect(x - h, y - h, h * 2, h * 2)
  envCtx.fillStyle = color
  envCtx.fillRect(x - w / 2, y - h * 0.22, w, h * 0.44)
}
const envTexture = new THREE.CanvasTexture(envCanvas)
envTexture.mapping = THREE.EquirectangularReflectionMapping
envTexture.colorSpace = THREE.SRGBColorSpace
scene.environment = envTexture

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 260)
camera.position.set(0.12, 6.8, 15.9)
camera.lookAt(-0.12, 2.0, 0)

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7))
renderer.setSize(innerWidth, innerHeight)
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.2

const world = new THREE.Group()
scene.add(world)

scene.add(new THREE.HemisphereLight('#c7c9e8', '#17101b', 0.7))
const moon = new THREE.DirectionalLight('#9ca8dc', 1.35)
moon.position.set(-8, 13, -5)
scene.add(moon)
const warm = new THREE.PointLight('#ffcf9a', 72, 15, 2)
warm.position.set(-0.12, 3.75, 0.55)
scene.add(warm)
const rim = new THREE.PointLight('#a99ad8', 34, 30, 2)
rim.position.set(3.8, 6.2, -6)
scene.add(rim)
const lowGlow = new THREE.PointLight('#d58c58', 22, 28, 2)
lowGlow.position.set(-2, 0.8, 3)
scene.add(lowGlow)

// Layered desert dunes, sculpted from a continuous height field.
function duneHeight(x: number, z: number) {
  const a = Math.sin(x * 0.105 + z * 0.035) * 1.05
  const b = Math.cos(x * 0.062 - z * 0.074) * 0.72
  const c = Math.sin(z * 0.045 + Math.sin(x * 0.08) * 1.7) * 0.62
  const ridge = Math.pow(Math.max(0, Math.sin(x * 0.052 + z * 0.027)), 2.2) * 0.7
  return a + b + c + ridge - 1.35
}
const sandGeo = new THREE.PlaneGeometry(180, 180, 260, 260)
const sandPos = sandGeo.attributes.position as THREE.BufferAttribute
const sandColors: number[] = []
const sandColor = new THREE.Color()
for (let i = 0; i < sandPos.count; i++) {
  const x = sandPos.getX(i), z = sandPos.getY(i)
  const h = duneHeight(x, z)
  sandPos.setZ(i, h)
  const grain = (Math.sin(x * 0.7 + z * 0.41) * Math.cos(z * 0.53 - x * 0.22) + 1) * 0.5
  sandColor.set('#17151d').lerp(new THREE.Color('#34303b'), THREE.MathUtils.clamp((h + 3) * 0.12, 0, 0.42))
  sandColor.lerp(new THREE.Color('#594238'), Math.pow(grain, 9) * 0.1)
  sandColors.push(sandColor.r, sandColor.g, sandColor.b)
}
sandGeo.setAttribute('color', new THREE.Float32BufferAttribute(sandColors, 3))
sandGeo.computeVertexNormals()
const sand = new THREE.Mesh(sandGeo, new THREE.MeshStandardMaterial({
  vertexColors: true, metalness: 0.2, roughness: 0.88,
}))
sand.rotation.x = -Math.PI / 2
sand.position.y = -0.12
sand.receiveShadow = true
world.add(sand)

// Fine illuminated mineral seams follow the actual dune surface.
const seamMat = new THREE.MeshBasicMaterial({ color: '#e5ad72', transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
const seamGlow = new THREE.MeshBasicMaterial({ color: '#e8ad7c', transparent: true, opacity: 0.095, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
for (let k = 0; k < 19; k++) {
  const pts: THREE.Vector3[] = []
  const baseX = -48 + k * 5.3
  for (let j = 0; j <= 120; j++) {
    const t = j / 120
    const x = baseX + Math.sin(t * 8 + k) * 2.3 + Math.sin(t * 22 + k * 0.7) * 0.45
    const z = -62 + t * 105
    pts.push(new THREE.Vector3(x, duneHeight(x, z) + 0.035, z))
  }
  const curve = new THREE.CatmullRomCurve3(pts)
  world.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.026, 5, false), seamGlow))
  world.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.007, 5, false), seamMat))
}

// A physically shaded night sky with a soft galactic band.
const sky = new THREE.Mesh(new THREE.SphereGeometry(125, 64, 48), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  vertexShader: `varying vec3 vDir; void main(){vec4 w=modelMatrix*vec4(position,1.);vDir=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `varying vec3 vDir; void main(){vec3 d=normalize(vDir);float h=max(d.y,0.);vec3 c=mix(vec3(.018,.023,.043),vec3(.003,.006,.015),smoothstep(.05,.8,h));float band=exp(-pow((d.x*.58+d.y*.42+.18)*5.0,2.))*exp(-pow(d.z*.7,2.));c+=vec3(.11,.075,.17)*band*.24;c+=vec3(.025,.055,.095)*exp(-pow((h-.12)*8.,2.));gl_FragColor=vec4(c,1.);}`
}))
scene.add(sky)

// Starfield: multiple depth layers for subtle parallax.
const starCount = 3600
const starPos = new Float32Array(starCount * 3)
const starSeed = new Float32Array(starCount)
for (let i = 0; i < starCount; i++) {
  const r = 45 + Math.random() * 72
  const a = Math.random() * Math.PI * 2
  starPos[i * 3] = Math.cos(a) * r
  starPos[i * 3 + 1] = 4 + Math.random() * 72
  starPos[i * 3 + 2] = -30 + Math.sin(a) * r
  starSeed[i] = Math.random()
}
const starGeo = new THREE.BufferGeometry()
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 1))
const starMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uPixelRatio: { value: renderer.getPixelRatio() } },
  vertexShader: `attribute float aSeed;uniform float uTime;uniform float uPixelRatio;varying float vA;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp((.5+aSeed*1.7)*uPixelRatio*(55./-mv.z),.6,3.4);vA=.28+aSeed*.66+sin(uTime*(.4+aSeed)+aSeed*40.)*.13;}`,
  fragmentShader: `varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=(1.-smoothstep(.12,.5,d))*vA;gl_FragColor=vec4(.79,.78,.91,a);}`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
})
scene.add(new THREE.Points(starGeo, starMat))

// A restrained diagonal river of warm dust, like the reference artwork's celestial trail.
const streamCount = 1850
const streamPositions = new Float32Array(streamCount * 3)
const streamSeeds = new Float32Array(streamCount)
for (let i = 0; i < streamCount; i++) {
  const t = Math.random()
  const spread = (Math.random() - 0.5) * (0.45 + t * 1.25)
  streamPositions[i * 3] = -0.1 + t * 7.4 + spread
  streamPositions[i * 3 + 1] = 4.15 + t * 3.5 + spread * 0.55
  streamPositions[i * 3 + 2] = -1.8 - t * 2.5 + (Math.random() - 0.5) * 1.2
  streamSeeds[i] = Math.random()
}
const streamGeometry = new THREE.BufferGeometry()
streamGeometry.setAttribute('position', new THREE.BufferAttribute(streamPositions, 3))
const streamMaterial = new THREE.PointsMaterial({
  color: '#e9c18d', size: 0.038, transparent: true, opacity: 0.62,
  depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
})
const goldStream = new THREE.Points(streamGeometry, streamMaterial)
scene.add(goldStream)

// The flower grows from a narrow stem; its silhouette remains delicate against the dunes.
const flower = new THREE.Group()
flower.position.set(-0.15, 0.0, 0.15)
world.add(flower)

const stemMat = new THREE.MeshPhysicalMaterial({ color: '#66543c', roughness: 0.34, metalness: 0.35, clearcoat: 0.6 })
const stemCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 0, 0),
  new THREE.Vector3(-0.08, 0.8, 0.02),
  new THREE.Vector3(0.05, 1.7, 0.0),
  new THREE.Vector3(0.02, 2.65, 0.0),
  new THREE.Vector3(0, 3.45, 0),
])
flower.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 54, 0.045, 10, false), stemMat))

function makeLeaf(side: number) {
  const geo = new THREE.Shape()
  geo.moveTo(0, 0)
  geo.bezierCurveTo(side * 0.48, 0.22, side * 1.05, 0.48, side * 1.34, 0.92)
  geo.bezierCurveTo(side * 0.72, 0.98, side * 0.2, 0.56, 0, 0)
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(geo, 24), new THREE.MeshPhysicalMaterial({
    color: '#82765d', side: THREE.DoubleSide, roughness: 0.3, metalness: 0.18,
    clearcoat: 0.8, transparent: true, opacity: 0.9,
  }))
  mesh.position.set(0, 1.0, 0)
  mesh.rotation.x = -0.35
  flower.add(mesh)
}
makeLeaf(-1)
makeLeaf(1)

const bloom = new THREE.Group()
bloom.position.set(0.02, 3.35, 0)
flower.add(bloom)

// Parametric sculpted petal: cupped, tapered, thin at its rim, with fine luminous veins.
function createPetalGeometry(length: number, width: number, tint: number) {
  // A sculpted, shallow cup: radial length runs along local Z, not vertically.
  // This gives the bloom a natural three-dimensional rosette silhouette.
  const rows = 38, cols = 28
  const vertices: number[] = [], uvs: number[] = [], colors: number[] = [], indices: number[] = []
  const pearl = new THREE.Color('#e8e0ee')
  const silver = new THREE.Color('#b8b2ca')
  const champagne = new THREE.Color('#e9c69e')
  const lavender = new THREE.Color('#aaa0c8')
  for (let iy = 0; iy <= rows; iy++) {
    const v = iy / rows
    const taper = Math.pow(Math.sin(Math.PI * (0.035 + v * 0.94)), 0.72)
    const half = width * 0.5 * taper * (0.94 - 0.12 * v)
    for (let ix = 0; ix <= cols; ix++) {
      const u = ix / cols * 2 - 1
      const x = u * half
      const z = v * length
      const cup = (u * u) * (0.10 + 0.18 * Math.sin(v * Math.PI))
      const arch = 0.055 * Math.sin(v * Math.PI) + 0.075 * v * v
      const rimCurl = Math.pow(Math.abs(u), 3.2) * 0.095 * Math.sin(v * Math.PI * 0.82)
      const y = arch + cup + rimCurl
      vertices.push(x, y, z)
      uvs.push(ix / cols, v)
      const edge = Math.pow(Math.abs(u), 4.5)
      const c = pearl.clone()
        .lerp(lavender, 0.12 + tint * 0.045)
        .lerp(silver, 0.12 + edge * 0.2)
        .lerp(champagne, edge * 0.38 + Math.pow(v, 5) * 0.12)
      c.lerp(new THREE.Color('#fff8eb'), Math.exp(-Math.abs(u) * 19) * 0.12)
      colors.push(c.r, c.g, c.b)
    }
  }
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const a = y * (cols + 1) + x, b = a + cols + 1
    indices.push(a, a + 1, b, a + 1, b + 1, b)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

const petalMaterial = new THREE.MeshPhysicalMaterial({
  vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.84,
  transmission: 0.62, thickness: 0.12, ior: 1.42,
  roughness: 0.13, metalness: 0.08, clearcoat: 1, clearcoatRoughness: 0.08,
  sheen: 0.8, sheenColor: '#d9d0f3',
  emissive: '#4d3d5d', emissiveIntensity: 0.12,
})
const petals: { mesh: THREE.Mesh; home: THREE.Vector3; dropped: boolean; phase: number }[] = []
const petalCount = 13
for (let i = 0; i < petalCount; i++) {
  const angle = (i / petalCount) * Math.PI * 2 + 0.16
  const length = 1.28 + (i % 3) * 0.12
  const width = 0.68 + (i % 2) * 0.08
  const mesh = new THREE.Mesh(createPetalGeometry(length, width, i % 4), petalMaterial.clone())
  mesh.position.set(Math.cos(angle) * 0.035, -0.015 + (i % 3) * 0.018, Math.sin(angle) * 0.035)
  mesh.rotation.y = angle
  mesh.rotation.x = -0.13 + (i % 3) * 0.055
  mesh.rotation.z = (i % 2 ? 1 : -1) * 0.055
  mesh.scale.setScalar(0.94 + (i % 4) * 0.025)
  bloom.add(mesh)

  // Hairline botanical veins are visible only when the glass catches the key light.
  const veinMaterial = new THREE.MeshBasicMaterial({
    color: '#fff0d9', transparent: true, opacity: 0.23,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    toneMapped: false,
  })
  const centerline: THREE.Vector3[] = []
  for (let v = 0; v <= 20; v++) {
    const t = v / 20
    centerline.push(new THREE.Vector3(0, 0.10 * Math.sin(t * Math.PI) + 0.075 * t * t, length * t + 0.008))
  }
  const centerCurve = new THREE.CatmullRomCurve3(centerline)
  mesh.add(new THREE.Mesh(new THREE.TubeGeometry(centerCurve, 28, 0.0032, 4, false), veinMaterial.clone()))
  for (const side of [-1, 1]) {
    for (const t0 of [0.28, 0.48, 0.68]) {
      const path: THREE.Vector3[] = []
      for (let q = 0; q <= 8; q++) {
        const f = q / 8
        const t = t0 + f * 0.17
        const half = width * 0.5 * Math.pow(Math.sin(Math.PI * (0.035 + t * 0.94)), 0.72)
        path.push(new THREE.Vector3(side * half * f * 0.82, 0.12 + 0.12 * Math.sin(t * Math.PI) + 0.075 * t * t, length * t + 0.015))
      }
      const curve = new THREE.CatmullRomCurve3(path)
      mesh.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0024, 4, false), veinMaterial.clone()))
    }
  }
  petals.push({ mesh, home: mesh.position.clone(), dropped: false, phase: i * 1.7 })
}

// Inner petals and translucent sepals create a layered, botanical centre.
for (let i = 0; i < 8; i++) {
  const angle = i / 8 * Math.PI * 2 + 0.2
  const inner = new THREE.Mesh(createPetalGeometry(0.82, 0.43, i % 3), petalMaterial.clone())
  inner.position.set(Math.cos(angle) * 0.025, 0.035, Math.sin(angle) * 0.025)
  inner.rotation.y = angle
  inner.rotation.x = -0.08
  inner.scale.setScalar(0.72)
  bloom.add(inner)
}
const heart = new THREE.Mesh(new THREE.SphereGeometry(0.105, 28, 20), new THREE.MeshPhysicalMaterial({
  color: '#f1d2a9', emissive: '#e6a56c', emissiveIntensity: 0.72, roughness: 0.28,
  metalness: 0.16, clearcoat: 1,
}))
heart.position.set(0, 0.11, 0.02)
bloom.add(heart)

// Delicate filaments and glowing pollen tips.
const filamentMat = new THREE.MeshStandardMaterial({ color: '#f2c58e', emissive: '#d98d4e', emissiveIntensity: 0.65, metalness: 0.42, roughness: 0.26 })
for (let i = 0; i < 13; i++) {
  const a = i / 13 * Math.PI * 2
  const h = 0.28 + (i % 4) * 0.075
  const start = new THREE.Vector3(Math.cos(a) * 0.07, 0.08, 0.19)
  const end = new THREE.Vector3(Math.cos(a) * (0.23 + (i % 3) * 0.035), h, 0.23 + Math.sin(a) * 0.06)
  const curve = new THREE.CatmullRomCurve3([start, start.clone().lerp(end, 0.55).add(new THREE.Vector3(0, 0.06, 0)), end])
  bloom.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.009, 6, false), filamentMat))
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe0a6' }))
  tip.position.copy(end)
  bloom.add(tip)
}

// Detached petals become a stream of fine golden dust.
const dustParticles: { points: THREE.Points; velocities: Float32Array; life: number; material: THREE.PointsMaterial }[] = []
function makeGoldDust(origin: THREE.Vector3) {
  const count = 65
  const p = new Float32Array(count * 3)
  const v = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    p[i * 3] = origin.x + (Math.random() - 0.5) * 0.55
    p[i * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.35
    p[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.35
    v[i * 3] = (Math.random() - 0.5) * 0.8 + 0.3
    v[i * 3 + 1] = Math.random() * 0.8 + 0.1
    v[i * 3 + 2] = (Math.random() - 0.5) * 0.6
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(p, 3))
  const m = new THREE.PointsMaterial({ color: '#ffd18b', size: 0.035, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })
  const points = new THREE.Points(g, m)
  world.add(points)
  dustParticles.push({ points, velocities: v, life: 0, material: m })
}
function dropPetal(item: typeof petals[number]) {
  if (item.dropped) return
  item.dropped = true
  const mesh = item.mesh
  mesh.updateWorldMatrix(true, false)
  const start = new THREE.Vector3()
  const worldQuaternion = new THREE.Quaternion()
  const worldScale = new THREE.Vector3()
  mesh.getWorldPosition(start)
  mesh.getWorldQuaternion(worldQuaternion)
  mesh.getWorldScale(worldScale)
  bloom.remove(mesh)
  world.add(mesh)
  mesh.position.copy(start)
  mesh.quaternion.copy(worldQuaternion)
  mesh.scale.copy(worldScale)
  mesh.rotation.z += (Math.random() - 0.5) * 0.8
  const end = mesh.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.4, -2.4 - Math.random() * 1.3, 0.8 + Math.random()))
  const fallDuration = 6.4 + Math.random() * 1.8
  let dustClock = 0
  gsap.to(mesh.position, { x: end.x, y: end.y, z: end.z, duration: fallDuration, ease: 'sine.inOut', onUpdate: () => {
    mesh.rotation.x += 0.008
    mesh.rotation.z += 0.012
    dustClock += 0.016
    // The petal sheds a continuous golden trail before it disappears.
    if (dustClock > 0.5 && mesh.position.y < start.y - 0.22) {
      const point = mesh.position.clone()
      point.x += (Math.random() - 0.5) * 0.12
      point.z += (Math.random() - 0.5) * 0.12
      makeGoldDust(point)
      dustClock = 0
    }
  }, onComplete: () => {
    const point = new THREE.Vector3()
    mesh.getWorldPosition(point)
    makeGoldDust(point)
    world.remove(mesh)
    mesh.geometry.dispose()
    mesh.traverse(child => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose()
        const material = child.material
        if (Array.isArray(material)) material.forEach(m => m.dispose())
        else material.dispose()
      }
    })
    ;(mesh.material as THREE.Material).dispose()
  } })
  gsap.to(mesh.scale, { x: 0.025, y: 0.025, z: 0.025, duration: fallDuration, ease: 'power2.in' })
  gsap.to(mesh.material as THREE.MeshPhysicalMaterial, { opacity: 0.015, duration: fallDuration, ease: 'power1.in' })
  mesh.traverse(child => {
    if (child instanceof THREE.Mesh && child !== mesh) {
      const mat = child.material as THREE.MeshBasicMaterial
      gsap.to(mat, { opacity: 0.005, duration: fallDuration * 0.82, delay: fallDuration * 0.12 })
    }
  })
}

const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2(10, 10)
const interactionSphere = new THREE.Mesh(new THREE.SphereGeometry(1.55, 20, 16), new THREE.MeshBasicMaterial({ visible: false }))
interactionSphere.position.set(-0.15, 3.55, 0.15)
world.add(interactionSphere)
let hover = false
let lastDrop = 0
let nextAutoDrop = 13.5
addEventListener('pointermove', (e) => {
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1)
})
addEventListener('pointerdown', () => {
  if (hover) {
    const next = petals.find(p => !p.dropped)
    if (next) dropPetal(next)
  }
})

// Gentle wind and mouse attraction, with no abrupt camera jumps.
const mouseTarget = new THREE.Vector2()
const mouseSmooth = new THREE.Vector2()
addEventListener('pointermove', e => mouseTarget.set((e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2))

const clock = new THREE.Clock()
function render() {
  requestAnimationFrame(render)
  const t = clock.getElapsedTime()
  mouseSmooth.lerp(mouseTarget, 0.035)
  starMat.uniforms.uTime.value = t
  const streamAttr = streamGeometry.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < streamAttr.count; i++) {
    const i3 = i * 3
    const seed = streamSeeds[i]
    streamAttr.array[i3] += 0.0018 + seed * 0.0022
    streamAttr.array[i3 + 1] += 0.0006 + Math.sin(t * 0.32 + seed * 18) * 0.0012
    if (streamAttr.array[i3] > 8.2) {
      streamAttr.array[i3] = -0.2 + Math.random() * 0.5
      streamAttr.array[i3 + 1] = 4.0 + Math.random() * 0.8
      streamAttr.array[i3 + 2] = -1.8 - Math.random() * 2.5
    }
  }
  streamAttr.needsUpdate = true
  streamMaterial.opacity = 0.48 + Math.sin(t * 0.42) * 0.09
  bloom.rotation.z = Math.sin(t * 0.28) * 0.025 + mouseSmooth.x * 0.055
  bloom.rotation.x = Math.sin(t * 0.2) * 0.018 - mouseSmooth.y * 0.045
  bloom.rotation.y = Math.sin(t * 0.16) * 0.025 + mouseSmooth.x * 0.035
  flower.rotation.z = Math.sin(t * 0.17) * 0.012
  flower.position.x = -0.15 + mouseSmooth.x * 0.2
  flower.position.z = 0.15 + mouseSmooth.y * 0.08
  warm.intensity = 108 + Math.sin(t * 0.8) * 10
  rim.intensity = 43 + Math.sin(t * 0.21) * 5

  raycaster.setFromCamera(pointer, camera)
  const hit = raycaster.intersectObject(interactionSphere).length > 0
  hover = hit
  const droppedCount = petals.filter(p => p.dropped).length
  if (((hit && t - lastDrop > 5.5) || t >= nextAutoDrop) && droppedCount < 5) {
    const next = petals.find(p => !p.dropped)
    if (next) {
      dropPetal(next)
      lastDrop = t
      nextAutoDrop = t + 14 + Math.random() * 8
    }
  }

  for (let i = dustParticles.length - 1; i >= 0; i--) {
    const item = dustParticles[i]
    item.life += 0.016
    const attr = item.points.geometry.attributes.position as THREE.BufferAttribute
    for (let j = 0; j < attr.count; j++) {
      const j3 = j * 3
      attr.array[j3] += item.velocities[j3] * 0.016
      attr.array[j3 + 1] += item.velocities[j3 + 1] * 0.016
      attr.array[j3 + 2] += item.velocities[j3 + 2] * 0.016
    }
    attr.needsUpdate = true
    item.material.opacity = Math.max(0, 1 - item.life / 4.8)
    item.material.size = 0.035 * Math.max(0.2, 1 - item.life / 5)
    if (item.life > 5) {
      world.remove(item.points)
      item.points.geometry.dispose()
      item.material.dispose()
      dustParticles.splice(i, 1)
    }
  }

  renderer.render(scene, camera)
}
render()

function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 720 ? 1.1 : 1.7))
  renderer.setSize(innerWidth, innerHeight)
  starMat.uniforms.uPixelRatio.value = renderer.getPixelRatio()
}
addEventListener('resize', resize)
