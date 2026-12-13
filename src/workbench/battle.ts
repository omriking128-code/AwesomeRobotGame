import * as THREE from 'three'
import type { DamageStyle } from '../parts'
import { studioEnvironment } from './env'
import { makeFighterModel, type FighterModel, type Look } from './robotModel'
import { itemMesh, makeChest, type Chest } from './loot'

type Side = 'player' | 'enemy'

type Tween = { duration: number; elapsed: number; step: (t: number) => void; done?: () => void }

const STYLE_COLOR: Partial<Record<DamageStyle, number>> = {
  beam: 0x7df9ff,
  shock: 0xfff36a,
  blast: 0xffa230,
  shred: 0xc98a55,
  burn: 0xff5a1f,
  rapid: 0xe8edf2,
  pierce: 0xd7e2ee,
}

function skyTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 256
  const context = canvas.getContext('2d')
  if (!context) return null
  const gradient = context.createLinearGradient(0, 0, 0, 256)
  gradient.addColorStop(0, '#1b2440')
  gradient.addColorStop(0.45, '#3a3a5e')
  gradient.addColorStop(0.7, '#a85a3a')
  gradient.addColorStop(1, '#2a1a14')
  context.fillStyle = gradient
  context.fillRect(0, 0, 16, 256)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function floorTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const context = canvas.getContext('2d')
  if (!context) return null
  context.fillStyle = '#3a3029'
  context.fillRect(0, 0, 512, 512)
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      context.fillStyle = (x + y) % 2 ? '#463a31' : '#352b25'
      context.fillRect(x * 64 + 2, y * 64 + 2, 60, 60)
    }
  }
  for (let index = 0; index < 900; index += 1) {
    context.fillStyle = `rgba(0,0,0,${Math.random() * 0.18})`
    context.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 6, 1 + Math.random() * 2)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(6, 6)
  texture.anisotropy = 4
  return texture
}

function platform(color: number, rim: number) {
  const group = new THREE.Group()
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.16, 48), new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.5 }))
  base.position.y = 0.08
  base.receiveShadow = true
  base.castShadow = true
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.02, 48), new THREE.MeshStandardMaterial({ color: 0x55606c, roughness: 0.4, metalness: 0.8 }))
  top.position.y = 0.17
  top.receiveShadow = true
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.97, 0.025, 8, 64), new THREE.MeshStandardMaterial({ color: rim, emissive: rim, emissiveIntensity: 1.2 }))
  ring.rotation.x = Math.PI / 2
  ring.position.y = 0.16
  group.add(base, top, ring)
  return group
}

export class BattleStage {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80)
  private readonly clock = new THREE.Clock()
  private readonly observer: ResizeObserver
  private frame = 0
  private tweens: Tween[] = []
  private fighters: Partial<Record<Side, FighterModel>> = {}
  private spots: Record<Side, THREE.Vector3> = {
    player: new THREE.Vector3(-1.75, 0.17, 1.2),
    enemy: new THREE.Vector3(1.55, 0.17, -1.9),
  }
  private shake = 0
  private orbit = 0
  private readonly cameraHome = new THREE.Vector3(-2.6, 1.8, 5.1)
  private readonly lookAt = new THREE.Vector3(0.35, 0.95, -0.6)
  private readonly camGoal = this.cameraHome.clone()
  private readonly lookGoal = this.lookAt.clone()
  private readonly camNow = this.cameraHome.clone()
  private readonly lookNow = this.lookAt.clone()
  private readonly chestSpot = new THREE.Vector3(0.15, 0, 0.05)
  private chest: (Chest & { taps: number; prize: THREE.Group | null; landed: boolean }) | null = null
  private shield: THREE.Mesh | null = null
  private heat: THREE.PointLight | null = null
  private readonly raycaster = new THREE.Raycaster()
  private disposed = false

  constructor(private readonly canvas: HTMLCanvasElement, private readonly mode: 'battle' | 'showcase') {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.scene.environment = studioEnvironment(this.renderer)
    this.scene.environmentIntensity = 0.55
    this.buildArena()
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvas)
    this.resize()
    this.frame = requestAnimationFrame(this.tick)
  }

  private buildArena() {
    const sky = skyTexture()
    this.scene.background = sky ?? new THREE.Color(0x1b2440)
    this.scene.fog = new THREE.Fog(0x2a2030, 9, 26)
    const hemi = new THREE.HemisphereLight(0xbcd2ff, 0x3a2418, 1.1)
    const key = new THREE.DirectionalLight(0xffe2c0, 3.2)
    key.position.set(-3, 6, 4)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.camera.left = -5
    key.shadow.camera.right = 5
    key.shadow.camera.top = 5
    key.shadow.camera.bottom = -5
    key.shadow.bias = -0.0004
    const rim = new THREE.DirectionalLight(0x7fb0ff, 2)
    rim.position.set(4, 3, -5)
    this.scene.add(hemi, key, rim)

    const floorMap = floorTexture()
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: floorMap ?? undefined, color: 0xffffff, roughness: 0.85, metalness: 0.15 }))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    this.scene.add(floor)

    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd8452a, roughness: 0.5, emissive: 0x5a1408, emissiveIntensity: 0.4 })
    const postMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ae, roughness: 0.3, metalness: 0.9 })
    const corners = [[-4.5, -5], [4.5, -5], [4.5, 3.5], [-4.5, 3.5]]
    corners.forEach(([x, z]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.6, 12), postMat)
      post.position.set(x, 0.8, z)
      post.castShadow = true
      this.scene.add(post)
    })
    for (let index = 0; index < 4; index += 1) {
      const [x1, z1] = corners[index]
      const [x2, z2] = corners[(index + 1) % 4]
      if (index === 2) continue
      for (const height of [0.7, 1.15, 1.5]) {
        const length = Math.hypot(x2 - x1, z2 - z1)
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, length, 8), ropeMat)
        rope.position.set((x1 + x2) / 2, height, (z1 + z2) / 2)
        rope.rotation.z = Math.PI / 2
        rope.rotation.y = -Math.atan2(z2 - z1, x2 - x1)
        this.scene.add(rope)
      }
    }
    for (let index = 0; index < 5; index += 1) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe6b0 }))
      lamp.position.set(-6 + index * 3, 6.5, -9)
      this.scene.add(lamp)
    }

    if (this.mode === 'battle') {
      const playerPad = platform(0x2b3440, 0x3ddc97)
      playerPad.position.set(this.spots.player.x, 0, this.spots.player.z)
      const enemyPad = platform(0x3a2a2a, 0xff5a3c)
      enemyPad.position.set(this.spots.enemy.x, 0, this.spots.enemy.z)
      this.scene.add(playerPad, enemyPad)
    } else {
      this.spots.player.set(0, 0.17, 0)
      this.spots.enemy.set(0, 0.17, 0)
      const pad = platform(0x2b3440, 0xffb020)
      this.scene.add(pad)
      this.scene.fog = new THREE.Fog(0x2a2030, 6, 18)
    }
  }

  async setFighter(side: Side, look: Look) {
    const model = await makeFighterModel(look)
    if (this.disposed) return
    const old = this.fighters[side]
    if (old) this.scene.remove(old.root)
    model.root.position.copy(this.spots[side])
    if (this.mode === 'battle') {
      const other = this.spots[side === 'player' ? 'enemy' : 'player']
      model.root.rotation.y = Math.atan2(other.x - this.spots[side].x, other.z - this.spots[side].z)
    } else {
      model.root.rotation.y = 0.5
    }
    this.fighters[side] = model
    this.scene.add(model.root)
    if (this.mode === 'battle') this.enter(side)
  }

  private enter(side: Side) {
    const model = this.fighters[side]
    if (!model) return
    const home = this.spots[side].clone()
    const from = home.clone().add(new THREE.Vector3(side === 'player' ? -3 : 3, 0, 0))
    model.root.position.copy(from)
    this.tween(0.6, (t) => model.root.position.lerpVectors(from, home, 1 - (1 - t) ** 3))
  }

  setWeapon(id: string | null) {
    this.fighters.player?.setWeapon(id)
  }

  attack(side: Side, style: DamageStyle | 'enemy', landed: boolean): Promise<void> {
    const attacker = this.fighters[side]
    const target = this.fighters[side === 'player' ? 'enemy' : 'player']
    if (!attacker || !target) return Promise.resolve()
    const melee = style === 'enemy' || style === 'impact' || style === 'hammer' || style === 'yank'
    const from = this.spots[side].clone()
    const to = this.spots[side === 'player' ? 'enemy' : 'player'].clone()
    return new Promise((resolve) => {
      const impact = () => {
        if (landed) this.hit(side === 'player' ? 'enemy' : 'player', style === 'enemy' ? undefined : style)
        else this.dodge(side === 'player' ? 'enemy' : 'player')
        window.setTimeout(resolve, 420)
      }
      attacker.play('Punch')
      if (melee) {
        const reach = from.clone().lerp(to, 0.62)
        this.tween(0.22, (t) => attacker.root.position.lerpVectors(from, reach, t * t), () => {
          impact()
          this.tween(0.3, (t) => attacker.root.position.lerpVectors(reach, from, t))
        })
        return
      }
      window.setTimeout(() => this.projectile(style, from, to, impact), 180)
    })
  }

  private projectile(style: DamageStyle, from: THREE.Vector3, to: THREE.Vector3, done: () => void) {
    const color = STYLE_COLOR[style] ?? 0xffffff
    const start = from.clone().add(new THREE.Vector3(0, 1.05, 0))
    const end = to.clone().add(new THREE.Vector3(0, 0.95, 0))
    if (style === 'beam' || style === 'shock') {
      const length = start.distanceTo(end)
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(style === 'beam' ? 0.05 : 0.03, style === 'beam' ? 0.05 : 0.03, length, 8),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending }),
      )
      beam.position.copy(start).lerp(end, 0.5)
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize())
      this.scene.add(beam)
      const light = new THREE.PointLight(color, 6, 4)
      light.position.copy(end)
      this.scene.add(light)
      this.tween(0.35, (t) => {
        beam.scale.x = beam.scale.z = 1 + Math.sin(t * 40) * (style === 'shock' ? 0.8 : 0.3)
        ;(beam.material as THREE.MeshBasicMaterial).opacity = 1 - t
      }, () => {
        this.scene.remove(beam, light)
        beam.geometry.dispose()
      })
      window.setTimeout(done, 120)
      return
    }
    const count = style === 'rapid' ? 3 : style === 'burn' ? 6 : 1
    let landed = 0
    for (let index = 0; index < count; index += 1) {
      let mesh: THREE.Mesh
      if (style === 'rapid') mesh = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 6, 16), new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness: 0.2 }))
      else if (style === 'pierce') mesh = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.4, 8), new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness: 0.2 }))
      else mesh = new THREE.Mesh(new THREE.SphereGeometry(style === 'burn' ? 0.1 : 0.16, 14, 10), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending }))
      if (style === 'pierce') mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize())
      this.scene.add(mesh)
      const glow = style === 'blast' || style === 'burn' || style === 'shred' ? new THREE.PointLight(color, 4, 3) : null
      if (glow) mesh.add(glow)
      const delay = index * 0.08
      const arc = style === 'blast' || style === 'shred' ? 1.1 : 0.25
      const jitter = new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, 0)
      this.tween(0.45 + delay, (t) => {
        const local = Math.max(0, (t * (0.45 + delay) - delay) / 0.45)
        mesh.position.lerpVectors(start, end.clone().add(jitter), local)
        mesh.position.y += Math.sin(local * Math.PI) * arc
        if (style === 'rapid') mesh.rotation.z += 0.6
        mesh.visible = local > 0
      }, () => {
        this.scene.remove(mesh)
        mesh.geometry.dispose()
        landed += 1
        if (landed === count) done()
      })
    }
  }

  private hit(side: Side, style?: DamageStyle) {
    const model = this.fighters[side]
    if (!model) return
    model.flash(0xff3b2a, 0.45)
    this.shake = 0.35
    this.burst(this.spots[side].clone().add(new THREE.Vector3(0, 1, 0)), style ? STYLE_COLOR[style] ?? 0xfff1c0 : 0xfff1c0)
    const home = this.spots[side].clone()
    const away = home.clone().add(home.clone().sub(this.spots[side === 'player' ? 'enemy' : 'player']).setY(0).normalize().multiplyScalar(0.28))
    this.tween(0.32, (t) => model.root.position.lerpVectors(away, home, t))
  }

  private dodge(side: Side) {
    const model = this.fighters[side]
    if (!model) return
    model.play('Jump')
    const home = this.spots[side].clone()
    const step = home.clone().add(new THREE.Vector3(0.5, 0, 0.25))
    this.tween(0.5, (t) => model.root.position.lerpVectors(home, step, Math.sin(t * Math.PI)))
  }

  private burst(at: THREE.Vector3, color: number) {
    const count = 26
    const geometry = new THREE.BufferGeometry()
    const positions = new Float32Array(count * 3)
    const velocity: THREE.Vector3[] = []
    for (let index = 0; index < count; index += 1) {
      positions.set([at.x, at.y, at.z], index * 3)
      velocity.push(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize().multiplyScalar(1.5 + Math.random() * 2))
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const material = new THREE.PointsMaterial({ color, size: 0.09, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
    const points = new THREE.Points(geometry, material)
    this.scene.add(points)
    const light = new THREE.PointLight(color, 8, 3)
    light.position.copy(at)
    this.scene.add(light)
    let last = 0
    this.tween(0.5, (t) => {
      const dt = t - last
      last = t
      const array = geometry.attributes.position.array as Float32Array
      velocity.forEach((v, index) => {
        array[index * 3] += v.x * dt * 0.5
        array[index * 3 + 1] += v.y * dt * 0.5
        array[index * 3 + 2] += v.z * dt * 0.5
        v.y -= dt * 4
      })
      geometry.attributes.position.needsUpdate = true
      material.opacity = 1 - t
      light.intensity = 8 * (1 - t)
    }, () => {
      this.scene.remove(points, light)
      geometry.dispose()
      material.dispose()
    })
  }

  guard(on: boolean) {
    const model = this.fighters.player
    if (on && model && !this.shield) {
      const shield = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 32, 20),
        new THREE.MeshBasicMaterial({ color: 0x5ac8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      )
      shield.position.copy(this.spots.player).add(new THREE.Vector3(0, 0.9, 0))
      shield.scale.set(0.8, 1.05, 0.8)
      this.scene.add(shield)
      this.shield = shield
      model.play('Wave')
      this.tween(0.35, (t) => {
        ;(shield.material as THREE.MeshBasicMaterial).opacity = 0.28 * t
        shield.scale.set(0.8 * (0.6 + 0.4 * t), 1.05 * (0.6 + 0.4 * t), 0.8 * (0.6 + 0.4 * t))
      })
      this.burst(shield.position.clone(), 0x5ac8ff)
    } else if (!on && this.shield) {
      const shield = this.shield
      this.shield = null
      this.tween(0.3, (t) => {
        ;(shield.material as THREE.MeshBasicMaterial).opacity = 0.28 * (1 - t)
      }, () => {
        this.scene.remove(shield)
        shield.geometry.dispose()
      })
    }
  }

  useItem(id: string): Promise<void> {
    const model = this.fighters.player
    const enemy = this.fighters.enemy
    if (!model) return Promise.resolve()
    const prop = itemMesh(id)
    prop.scale.setScalar(1.6)
    const above = this.spots.player.clone().add(new THREE.Vector3(0, 1.9, 0))
    prop.position.copy(this.spots.player).add(new THREE.Vector3(0, 1, 0))
    this.scene.add(prop)
    model.play('Yes')
    const throws = id === 'scrap-bomb' || id === 'emp'
    return new Promise((resolve) => {
      const start = prop.position.clone()
      this.tween(0.55, (t) => {
        prop.position.lerpVectors(start, above, 1 - (1 - t) ** 3)
        prop.rotation.y = t * Math.PI * 2
      }, () => {
        if (throws && enemy) {
          const target = this.spots.enemy.clone().add(new THREE.Vector3(0, 0.9, 0))
          const from = prop.position.clone()
          this.tween(0.5, (t) => {
            prop.position.lerpVectors(from, target, t)
            prop.position.y += Math.sin(t * Math.PI) * 1.2
            prop.rotation.x += 0.3
          }, () => {
            this.scene.remove(prop)
            this.burst(target, id === 'emp' ? 0x39e1ff : 0xffa230)
            this.burst(target, id === 'emp' ? 0xaef3ff : 0xffe08a)
            this.shake = id === 'emp' ? 0.3 : 0.6
            if (id === 'emp') enemy.flash(0x39e1ff, 0.6)
            else enemy.flash(0xff3b2a, 0.5)
            window.setTimeout(resolve, 450)
          })
          return
        }
        const color = id === 'overclock' ? 0xff8a1f : id === 'armor-patch' ? 0x5aa8ff : 0x3ddc97
        this.tween(0.45, (t) => {
          prop.position.y = above.y - t * 0.9
          prop.scale.setScalar(1.6 * (1 - t))
        }, () => {
          this.scene.remove(prop)
          this.burst(this.spots.player.clone().add(new THREE.Vector3(0, 1, 0)), color)
          model.flash(color, 0.6)
          window.setTimeout(resolve, 400)
        })
      })
    })
  }

  dropChest(): Promise<void> {
    if (this.chest) return Promise.resolve()
    const chest = { ...makeChest(), taps: 0, prize: null, landed: false }
    this.chest = chest
    chest.root.rotation.y = 0.15
    const ground = this.chestSpot.clone()
    const sky = ground.clone().setY(4)
    chest.root.position.copy(sky)
    this.scene.add(chest.root)
    this.camGoal.set(0.55, 1.5, 2.6)
    this.lookGoal.copy(ground).setY(0.6)
    return new Promise((resolve) => {
      this.tween(0.7, (t) => {
        const fall = t * t
        chest.root.position.lerpVectors(sky, ground, fall)
      }, () => {
        this.shake = 0.4
        this.burst(ground.clone().setY(0.1), 0xd8c09a)
        this.tween(0.35, (t) => {
          chest.root.position.y = Math.sin(t * Math.PI) * 0.18
        }, () => {
          chest.landed = true
          resolve()
        })
      })
    })
  }

  tapChest(x: number, y: number): number {
    const chest = this.chest
    if (!chest || !chest.landed || chest.prize) return -1
    const rect = this.canvas.getBoundingClientRect()
    const pointer = new THREE.Vector2(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(pointer, this.camera)
    if (!this.raycaster.intersectObject(chest.root, true).length) return -1
    return this.knockChest()
  }

  knockChest(): number {
    const chest = this.chest
    if (!chest || !chest.landed || chest.prize) return -1
    chest.taps += 1
    const base = chest.root.rotation.y
    const strength = 0.06 + chest.taps * 0.04
    this.tween(0.3, (t) => {
      chest.root.rotation.z = Math.sin(t * Math.PI * 4) * strength * (1 - t)
      chest.root.position.y = Math.sin(t * Math.PI) * 0.06 * chest.taps
    }, () => {
      chest.root.rotation.z = 0
      chest.root.rotation.y = base
    })
    chest.glow.intensity = chest.taps * 1.5
    this.burst(this.chestSpot.clone().setY(0.45), 0xffd37a)
    return chest.taps
  }

  openChest(id: string, color: number): Promise<void> {
    const chest = this.chest
    if (!chest) return Promise.resolve()
    const prize = itemMesh(id)
    chest.prize = prize
    prize.scale.setScalar(0.2)
    prize.position.set(0, 0.3, 0)
    chest.root.add(prize)
    chest.glow.color.setHex(color)
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.4, 3, 24, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    )
    beam.position.set(0, 1.9, 0)
    chest.root.add(beam)
    this.shake = 0.5
    return new Promise((resolve) => {
      this.tween(0.45, (t) => {
        chest.lid.rotation.x = -1.9 * (1 - (1 - t) ** 3)
        chest.glow.intensity = 5 + t * 10
      }, () => {
        this.burst(this.chestSpot.clone().setY(0.6), color)
        this.burst(this.chestSpot.clone().setY(0.9), 0xffffff)
        this.tween(0.9, (t) => {
          const ease = 1 - (1 - t) ** 3
          prize.position.y = 0.3 + ease * 0.55
          prize.scale.setScalar(0.2 + ease * 1.05)
          ;(beam.material as THREE.MeshBasicMaterial).opacity = 0.35 * Math.sin(t * Math.PI * 0.5)
        }, () => {
          this.fighters.player?.play('Dance')
          resolve()
        })
      })
    })
  }

  overclock() {
    const model = this.fighters.player
    if (!model) return
    const heat = new THREE.PointLight(0xff7a1a, 0, 3.5)
    heat.position.copy(this.spots.player).add(new THREE.Vector3(0, 1.1, 0.4))
    this.scene.add(heat)
    model.play('ThumbsUp')
    model.flash(0xff7a1a, 0.9)
    this.shake = 0.35
    const at = this.spots.player.clone().add(new THREE.Vector3(0, 1, 0))
    this.burst(at, 0xff7a1a)
    this.burst(at, 0xffd34a)
    this.tween(0.5, (t) => {
      heat.intensity = 6 * t
    })
    this.heat = heat
  }

  faint(side: Side) {
    const model = this.fighters[side]
    if (!model) return
    model.play('Death')
  }

  cheer(side: Side) {
    this.fighters[side]?.play('Dance')
  }

  private tween(duration: number, step: (t: number) => void, done?: () => void) {
    this.tweens.push({ duration, elapsed: 0, step, done })
  }

  private resize = () => {
    const width = this.canvas.clientWidth || 1
    const height = this.canvas.clientHeight || 1
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    if (this.mode === 'showcase') {
      this.camera.fov = 30
    } else {
      this.camera.fov = width / height < 1.2 ? 48 : 36
    }
    this.camera.updateProjectionMatrix()
  }

  private tick = () => {
    this.frame = requestAnimationFrame(this.tick)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    for (const model of Object.values(this.fighters)) model?.update(dt)
    if (this.chest?.prize) {
      this.chest.prize.rotation.y += dt * 1.4
      this.chest.prize.position.y += Math.sin(this.clock.elapsedTime * 2.5) * 0.002
    }
    if (this.shield) this.shield.rotation.y += dt * 0.8
    if (this.heat) this.heat.intensity = 5 + Math.sin(this.clock.elapsedTime * 9) * 1.5
    const running = this.tweens
    this.tweens = []
    for (const tween of running) {
      tween.elapsed += dt
      const t = Math.min(1, tween.elapsed / tween.duration)
      tween.step(t)
      if (t < 1) this.tweens.push(tween)
      else tween.done?.()
    }
    if (this.mode === 'showcase') {
      this.orbit += dt * 0.35
      this.camera.position.set(Math.sin(this.orbit) * 4.2, 1.7, Math.cos(this.orbit) * 4.2)
      this.camera.lookAt(0, 1.05, 0)
    } else {
      this.shake = Math.max(0, this.shake - dt)
      const amount = this.shake * 0.12
      const ease = 1 - Math.exp(-dt * 3)
      this.camNow.lerp(this.camGoal, ease)
      this.lookNow.lerp(this.lookGoal, ease)
      this.camera.position.copy(this.camNow).add(new THREE.Vector3((Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount, 0))
      this.camera.lookAt(this.lookNow)
    }
    if (this.canvas.clientWidth > 0) this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.observer.disconnect()
    this.renderer.dispose()
  }
}
