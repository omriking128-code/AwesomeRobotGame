import { catalog, type Assembly, type OwnedPart } from '../parts'
import { PAINTS, SHELLS } from '../robots'
import type { Look } from './robotModel'

const KIND_SHAPE: Record<string, { height: number; widen: number }> = {
  rat: { height: 1.35, widen: 1 },
  bruiser: { height: 1.8, widen: 1.25 },
  warden: { height: 1.75, widen: 1.05 },
  reaper: { height: 1.9, widen: 0.85 },
  knight: { height: 1.85, widen: 1.1 },
  prime: { height: 2, widen: 1.05 },
}

export function enemyLook(kind: string, paint: string): Look {
  const colors = PAINTS[paint] ?? PAINTS[kind] ?? PAINTS.player
  const shape = KIND_SHAPE[kind] ?? KIND_SHAPE.warden
  return { body: colors.metal, trim: colors.trim, dark: colors.dark, eye: colors.eye, kind, ...shape }
}

export function playerLook(parts: OwnedPart[], assembly: Assembly, weaponId?: string | null): Look {
  const shell = parts.find((item) => item.uid === assembly.materialUid)
  const key = shell && assembly.plates >= 4 ? catalog(shell.id).shell : 'frame'
  const colors = SHELLS[key] ?? SHELLS.frame
  const firstWeapon = assembly.weaponUids.map((uid) => parts.find((item) => item.uid === uid)).find(Boolean)
  return {
    body: key === 'frame' ? '#d48a2a' : colors.metal,
    trim: colors.trim,
    dark: colors.dark,
    eye: colors.eye,
    kind: 'player',
    weaponId: weaponId === undefined ? firstWeapon?.id ?? null : weaponId,
    height: 1.7,
    widen: 1,
  }
}
