import { useEffect, useRef, useState } from 'react'
import {
  ENEMY_MOVES,
  boosted,
  overclock,
  playRound,
  startBattle,
  type Action,
  type BattleState,
  type Fighter,
  type LevelDef,
  type Move,
} from '../game'
import { ITEMS, RARITY_COLOR, RARITY_LABEL, item, rollChest } from '../items'
import { ItemIcon } from '../pixel'
import type { CatalogPart, DamageStyle } from '../parts'
import { playBoot, playDodge, playDown, playHit, playLose, playWin } from '../sound'
import { BattleStage } from '../workbench/battle'
import { enemyLook, playerLook } from '../workbench/looks'
import type { Assembly, OwnedPart } from '../parts'
import { PartIcon } from '../pixel'

type Weapon = { uid: string; part: CatalogPart }

export type BattleOutcome = { win: boolean; hitsTaken: number; firedUids: string[]; overclocked: boolean }

const STYLE_LABEL: Record<DamageStyle, string> = {
  impact: 'Impact',
  rapid: 'Rapid',
  beam: 'Beam',
  blast: 'Blast',
  pierce: 'Pierce',
  burn: 'Burn',
  shock: 'Shock',
  shred: 'Shred',
  yank: 'Yank',
  hammer: 'Hammer',
}

const STYLE_NOTE: Record<DamageStyle, string> = {
  impact: 'A solid hit.',
  rapid: 'Strikes several times.',
  beam: 'Hard to dodge.',
  blast: 'Hits harder, misses more.',
  pierce: 'Ignores half their armor.',
  burn: 'Keeps burning for 2.',
  shock: 'Slows them by 2.',
  shred: 'Strips 2 armor.',
  yank: 'Pulls a dodger in.',
  hammer: 'Huge swing, can miss.',
}

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms))
}

export function Battle({
  parts,
  assembly,
  player,
  enemy,
  level,
  levelNumber,
  rivetLevel,
  reward,
  weapons,
  bonus,
  items,
  muted,
  onEnd,
  onUseItem,
  onLoot,
  onExit,
}: {
  parts: OwnedPart[]
  assembly: Assembly
  player: Fighter
  enemy: Fighter
  level: LevelDef
  levelNumber: number
  rivetLevel: number
  reward: number
  weapons: Weapon[]
  bonus: number
  items: Record<string, number>
  muted: boolean
  onEnd: (outcome: BattleOutcome) => void
  onUseItem: (id: string) => void
  onLoot: (id: string) => void
  onExit: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<BattleStage | null>(null)
  const stateRef = useRef<BattleState>(startBattle(player, enemy))
  const [hp, setHp] = useState({ player: player.hp, enemy: enemy.hp })
  const [menu, setMenu] = useState<'intro' | 'main' | 'fight' | 'items' | 'busy' | 'chest' | 'over'>('intro')
  const [text, setText] = useState('')
  const [shown, setShown] = useState(0)
  const [focus, setFocus] = useState(0)
  const [won, setWon] = useState<boolean | null>(null)
  const [overclocked, setOverclocked] = useState(false)
  const maxHp = boosted(player, overclocked).hp
  const [knocks, setKnocks] = useState(0)
  const [prize, setPrize] = useState<string | null>(null)
  const [itemFocus, setItemFocus] = useState<string | null>(null)
  const skip = useRef<(() => void) | null>(null)
  const alive = useRef(true)
  const ended = useRef(false)
  const busy = useRef(false)
  const opening = useRef(false)
  const wonRef = useRef(false)
  const mutedRef = useRef(muted)
  mutedRef.current = muted

  useEffect(() => {
    alive.current = true
    const canvas = canvasRef.current
    if (!canvas) return
    const stage = new BattleStage(canvas, 'battle')
    stageRef.current = stage
    void stage.setFighter('enemy', enemyLook(level.kind, level.paint))
    void stage.setFighter('player', playerLook(parts, assembly))
    void (async () => {
      await wait(500)
      await say(`${enemy.name} wants to fight!`)
      await say(`Go, Rivet!`)
      if (alive.current) prompt()
    })()
    return () => {
      alive.current = false
      stage.dispose()
      stageRef.current = null
    }
  }, [])

  useEffect(() => {
    if (shown >= text.length) return
    const timer = window.setTimeout(() => setShown((value) => Math.min(text.length, value + 2)), 16)
    return () => window.clearTimeout(timer)
  }, [shown, text])

  function say(line: string, hold = 700): Promise<void> {
    return new Promise((resolve) => {
      if (!alive.current) return resolve()
      setText(line)
      setShown(0)
      const total = Math.ceil(line.length / 2) * 16 + hold
      let finished = false
      const finish = () => {
        if (finished) return
        finished = true
        skip.current = null
        setShown(line.length)
        resolve()
      }
      skip.current = finish
      window.setTimeout(finish, total)
    })
  }

  function prompt() {
    setText('What will Rivet do?')
    setShown('What will Rivet do?'.length)
    setMenu('main')
  }

  function sound(action: Action) {
    if (mutedRef.current) return
    if (action.kind === 'guard' || action.kind === 'stunned') return
    if (action.kind === 'item') {
      if (action.damage > 0) playHit()
      else playDodge()
      return
    }
    if (action.kind === 'dodge') playDodge()
    else if (action.playerHp === 0 || action.enemyHp === 0) playDown()
    else playHit()
  }

  function extraLine(action: Action, weapon: Weapon | null): string | null {
    if (action.kind !== 'hit' || action.attacker !== 'player' || !weapon) return null
    const style = weapon.part.style
    if (style === 'rapid') return `Hit ${Math.max(2, weapon.part.hits)} times!`
    if (style === 'pierce' && enemy.armor >= 2) return 'It pierced the armor!'
    if (style === 'shred') return `${enemy.name}'s armor fell!`
    if (style === 'shock') return `${enemy.name} slowed down!`
    if (style === 'burn') return `${enemy.name} is burning!`
    return null
  }

  function itemLine(action: Action): string {
    const id = action.itemId ?? ''
    if (id === 'patch-kit' || id === 'rebuild-kit') return action.heal ? `Rivet restored ${action.heal} HP!` : 'Rivet is already at full health.'
    if (id === 'armor-patch') return 'Rivet’s armor went up!'
    if (id === 'overclock') return 'Rivet’s power went up!'
    if (id === 'emp') return `${enemy.name} is stunned and slowed!`
    if (id === 'scrap-bomb') return `It dealt ${action.damage} damage!`
    return ''
  }

  async function takeTurn(move: Move) {
    const stage = stageRef.current
    if (!stage || busy.current) return
    busy.current = true
    setMenu('busy')
    if (move.kind === 'item') onUseItem(move.id)
    const weapon = move.kind === 'attack' ? move.weapon : null
    const round = playRound(stateRef.current, player, enemy, move, bonus, Math.random)
    stateRef.current = round.state
    for (const action of round.actions) {
      if (!alive.current) return
      if (action.kind === 'guard') {
        stage.guard(true)
        await say('Rivet put up its guard!', 300)
        if (round.state.guardStreak > 1) await say('The guard is wearing thin…', 350)
        continue
      }
      if (action.kind === 'item') {
        await say(`Rivet used ${item(action.itemId ?? '').name}!`, 250)
        await stage.useItem(action.itemId ?? '')
        sound(action)
        setHp({ player: action.playerHp, enemy: action.enemyHp })
        await say(itemLine(action), 450)
        continue
      }
      if (action.kind === 'stunned') {
        await say(`${enemy.name} is stunned and can’t move!`)
        continue
      }
      if (action.attacker === 'player') {
        stage.setWeapon(weapon?.part.id ?? null)
        await say(`Rivet used ${weapon?.part.name ?? 'Tackle'}!`, 250)
        await stage.attack('player', weapon?.part.style ?? 'impact', action.kind === 'hit')
      } else {
        await say(`${enemy.name} used ${ENEMY_MOVES[level.kind]}!`, 250)
        await stage.attack('enemy', 'enemy', action.kind === 'hit')
      }
      sound(action)
      setHp({ player: action.playerHp, enemy: action.enemyHp })
      if (action.kind === 'dodge') {
        await say(action.attacker === 'player' ? `${enemy.name} dodged the attack!` : move.kind === 'defend' ? 'Rivet blocked it and slipped away!' : 'Rivet dodged the attack!')
      } else {
        await say(`It dealt ${action.damage} damage!`, 450)
        const extra = extraLine(action, weapon)
        if (extra) await say(extra, 450)
      }
    }
    stage.guard(false)
    const state = stateRef.current
    busy.current = false
    if (state.enemyHp <= 0 || state.playerHp <= 0) {
      await finish(state.enemyHp <= 0 && state.playerHp > 0)
      return
    }
    prompt()
  }

  async function finish(win: boolean) {
    const stage = stageRef.current
    if (!stage || ended.current) return
    ended.current = true
    stage.faint(win ? 'enemy' : 'player')
    await say(win ? `${enemy.name} fainted!` : 'Rivet fainted!')
    if (win) stage.cheer('player')
    else stage.cheer('enemy')
    const state = stateRef.current
    onEnd({ win, hitsTaken: state.hitsTaken, firedUids: state.firedUids, overclocked: state.overclocked })
    if (!mutedRef.current) {
      if (win) playWin()
      else playLose()
    }
    setWon(win)
    wonRef.current = win
    await say(win ? `Rivet won ${reward} money!` : 'No money this time, but the pit left something behind.', 400)
    for (const name of brokenWeapons(state.firedUids, state.overclocked)) await say(`The ${name} fell apart! It’s gone for good.`, 500)
    await stage.dropChest()
    setMenu('chest')
    await say('A chest dropped into the ring! Tap it to knock it open.', 200)
  }

  async function knock(event?: { clientX: number; clientY: number }) {
    const stage = stageRef.current
    if (!stage || opening.current) return
    const taps = event ? stage.tapChest(event.clientX, event.clientY) : stage.knockChest()
    if (taps < 0) return
    setKnocks(taps)
    if (!mutedRef.current) playHit()
    if (taps < 3) {
      setText(taps === 1 ? 'Something rattles inside… keep knocking!' : 'The lock is cracking! One more!')
      setShown(Infinity)
      return
    }
    opening.current = true
    const id = rollChest(wonRef.current, Math.random)
    const def = item(id)
    onLoot(id)
    if (!mutedRef.current) playWin()
    await stage.openChest(id, RARITY_COLOR[def.rarity])
    setPrize(id)
    await say(`Rivet found ${def.rarity === 'epic' ? 'an' : 'a'} ${RARITY_LABEL[def.rarity]} ${def.name}!`, 300)
    setMenu('over')
  }

  async function boost() {
    const stage = stageRef.current
    if (!stage || busy.current || stateRef.current.overclocked) return
    busy.current = true
    setMenu('busy')
    stateRef.current = overclock(stateRef.current, player)
    setOverclocked(true)
    if (!mutedRef.current) playBoot()
    stage.overclock()
    setHp((current) => ({ ...current, player: stateRef.current.playerHp }))
    await say('Rivet is overclocked! All stats ×1.5!', 300)
    await say('Its parts will wear twice as fast this fight.', 400)
    busy.current = false
    prompt()
  }

  function brokenWeapons(fired: string[], doubled: boolean): string[] {
    return weapons
      .filter((weapon) => {
        const owned = parts.find((part) => part.uid === weapon.uid)
        const uses = fired.filter((uid) => uid === weapon.uid).length
        return owned && uses > 0 && owned.durability - uses * 8 * (doubled ? 2 : 1) <= 0
      })
      .map((weapon) => weapon.part.name)
  }

  async function run() {
    if (ended.current || busy.current) return
    ended.current = true
    setMenu('busy')
    const state = stateRef.current
    onEnd({ win: false, hitsTaken: state.hitsTaken, firedUids: state.firedUids, overclocked: state.overclocked })
    await say('Rivet got away safely. No money this time.')
    setWon(false)
    setMenu('over')
  }

  const pct = (value: number, max: number) => Math.max(0, Math.min(100, (value / Math.max(max, 1)) * 100))
  const tone = (value: number, max: number) => (pct(value, max) > 50 ? 'ok' : pct(value, max) > 20 ? 'mid' : 'low')
  const picked = weapons[focus] ?? weapons[0]

  return (
    <section className="battle" data-testid="battle">
      <div className="battle-stage">
        <canvas ref={canvasRef} className={menu === 'chest' ? 'battle-canvas knockable' : 'battle-canvas'} data-testid="battle-canvas" onPointerDown={(event) => {
          if (menu === 'chest') void knock(event)
        }} />
        {prize && (
          <div className={`loot-card ${item(prize).rarity}`} data-testid="loot-card">
            <ItemIcon id={prize} size={56} />
            <div>
              <small>{RARITY_LABEL[item(prize).rarity]} item</small>
              <strong>{item(prize).name}</strong>
              <p>{item(prize).note}</p>
            </div>
          </div>
        )}
        <div className="hud-box foe" data-testid="enemy-hud">
          <div className="hud-name"><strong>{enemy.name}</strong><span>Lv{levelNumber}</span></div>
          <div className="hud-bar"><em>HP</em><span><i className={tone(hp.enemy, enemy.hp)} style={{ width: `${pct(hp.enemy, enemy.hp)}%` }} /></span></div>
        </div>
        <div className="hud-box mine" data-testid="player-hud">
          <div className="hud-name"><strong>Rivet</strong><span>Lv{rivetLevel}</span></div>
          <div className="hud-bar"><em>HP</em><span><i className={tone(hp.player, maxHp)} style={{ width: `${pct(hp.player, maxHp)}%` }} /></span></div>
          <p className="hud-hp" data-testid="player-hp">{overclocked && <b className="oc-tag">OC ×1.5</b>}{Math.max(0, hp.player)} / {maxHp}</p>
        </div>
      </div>
      <div className="battle-console">
        <button type="button" className="dialog" data-testid="dialog" onClick={() => skip.current?.()}>
          {text.slice(0, shown)}
          {menu === 'busy' && shown >= text.length && <span className="dialog-caret">▼</span>}
        </button>
        {menu === 'main' && (
          <div className="battle-menu" role="menu">
            <button type="button" className="cmd fight" data-testid="cmd-fight" onClick={() => setMenu('fight')}>Fight</button>
            <button type="button" className="cmd defend" data-testid="cmd-defend" onClick={() => void takeTurn({ kind: 'defend' })}>Defend</button>
            <button type="button" className="cmd item" data-testid="cmd-item" onClick={() => {
              setItemFocus(ITEMS.find((entry) => items[entry.id])?.id ?? null)
              setMenu('items')
            }}>Item</button>
            <button type="button" className="cmd run" data-testid="cmd-run" onClick={() => void run()}>Run</button>
            <button type="button" className={overclocked ? 'overclock-toggle on' : 'overclock-toggle'} data-testid="cmd-overclock" disabled={overclocked} onClick={() => void boost()}>
              <span className="oc-switch"><i /></span>
              <span>{overclocked ? 'Overclocked: stats ×1.5, wear ×2' : 'Overclock: stats ×1.5, parts wear ×2'}</span>
            </button>
          </div>
        )}
        {menu === 'fight' && (
          <div className="move-panel">
            <div className="moves" role="menu">
              {weapons.map((weapon, index) => (
                <button
                  key={weapon.uid}
                  type="button"
                  className={`move style-${weapon.part.style ?? 'impact'}`}
                  data-testid={`move-${weapon.part.id}`}
                  onMouseEnter={() => setFocus(index)}
                  onFocus={() => setFocus(index)}
                  onClick={() => void takeTurn({ kind: 'attack', weapon })}
                >
                  <PartIcon id={weapon.part.id} size={28} />
                  <span>{weapon.part.name}</span>
                </button>
              ))}
              {weapons.length === 0 && (
                <button type="button" className="move" data-testid="move-tackle" onClick={() => void takeTurn({ kind: 'attack', weapon: null })}><span>Tackle</span></button>
              )}
            </div>
            <div className="move-info">
              {picked ? (
                <>
                  <p><b className={`type style-${picked.part.style ?? 'impact'}`}>{STYLE_LABEL[picked.part.style ?? 'impact']}</b></p>
                  <p>Power {Math.round((picked.part.power + bonus) * (overclocked ? 1.5 : 1))}{picked.part.hits > 1 ? ` × ${picked.part.hits}` : ''}</p>
                  <p className="fine">{STYLE_NOTE[picked.part.style ?? 'impact']}</p>
                </>
              ) : <p className="fine">No weapons wired.</p>}
              <button type="button" className="back" onClick={() => setMenu('main')}>Back</button>
            </div>
          </div>
        )}
        {menu === 'items' && (
          <div className="move-panel">
            <div className="moves" role="menu">
              {ITEMS.filter((entry) => items[entry.id]).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className={`move bag ${entry.rarity}`}
                  data-testid={`use-${entry.id}`}
                  onMouseEnter={() => setItemFocus(entry.id)}
                  onFocus={() => setItemFocus(entry.id)}
                  onClick={() => void takeTurn({ kind: 'item', id: entry.id })}
                >
                  <ItemIcon id={entry.id} size={28} />
                  <span>{entry.name}</span>
                  <b className="count">×{items[entry.id]}</b>
                </button>
              ))}
              {!ITEMS.some((entry) => items[entry.id]) && <p className="empty-bag">The bag is empty. Win chests after each match to fill it.</p>}
            </div>
            <div className="move-info">
              {itemFocus && items[itemFocus] ? (
                <>
                  <p><b className={`type rarity-${item(itemFocus).rarity}`}>{RARITY_LABEL[item(itemFocus).rarity]}</b></p>
                  <p className="fine">{item(itemFocus).note}</p>
                </>
              ) : <p className="fine">Using an item takes Rivet’s turn.</p>}
              <button type="button" className="back" onClick={() => setMenu('main')}>Back</button>
            </div>
          </div>
        )}
        {menu === 'chest' && (
          <button type="button" className="chest-panel" data-testid="chest-knock" onClick={() => void knock()}>
            <span>Knock the chest open</span>
            <span className="knocks">{[0, 1, 2].map((index) => <i key={index} className={index < knocks ? 'on' : ''} />)}</span>
          </button>
        )}
        {menu === 'over' && (
          <div className="battle-menu over">
            <button type="button" className={`cmd ${won ? 'fight' : 'run'} wide`} data-testid="continue" onClick={onExit}>Check the damage</button>
          </div>
        )}
      </div>
    </section>
  )
}
