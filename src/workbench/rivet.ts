import * as THREE from 'three'
import { catalog, type Assembly, type OwnedPart } from '../parts'
import { SHELLS } from '../robots'
import {
  makeBayCover,
  makeCable,
  makeCooler,
  makeCpu,
  makeGpu,
  makeOs,
  makePlate,
  makePsu,
  makeScrew,
  makeSkate,
  makeWeapon,
  metal,
  paintOwned,
  plastic,
  shellColor,
  tag,
} from './meshes'

export const RIVET_HEIGHT = 1.35

type Mount = { bone: string; at: [number, number, number]; turn?: [number, number, number]; size: number }

const WEAPON_MOUNTS: Mount[] = [
  { bone: 'LowerArmR', at: [-0.36, 0.26, 0.3], turn: [0, -Math.PI / 2, 0], size: 1.6 },
  { bone: 'LowerArmL', at: [0.37, 0.28, 0.3], turn: [0, -Math.PI / 2, 0], size: 1.6 },
  { bone: 'ShoulderR', at: [-0.21, 0.9, 0.04], turn: [0, -Math.PI / 2, 0], size: 1.15 },
  { bone: 'ShoulderL', at: [0.21, 0.9, 0.04], turn: [0, -Math.PI / 2, 0], size: 1.15 },
  { bone: 'Head', at: [-0.44, 1.08, 0.06], turn: [0, -Math.PI / 2, 0], size: 0.95 },
  { bone: 'Head', at: [0.44, 1.08, 0.06], turn: [0, -Math.PI / 2, 0], size: 0.95 },
  { bone: 'Torso', at: [0.16, 0.86, -0.26], turn: [0, -Math.PI / 2, 0], size: 0.7 },
  { bone: 'Torso', at: [-0.16, 0.86, -0.26], turn: [0, -Math.PI / 2, 0], size: 0.7 },
  { bone: 'Torso', at: [0.3, 0.62, -0.14], turn: [0, -Math.PI / 2, 0], size: 0.65 },
  { bone: 'Torso', at: [-0.3, 0.62, -0.14], turn: [0, -Math.PI / 2, 0], size: 0.65 },
  { bone: 'Head', at: [0.14, 1.02, -0.42], turn: [0, -Math.PI / 2, 0], size: 0.6 },
  { bone: 'Head', at: [-0.14, 1.02, -0.42], turn: [0, -Math.PI / 2, 0], size: 0.6 },
]

export const SOCKETS = {
  processor: [0, 0.63, 0.3],
  cooler: [0, 0.63, 0.3],
  axle: [0, 0.05, 0.16],
  gpu: [0, 0.66, -0.32],
  gpuPort: [0.11, 0.72, -0.33],
  psu: [-0.08, 0.49, -0.3],
  os: [0, 1.44, -0.17],
  plate1: [0, 0.63, 0.37],
  plate2: [0.22, 0.84, 0],
  plate4: [-0.22, 0.84, 0],
  plate8: [0, 1.42, 0.08],
} as const

export function weaponMount(index: number) {
  return WEAPON_MOUNTS[Math.min(index, WEAPON_MOUNTS.length - 1)]
}

export type Placer = (bone: string, obj: THREE.Object3D) => void

function owned(parts: OwnedPart[], uid: string | null) {
  return parts.find((item) => item.uid === uid) ?? null
}

function place(obj: THREE.Object3D, at: readonly [number, number, number], unit: number, size = 1, turn?: readonly [number, number, number]) {
  obj.position.set(at[0] * unit, at[1] * unit, at[2] * unit)
  if (turn) obj.rotation.set(turn[0], turn[1], turn[2])
  obj.scale.multiplyScalar(size * unit)
  return obj
}

function part(obj: THREE.Object3D, role: string, item: OwnedPart) {
  tag(obj, { role, uid: item.uid, label: catalog(item.id).name })
  obj.userData.part = true
  paintOwned(obj, item.durability)
  return obj
}

export function bodyColors(parts: OwnedPart[], assembly: Assembly) {
  const shell = owned(parts, assembly.materialUid)
  if (!shell || !assembly.covered) return { body: '#76818c', dark: '#2c333b' }
  const colors = SHELLS[catalog(shell.id).shell] ?? SHELLS.frame
  return { body: colors.metal, dark: colors.dark }
}

export function eyeColor(parts: OwnedPart[], assembly: Assembly) {
  const os = owned(parts, assembly.osUid)
  if (!os || !assembly.osInstalled) return null
  return catalog(os.id).visor >= 4 ? '#ffb020' : '#39e1ff'
}

export function fitParts(parts: OwnedPart[], assembly: Assembly, put: Placer, unit: number, bench: boolean) {
  const processor = owned(parts, assembly.processorUid)
  const bay = new THREE.Group()
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.02), metal(0x1d232a, 0.5, 0.6))
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.006), plastic(0x1d5a3a, 0.6))
  board.position.z = 0.012
  const socket = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.175, 0.008), plastic(0x2a2a2a))
  socket.position.z = 0.016
  bay.add(frame, board, socket)
  for (const x of [-0.11, 0.11]) {
    const trace = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.22, 0.002), metal(0xe2bd5a, 0.3, 0.9))
    trace.position.set(x, 0, 0.0155)
    bay.add(trace)
  }
  put('Torso', place(bay, [0, 0.63, 0.19], unit))

  if (processor) {
    const cpu = makeCpu(processor.id, assembly.paste >= 100)
    cpu.name = 'cpu'
    put('Torso', place(part(cpu, 'processor', processor), [0, 0.63, 0.214], unit))
    if (assembly.paste < 100 && bench) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), metal(0xb7bec6, 0.4, 0.5))
      plane.name = 'paste'
      tag(plane, { paint: true })
      put('Torso', place(plane, [0, 0.63, 0.236], unit))
    }
    if (assembly.cooled) {
      const cooler = makeCooler('out')
      cooler.name = 'cooler-mesh'
      put('Torso', place(part(cooler, 'processor', processor), [0, 0.63, 0.236], unit, 0.92))
    }
  }

  const psu = makePsu()
  put('Torso', place(psu, [-0.08, 0.46, -0.24], unit))
  const gpu = owned(parts, assembly.gpuUid)
  if (gpu) {
    const card = makeGpu(gpu.id)
    card.name = 'gpu'
    put('Torso', place(part(card, 'gpu', gpu), [0, 0.66, -0.25], unit, 1, [-Math.PI / 2, Math.PI, 0]))
    if (assembly.gpuWired) {
      const from = new THREE.Vector3(...SOCKETS.psu).multiplyScalar(unit)
      const to = new THREE.Vector3(...SOCKETS.gpuPort).multiplyScalar(unit)
      from.z += 0.04 * unit
      to.z += 0.04 * unit
      const lead = makeCable(from, to)
      lead.name = 'lead'
      put('Torso', lead)
    }
  } else if (assembly.gpuSkipped) {
    const cover = makeBayCover()
    put('Torso', place(cover, [0, 0.66, -0.215], unit, 1, [0, Math.PI, 0]))
  }

  const os = owned(parts, assembly.osUid)
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.03, 0.05), metal(0x1d232a, 0.5, 0.6))
  put('Head', place(slot, [0, 1.325, -0.17], unit))
  if (os) {
    const cart = makeOs(os.id)
    cart.name = 'os'
    put('Head', place(part(cart, 'os', os), [0, 1.39, -0.17], unit, 0.85))
  }

  const wheels = owned(parts, assembly.wheelUid)
  let lift = 0
  if (wheels) {
    const tier = catalog(wheels.id).wheel || 1
    for (const [bone, x] of [['FootR', -0.18], ['FootL', 0.18]] as const) {
      const skate = makeSkate(tier)
      lift = (skate.userData.lift as number) * unit
      skate.name = bone === 'FootR' ? 'wheels' : 'wheels-l'
      put(bone, place(part(skate, 'wheels', wheels), [x, 0, 0.07], unit))
    }
    if (!assembly.wheelsMounted && bench) {
      ;[-0.18, 0.18].forEach((x, index) => {
        const screw = makeScrew()
        screw.name = `screw-${index}`
        tag(screw, { screw: index })
        put(index === 0 ? 'FootR' : 'FootL', place(screw, [x, 0.002, 0.24], unit))
      })
    }
  }

  assembly.weaponUids.forEach((uid, index) => {
    const item = owned(parts, uid)
    if (!item) return
    const mount = weaponMount(index)
    const weapon = makeWeapon(item.id)
    weapon.name = `weapon-${index}`
    put(mount.bone, place(part(weapon, 'weapon', item), mount.at, unit, mount.size, mount.turn))
  })

  const shell = owned(parts, assembly.materialUid)
  if (shell && assembly.covered) {
    const color = shellColor(shell.id)
    const plates: [number, string, readonly [number, number, number]][] = [
      [1, 'Torso', [0, 0.63, 0.35]],
      [2, 'ShoulderL', [0.2, 0.78, 0]],
      [4, 'ShoulderR', [-0.2, 0.78, 0]],
      [8, 'Head', [0, 1.355, 0.02]],
    ]
    for (const [bit, bone, at] of plates) {
      if ((assembly.covered & bit) === 0) continue
      const plate = makePlate(bit, color)
      if (bit === 1) plate.name = 'shell'
      put(bone, place(part(plate, 'material', shell), at, unit))
    }
  }
  return lift
}

export function benchSockets(assembly: Assembly, put: Placer) {
  const anchors: [string, string, readonly [number, number, number]][] = [
    ['processor', 'Torso', SOCKETS.processor],
    ['cooler', 'Torso', SOCKETS.cooler],
    ['axle', 'Hips', SOCKETS.axle],
    ['gpu', 'Torso', SOCKETS.gpu],
    ['gpu-port', 'Torso', SOCKETS.gpuPort],
    ['psu', 'Torso', SOCKETS.psu],
    ['os', 'Head', SOCKETS.os],
    ['plate-1', 'Torso', SOCKETS.plate1],
    ['plate-2', 'ShoulderL', SOCKETS.plate2],
    ['plate-4', 'ShoulderR', SOCKETS.plate4],
    ['plate-8', 'Head', SOCKETS.plate8],
  ]
  for (const [name, bone, at] of anchors) {
    const node = new THREE.Object3D()
    node.name = name
    node.position.set(...at)
    put(bone, node)
  }
  const next = weaponMount(assembly.weaponUids.length)
  const free = new THREE.Object3D()
  free.name = 'weapon'
  free.position.set(next.at[0], next.at[1], next.at[2] + 0.12)
  put(next.bone, free)
  assembly.weaponUids.forEach((_, index) => {
    const mount = weaponMount(index)
    const node = new THREE.Object3D()
    node.name = `weapon-at-${index}`
    node.position.set(...mount.at)
    put(mount.bone, node)
  })
}
