import type { Assembly, OwnedPart } from '../parts'
import { PAINTS } from '../robots'
import type { Look } from './robotModel'
import { bodyColors, eyeColor } from './rivet'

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

export function playerLook(parts: OwnedPart[], assembly: Assembly, height = 1.6): Look {
  const colors = bodyColors(parts, assembly)
  return {
    body: colors.body,
    dark: colors.dark,
    trim: '#ffb020',
    eye: eyeColor(parts, assembly),
    kind: 'player',
    height,
    build: { parts, assembly },
  }
}
