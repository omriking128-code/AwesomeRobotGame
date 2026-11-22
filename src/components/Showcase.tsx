import { useEffect, useRef } from 'react'
import { BattleStage } from '../workbench/battle'
import type { Look } from '../workbench/robotModel'

export function Showcase({ look }: { look: Look }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<BattleStage | null>(null)
  const key = JSON.stringify(look)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const stage = new BattleStage(canvas, 'showcase')
    stageRef.current = stage
    return () => {
      stage.dispose()
      stageRef.current = null
    }
  }, [])

  useEffect(() => {
    void stageRef.current?.setFighter('player', look)
  }, [key])

  return <canvas ref={canvasRef} className="showcase-canvas" aria-hidden="true" />
}
