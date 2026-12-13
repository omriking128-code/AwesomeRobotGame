import * as THREE from 'three'

function std(color: number, metalness = 0.3, roughness = 0.5, glow = 0) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, emissive: glow ? color : 0x000000, emissiveIntensity: glow })
}

function box(w: number, h: number, d: number, material: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  return mesh
}

function cyl(r: number, h: number, material: THREE.Material, x = 0, y = 0, z = 0, segments = 20) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, segments), material)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  return mesh
}

function cross(color: number, size: number, y: number) {
  const material = std(color, 0.1, 0.4, 0.35)
  const group = new THREE.Group()
  group.add(box(size, 0.012, size * 0.32, material, 0, y, 0), box(size * 0.32, 0.012, size, material, 0, y, 0))
  return group
}

function kit(shell: number, mark: number, scale: number) {
  const group = new THREE.Group()
  const body = std(shell, 0.2, 0.45)
  const trim = std(0x2a2f36, 0.7, 0.35)
  group.add(box(0.36, 0.2, 0.24, body, 0, 0.1, 0))
  group.add(box(0.37, 0.03, 0.25, trim, 0, 0.2, 0))
  group.add(box(0.37, 0.02, 0.25, trim, 0, 0.01, 0))
  for (const x of [-0.12, 0.12]) group.add(box(0.02, 0.06, 0.04, trim, x, 0.24, 0))
  group.add(box(0.26, 0.025, 0.04, trim, 0, 0.27, 0))
  for (const x of [-0.15, 0.15]) group.add(box(0.04, 0.05, 0.02, std(0xc9ccd1, 0.9, 0.25), x, 0.16, 0.125))
  const mark1 = cross(mark, 0.12, 0)
  mark1.rotation.x = Math.PI / 2
  mark1.position.set(0, 0.1, 0.122)
  group.add(mark1)
  group.scale.setScalar(scale)
  return group
}

function armorPatch() {
  const group = new THREE.Group()
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 6), std(0x8a96a3, 0.85, 0.3))
  plate.rotation.x = Math.PI / 2
  plate.position.y = 0.2
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 6), std(0x3d6fb0, 0.6, 0.3, 0.15))
  inner.rotation.x = Math.PI / 2
  inner.position.y = 0.2
  group.add(plate, inner)
  const bolt = std(0xe0e4ea, 0.95, 0.2)
  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2 + Math.PI / 6
    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), bolt)
    rivet.position.set(Math.cos(angle) * 0.17, 0.2 + Math.sin(angle) * 0.17, 0.03)
    group.add(rivet)
  }
  return group
}

function overclock() {
  const group = new THREE.Group()
  const board = box(0.3, 0.025, 0.3, std(0x1f6b3a, 0.2, 0.6), 0, 0.2, 0)
  board.rotation.x = Math.PI / 2
  group.add(board)
  const die = box(0.15, 0.15, 0.03, std(0x15171b, 0.5, 0.35), 0, 0.2, 0.02)
  group.add(die)
  const hot = std(0xff8a1f, 0.2, 0.4, 1.4)
  for (let index = 0; index < 4; index += 1) {
    group.add(box(0.012, 0.25, 0.005, hot, -0.105 + index * 0.07, 0.2, 0.016))
  }
  group.add(box(0.08, 0.02, 0.006, hot, 0, 0.2, 0.037))
  const pin = std(0xf2c14e, 0.95, 0.25)
  for (let index = 0; index < 6; index += 1) {
    group.add(box(0.02, 0.03, 0.01, pin, -0.1 + index * 0.04, 0.05 + 0.005, 0))
  }
  return group
}

function emp() {
  const group = new THREE.Group()
  const shell = std(0x2b3440, 0.7, 0.35)
  group.add(cyl(0.09, 0.26, shell, 0, 0.17, 0))
  const ring = std(0x39e1ff, 0.2, 0.3, 1.6)
  for (const y of [0.09, 0.17, 0.25]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.093, 0.012, 8, 24), ring)
    band.rotation.x = Math.PI / 2
    band.position.y = y
    group.add(band)
  }
  group.add(cyl(0.05, 0.05, std(0x9aa4ae, 0.9, 0.3), 0, 0.325, 0))
  const pull = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 18), std(0xd8dde3, 0.95, 0.2))
  pull.position.set(0.06, 0.36, 0)
  group.add(pull)
  const lever = box(0.025, 0.18, 0.02, std(0x9aa4ae, 0.9, 0.3), 0.1, 0.25, 0)
  lever.rotation.z = -0.1
  group.add(lever)
  return group
}

function bomb() {
  const group = new THREE.Group()
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), std(0x1a1c20, 0.55, 0.4))
  ball.position.y = 0.18
  ball.castShadow = true
  group.add(ball)
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.014, 8, 32), std(0x8a6a3a, 0.8, 0.4))
  band.position.y = 0.18
  band.rotation.x = Math.PI / 2
  group.add(band)
  const band2 = band.clone()
  band2.rotation.set(0, 0, 0)
  group.add(band2)
  group.add(cyl(0.05, 0.06, std(0x6a7480, 0.9, 0.3), 0, 0.35, 0))
  const fuse = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 12, Math.PI * 0.8), std(0xc9a46a, 0.1, 0.9))
  fuse.position.set(0.05, 0.38, 0)
  group.add(fuse)
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd34a }))
  spark.position.set(0.11, 0.39, 0)
  spark.userData.spark = true
  group.add(spark)
  return group
}

export function itemMesh(id: string): THREE.Group {
  if (id === 'patch-kit') return kit(0xf2f2ee, 0xd8302a, 1)
  if (id === 'rebuild-kit') return kit(0xf0a020, 0x2fbf62, 1.15)
  if (id === 'armor-patch') return armorPatch()
  if (id === 'overclock') return overclock()
  if (id === 'emp') return emp()
  if (id === 'scrap-bomb') return bomb()
  return kit(0x888888, 0xffffff, 1)
}

function plank(material: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) {
  return box(w, h, d, material, x, y, z)
}

export type Chest = { root: THREE.Group; lid: THREE.Group; glow: THREE.PointLight; lock: THREE.Mesh }

export function makeChest(): Chest {
  const root = new THREE.Group()
  const wood = std(0x7a4a26, 0.05, 0.75)
  const dark = std(0x4f2e17, 0.05, 0.8)
  const iron = std(0x3b4148, 0.85, 0.35)
  const gold = std(0xe2b23a, 0.95, 0.25)
  const w = 0.8
  const h = 0.42
  const d = 0.52
  root.add(plank(wood, w, h, d, 0, h / 2, 0))
  for (const y of [0.13, 0.28]) root.add(plank(dark, w + 0.004, 0.012, d + 0.004, 0, y, 0))
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) root.add(plank(iron, 0.06, h + 0.01, d + 0.02, x, h / 2, 0))
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) root.add(plank(gold, 0.07, 0.07, 0.07, x, 0.035, z))
  const inside = box(w - 0.06, 0.02, d - 0.06, new THREE.MeshBasicMaterial({ color: 0xffe9a8 }), 0, h - 0.005, 0)
  root.add(inside)

  const lid = new THREE.Group()
  lid.position.set(0, h, -d / 2)
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, w, 24, 1, false, 0, Math.PI), wood)
  dome.rotation.z = Math.PI / 2
  dome.rotation.y = 0
  dome.position.set(0, 0, d / 2)
  dome.castShadow = true
  lid.add(dome)
  const cap = new THREE.Mesh(new THREE.CircleGeometry(d / 2, 24, 0, Math.PI), wood)
  for (const side of [-1, 1]) {
    const face = cap.clone()
    face.rotation.y = side * Math.PI / 2
    face.position.set(side * w / 2, 0, d / 2)
    lid.add(face)
  }
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) {
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(d / 2 + 0.012, d / 2 + 0.012, 0.06, 24, 1, true, 0, Math.PI), iron)
    strap.rotation.z = Math.PI / 2
    strap.position.set(x, 0, d / 2)
    lid.add(strap)
  }
  const lock = box(0.12, 0.14, 0.04, gold, 0, -0.02, d + 0.01)
  lid.add(lock)
  const keyhole = box(0.02, 0.05, 0.01, std(0x111111), 0, -0.03, d + 0.035)
  lid.add(keyhole)
  root.add(lid)

  const glow = new THREE.PointLight(0xffd37a, 0, 3)
  glow.position.set(0, h + 0.15, 0)
  root.add(glow)
  return { root, lid, glow, lock }
}
