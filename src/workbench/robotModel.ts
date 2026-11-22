import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'
import { block, makeWeapon, metal } from './meshes'

let pending: Promise<GLTF> | null = null

export function loadRobot() {
  if (!pending) pending = new GLTFLoader().loadAsync(new URL("models/robot.glb", document.baseURI).href)
  return pending
}

export type Look = {
  body: string
  trim: string
  dark: string
  eye: string
  kind: string
  weaponId?: string | null
  height?: number
  widen?: number
}

export type FighterModel = {
  root: THREE.Group
  mixer: AnimationMixerLike
  play: (name: 'Idle' | 'Punch' | 'Jump' | 'Death' | 'Dance' | 'ThumbsUp' | 'Wave' | 'Yes' | 'No') => number
  setWeapon: (id: string | null) => void
  flash: (color: number, seconds: number) => void
  update: (dt: number) => void
}

type AnimationMixerLike = THREE.AnimationMixer

function attach(bone: THREE.Object3D | undefined, child: THREE.Object3D, size: number) {
  if (!bone) return
  bone.updateWorldMatrix(true, false)
  const scale = new THREE.Vector3()
  bone.getWorldScale(scale)
  child.scale.setScalar(size / Math.max(scale.x, 1e-6))
  bone.add(child)
}

function gear(kind: string, look: Look, bones: Record<string, THREE.Object3D | undefined>) {
  const trim = metal(new THREE.Color(look.trim).getHex(), 0.3, 0.85)
  const dark = metal(new THREE.Color(look.dark).getHex(), 0.45, 0.7)
  if (kind === 'rat') {
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), trim)
      ear.position.set(side * 0.12, 0.2, 0)
      ear.rotation.z = -side * 0.35
      ear.castShadow = true
      const holder = new THREE.Group()
      holder.add(ear)
      attach(bones.Head, holder, 1)
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 0.6, 8), dark)
    tail.rotation.x = 1.2
    tail.position.set(0, -0.05, -0.32)
    const holder = new THREE.Group()
    holder.add(tail)
    attach(bones.Hips, holder, 1)
  }
  if (kind === 'bruiser') {
    for (const [name, side] of [['Shoulder.L', 1], ['Shoulder.R', -1]] as const) {
      const pad = new THREE.Group()
      const plate = block(0.24, 0.1, 0.26, dark)
      pad.add(plate)
      for (let index = 0; index < 3; index += 1) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 6), trim)
        spike.position.set((index - 1) * 0.07, 0.11, 0)
        spike.castShadow = true
        pad.add(spike)
      }
      pad.position.x = side * 0.02
      attach(bones[name], pad, 1)
    }
  }
  if (kind === 'warden') {
    const shield = new THREE.Group()
    const face = block(0.06, 0.5, 0.36, dark)
    const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 16), trim)
    boss.rotation.z = Math.PI / 2
    boss.position.x = 0.04
    shield.add(face, boss)
    shield.position.set(0.12, 0, 0)
    attach(bones['Hand.L'], shield, 1)
  }
  if (kind === 'reaper') {
    const scythe = new THREE.Group()
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 8), dark)
    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 20, Math.PI * 0.7), trim)
    blade.position.set(0.0, 0.62, 0.15)
    blade.rotation.set(0, Math.PI / 2, 0)
    scythe.add(pole, blade)
    scythe.castShadow = true
    attach(bones['Hand.R'], scythe, 1)
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), dark)
    hood.position.y = 0.08
    hood.scale.set(1, 1.1, 1.05)
    const holder = new THREE.Group()
    holder.add(hood)
    attach(bones.Head, holder, 1)
  }
  if (kind === 'knight') {
    const lance = new THREE.Mesh(new THREE.ConeGeometry(0.07, 1.1, 10), trim)
    lance.rotation.x = Math.PI / 2
    lance.position.z = 0.45
    const holder = new THREE.Group()
    holder.add(lance)
    attach(bones['Hand.R'], holder, 1)
    const plume = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.34), metal(0xd23a2a, 0.5, 0.2))
    plume.position.y = 0.28
    const helm = new THREE.Group()
    helm.add(plume)
    attach(bones.Head, helm, 1)
  }
  if (kind === 'prime') {
    const crown = new THREE.Group()
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 18, 1, true), trim)
    crown.add(band)
    for (let index = 0; index < 6; index += 1) {
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), trim)
      const angle = (index / 6) * Math.PI * 2
      point.position.set(Math.cos(angle) * 0.2, 0.09, Math.sin(angle) * 0.2)
      crown.add(point)
    }
    crown.position.y = 0.32
    attach(bones.Head, crown, 1)
  }
}

export async function makeFighterModel(look: Look): Promise<FighterModel> {
  const gltf = await loadRobot()
  const root = SkeletonUtils.clone(gltf.scene) as THREE.Group
  const holder = new THREE.Group()
  holder.add(root)
  const body = new THREE.Color(look.body)
  const dark = new THREE.Color(look.dark)
  const flashers: THREE.MeshStandardMaterial[] = []
  root.traverse((child) => {
    const mesh = child as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.castShadow = true
    mesh.receiveShadow = true
    const source = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    const next = source.map((material) => {
      const copy = (material as THREE.MeshStandardMaterial).clone()
      if (copy.name === 'Main') {
        copy.color = body.clone()
        copy.metalness = 0.55
        copy.roughness = 0.35
      } else if (copy.name === 'Grey') {
        copy.color = dark.clone()
        copy.metalness = 0.75
        copy.roughness = 0.3
      } else if (copy.name === 'Black') {
        copy.color = new THREE.Color(0x111418)
        copy.emissive = new THREE.Color(look.eye)
        copy.emissiveIntensity = 0.12
        copy.roughness = 0.4
      }
      flashers.push(copy)
      return copy
    })
    mesh.material = Array.isArray(mesh.material) ? next : next[0]
  })

  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root)
  const size = box.getSize(new THREE.Vector3())
  const height = look.height ?? 1.7
  const scale = height / Math.max(size.y, 1e-6)
  root.scale.setScalar(scale)
  if (look.widen) root.scale.x *= look.widen
  root.position.y = -box.min.y * scale
  root.updateMatrixWorld(true)

  const bones: Record<string, THREE.Object3D | undefined> = {}
  for (const name of ['Head', 'Hips', 'Hand.R', 'Hand.L', 'Shoulder.L', 'Shoulder.R']) bones[name] = root.getObjectByName(name)
  gear(look.kind, look, bones)

  const mixer = new THREE.AnimationMixer(root)
  const clips = new Map(gltf.animations.map((clip) => [clip.name, clip]))
  let current: THREE.AnimationAction | null = null
  function play(name: Parameters<FighterModel['play']>[0]) {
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

  let weapon: THREE.Object3D | null = null
  function setWeapon(id: string | null) {
    if (weapon) weapon.parent?.remove(weapon)
    weapon = null
    if (!id) return
    const mesh = makeWeapon(id)
    const grip = new THREE.Group()
    mesh.rotation.y = -Math.PI / 2
    grip.add(mesh)
    attach(bones['Hand.R'], grip, 1.5)
    weapon = grip
  }
  if (look.weaponId) setWeapon(look.weaponId)

  let flashLeft = 0
  let flashColor = new THREE.Color(0xff3b2a)
  function flash(color: number, seconds: number) {
    flashLeft = seconds
    flashColor = new THREE.Color(color)
  }
  const baseEmissive = flashers.map((material) => ({ color: material.emissive.clone(), intensity: material.emissiveIntensity }))
  function update(dt: number) {
    mixer.update(dt)
    if (flashLeft > 0) {
      flashLeft = Math.max(0, flashLeft - dt)
      const on = Math.floor(flashLeft * 18) % 2 === 0
      flashers.forEach((material, index) => {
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
