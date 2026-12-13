import {
  applyWear,
  armedWeapons,
  dropBrokenWeapons,
  catalog,
  emptyAssembly,
  gpuPower,
  rigStats,
  starterParts,
  type Assembly,
  type Bench,
  type CatalogPart,
  type DamageStyle,
  type OwnedPart,
  type RigStats,
} from './parts'
import { isItem, item } from './items'

export type RobotKind = 'player' | 'rat' | 'bruiser' | 'warden' | 'reaper' | 'knight' | 'prime'

export type LevelDef = {
  name: string
  title: string
  kind: Exclude<RobotKind, 'player'>
  paint: string
  hp: number
  power: number
  armor: number
  speed: number
  intellect: number
  reward: number
}

export type Fighter = RigStats & { name: string }

export type Action = {
  id: number
  attacker: 'player' | 'enemy'
  kind: 'hit' | 'dodge' | 'guard' | 'item' | 'stunned'
  damage: number
  itemId?: string
  heal?: number
  playerHp: number
  enemyHp: number
  line: string
  weaponId?: string
  weaponUid?: string
  style?: DamageStyle
}

export type FightResult = {
  actions: Action[]
  winner: 'player' | 'enemy'
  playerHp: number
  enemyHp: number
  hitsTaken: number
  firedUids: string[]
}

export type Outlook = 'favored' | 'even' | 'underdog'

export type Save = Bench & {
  v: 3
  nextLevel: number
  items: Record<string, number>
}

export type Move = { kind: 'attack'; weapon: { uid: string; part: CatalogPart } | null } | { kind: 'defend' } | { kind: 'item'; id: string }

export type { Assembly, OwnedPart }

export const SAVE_KEY = 'scrap-ring-save-v1'
export const REMATCH_REWARD = 240

export const LEVELS: LevelDef[] = [
  { name: 'Tin Rat', title: 'Steals bolts', kind: 'rat', paint: 'rat', hp: 22, power: 5, armor: 0, speed: 3, intellect: 2, reward: 80 },
  { name: 'Bolt Bruiser', title: 'Hits hard', kind: 'bruiser', paint: 'bruiser', hp: 34, power: 7, armor: 1, speed: 4, intellect: 3, reward: 70 },
  { name: 'Weld Warden', title: 'Shop enforcer', kind: 'warden', paint: 'warden', hp: 42, power: 9, armor: 1, speed: 4, intellect: 4, reward: 80 },
  { name: 'Coil Reaper', title: 'Very fast', kind: 'reaper', paint: 'reaper', hp: 36, power: 9, armor: 0, speed: 7, intellect: 5, reward: 90 },
  { name: 'Furnace Knight', title: 'Heavy armor', kind: 'knight', paint: 'knight', hp: 46, power: 9, armor: 1, speed: 4, intellect: 5, reward: 100 },
  { name: 'Apex Prime', title: 'Owns the ring', kind: 'prime', paint: 'prime', hp: 48, power: 9, armor: 1, speed: 5, intellect: 5, reward: 110 },
  { name: 'Rust Bishop', title: 'Blesses the bolts', kind: 'warden', paint: 'bishop', hp: 52, power: 10, armor: 1, speed: 6, intellect: 6, reward: 120 },
  { name: 'Gear Ghoul', title: 'Haunts the pit', kind: 'reaper', paint: 'ghoul', hp: 50, power: 10, armor: 0, speed: 8, intellect: 7, reward: 140 },
  { name: 'Piston Hag', title: 'Short fuse', kind: 'bruiser', paint: 'hag', hp: 64, power: 12, armor: 1, speed: 6, intellect: 7, reward: 160 },
  { name: 'Anvil Monk', title: 'Never dodges', kind: 'knight', paint: 'monk', hp: 70, power: 11, armor: 3, speed: 4, intellect: 6, reward: 180 },
  { name: 'Spark Viper', title: 'Mean and quick', kind: 'rat', paint: 'viper', hp: 58, power: 12, armor: 1, speed: 11, intellect: 9, reward: 200 },
  { name: 'Chrome Widow', title: 'Spins the coil', kind: 'reaper', paint: 'widow', hp: 66, power: 13, armor: 1, speed: 10, intellect: 9, reward: 220 },
  { name: 'Slag Golem', title: 'Walks through punches', kind: 'knight', paint: 'golem', hp: 84, power: 13, armor: 3, speed: 5, intellect: 8, reward: 240 },
  { name: 'Neon Jackal', title: 'Too quick', kind: 'rat', paint: 'jackal', hp: 70, power: 14, armor: 1, speed: 12, intellect: 10, reward: 270 },
  { name: 'Iron Hymn', title: 'Pit preacher', kind: 'warden', paint: 'hymn', hp: 90, power: 15, armor: 2, speed: 8, intellect: 11, reward: 300 },
  { name: 'Cinder Maw', title: 'Bites armor', kind: 'bruiser', paint: 'maw', hp: 96, power: 16, armor: 2, speed: 8, intellect: 11, reward: 340 },
  { name: 'Volt Saint', title: 'Glows before it hits', kind: 'prime', paint: 'saint', hp: 100, power: 16, armor: 2, speed: 10, intellect: 13, reward: 380 },
  { name: 'Obsidian Bell', title: 'Rings you out', kind: 'knight', paint: 'bell', hp: 126, power: 19, armor: 4, speed: 9, intellect: 14, reward: 420 },
  { name: 'Scrap Relic', title: 'Last sermon', kind: 'warden', paint: 'relic', hp: 130, power: 19, armor: 4, speed: 12, intellect: 15, reward: 460 },
  { name: 'Crown Furnace', title: 'The real champion', kind: 'prime', paint: 'crown', hp: 132, power: 20, armor: 5, speed: 12, intellect: 15, reward: 520 },
]

export function starterSave(): Save {
  return {
    v: 3,
    money: 0,
    nextLevel: 0,
    parts: starterParts(),
    assembly: emptyAssembly(),
    items: { 'patch-kit': 1 },
  }
}

export function playerStats(save: Save): RigStats {
  return rigStats(save.parts, save.assembly)
}

export function currentOpponent(nextLevel: number): {
  level: LevelDef
  index: number
  number: number
  rematch: boolean
} {
  if (nextLevel >= LEVELS.length) {
    const last = LEVELS[LEVELS.length - 1]
    return {
      level: { ...last, reward: REMATCH_REWARD, title: 'Title rematch' },
      index: LEVELS.length - 1,
      number: LEVELS.length,
      rematch: true,
    }
  }
  return {
    level: LEVELS[nextLevel],
    index: nextLevel,
    number: nextLevel + 1,
    rematch: false,
  }
}

export function applyFightEnd(
  save: Save,
  outcome: { win: boolean; reward: number; hitsTaken: number; firedUids: string[]; overclocked?: boolean },
): Save {
  const worn = dropBrokenWeapons(applyWear(save, outcome.hitsTaken, outcome.firedUids, outcome.overclocked ? 2 : 1))
  if (!outcome.win) return worn
  const rematch = worn.nextLevel >= LEVELS.length
  return {
    ...worn,
    money: worn.money + outcome.reward,
    nextLevel: rematch ? worn.nextLevel : worn.nextLevel + 1,
  }
}

export function expectedHit(power: number, armor: number): number {
  return Math.max(1, power - armor)
}

function clampChance(value: number): number {
  return Math.min(0.96, Math.max(0.38, value))
}

function hitChance(
  attacker: RigStats,
  defender: RigStats,
  style: DamageStyle | null,
  defenderSpeed: number,
): number {
  let chance = 0.74 + (attacker.intellect - defender.intellect) * 0.04 + (attacker.speed - defenderSpeed) * 0.015
  if (style === 'blast' || style === 'hammer') chance -= 0.12
  if (style === 'beam') chance += 0.1
  if (style === 'rapid') chance += 0.05
  if (style === 'yank') chance += 0.14
  return clampChance(chance)
}

function roll(power: number, armor: number, rng: () => number): number {
  const swing = Math.floor(rng() * 3) - 1
  return Math.max(1, power - armor + swing)
}

function chooseWeapon(
  weapons: { uid: string; part: CatalogPart }[],
  attacker: RigStats,
  enemy: { hp: number; armor: number; speed: number },
  rng: () => number,
): { uid: string; part: CatalogPart } {
  const scored = weapons.map((weapon) => {
    let score = weapon.part.power
    const style = weapon.part.style
    if ((style === 'pierce' || style === 'shred') && enemy.armor >= 3) score += 6
    if ((style === 'hammer' || style === 'blast') && enemy.hp >= 50) score += 4
    if (style === 'rapid' && enemy.speed >= 8) score += 4
    if (style === 'shock' && enemy.speed >= attacker.speed) score += 3
    if (style === 'yank' && enemy.speed > attacker.speed) score += 5
    if (style === 'beam') score += attacker.intellect * 0.35
    if (style === 'burn') score += 2
    return { weapon, score }
  })
  scored.sort((a, b) => b.score - a.score)
  const bestChance = Math.min(0.94, 0.62 + attacker.intellect * 0.025)
  if (rng() < bestChance) return scored[0].weapon
  return weapons[Math.floor(rng() * weapons.length)]
}

function weaponDamage(part: CatalogPart, armor: number, bonus: number, rng: () => number, scale = 1): { damage: number; notes: string[] } {
  const style = part.style
  const power = Math.round((part.power + bonus) * scale)
  const notes: string[] = []
  if (style === 'rapid') {
    const hits = Math.max(2, part.hits)
    const share = Math.max(1, Math.round(power * (hits === 2 ? 0.62 : 0.48)))
    const rolls: number[] = []
    for (let i = 0; i < hits; i += 1) rolls.push(roll(share, armor, rng))
    return { damage: rolls.reduce((sum, hit) => sum + hit, 0), notes: [`${rolls.join(' + ')}`] }
  }
  if (style === 'pierce') return { damage: roll(power, Math.floor(armor * 0.45), rng), notes }
  if (style === 'hammer') return { damage: roll(power + 4, armor, rng), notes }
  if (style === 'blast') return { damage: roll(power + 2, armor, rng), notes }
  if (style === 'burn') {
    const hit = roll(power, armor, rng)
    return { damage: hit + 2, notes: [`the flame bites for 2`] }
  }
  return { damage: roll(power, armor, rng), notes }
}

export type BattleState = {
  playerHp: number
  enemyHp: number
  enemyArmor: number
  enemySpeed: number
  hitsTaken: number
  firedUids: string[]
  nextId: number
  armorBoost: number
  powerBoost: number
  guardStreak: number
  guarding: boolean
  enemyStunned: boolean
  overclocked: boolean
}

export const ENEMY_MOVES: Record<Exclude<RobotKind, 'player'>, string> = {
  rat: 'Gnaw',
  bruiser: 'Slam',
  warden: 'Shield Bash',
  reaper: 'Scythe Swipe',
  knight: 'Lance Charge',
  prime: 'Overclock',
}

export function startBattle(player: Fighter, enemy: Fighter): BattleState {
  return {
    playerHp: player.hp,
    enemyHp: enemy.hp,
    enemyArmor: enemy.armor,
    enemySpeed: enemy.speed,
    hitsTaken: 0,
    firedUids: [],
    nextId: 1,
    armorBoost: 0,
    powerBoost: 0,
    guardStreak: 0,
    guarding: false,
    enemyStunned: false,
    overclocked: false,
  }
}

function playerStrike(
  state: BattleState,
  player: Fighter,
  enemy: Fighter,
  weapon: { uid: string; part: CatalogPart } | null,
  powerBonus: number,
  rng: () => number,
): Action {
  const style = weapon?.part.style ?? 'impact'
  const name = weapon?.part.name ?? 'frame'
  const chance = hitChance(player, { ...enemy, speed: state.enemySpeed, armor: state.enemyArmor }, style, state.enemySpeed)
  const id = state.nextId
  state.nextId += 1
  if (rng() >= chance || !weapon) {
    return {
      id,
      attacker: 'player',
      kind: 'dodge',
      damage: 0,
      playerHp: state.playerHp,
      enemyHp: state.enemyHp,
      weaponId: weapon?.part.id,
      weaponUid: weapon?.uid,
      style: style ?? undefined,
      line: `${enemy.name} dodges ${name}.`,
    }
  }
  const strike = weaponDamage(weapon.part, state.enemyArmor, powerBonus + state.powerBoost, rng, state.overclocked ? OVERCLOCK : 1)
  state.enemyHp = Math.max(0, state.enemyHp - strike.damage)
  if (weapon.part.style === 'shred') state.enemyArmor = Math.max(0, state.enemyArmor - 2)
  if (weapon.part.style === 'shock') state.enemySpeed = Math.max(0, state.enemySpeed - 2)
  state.firedUids.push(weapon.uid)
  const extra = strike.notes.length ? ` (${strike.notes.join(', ')})` : ''
  const down = state.enemyHp === 0 ? ` ${enemy.name} is down.` : ''
  return {
    id,
    attacker: 'player',
    kind: 'hit',
    damage: strike.damage,
    playerHp: state.playerHp,
    enemyHp: state.enemyHp,
    weaponId: weapon.part.id,
    weaponUid: weapon.uid,
    style: weapon.part.style ?? undefined,
    line: `${name} hits ${enemy.name} for ${strike.damage}${extra}.${down}`,
  }
}

function enemyStrike(state: BattleState, player: Fighter, enemy: Fighter, rng: () => number): Action {
  const id = state.nextId
  state.nextId += 1
  if (state.enemyStunned) {
    state.enemyStunned = false
    return { id, attacker: 'enemy', kind: 'stunned', damage: 0, playerHp: state.playerHp, enemyHp: state.enemyHp, line: `${enemy.name} is stunned.` }
  }
  const guard = state.guarding ? GUARD_FACTOR[Math.min(state.guardStreak, GUARD_FACTOR.length) - 1] : 1
  const chance = hitChance(enemy, player, 'impact', player.speed) * guard
  if (rng() >= chance) {
    return { id, attacker: 'enemy', kind: 'dodge', damage: 0, playerHp: state.playerHp, enemyHp: state.enemyHp, line: `${player.name} dodges ${enemy.name}.` }
  }
  const damage = roll(enemy.power, player.armor + state.armorBoost, rng)
  state.playerHp = Math.max(0, state.playerHp - damage)
  state.hitsTaken += 1
  const down = state.playerHp === 0 ? ` ${player.name} is down.` : ''
  return { id, attacker: 'enemy', kind: 'hit', damage, playerHp: state.playerHp, enemyHp: state.enemyHp, line: `${enemy.name} hits ${player.name} for ${damage}.${down}` }
}

const GUARD_FACTOR = [0.3, 0.6, 0.85]

function useItem(state: BattleState, player: Fighter, enemy: Fighter, id: string): Action {
  const actionId = state.nextId
  state.nextId += 1
  const def = item(id)
  let damage = 0
  let heal = 0
  if (id === 'patch-kit' || id === 'rebuild-kit') {
    const amount = id === 'patch-kit' ? Math.ceil(player.hp * 0.4) : player.hp
    heal = Math.min(amount, player.hp - state.playerHp)
    state.playerHp += heal
  } else if (id === 'armor-patch') {
    state.armorBoost += 2
  } else if (id === 'overclock') {
    state.powerBoost += 4
  } else if (id === 'emp') {
    state.enemyStunned = true
    state.enemySpeed = Math.max(0, state.enemySpeed - 3)
  } else if (id === 'scrap-bomb') {
    damage = Math.min(25, state.enemyHp)
    state.enemyHp -= damage
  }
  return {
    id: actionId,
    attacker: 'player',
    kind: 'item',
    damage,
    heal,
    itemId: id,
    playerHp: state.playerHp,
    enemyHp: state.enemyHp,
    line: `${player.name} used ${def.name} on ${enemy.name}.`,
  }
}

export const OVERCLOCK = 1.5

export function boosted(player: Fighter, on: boolean): Fighter {
  if (!on) return player
  const up = (value: number) => Math.round(value * OVERCLOCK)
  return { ...player, hp: up(player.hp), power: up(player.power), armor: up(player.armor), speed: up(player.speed), intellect: up(player.intellect) }
}

export function overclock(previous: BattleState, player: Fighter): BattleState {
  if (previous.overclocked) return previous
  const max = boosted(player, true).hp
  return { ...previous, firedUids: [...previous.firedUids], overclocked: true, playerHp: Math.min(max, Math.round(previous.playerHp * OVERCLOCK)) }
}

export function playRound(
  previous: BattleState,
  player: Fighter,
  enemy: Fighter,
  move: Move,
  powerBonus: number,
  rng: () => number,
): { state: BattleState; actions: Action[] } {
  const state = { ...previous, firedUids: [...previous.firedUids] }
  const actions: Action[] = []
  player = boosted(player, state.overclocked)
  state.guarding = move.kind === 'defend'
  state.guardStreak = state.guarding ? state.guardStreak + 1 : 0
  if (move.kind === 'defend') {
    actions.push({ id: state.nextId++, attacker: 'player', kind: 'guard', damage: 0, playerHp: state.playerHp, enemyHp: state.enemyHp, line: `${player.name} braces.` })
  } else if (move.kind === 'item' && isItem(move.id)) {
    actions.push(useItem(state, player, enemy, move.id))
  }
  const playerFirst = move.kind !== 'attack' || player.speed >= state.enemySpeed
  const order: ('player' | 'enemy')[] = playerFirst ? ['player', 'enemy'] : ['enemy', 'player']
  for (const side of order) {
    if (state.playerHp <= 0 || state.enemyHp <= 0) break
    if (side === 'player') {
      if (move.kind === 'attack') actions.push(playerStrike(state, player, enemy, move.weapon, powerBonus, rng))
    } else {
      actions.push(enemyStrike(state, player, enemy, rng))
    }
  }
  state.guarding = false
  return { state, actions }
}

export function autoWeapon(
  state: BattleState,
  player: Fighter,
  weapons: { uid: string; part: CatalogPart }[],
  rng: () => number,
): { uid: string; part: CatalogPart } | null {
  if (!weapons.length) return null
  return chooseWeapon(weapons, player, { hp: state.enemyHp, armor: state.enemyArmor, speed: state.enemySpeed }, rng)
}

export function resolveFight(
  player: Fighter,
  enemy: Fighter,
  weapons: { uid: string; part: CatalogPart }[],
  powerBonus: number,
  rng: () => number,
): FightResult {
  const state = startBattle(player, enemy)
  const actions: Action[] = []
  let playerTurn = player.speed >= enemy.speed
  let guard = 0
  while (state.playerHp > 0 && state.enemyHp > 0 && guard < 240) {
    guard += 1
    if (playerTurn) actions.push(playerStrike(state, player, enemy, autoWeapon(state, player, weapons, rng), powerBonus, rng))
    else actions.push(enemyStrike(state, player, enemy, rng))
    playerTurn = !playerTurn
  }
  const winner = state.enemyHp <= 0 && state.playerHp > 0 ? 'player' : 'enemy'
  return { actions, winner, playerHp: state.playerHp, enemyHp: state.enemyHp, hitsTaken: state.hitsTaken, firedUids: state.firedUids }
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function forecast(
  player: Fighter,
  enemy: Fighter,
  weapons: { uid: string; part: CatalogPart }[],
  powerBonus: number,
): Outlook {
  const seed =
    player.hp * 3 +
    player.power * 17 +
    player.armor * 53 +
    player.speed * 97 +
    player.intellect * 13 +
    enemy.hp * 7 +
    enemy.power * 19 +
    enemy.armor * 41 +
    enemy.speed * 101 +
    weapons.reduce((sum, weapon) => sum + weapon.part.power, 0)
  let wins = 0
  const samples = 40
  for (let i = 0; i < samples; i += 1) {
    const result = resolveFight(player, enemy, weapons, powerBonus, mulberry32(seed + i * 997))
    if (result.winner === 'player') wins += 1
  }
  const rate = wins / samples
  if (rate >= 0.7) return 'favored'
  if (rate >= 0.45) return 'even'
  return 'underdog'
}

export function loadoutWeapons(save: Save): { uid: string; part: CatalogPart }[] {
  return armedWeapons(save.parts, save.assembly)
}

export function strikeBonus(save: Save): number {
  return gpuPower(save.parts, save.assembly)
}

function clamp(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.floor(value)))
}

function readParts(value: unknown): OwnedPart[] | null {
  if (!Array.isArray(value)) return null
  const parts: OwnedPart[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') return null
    const record = item as Record<string, unknown>
    if (typeof record.uid !== 'string' || typeof record.id !== 'string') return null
    try {
      catalog(record.id)
    } catch {
      return null
    }
    parts.push({ uid: record.uid, id: record.id, durability: clamp(record.durability, 0, 100) })
  }
  return parts
}

function readAssembly(value: unknown, parts: OwnedPart[]): Assembly | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const known = new Set(parts.map((item) => item.uid))
  const uid = (key: string): string | null => {
    const raw = record[key]
    return typeof raw === 'string' && known.has(raw) ? raw : null
  }
  const list = (key: string): string[] => {
    const raw = record[key]
    if (!Array.isArray(raw)) return []
    return raw.filter((item): item is string => typeof item === 'string' && known.has(item))
  }
  const weaponUids = list('weaponUids')
  const processorUid = uid('processorUid')
  const gpuUid = uid('gpuUid')
  const wheelsMounted = record.wheelsMounted === true
  const weaponsPlaced = record.weaponsPlaced === true && weaponUids.length > 0
  const plates = clamp(record.plates, 0, 4)
  const fresh = typeof record.paste === 'number' || typeof record.cooled === 'boolean' || typeof record.wheelBolts === 'number' || typeof record.gpuWired === 'boolean' || typeof record.covered === 'number'
  const covered = fresh ? clamp(record.covered, 0, 15) : plates >= 4 ? 15 : 0
  const plateCount = [1, 2, 4, 8].filter((bit) => covered & bit).length
  return {
    processorUid,
    paste: fresh ? clamp(record.paste, 0, 100) : processorUid ? 100 : 0,
    cooled: fresh ? record.cooled === true : Boolean(processorUid),
    wheelUid: uid('wheelUid'),
    wheelBolts: fresh ? clamp(record.wheelBolts, 0, 2) : wheelsMounted ? 2 : 0,
    materialUid: uid('materialUid'),
    osUid: uid('osUid'),
    gpuUid,
    gpuSkipped: record.gpuSkipped === true,
    gpuWired: fresh ? record.gpuWired === true : Boolean(gpuUid),
    weaponUids,
    wiredUids: (weaponsPlaced ? weaponUids : list('wiredUids')).filter((item) => weaponUids.includes(item)),
    weaponsPlaced,
    wheelsMounted,
    osInstalled: record.osInstalled === true,
    plates: fresh ? plateCount : plates,
    covered,
  }
}

function readItems(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object') return {}
  const items: Record<string, number> = {}
  for (const [id, count] of Object.entries(value as Record<string, unknown>)) {
    const amount = clamp(count, 0, 99)
    if (isItem(id) && amount > 0) items[id] = amount
  }
  return items
}

export function addItem(save: Save, id: string): Save {
  return { ...save, items: { ...save.items, [id]: (save.items[id] ?? 0) + 1 } }
}

export function spendItem(save: Save, id: string): Save {
  const left = (save.items[id] ?? 0) - 1
  const items = { ...save.items }
  if (left > 0) items[id] = left
  else delete items[id]
  return { ...save, items }
}

export function loadSave(): Save {
  const fresh = starterSave()
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return fresh
    const data = JSON.parse(raw) as unknown
    if (!data || typeof data !== 'object') return fresh
    const record = data as Record<string, unknown>
    const money = clamp(record.money, 0, 999999)
    if (record.v !== 3) return { ...fresh, money }
    const parts = readParts(record.parts)
    if (!parts) return { ...fresh, money }
    const assembly = readAssembly(record.assembly, parts)
    if (!assembly) return { ...fresh, money }
    return dropBrokenWeapons({
      v: 3,
      money,
      nextLevel: clamp(record.nextLevel, 0, LEVELS.length),
      parts,
      assembly,
      items: readItems(record.items),
    })
  } catch {
    return fresh
  }
}
