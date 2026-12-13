import * as THREE from 'three'
import { catalog } from '../parts'
import { studioEnvironment } from './env'
import { makeCooler, makePlate, shellColor, trayMesh } from './meshes'
import { itemMesh } from './loot'

const cache = new Map<string, string>()
let renderer: THREE.WebGLRenderer | null = null
let failed = false

function setup() {
  if (renderer || failed) return renderer
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 160
    canvas.height = 160
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setSize(160, 160, false)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.setClearColor(0x000000, 0)
  } catch {
    failed = true
    renderer = null
  }
  return renderer
}

function meshFor(id: string) {
  if (id.startsWith('item:')) return itemMesh(id.slice(5))
  if (id === 'cooler') return makeCooler('up')
  if (id === 'bay-cover') return makePlate(1, 0x66717c)
  const item = catalog(id)
  if (item.kind === 'processor') return trayMesh('processor', id)
  if (item.kind === 'weapon') return trayMesh('weapon', id)
  if (item.kind === 'wheels') return trayMesh('wheels', id)
  if (item.kind === 'gpu') return trayMesh('gpu', id)
  if (item.kind === 'os') return trayMesh('os', id)
  return makePlate(1, shellColor(id))
}

export function partThumb(id: string): string | null {
  const hit = cache.get(id)
  if (hit) return hit
  const gl = setup()
  if (!gl) return null
  const scene = new THREE.Scene()
  scene.environment = studioEnvironment(gl)
  const key = new THREE.DirectionalLight(0xffffff, 2.4)
  key.position.set(2, 3, 4)
  scene.add(key, new THREE.AmbientLight(0xffffff, 0.5))
  const mesh = meshFor(id)
  const kind = id === 'cooler' || id === 'bay-cover' || id.startsWith('item:') ? 'other' : catalog(id).kind
  if (kind === 'processor' || kind === 'os') mesh.rotation.set(-0.5, 0.5, 0)
  else if (kind === 'material' || id === 'bay-cover') mesh.rotation.set(0.25, 0.6, 0)
  else if (id.startsWith('item:')) mesh.rotation.set(0.35, -0.55, 0)
  else mesh.rotation.set(0.45, -0.6, 0)
  scene.add(mesh)
  mesh.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(mesh)
  const center = box.getCenter(new THREE.Vector3())
  const size = box.getSize(new THREE.Vector3()).length()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 50)
  camera.position.copy(center).add(new THREE.Vector3(0, 0, size * 1.9))
  camera.lookAt(center)
  gl.render(scene, camera)
  const url = gl.domElement.toDataURL('image/png')
  mesh.traverse((child) => {
    const part = child as THREE.Mesh
    part.geometry?.dispose()
  })
  cache.set(id, url)
  return url
}
