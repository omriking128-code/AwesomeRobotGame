export type ItemRarity = 'common' | 'rare' | 'epic'

export type ItemDef = {
  id: string
  name: string
  note: string
  rarity: ItemRarity
}

export const ITEMS: ItemDef[] = [
  { id: 'patch-kit', name: 'Patch Kit', note: 'Restores 40% of Rivet’s health.', rarity: 'common' },
  { id: 'armor-patch', name: 'Armor Patch', note: '+2 armor for the rest of the fight.', rarity: 'common' },
  { id: 'overclock', name: 'Overclock Chip', note: '+4 power for the rest of the fight.', rarity: 'rare' },
  { id: 'emp', name: 'EMP Grenade', note: 'Stuns the enemy for a turn and slows it by 3.', rarity: 'rare' },
  { id: 'scrap-bomb', name: 'Scrap Bomb', note: 'Blows 25 damage straight through armor.', rarity: 'epic' },
  { id: 'rebuild-kit', name: 'Rebuild Kit', note: 'Restores all of Rivet’s health.', rarity: 'epic' },
]

export const RARITY_LABEL: Record<ItemRarity, string> = { common: 'Common', rare: 'Rare', epic: 'Epic' }
export const RARITY_COLOR: Record<ItemRarity, number> = { common: 0x9fe8ff, rare: 0x5aa8ff, epic: 0xff9a2e }

export function item(id: string): ItemDef {
  const found = ITEMS.find((entry) => entry.id === id)
  if (!found) throw new Error(`Unknown item ${id}`)
  return found
}

export function isItem(id: string): boolean {
  return ITEMS.some((entry) => entry.id === id)
}

export function rollChest(win: boolean, rng: () => number): string {
  const odds: Record<ItemRarity, number> = win ? { common: 0.55, rare: 0.32, epic: 0.13 } : { common: 0.75, rare: 0.21, epic: 0.04 }
  let pick = rng()
  let rarity: ItemRarity = 'common'
  for (const key of ['epic', 'rare', 'common'] as ItemRarity[]) {
    if (pick < odds[key]) {
      rarity = key
      break
    }
    pick -= odds[key]
  }
  const pool = ITEMS.filter((entry) => entry.rarity === rarity)
  return pool[Math.floor(rng() * pool.length)].id
}
