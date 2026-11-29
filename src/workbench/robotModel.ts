import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'
import type { Assembly, OwnedPart } from '../parts'
import { block, makeWeapon, metal } from './meshes'
import { RIVET_HEIGHT, fitParts, weaponMount, type Placer } from './rivet'

let pending: Promise<GLTF> | null = null
let loaded: GLTF | null = null

export function loadRobot() {
  if (!pending) {
    pending = new GLTFLoader().loadAsync(new URL('models/robot.glb', document.baseURI).href).then((gltf) => {
      loaded = gltf
      return gltf
    })
  }
  return pending
}

export function loadedRobot() {
  return loaded
}

export type Look = {
  body: string
  trim: string
  dark: string
  eye: string | null
  kind: string
  weaponId?: string | null
  height?: number
  widen?: number
  build?: { parts: OwnedPart[]; assembly: Assembly }
}

export type ClipName = 'Idle' | 'Punch' | 'Jump' | 'Death' | 'Dance' | 'ThumbsUp' | 'Wave' | 'Yes' | 'No'

export type FighterModel = {
  root: THREE.Group
  mixer: THREE.AnimationMixer
  play: (name: ClipName) => number
  setWeapon: (id: string | null) => void
  flash: (color: number, seconds: number) => void
  update: (dt: number) => void
}

export type Instance = {
  holder: THREE.Group
  root: THREE.Group
  bones: Record<string, THREE.Object3D>
  mixer: THREE.AnimationMixer
  clips: Map<string, THREE.AnimationClip>
  materials: THREE.MeshStandardMaterial[]
  face: THREE.MeshStandardMaterial | null
  put: Placer
  unit: number
}

export function instantiate(gltf: GLTF, look: Look): Instance {
  const root = SkeletonUtils.clone(gltf.scene) as THREE.Group
  const holder = new THREE.Group()
  holder.add(root)
  const body = new THREE.Color(look.body)
  const dark = new THREE.Color(look.dark)
  const materials: THREE.MeshStandardMaterial[] = []
  let face: THREE.MeshStandardMaterial | null = null
  root.traverse((child) => {
    const mesh = child as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData.shared = true
    const copy = (mesh.material as THREE.MeshStandardMaterial).clone()
    copy.envMapIntensity = 0.55
    if (copy.name === 'Main') {
      copy.color = body.clone()
      copy.metalness = 0.45
      copy.roughness = 0.42
    } else if (copy.name === 'Grey') {
      copy.color = dark.clone()
      copy.metalness = 0.6
      copy.roughness = 0.4
    } else if (copy.name === 'Black') {
      copy.color = new THREE.Color(0x0d1014)
      copy.roughness = 0.25
      copy.metalness = 0.3
      copy.emissive = new THREE.Color(look.eye ?? '#000000')
      copy.emissiveIntensity = look.eye ? 0.45 : 0
      mesh.name = 'visor'
      face = copy
    }
    materials.push(copy)
    mesh.material = copy
  })

  const mixer = new THREE.AnimationMixer(root)
  const clips = new Map(gltf.animations.map((clip) => [clip.name, clip]))
  const idle = clips.get('Idle')
  if (idle) mixer.clipAction(idle).play()
  mixer.update(0)

  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root, true)
  const height = look.height ?? RIVET_HEIGHT
  const scale = height / Math.max(box.max.y - box.min.y, 1e-6)
  root.scale.setScalar(scale)
  const widen = look.widen ?? 1
  root.scale.x *= widen
  root.position.y = -box.min.y * scale
  root.updateMatrixWorld(true)

  const bones: Record<string, THREE.Object3D> = {}
  root.traverse((child) => {
    if ((child as THREE.Bone).isBone) bones[child.name] = child
  })
  const put: Placer = (name, obj) => {
    const bone = bones[name]
    obj.position.x *= widen
    if (!bone) {
      holder.add(obj)
      return
    }
    obj.updateMatrix()
    bone.attach(obj)
  }
  return { holder, root, bones, mixer, clips, materials, face, put, unit: height / RIVET_HEIGHT }
}

function gear(kind: string, look: Look, put: Placer, unit: number) {
  const trim = metal(new THREE.Color(look.trim).getHex(), 0.3, 0.85)
  const dark = metal(new THREE.Color(look.dark).getHex(), 0.45, 0.7)
  const at = (obj: THREE.Object3D, bone: string, x: number, y: number, z: number) => {
    obj.position.set(x * unit, y * unit, z * unit)
    obj.scale.multiplyScalar(unit)
    obj.traverse((child) => {
      child.castShadow = true
    })
    put(bone, obj)
  }
  if (kind === 'rat') {
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 4), trim)
      ear.rotation.z = -side * 0.4
      at(ear, 'Head', side * 0.24, 1.4, -0.04)
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.55, 8), dark)
    tail.rotation.x = -1.1
    at(tail, 'Hips', 0, 0.34, -0.42)
  }
  if (kind === 'bruiser') {
    for (const side of [-1, 1]) {
      const pad = new THREE.Group()
      pad.add(block(0.2, 0.08, 0.22, dark))
      for (let index = 0; index < 3; index += 1) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 6), trim)
        spike.position.set((index - 1) * 0.06, 0.09, 0)
        pad.add(spike)
      }
      at(pad, side > 0 ? 'ShoulderL' : 'ShoulderR', side * 0.2, 0.8, 0)
    }
  }
  if (kind === 'warden') {
    const shield = new THREE.Group()
    shield.add(block(0.05, 0.42, 0.32, dark))
    const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 16), trim)
    boss.rotation.z = Math.PI / 2
    boss.position.x = 0.03
    shield.add(boss)
    at(shield, 'LowerArmL', 0.5, 0.34, 0.22)
  }
  if (kind === 'reaper') {
    const scythe = new THREE.Group()
    scythe.add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.1, 8), dark))
    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 6, 20, Math.PI * 0.7), trim)
    blade.position.set(0, 0.52, 0.12)
    blade.rotation.y = Math.PI / 2
    scythe.add(blade)
    at(scythe, 'LowerArmR', -0.37, 0.4, 0.3)
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.44, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), dark)
    hood.scale.set(1, 1.05, 1)
    at(hood, 'Head', 0, 1.02, -0.04)
  }
  if (kind === 'knight') {
    const lance = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.9, 10), trim)
    lance.rotation.x = Math.PI / 2
    at(lance, 'LowerArmR', -0.37, 0.3, 0.68)
    const plume = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.34), metal(0xd23a2a, 0.5, 0.2))
    at(plume, 'Head', 0, 1.42, -0.02)
  }
  if (kind === 'prime') {
    const crown = new THREE.Group()
    crown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 18, 1, true), trim))
    for (let index = 0; index < 6; index += 1) {
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), trim)
      const angle = (index / 6) * Math.PI * 2
      point.position.set(Math.cos(angle) * 0.22, 0.09, Math.sin(angle) * 0.22)
      crown.add(point)
    }
    at(crown, 'Head', 0, 1.39, 0)
  }
}

export async function makeFighterModel(look: Look): Promise<FighterModel> {
  const gltf = await loadRobot()
  const made = instantiate(gltf, look)
  const { holder, root, mixer, clips, materials, put, unit } = made
  gear(look.kind, look, put, unit)
  let lift = 0
  if (look.build) lift = fitParts(look.build.parts, look.build.assembly, put, unit, false)
  root.position.y += lift

  let current: THREE.AnimationAction | null = null
  const idle = clips.get('Idle')
  if (idle) current = mixer.clipAction(idle)
  function play(name: ClipName) {
    const clip = clips.get(name)
    if (!clip) return 0
    const action = mixer.clipAction(clip)
    const once = name !== 'Idle' && name !== 'Dance'
    action.reset()
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity)
    action.clampWhenFinished = name === 'Death'
    action.timeScale = name === 'Punch' ? 1.4 : 1
    if (current && current !== action) action.crossFadeFrom(current, 0.18, false)
    action.play()
    current = action
    if (once && name !== 'Death') {
      const back = () => {
        mixer.removeEventListener('finished', back)
        if (current === action) play('Idle')
      }
      mixer.addEventListener('finished', back)
    }
    return clip.duration / action.timeScale
  }

  let held: THREE.Object3D | null = null
  function setWeapon(id: string | null) {
    if (look.build) return
    if (held) held.removeFromParent()
    held = null
    if (!id) return
    const mount = weaponMount(0)
    const weapon = makeWeapon(id)
    weapon.position.set(mount.at[0] * unit, mount.at[1] * unit, mount.at[2] * unit)
    weapon.rotation.set(...(mount.turn ?? [0, 0, 0]))
    weapon.scale.setScalar(mount.size * unit)
    root.position.y -= lift
    root.updateMatrixWorld(true)
    put(mount.bone, weapon)
    root.position.y += lift
    held = weapon
  }
  if (look.weaponId) setWeapon(look.weaponId)

  let flashLeft = 0
  let flashColor = new THREE.Color(0xff3b2a)
  function flash(color: number, seconds: number) {
    flashLeft = seconds
    flashColor = new THREE.Color(color)
  }
  const baseEmissive = materials.map((material) => ({ color: material.emissive.clone(), intensity: material.emissiveIntensity }))
  function update(dt: number) {
    mixer.update(dt)
    if (flashLeft > 0) {
      flashLeft = Math.max(0, flashLeft - dt)
      const on = Math.floor(flashLeft * 18) % 2 === 0
      materials.forEach((material, index) => {
        if (on && flashLeft > 0) {
          material.emissive = flashColor
          material.emissiveIntensity = 0.8
        } else {
          material.emissive = baseEmissive[index].color
          material.emissiveIntensity = baseEmissive[index].intensity
        }
      })
    }
  }
  play('Idle')
  return { root: holder, mixer, play, setWeapon, flash, update }
}
