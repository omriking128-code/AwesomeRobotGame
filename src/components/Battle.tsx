import { useEffect, useRef, useState } from 'react'
import {
  ENEMY_MOVES,
  autoWeapon,
  playRound,
  startBattle,
  type Action,
  type BattleState,
  type Fighter,
  type LevelDef,
} from '../game'
import type { CatalogPart, DamageStyle } from '../parts'
import { playDodge, playDown, playHit, playLose, playWin } from '../sound'
import { BattleStage } from '../workbench/battle'
import { enemyLook, playerLook } from '../workbench/looks'
import type { Assembly, OwnedPart } from '../parts'
import { PartIcon } from '../pixel'

type Weapon = { uid: string; part: CatalogPart }

export type BattleOutcome = { win: boolean; hitsTaken: number; firedUids: string[] }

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
  muted,
  onEnd,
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
  muted: boolean
  onEnd: (outcome: BattleOutcome) => void
  onExit: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<BattleStage | null>(null)
  const stateRef = useRef<BattleState>(startBattle(player, enemy))
  const [hp, setHp] = useState({ player: player.hp, enemy: enemy.hp })
  const [menu, setMenu] = useState<'intro' | 'main' | 'fight' | 'scan' | 'busy' | 'over'>('intro')
  const [text, setText] = useState('')
  const [shown, setShown] = useState(0)
  const [focus, setFocus] = useState(0)
  const [auto, setAuto] = useState(false)
  const [won, setWon] = useState<boolean | null>(null)
  const skip = useRef<(() => void) | null>(null)
  const alive = useRef(true)
  const ended = useRef(false)
  const busy = useRef(false)
  const autoRef = useRef(false)
  const mutedRef = useRef(muted)
  mutedRef.current = muted
  autoRef.current = auto

  useEffect(() => {
    alive.current = true
    const canvas = canvasRef.current
    if (!canvas) return
    const stage = new BattleStage(canvas, 'battle')
    stageRef.current = stage
    void stage.setFighter('enemy', enemyLook(level.kind, level.paint))
    void stage.setFighter('player', playerLook(parts, assembly, weapons[0]?.part.id ?? null))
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
    if (autoRef.current) {
      void takeTurn(autoWeapon(stateRef.current, player, weapons, Math.random))
      return
    }
    setText('What will Rivet do?')
    setShown('What will Rivet do?'.length)
    setMenu('main')
  }

  function sound(action: Action) {
    if (mutedRef.current) return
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

  async function takeTurn(weapon: Weapon | null) {
    const stage = stageRef.current
    if (!stage || busy.current) return
    busy.current = true
    setMenu('busy')
    const round = playRound(stateRef.current, player, enemy, weapon, bonus, Math.random)
    stateRef.current = round.state
    for (const action of round.actions) {
      if (!alive.current) return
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
        await say(action.attacker === 'player' ? `${enemy.name} dodged the attack!` : 'Rivet dodged the attack!')
      } else {
        await say(`It dealt ${action.damage} damage!`, 450)
        const extra = extraLine(action, weapon)
        if (extra) await say(extra, 450)
      }
    }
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
    onEnd({ win, hitsTaken: state.hitsTaken, firedUids: state.firedUids })
    if (!mutedRef.current) {
      if (win) playWin()
      else playLose()
    }
    setWon(win)
    await say(win ? `Rivet won ${reward} money!` : 'No money this time. Check the damage and try again.', 400)
    setMenu('over')
  }

  async function run() {
    if (ended.current || busy.current) return
    ended.current = true
    setMenu('busy')
    const state = stateRef.current
    onEnd({ win: false, hitsTaken: state.hitsTaken, firedUids: state.firedUids })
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
        <canvas ref={canvasRef} className="battle-canvas" />
        <div className="hud-box foe" data-testid="enemy-hud">
          <div className="hud-name"><strong>{enemy.name}</strong><span>Lv{levelNumber}</span></div>
          <div className="hud-bar"><em>HP</em><span><i className={tone(hp.enemy, enemy.hp)} style={{ width: `${pct(hp.enemy, enemy.hp)}%` }} /></span></div>
        </div>
        <div className="hud-box mine" data-testid="player-hud">
          <div className="hud-name"><strong>Rivet</strong><span>Lv{rivetLevel}</span></div>
          <div className="hud-bar"><em>HP</em><span><i className={tone(hp.player, player.hp)} style={{ width: `${pct(hp.player, player.hp)}%` }} /></span></div>
          <p className="hud-hp" data-testid="player-hp">{Math.max(0, hp.player)} / {player.hp}</p>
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
            <button type="button" className="cmd scan" data-testid="cmd-scan" onClick={() => setMenu('scan')}>Scan</button>
            <button type="button" className="cmd auto" data-testid="cmd-auto" onClick={() => {
              setAuto(true)
              autoRef.current = true
              void takeTurn(autoWeapon(stateRef.current, player, weapons, Math.random))
            }}>Auto</button>
            <button type="button" className="cmd run" data-testid="cmd-run" onClick={() => void run()}>Run</button>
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
                  onClick={() => void takeTurn(weapon)}
                >
                  <PartIcon id={weapon.part.id} size={28} />
                  <span>{weapon.part.name}</span>
                </button>
              ))}
              {weapons.length === 0 && (
                <button type="button" className="move" data-testid="move-tackle" onClick={() => void takeTurn(null)}><span>Tackle</span></button>
              )}
            </div>
            <div className="move-info">
              {picked ? (
                <>
                  <p><b className={`type style-${picked.part.style ?? 'impact'}`}>{STYLE_LABEL[picked.part.style ?? 'impact']}</b></p>
                  <p>Power {picked.part.power + bonus}{picked.part.hits > 1 ? ` × ${picked.part.hits}` : ''}</p>
                  <p className="fine">{STYLE_NOTE[picked.part.style ?? 'impact']}</p>
                </>
              ) : <p className="fine">No weapons wired.</p>}
              <button type="button" className="back" onClick={() => setMenu('main')}>Back</button>
            </div>
          </div>
        )}
        {menu === 'scan' && (
          <div className="move-panel">
            <dl className="scan">
              <div><dt>Health</dt><dd>{Math.max(0, hp.enemy)}/{enemy.hp}</dd></div>
              <div><dt>Power</dt><dd>{enemy.power}</dd></div>
              <div><dt>Armor</dt><dd>{stateRef.current.enemyArmor}</dd></div>
              <div><dt>Speed</dt><dd>{stateRef.current.enemySpeed}</dd></div>
              <div><dt>Smarts</dt><dd>{enemy.intellect}</dd></div>
              <div><dt>Rivet speed</dt><dd>{player.speed}</dd></div>
            </dl>
            <div className="move-info">
              <p className="fine">{player.speed >= stateRef.current.enemySpeed ? 'Rivet is faster and strikes first.' : `${enemy.name} is faster and strikes first.`}</p>
              <button type="button" className="back" onClick={() => setMenu('main')}>Back</button>
            </div>
          </div>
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
