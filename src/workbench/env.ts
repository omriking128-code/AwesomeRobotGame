import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const cache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>()

export function studioEnvironment(renderer: THREE.WebGLRenderer) {
  const existing = cache.get(renderer)
  if (existing) return existing
  const pmrem = new THREE.PMREMGenerator(renderer)
  const texture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  pmrem.dispose()
  cache.set(renderer, texture)
  return texture
}
