import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { catalog } from '../parts'
import type { Tag } from './types'

const CPU: Record<string, number> = {
  'scrap-chip': 0x3dba7a,
  'coil-core': 0xe0b03a,
  'weld-cortex': 0x9aafc0,
  'furnace-cpu': 0xd24a2a,
  'apex-mind': 0xf0d56a,
  'crown-lattice': 0xf4f7fb,
}

const SHELL: Record<string, number> = {
  frame: 0x8d97a3,
  tin: 0xc5ced6,
  bolt: 0x6f8faf,
  weld: 0x8d9474,
  furnace: 0xc47a45,
  apex: 0xdfe3ea,
  crown: 0xe6c35c,
}

const OS: Record<string, number> = {
  'bare-os': 0x8b939c,
  'shop-os': 0x3d7ea6,
  'kernel-os': 0xc4552a,
  'furnace-os': 0xd47a32,
  'crown-os': 0xe6c35c,
}

export function metal(color: number, roughness = 0.4, metalness = 0.78) {
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness })
  return material
}

export function plastic(color: number, roughness = 0.48) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.12 })
}

export function rubber(color: number) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0.04 })
}

export function tag(obj: THREE.Object3D, data: Tag) {
  Object.assign(obj.userData, data)
}

function shade(mesh: THREE.Mesh) {
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

export function block(w: number, h: number, d: number, material: THREE.Material) {
  const radius = Math.min(0.014, w * 0.35, h * 0.35, d * 0.35)
  const geometry = radius < 0.003 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, radius)
  return shade(new THREE.Mesh(geometry, material))
}

export function sit(obj: THREE.Object3D, x: number, z: number) {
  obj.position.set(x, 0, z)
  obj.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(obj)
  obj.position.y += -box.min.y
  return obj
}

export function shellColor(partId?: string) {
  if (!partId) return SHELL.frame
  return SHELL[catalog(partId).shell] ?? SHELL.frame
}

function emissive(color: number, glow: number, intensity = 0.9) {
  return new THREE.MeshStandardMaterial({ color, emissive: glow, emissiveIntensity: intensity, roughness: 0.35, metalness: 0.2 })
}

function cylinder(radiusTop: number, radiusBottom: number, length: number, material: THREE.Material, segments = 18) {
  return shade(new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, length, segments), material))
}

function alongX(mesh: THREE.Object3D) {
  mesh.rotation.z = -Math.PI / 2
  return mesh
}

function alongZ(mesh: THREE.Object3D) {
  mesh.rotation.x = Math.PI / 2
  return mesh
}

function chipLabel(id: string, color: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (!context) return null
  context.fillStyle = '#c9d0d8'
  context.fillRect(0, 0, 128, 128)
  context.fillStyle = `#${color.toString(16).padStart(6, '0')}`
  context.fillRect(0, 92, 128, 36)
  context.fillStyle = '#4a525c'
  context.font = '700 20px sans-serif'
  context.textAlign = 'center'
  const words = catalog(id).name.toUpperCase().split(' ')
  words.forEach((word, index) => context.fillText(word, 64, 40 + index * 24))
  context.fillStyle = '#ffffff'
  context.font = '700 16px sans-serif'
  context.fillText(`${catalog(id).slots} PORT`, 64, 116)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export function makeCpu(id: string, pasted: boolean) {
  const group = new THREE.Group()
  const accent = CPU[id] ?? 0xc5ccd4
  const board = block(0.16, 0.16, 0.012, plastic(0x1f5c38, 0.6))
  group.add(board)
  const pad = new THREE.BoxGeometry(0.009, 0.004, 0.003)
  const gold = metal(0xe2bd5a, 0.25, 0.95)
  for (let index = 0; index < 11; index += 1) {
    const offset = -0.065 + index * 0.013
    for (const [x, y, turn] of [[offset, -0.074, false], [offset, 0.074, false], [-0.074, offset, true], [0.074, offset, true]] as const) {
      const contact = new THREE.Mesh(pad, gold)
      contact.position.set(x, y, 0.007)
      if (turn) contact.rotation.z = Math.PI / 2
      group.add(contact)
    }
  }
  const lidMaterial = metal(0xd5dbe2, 0.22, 0.92)
  const lid = block(0.118, 0.118, 0.012, lidMaterial)
  lid.position.z = 0.013
  group.add(lid)
  const label = chipLabel(id, accent)
  if (label) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshStandardMaterial({ map: label, roughness: 0.3, metalness: 0.6 }))
    face.position.z = 0.0196
    group.add(face)
  }
  const notch = new THREE.Mesh(new THREE.CircleGeometry(0.008, 3), gold)
  notch.position.set(-0.068, -0.068, 0.0065)
  notch.rotation.z = Math.PI * 1.25
  group.add(notch)
  if (pasted) {
    const blob = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.006, 24), new THREE.MeshStandardMaterial({ color: 0xb5bcc4, roughness: 0.55, metalness: 0.15 })))
    blob.rotation.x = Math.PI / 2
    blob.position.z = 0.022
    group.add(blob)
  }
  return group
}

function makeFan(radius: number, frameColor: number, bladeColor: number) {
  const fan = new THREE.Group()
  const frame = shade(new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.12, 8, 28), plastic(frameColor)))
  const hub = cylinder(radius * 0.32, radius * 0.32, radius * 0.25, plastic(0x15181c))
  alongZ(hub)
  const cap = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.22, 18), plastic(0xffb020))
  cap.position.z = radius * 0.13
  fan.add(frame, hub, cap)
  const bladeShape = new THREE.Shape()
  bladeShape.moveTo(0, -radius * 0.08)
  bladeShape.quadraticCurveTo(radius * 0.55, -radius * 0.28, radius * 0.92, -radius * 0.05)
  bladeShape.quadraticCurveTo(radius * 0.6, radius * 0.18, 0, radius * 0.1)
  const bladeGeometry = new THREE.ShapeGeometry(bladeShape)
  const bladeMaterial = new THREE.MeshStandardMaterial({ color: bladeColor, roughness: 0.45, metalness: 0.2, side: THREE.DoubleSide })
  for (let index = 0; index < 7; index += 1) {
    const blade = new THREE.Mesh(bladeGeometry, bladeMaterial)
    blade.rotation.z = (index / 7) * Math.PI * 2
    blade.rotation.y = 0.35
    fan.add(blade)
  }
  fan.name = 'fan'
  return fan
}

export function makeCooler(facing: 'up' | 'out') {
  const group = new THREE.Group()
  const body = new THREE.Group()
  const copper = metal(0xc0703a, 0.28, 0.9)
  const finMetal = metal(0xd9e0e8, 0.2, 0.92)
  const base = block(0.13, 0.13, 0.018, copper)
  base.position.z = 0.009
  body.add(base)
  for (let index = 0; index < 4; index += 1) {
    const x = -0.045 + index * 0.03
    const pipe = cylinder(0.007, 0.007, 0.15, copper, 10)
    pipe.position.set(x, 0, 0.026)
    body.add(pipe)
  }
  for (let index = 0; index < 10; index += 1) {
    const fin = shade(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.003), finMetal))
    fin.position.z = 0.04 + index * 0.0055
    body.add(fin)
  }
  const shroud = block(0.155, 0.155, 0.012, plastic(0x1a1e24))
  shroud.position.z = 0.1
  const fan = makeFan(0.062, 0x22262c, 0x3a4048)
  fan.position.z = 0.108
  body.add(shroud, fan)
  if (facing === 'up') body.rotation.x = -Math.PI / 2
  group.add(body)
  return group
}

function wheel(radius: number, width: number, tier: number) {
  const group = new THREE.Group()
  const tire = shade(new THREE.Mesh(new THREE.TorusGeometry(radius * 0.72, radius * 0.3, 10, 24), rubber(0x16181b)))
  tire.rotation.y = Math.PI / 2
  tire.scale.z = width / (radius * 0.6)
  const rim = cylinder(radius * 0.62, radius * 0.62, width * 0.92, metal(tier >= 4 ? 0xf0c56a : 0xc5ccd4, 0.25, 0.9), 20)
  alongX(rim)
  group.add(tire, rim)
  if (tier >= 4) {
    const glow = cylinder(radius * 0.3, radius * 0.3, width + 0.004, emissive(0xffb020, 0xff8a1f, 0.9), 14)
    alongX(glow)
    group.add(glow)
  } else {
    const hub = cylinder(radius * 0.22, radius * 0.22, width + 0.004, metal(0x2a3038), 10)
    alongX(hub)
    group.add(hub)
  }
  return group
}

export function makeSkate(tier: number) {
  const group = new THREE.Group()
  const level = Math.max(1, Math.min(tier, 5))
  const radius = 0.026 + level * 0.005
  const width = level >= 3 ? 0.05 : 0.036
  const frameHeight = 0.03
  const frameMaterial = metal(level >= 5 ? 0xe6c35c : level >= 3 ? 0x3a4450 : 0x5a646e, 0.32, 0.85)
  const frame = block(0.11, frameHeight, 0.28, frameMaterial)
  frame.position.set(0, -frameHeight / 2, 0.02)
  group.add(frame)
  const count = level >= 2 ? 3 : 2
  const span = 0.2
  const axleY = -frameHeight - radius * 0.75
  for (let index = 0; index < count; index += 1) {
    const z = 0.02 - span / 2 + (span / (count - 1)) * index
    const spin = wheel(radius, width, level)
    spin.position.set(0, axleY, z)
    spin.name = 'spin'
    group.add(spin)
    for (const side of [-1, 1]) {
      const strut = block(0.008, radius * 0.9, 0.03, frameMaterial)
      strut.position.set(side * (width / 2 + 0.008), -frameHeight - radius * 0.35, z)
      group.add(strut)
    }
  }
  if (level >= 5) {
    const track = shade(new THREE.Mesh(new RoundedBoxGeometry(width + 0.012, radius * 2.3, span + radius * 2.2, 3, radius * 1.1), rubber(0x1c1a17)))
    track.position.set(0, axleY, 0.02)
    track.scale.x = 1.02
    group.add(track)
  }
  const toe = block(0.08, 0.012, 0.03, metal(0xffb020, 0.35, 0.6))
  toe.position.set(0, -0.006, 0.16)
  group.add(toe)
  group.userData.lift = frameHeight + radius * 1.75
  return group
}

export function makeWheels(tier: number) {
  const group = new THREE.Group()
  let lift = 0
  for (const side of [-1, 1]) {
    const skate = makeSkate(tier)
    skate.position.x = side * 0.18
    lift = skate.userData.lift as number
    group.add(skate)
  }
  group.position.y = lift
  group.userData.wheelRadius = lift
  group.userData.lift = lift
  return group
}

export function makeScrew() {
  const group = new THREE.Group()
  const shaft = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 12), metal(0x1a1a1a, 0.35, 0.7)))
  const head = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 6), metal(0xd0d6dc, 0.25, 0.9)))
  head.position.y = 0.02
  const slot = shade(new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.006, 0.006), metal(0x0c0c0c)))
  slot.position.y = 0.027
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.005, 8, 20), new THREE.MeshBasicMaterial({ color: 0xffb020 }))
  ring.rotation.x = Math.PI / 2
  ring.position.y = 0.036
  ring.name = 'ring'
  group.add(shaft, head, slot, hit, ring)
  return group
}

function sawBlade(radius: number, teeth: number, material: THREE.Material) {
  const shape = new THREE.Shape()
  for (let index = 0; index <= teeth * 2; index += 1) {
    const angle = (index / (teeth * 2)) * Math.PI * 2
    const reach = index % 2 === 0 ? radius : radius * 0.84
    const x = Math.cos(angle) * reach
    const y = Math.sin(angle) * reach
    if (index === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  const hole = new THREE.Path()
  hole.absarc(0, 0, radius * 0.16, 0, Math.PI * 2, true)
  shape.holes.push(hole)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: false })
  geometry.translate(0, 0, -0.003)
  const blade = shade(new THREE.Mesh(geometry, material))
  blade.name = 'spin'
  return blade
}

function bladeShape(length: number, width: number) {
  const shape = new THREE.Shape()
  shape.moveTo(0, -width / 2)
  shape.lineTo(length * 0.75, -width / 2)
  shape.quadraticCurveTo(length * 0.95, -width * 0.3, length, width * 0.35)
  shape.quadraticCurveTo(length * 0.7, width * 0.55, 0, width / 2)
  shape.lineTo(0, -width / 2)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 })
  geometry.translate(0, 0, -0.003)
  return geometry
}

function grip(length: number, color = 0x1d2127) {
  const group = new THREE.Group()
  const handle = cylinder(0.018, 0.018, length, rubber(color), 12)
  alongX(handle)
  handle.position.x = -length / 2
  group.add(handle)
  for (let index = 0; index < 3; index += 1) {
    const band = shade(new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.004, 6, 14), metal(0x9aa3ad)))
    band.rotation.y = Math.PI / 2
    band.position.x = -length * (0.2 + index * 0.3)
    group.add(band)
  }
  return group
}

export function makeWeapon(id: string) {
  const group = new THREE.Group()
  const steel = metal(0xcdd4dc, 0.24, 0.9)
  const dark = metal(0x2c333c, 0.38, 0.75)
  const amber = metal(0xffb020, 0.35, 0.55)
  if (id === 'saw') {
    const motor = cylinder(0.04, 0.04, 0.05, metal(0xb3342a, 0.35, 0.6))
    alongZ(motor)
    motor.position.set(0.02, 0, -0.035)
    const arm = block(0.14, 0.04, 0.03, dark)
    arm.position.set(0.02, 0, -0.03)
    const blade = sawBlade(0.085, 18, steel)
    blade.position.set(0.1, 0, 0)
    const guard = shade(new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.01, 6, 20, Math.PI), amber))
    guard.position.set(0.1, 0, -0.012)
    guard.rotation.z = Math.PI * 0.15
    const axle = cylinder(0.014, 0.014, 0.04, dark)
    alongZ(axle)
    axle.position.set(0.1, 0, -0.01)
    group.add(motor, arm, blade, guard, axle)
  } else if (id === 'blades') {
    const hilt = block(0.06, 0.07, 0.04, dark)
    const guard = block(0.012, 0.13, 0.05, amber)
    guard.position.x = 0.03
    group.add(hilt, guard, grip(0.08))
    for (const side of [-1, 1]) {
      const blade = shade(new THREE.Mesh(bladeShape(0.28, 0.04), steel))
      blade.position.set(0.035, side * 0.032, 0)
      blade.rotation.x = Math.PI / 2
      group.add(blade)
    }
  } else if (id === 'welder') {
    const body = cylinder(0.026, 0.03, 0.15, metal(0x2f5a7a, 0.35, 0.6))
    alongX(body)
    body.position.x = 0.03
    const collar = cylinder(0.032, 0.032, 0.02, steel)
    alongX(collar)
    collar.position.x = 0.1
    const neck = cylinder(0.012, 0.016, 0.08, metal(0xc0703a, 0.3, 0.9), 12)
    neck.position.set(0.14, -0.012, 0)
    neck.rotation.z = -Math.PI / 2 - 0.35
    const tip = shade(new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), emissive(0xfff1c9, 0xff7a18, 1.4)))
    tip.position.set(0.18, -0.028, 0)
    tip.name = 'glow'
    const tank = shade(new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.07, 4, 12), metal(0x3a8a5a, 0.4, 0.5)))
    alongX(tank)
    tank.position.set(0.0, -0.05, 0)
    const hose = shade(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, -0.05, 0), new THREE.Vector3(-0.08, -0.02, 0), new THREE.Vector3(-0.05, 0.01, 0), new THREE.Vector3(-0.04, 0, 0),
    ]), 12, 0.006, 6), rubber(0x1a1a1a)))
    group.add(body, collar, neck, tip, tank, hose)
  } else if (id === 'cannon' || id === 'slag') {
    const rust = id === 'slag'
    const barrelMaterial = rust ? metal(0x6a4a3a, 0.6, 0.55) : metal(0x7d8894, 0.3, 0.85)
    const breech = block(0.08, 0.075, 0.075, dark)
    const barrel = cylinder(rust ? 0.038 : 0.03, rust ? 0.045 : 0.036, 0.22, barrelMaterial, 20)
    alongX(barrel)
    barrel.position.x = 0.14
    const muzzle = cylinder(rust ? 0.05 : 0.042, rust ? 0.05 : 0.042, 0.04, dark, 20)
    alongX(muzzle)
    muzzle.position.x = 0.26
    const bore = new THREE.Mesh(new THREE.CircleGeometry(rust ? 0.032 : 0.024, 18), new THREE.MeshBasicMaterial({ color: 0x050505 }))
    bore.rotation.y = Math.PI / 2
    bore.position.x = 0.2805
    group.add(breech, barrel, muzzle, bore)
    for (const x of [0.08, 0.18]) {
      const ring = shade(new THREE.Mesh(new THREE.TorusGeometry(rust ? 0.047 : 0.038, 0.006, 6, 20), amber))
      ring.rotation.y = Math.PI / 2
      ring.position.x = x
      group.add(ring)
    }
    if (rust) {
      const hopper = cylinder(0.05, 0.028, 0.07, metal(0x4a3a30, 0.6, 0.5), 14)
      hopper.position.set(0.02, 0.07, 0)
      group.add(hopper)
      for (let index = 0; index < 5; index += 1) {
        const chunk = shade(new THREE.Mesh(new THREE.IcosahedronGeometry(0.014, 0), emissive(0xffa040, 0xff4a10, 1.1)))
        chunk.position.set(0.02 + Math.cos(index * 1.3) * 0.022, 0.105, Math.sin(index * 1.3) * 0.022)
        group.add(chunk)
      }
    }
  } else if (id === 'drill' || id === 'spike') {
    if (id === 'drill') {
      const motor = block(0.1, 0.08, 0.07, metal(0xf0b020, 0.4, 0.4))
      const stripe = block(0.102, 0.02, 0.072, dark)
      const chuck = cylinder(0.028, 0.034, 0.05, dark, 12)
      alongX(chuck)
      chuck.position.x = 0.075
      const bit = cylinder(0.002, 0.026, 0.2, steel, 16)
      alongX(bit)
      bit.position.x = 0.2
      const flute = new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, index) => {
        const t = index / 39
        const r = 0.026 * (1 - t) + 0.002
        return new THREE.Vector3(0.1 + t * 0.2, Math.cos(t * Math.PI * 8) * r, Math.sin(t * Math.PI * 8) * r)
      }))
      const helix = shade(new THREE.Mesh(new THREE.TubeGeometry(flute, 80, 0.005, 5), steel))
      helix.name = 'spin'
      group.add(motor, stripe, chuck, bit, helix)
    } else {
      for (const side of [-1, 1]) {
        const rail = block(0.3, 0.014, 0.02, dark)
        rail.position.set(0.12, side * 0.03, 0)
        group.add(rail)
      }
      for (const x of [0.04, 0.12, 0.2]) {
        const coil = shade(new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 18), metal(0xc0703a, 0.3, 0.9)))
        coil.rotation.y = Math.PI / 2
        coil.position.x = x
        group.add(coil)
      }
      const needle = cylinder(0.001, 0.012, 0.28, emissive(0xbfefff, 0x39c6ff, 1.1), 10)
      alongX(needle)
      needle.position.x = 0.14
      needle.name = 'glow'
      const back = block(0.05, 0.09, 0.05, metal(0x243043))
      back.position.x = -0.03
      group.add(needle, back)
    }
  } else if (id === 'vent') {
    for (const side of [-1, 1]) {
      const tank = shade(new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.1, 4, 14), metal(0xb3342a, 0.35, 0.55)))
      alongX(tank)
      tank.position.set(0, side * 0.03, -0.01)
      const band = shade(new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.005, 6, 16), amber))
      band.rotation.y = Math.PI / 2
      band.position.set(0, side * 0.03, -0.01)
      group.add(tank, band)
    }
    const points = [new THREE.Vector2(0.012, 0), new THREE.Vector2(0.018, 0.04), new THREE.Vector2(0.03, 0.09), new THREE.Vector2(0.045, 0.12)]
    const nozzle = shade(new THREE.Mesh(new THREE.LatheGeometry(points, 18), new THREE.MeshStandardMaterial({ color: 0x3a3430, roughness: 0.4, metalness: 0.8, side: THREE.DoubleSide })))
    alongX(nozzle)
    nozzle.position.x = 0.08
    const flame = cylinder(0.001, 0.03, 0.07, emissive(0xffd070, 0xff5a10, 1.6), 12)
    alongX(flame)
    flame.position.x = 0.23
    flame.name = 'glow'
    group.add(nozzle, flame)
  } else if (id === 'tesla') {
    const base = block(0.07, 0.07, 0.07, metal(0x243043))
    group.add(base)
    for (let index = 0; index < 5; index += 1) {
      const coil = shade(new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.007, 6, 18), metal(0xc0703a, 0.3, 0.9)))
      coil.rotation.y = Math.PI / 2
      coil.position.x = 0.05 + index * 0.018
      group.add(coil)
    }
    const core = cylinder(0.018, 0.018, 0.1, dark, 10)
    alongX(core)
    core.position.x = 0.09
    group.add(core)
    for (const side of [-1, 1]) {
      const prong = cylinder(0.006, 0.006, 0.12, steel, 8)
      alongX(prong)
      prong.position.set(0.19, side * 0.025, 0)
      const ball = shade(new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), emissive(0xbfefff, 0x39c6ff, 1.3)))
      ball.position.set(0.255, side * 0.025, 0)
      ball.name = 'glow'
      group.add(prong, ball)
    }
  } else if (id === 'hook') {
    const arm = cylinder(0.014, 0.014, 0.12, dark, 10)
    alongX(arm)
    arm.position.x = 0.04
    const magnet = shade(new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.022, 10, 24, Math.PI), metal(0xc8302a, 0.35, 0.4)))
    magnet.rotation.z = -Math.PI / 2
    magnet.position.x = 0.12
    group.add(arm, magnet)
    for (const side of [-1, 1]) {
      const tip = cylinder(0.023, 0.023, 0.03, steel, 14)
      alongX(tip)
      tip.position.set(0.135, side * 0.055, 0)
      group.add(tip)
    }
  } else if (id === 'hammer') {
    group.add(grip(0.1, 0x3a2a1e))
    const shaft = cylinder(0.014, 0.014, 0.16, metal(0x4a3424, 0.6, 0.2), 10)
    alongX(shaft)
    shaft.position.x = 0.08
    const head = block(0.09, 0.13, 0.08, metal(0xe6c35c, 0.25, 0.9))
    head.position.x = 0.19
    const face = cylinder(0.034, 0.034, 0.02, steel, 18)
    face.position.set(0.19, 0.072, 0)
    const spike = cylinder(0.002, 0.03, 0.06, steel, 6)
    spike.position.set(0.19, -0.095, 0)
    spike.rotation.z = Math.PI
    group.add(shaft, head, face, spike)
  } else {
    const housing = cylinder(0.034, 0.034, 0.1, dark, 16)
    alongX(housing)
    const rod = cylinder(0.014, 0.014, 0.08, steel, 12)
    alongX(rod)
    rod.position.x = 0.08
    const fist = block(0.08, 0.1, 0.09, metal(0xaab3bd, 0.3, 0.85))
    fist.position.x = 0.15
    group.add(housing, rod, fist)
    for (let index = 0; index < 4; index += 1) {
      const knuckle = block(0.03, 0.022, 0.02, steel)
      knuckle.position.set(0.195, 0.034 - index * 0.023, 0.03)
      group.add(knuckle)
    }
    const thumb = block(0.05, 0.026, 0.026, steel)
    thumb.position.set(0.15, -0.035, 0.05)
    const stripe = block(0.082, 0.014, 0.092, amber)
    stripe.position.set(0.15, 0.04, 0)
    group.add(thumb, stripe)
  }
  return group
}

function makeShroud(width: number, depth: number, color: number) {
  const shroud = block(width, 0.04, depth, plastic(0x1b1f25, 0.4))
  const stripe = block(width * 0.96, 0.006, 0.012, plastic(color, 0.35))
  stripe.position.set(0, 0.021, depth / 2 - 0.012)
  shroud.add(stripe)
  return shroud
}

export function makeGpu(id: string) {
  const group = new THREE.Group()
  const accent = id === 'crown-gpu' ? 0xe6c35c : id === 'coil-gpu' ? 0x2fb8c4 : 0x9aa3ad
  const pcb = shade(new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.01, 0.12), plastic(0x1d5a3a, 0.6)))
  const back = block(0.27, 0.006, 0.12, metal(0x2a3038, 0.35, 0.8))
  back.position.y = -0.008
  const shroud = makeShroud(0.26, 0.115, accent)
  shroud.position.y = 0.026
  group.add(pcb, back, shroud)
  const fans = id === 'junk-gpu' ? [0] : [-0.062, 0.062]
  for (const x of fans) {
    const fan = makeFan(0.045, 0x15181c, 0x30353c)
    fan.rotation.x = -Math.PI / 2
    fan.position.set(x, 0.048, 0)
    group.add(fan)
  }
  const fingers = shade(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.006, 0.02), metal(0xe2bd5a, 0.25, 0.95)))
  fingers.position.set(-0.04, -0.002, -0.068)
  const port = block(0.03, 0.02, 0.016, plastic(0x111111))
  port.position.set(0.11, 0.05, -0.05)
  const bracket = block(0.008, 0.06, 0.12, metal(0xb7bec6, 0.3, 0.85))
  bracket.position.set(-0.139, 0.025, 0)
  group.add(fingers, port, bracket)
  return group
}

function cartLabel(id: string, color: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 112
  const context = canvas.getContext('2d')
  if (!context) return null
  const hex = `#${color.toString(16).padStart(6, '0')}`
  const gradient = context.createLinearGradient(0, 0, 0, 112)
  gradient.addColorStop(0, hex)
  gradient.addColorStop(1, '#14181e')
  context.fillStyle = gradient
  context.fillRect(0, 0, 128, 112)
  context.fillStyle = '#f4f1ea'
  context.font = '700 22px sans-serif'
  context.textAlign = 'center'
  catalog(id).name.toUpperCase().split(' ').forEach((word, index) => context.fillText(word, 64, 44 + index * 26))
  context.fillStyle = 'rgba(255,255,255,0.6)'
  context.fillRect(18, 92, 92, 4)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export function makeOs(id: string) {
  const group = new THREE.Group()
  const color = OS[id] ?? 0x888888
  const body = block(0.1, 0.13, 0.022, plastic(0x2a2e34, 0.45))
  group.add(body)
  for (let index = 0; index < 4; index += 1) {
    const ridge = block(0.08, 0.004, 0.024, plastic(0x3a3f46))
    ridge.position.y = 0.05 - index * 0.007
    group.add(ridge)
  }
  const map = cartLabel(id, color)
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.072), map ? new THREE.MeshStandardMaterial({ map, roughness: 0.4 }) : plastic(color))
  label.position.set(0, -0.01, 0.0115)
  group.add(label)
  const pins = shade(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.016, 0.012), metal(0xe2bd5a, 0.25, 0.95)))
  pins.position.set(0, -0.072, 0)
  group.add(pins)
  return group
}

export function makePlate(bit: number, color: number) {
  const shell = metal(color, 0.32, 0.72)
  const trim = metal(0x2a3038, 0.4, 0.7)
  const group = new THREE.Group()
  if (bit === 1) {
    for (const [w, h, x, y] of [[0.34, 0.04, 0, 0.15], [0.34, 0.04, 0, -0.15], [0.04, 0.34, 0.15, 0], [0.04, 0.34, -0.15, 0]] as const) {
      const bar = block(w, h, 0.03, shell)
      bar.position.set(x, y, 0)
      group.add(bar)
    }
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.27, 0.27),
      new THREE.MeshStandardMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false }),
    )
    glass.position.z = 0.004
    group.add(glass)
    for (const x of [-0.15, 0.15]) {
      for (const y of [-0.15, 0.15]) {
        const bolt = cylinder(0.011, 0.011, 0.01, trim, 6)
        alongZ(bolt)
        bolt.position.set(x, y, 0.018)
        group.add(bolt)
      }
    }
    return group
  }
  if (bit === 8) {
    const crest = new THREE.Shape()
    crest.moveTo(-0.16, 0)
    crest.quadraticCurveTo(-0.12, 0.09, 0.05, 0.1)
    crest.quadraticCurveTo(0.16, 0.08, 0.2, 0)
    crest.lineTo(-0.16, 0)
    const geometry = new THREE.ExtrudeGeometry(crest, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 })
    geometry.translate(0, 0, -0.025)
    const fin = shade(new THREE.Mesh(geometry, shell))
    fin.rotation.y = -Math.PI / 2
    const brow = block(0.42, 0.035, 0.06, shell)
    brow.position.set(0, -0.01, 0.17)
    const stripe = block(0.054, 0.012, 0.3, trim)
    stripe.position.set(0, 0.012, 0.02)
    group.add(fin, brow, stripe)
    return group
  }
  const side = bit === 2 ? 1 : -1
  const pad = shade(new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), shell))
  pad.scale.set(1, 0.75, 1.1)
  const rim = shade(new THREE.Mesh(new THREE.TorusGeometry(0.089, 0.012, 8, 24), trim))
  rim.rotation.x = Math.PI / 2
  rim.position.y = 0.05
  rim.scale.set(1, 1.1, 1)
  const stud = cylinder(0.014, 0.014, 0.02, trim, 8)
  stud.position.set(side * 0.04, 0.09, 0)
  group.add(pad, rim, stud)
  return group
}

export function makeBayCover() {
  const group = new THREE.Group()
  const panel = block(0.28, 0.2, 0.02, metal(0x5c6770, 0.4, 0.75))
  group.add(panel)
  for (let index = 0; index < 5; index += 1) {
    const slot = block(0.2, 0.012, 0.006, metal(0x1a1e24))
    slot.position.set(0, -0.06 + index * 0.03, 0.011)
    group.add(slot)
  }
  return group
}

export function makePsu() {
  const group = new THREE.Group()
  const box = block(0.14, 0.1, 0.08, metal(0x23282e, 0.4, 0.7))
  const grill = new THREE.Mesh(new THREE.CircleGeometry(0.032, 18), metal(0x0f1114))
  grill.position.z = -0.041
  grill.rotation.y = Math.PI
  const socket = block(0.03, 0.02, 0.02, plastic(0x111111))
  socket.position.set(0.04, 0.055, -0.02)
  const sticker = block(0.05, 0.03, 0.002, plastic(0xffb020))
  sticker.position.set(-0.035, 0.02, 0.041)
  group.add(box, grill, socket, sticker)
  return group
}

export function makePlug() {
  const group = new THREE.Group()
  const body = block(0.05, 0.035, 0.07, plastic(0x161616))
  const clip = block(0.02, 0.01, 0.03, plastic(0x2a2a2a))
  clip.position.set(0, 0.022, 0)
  const pins = shade(new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.016, 0.016), metal(0xe8c56a, 0.28, 0.9)))
  pins.position.z = 0.042
  group.add(body, clip, pins)
  return group
}

export function makeCable(from: THREE.Vector3, to: THREE.Vector3) {
  const mid = from.clone().lerp(to, 0.5)
  mid.y -= 0.06 + from.distanceTo(to) * 0.1
  const curve = new THREE.CatmullRomCurve3([from.clone(), mid, to.clone()])
  const geometry = new THREE.TubeGeometry(curve, 24, 0.009, 6, false)
  return shade(new THREE.Mesh(geometry, rubber(0x1a1a1a)))
}

export function wear(material: THREE.MeshStandardMaterial, durability: number) {
  if (durability >= 100) return material
  const damage = 1 - durability / 100
  material.color.lerp(new THREE.Color(durability <= 0 ? 0x1a120e : 0x6a3a28), damage * 0.75)
  material.emissive = new THREE.Color(0xff5a1f)
  material.emissiveIntensity = durability <= 0 ? 0.55 : damage * 0.28
  return material
}

export function paintOwned(root: THREE.Object3D, durability: number) {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh
    if (!mesh.isMesh) return
    const material = mesh.material
    if (material instanceof THREE.MeshStandardMaterial) wear(material, durability)
  })
}

export function trayMesh(drag: string, partId?: string, bit?: number) {
  if (drag === 'processor') return makeCpu(partId ?? 'scrap-chip', false)
  if (drag === 'cooler') return makeCooler('up')
  if (drag === 'wheels') return makeWheels(partId ? catalog(partId).wheel || 1 : 1)
  if (drag === 'weapon') return makeWeapon(partId ?? 'punch')
  if (drag === 'gpu' || drag === 'gpu-card') return makeGpu(partId ?? 'junk-gpu')
  if (drag === 'os') return makeOs(partId ?? 'bare-os')
  if (drag === 'plate') return makePlate(bit ?? 1, shellColor(partId))
  if (drag === 'shell') return makePlate(1, shellColor(partId))
  if (drag === 'cover') return makeBayCover()
  if (drag === 'cable') return makePlug()
  return makeCpu('scrap-chip', false)
}

export function brushed(base: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const context = canvas.getContext('2d')
  if (!context) return null
  context.fillStyle = base
  context.fillRect(0, 0, 256, 256)
  for (let index = 0; index < 90; index += 1) {
    context.strokeStyle = `rgba(255,255,255,${0.015 + Math.random() * 0.04})`
    context.beginPath()
    const y = Math.random() * 256
    context.moveTo(0, y)
    context.lineTo(256, y + (Math.random() - 0.5) * 3)
    context.stroke()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(2, 1.4)
  return texture
}

export function labelTexture(text: string, background: string, color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (!context) return null
  context.fillStyle = background
  context.fillRect(0, 0, 256, 128)
  context.fillStyle = color
  context.font = '700 56px sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, 128, 68)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}
