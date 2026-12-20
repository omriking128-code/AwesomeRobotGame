import { useEffect, useState } from 'react'
import { Shop } from './components/Shop'
import { BuildBench } from './components/BuildBench'
import { RepairBench } from './components/RepairBench'
import { Battle, type BattleOutcome } from './components/Battle'
import { Showcase } from './components/Showcase'
import { enemyLook, playerLook } from './workbench/looks'
import {
  LEVELS,
  SAVE_KEY,
  addItem,
  applyFightEnd,
  spendItem,
  currentOpponent,
  expectedHit,
  forecast,
  loadSave,
  loadoutWeapons,
  playerStats,
  starterSave,
  strikeBonus,
  type Fighter,
  type LevelDef,
  type Outlook,
  type Save,
} from './game'
import {
  buildBlockers,
  buyPart,
  quickFit,
  catalog,
  installedUids,
  isBuilt,
  partByUid,
  repairPart,
  sellPart,
  unequip,
} from './parts'
import { playBuy, unlockAudio } from './sound'
import { PartIcon } from './pixel'

type Phase = 'pit' | 'shop' | 'build' | 'repair' | 'fight'

type Match = {
  key: number
  player: Fighter
  enemy: Fighter
  level: LevelDef
  levelNumber: number
  reward: number
}

const MUTE_KEY = 'scrap-ring-muted'

function outlookCopy(outlook: Outlook): string {
  if (outlook === 'favored') return 'Rivet can take this fight.'
  if (outlook === 'even') return 'This one is close. A better part could decide it.'
  return 'This bot is ahead. Build smarter before you deploy.'
}

function App() {
  const [save, setSave] = useState<Save>(() => loadSave())
  const [phase, setPhase] = useState<Phase>(() => (isBuilt(loadSave().parts, loadSave().assembly) ? 'pit' : 'build'))
  const [match, setMatch] = useState<Match | null>(null)
  const [muted, setMuted] = useState(() => localStorage.getItem(MUTE_KEY) === '1')
  const [resetArmed, setResetArmed] = useState(false)

  const stats = playerStats(save)
  const weapons = loadoutWeapons(save)
  const bonus = strikeBonus(save)
  const ready = isBuilt(save.parts, save.assembly)
  const opponent = currentOpponent(save.nextLevel)
  const blockers = buildBlockers(save.parts, save.assembly)
  const enemyFighter: Fighter = {
    name: opponent.level.name,
    hp: opponent.level.hp,
    power: opponent.level.power,
    armor: opponent.level.armor,
    speed: opponent.level.speed,
    intellect: opponent.level.intellect,
  }
  const outlook = ready ? forecast({ ...stats, name: 'Rivet' }, enemyFighter, weapons, bonus) : 'underdog'
  const bestPower = weapons.reduce((best, weapon) => Math.max(best, weapon.part.power + bonus), bonus)

  useEffect(() => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save))
  }, [save])

  useEffect(() => {
    const unlock = () => unlockAudio()
    window.addEventListener('pointerdown', unlock, { once: true })
    return () => window.removeEventListener('pointerdown', unlock)
  }, [])

  function deploy() {
    if (!ready) {
      setPhase('build')
      return
    }
    unlockAudio()
    setMatch({
      key: Date.now(),
      player: { ...stats, name: 'Rivet' },
      enemy: enemyFighter,
      level: opponent.level,
      levelNumber: opponent.number,
      reward: opponent.level.reward,
    })
    setPhase('fight')
  }

  function endBattle(outcome: BattleOutcome) {
    if (!match) return
    setSave((prev) => applyFightEnd(prev, { win: outcome.win, reward: match.reward, hitsTaken: outcome.hitsTaken, firedUids: outcome.firedUids, overclocked: outcome.overclocked }))
  }

  function askReset() {
    if (!resetArmed) {
      setResetArmed(true)
      window.setTimeout(() => setResetArmed(false), 2600)
      return
    }
    setSave(starterSave())
    setMatch(null)
    setPhase('build')
    setResetArmed(false)
  }

  function buy(id: string) {
    unlockAudio()
    if (!muted) playBuy()
    setSave((current) => buyPart(current, id))
  }

  function sell(uid: string) {
    setSave((current) => sellPart(current, uid))
  }

  return (
    <div className={phase === 'fight' ? 'app in-battle' : 'app'}>
      <header className="topbar">
        <div className="brand">
          <p className="eyebrow">Robot pit</p>
          <h1>Scrap Ring</h1>
        </div>
        <div className="top-meta">
          <p className="level-chip" data-testid="level">
            {opponent.rematch ? 'Champion rematch' : `Level ${opponent.number} of ${LEVELS.length}`}
          </p>
          <p className="money" data-testid="money">
            <span>Money</span>
            <strong>{save.money}</strong>
          </p>
        </div>
        <nav className="nav">
          {phase !== 'fight' && (
            <>
              <button type="button" className={phase === 'shop' ? 'shop-launch slim' : 'shop-launch slim'} data-testid="open-shop" onClick={() => setPhase('shop')}>Part shop</button>
              <button type="button" className={phase === 'build' ? 'ghost on' : 'ghost'} data-testid="open-build" onClick={() => setPhase('build')}>Build</button>
              <button type="button" className={phase === 'repair' ? 'ghost on' : 'ghost'} data-testid="open-repair" onClick={() => setPhase('repair')}>Repair</button>
            </>
          )}
          <button type="button" className="ghost" onClick={() => setMuted((current) => {
            const next = !current
            localStorage.setItem(MUTE_KEY, next ? '1' : '0')
            if (!next) unlockAudio()
            return next
          })}>
            {muted ? 'Sound off' : 'Sound on'}
          </button>
          {phase !== 'fight' && (
            <button type="button" className="ghost" onClick={askReset}>
              {resetArmed ? 'Tap again' : 'Reset'}
            </button>
          )}
        </nav>
      </header>

      <main>
        {phase === 'pit' && (
          <Pit
            save={save}
            stats={stats}
            ready={ready}
            blockers={blockers}
            opponent={opponent.level}
            levelNumber={opponent.number}
            rematch={opponent.rematch}
            outlook={outlook}
            bestPower={bestPower}
          />
        )}
        {phase === 'shop' && (
          <Shop
            save={save}
            onBuy={buy}
            onSell={sell}
            onFit={(uid) => {
              if (!muted) playBuy()
              setSave((current) => quickFit(current, uid))
            }}
            onBuyFit={(id) => {
              unlockAudio()
              if (!muted) playBuy()
              setSave((current) => {
                const bought = buyPart(current, id)
                if (bought === current) return current
                return quickFit(bought, bought.parts[bought.parts.length - 1].uid)
              })
            }}
          />
        )}
        {phase === 'build' && (
          <BuildBench
            parts={save.parts}
            assembly={save.assembly}
            muted={muted}
            onChange={(assembly) => setSave((current) => ({ ...current, assembly }))}
          />
        )}
        {phase === 'repair' && (
          <RepairBench
            save={save}
            muted={muted}
            onRepair={(uid) => {
              if (!muted) playBuy()
              setSave((current) => repairPart(current, uid))
            }}
            onUnequip={(uid) => setSave((current) => ({ ...current, assembly: unequip(current.assembly, uid) }))}
          />
        )}
        {phase === 'fight' && match && (
          <Battle
            key={match.key}
            parts={save.parts}
            assembly={save.assembly}
            player={match.player}
            enemy={match.enemy}
            level={match.level}
            levelNumber={match.levelNumber}
            rivetLevel={match.levelNumber}
            reward={match.reward}
            weapons={weapons}
            bonus={bonus}
            items={save.items}
            muted={muted}
            onEnd={endBattle}
            onUseItem={(id) => setSave((current) => spendItem(current, id))}
            onLoot={(id) => setSave((current) => addItem(current, id))}
            onExit={() => {
              setMatch(null)
              setPhase('repair')
            }}
          />
        )}
      </main>

      {phase !== 'fight' && (
        <footer className="dock">
          {phase === 'pit' && (
            <div className="dock-row">
              <button type="button" className="shop-launch" data-testid="dock-shop" onClick={() => setPhase('shop')}>Part shop</button>
              <button type="button" className="deploy" data-testid="deploy" onClick={deploy}>
                <span>{ready ? (opponent.rematch ? 'Defend your title' : 'Enter the battle') : 'Build Rivet first'}</span>
                <small>
                  {ready
                    ? `${opponent.rematch ? 'Rematch' : `Battle ${opponent.number}`} · ${opponent.level.name} · win ${opponent.level.reward} money`
                    : blockers[0]}
                </small>
              </button>
            </div>
          )}
          {phase === 'shop' && (
            <button type="button" className="deploy" onClick={() => setPhase(ready ? 'pit' : 'build')}>Back to the bench</button>
          )}
          {phase === 'build' && (
            <div className="dock-row">
              <button type="button" className="shop-launch" data-testid="dock-shop" onClick={() => setPhase('shop')}>Part shop</button>
              <button type="button" className="deploy" data-testid="build-done" onClick={() => setPhase('pit')}>
                {ready ? 'Rivet is ready' : 'Back to the pit'}
              </button>
            </div>
          )}
          {phase === 'repair' && (
            <button type="button" className="deploy" onClick={() => setPhase('pit')}>Back to the pit</button>
          )}
        </footer>
      )}
    </div>
  )
}

function Pit({
  save,
  stats,
  ready,
  blockers,
  opponent,
  levelNumber,
  rematch,
  outlook,
  bestPower,
}: {
  save: Save
  stats: ReturnType<typeof playerStats>
  ready: boolean
  blockers: string[]
  opponent: LevelDef
  levelNumber: number
  rematch: boolean
  outlook: Outlook
  bestPower: number
}) {
  const yourHit = expectedHit(bestPower, opponent.armor)
  const theirHit = expectedHit(opponent.power, stats.armor)
  return (
    <div className="garage">
      {!ready && (
        <ol className="primer">
          <li>The shop gave you a starter pile of parts.</li>
          <li>On the bench, pick each part up and fasten it. Turn Rivet to see the sockets.</li>
          <li>Win money, buy better parts, and pay to repair what the fight breaks.</li>
        </ol>
      )}
      <div className="garage-grid">
        <section className="panel bay">
          <div className="bay-stage">
            <Showcase look={playerLook(save.parts, save.assembly)} />
          </div>
          <div className="bay-copy">
            <h2>Rivet</h2>
            <p>{ready ? 'Built and wired' : blockers[0]}</p>
          </div>
          <div className="meters">
            <Meter label="Health" value={stats.hp} max={120} testId="stat-hp" />
            <Meter label="Power" value={stats.power} max={40} testId="stat-power" />
            <Meter label="Armor" value={stats.armor} max={12} testId="stat-armor" />
            <Meter label="Speed" value={stats.speed} max={20} testId="stat-speed" />
            <Meter label="Smarts" value={stats.intellect} max={24} testId="stat-intellect" />
          </div>
          <ul className="part-pills">
            {installedUids(save.assembly).map((uid) => {
              const part = partByUid(save.parts, uid)
              if (!part) return null
              return (
                <li key={uid} className={part.durability <= 30 ? 'bad' : ''}>
                  <PartIcon id={part.id} size={32} />
                  {catalog(part.id).name}
                  <b>{part.durability}%</b>
                </li>
              )
            })}
          </ul>
          <p className="fine">Intelligence raises the chance to hit and to dodge. A smarter processor also picks the right weapon.</p>
        </section>
        <section className="panel opponent">
          <div className="opponent-head">
            <div className="preview">
              <Showcase look={enemyLook(opponent.kind, opponent.paint)} />
            </div>
            <div>
              <p className="eyebrow">{rematch ? 'Title rematch' : `Next fight · ${levelNumber} of ${LEVELS.length}`}</p>
              <h2>{opponent.name}</h2>
              <p>{opponent.title}</p>
              <p className={`outlook ${outlook}`} data-testid="outlook">
                {outlook === 'favored' ? 'You are favored' : outlook === 'even' ? 'Close fight' : 'Underdog'}
              </p>
            </div>
          </div>
          <dl className="mini-stats">
            <div><dt>Health</dt><dd>{opponent.hp}</dd></div>
            <div><dt>Power</dt><dd>{opponent.power}</dd></div>
            <div><dt>Armor</dt><dd>{opponent.armor}</dd></div>
            <div><dt>Speed</dt><dd>{opponent.speed}</dd></div>
            <div><dt>Smarts</dt><dd>{opponent.intellect}</dd></div>
          </dl>
          <p className="compare">
            Your best weapon hits for about {yourHit}. Theirs hits for about {theirHit}. Your smarts are {stats.intellect}. Theirs are {opponent.intellect}.
          </p>
          <p className="reward">Win pays <strong>{opponent.reward} money</strong></p>
          <p className="fine">{outlookCopy(outlook)}</p>
        </section>
      </div>
    </div>
  )
}

function Meter({ label, value, max, testId }: { label: string; value: number; max: number; testId: string }) {
  const width = max <= 0 ? 0 : Math.min(100, (value / max) * 100)
  return (
    <div className="meter">
      <span>{label}</span>
      <div className="meter-track"><div style={{ width: `${width}%` }} /></div>
      <strong data-testid={testId}>{value}</strong>
    </div>
  )
}

export default App
