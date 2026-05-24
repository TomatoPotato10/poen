"use client"

import { useRef, useEffect, useCallback, useState } from "react"

interface ControlPoint {
  x: number
  y: number
  ox: number // original x
  oy: number // original y
  vx: number // velocity x
  vy: number // velocity y
}

// Define the "3" as bezier curve segments
// Each segment: [startX, startY, cp1X, cp1Y, cp2X, cp2Y, endX, endY]
// This traces the spine of a proper numeral 3
const BEZIER_SEGMENTS: [number, number, number, number, number, number, number, number][] = [
  // Top horizontal bar curving right
  [50, 60, 80, 30, 140, 20, 180, 30],
  // Top curve going down to middle
  [180, 30, 230, 45, 240, 100, 200, 140],
  // Curve into middle point
  [200, 140, 170, 170, 150, 175, 140, 190],
  // Middle to bottom curve start
  [140, 190, 160, 200, 200, 210, 220, 250],
  // Bottom large curve
  [220, 250, 250, 300, 230, 380, 160, 400],
  // Bottom curve finishing left
  [160, 400, 100, 420, 40, 380, 50, 330],
]

// Flatten bezier segments into control points for physics
function extractPoints(): [number, number][] {
  const points: [number, number][] = []
  
  for (let i = 0; i < BEZIER_SEGMENTS.length; i++) {
    const seg = BEZIER_SEGMENTS[i]
    if (i === 0) {
      points.push([seg[0], seg[1]]) // start point
    }
    points.push([seg[2], seg[3]]) // control point 1
    points.push([seg[4], seg[5]]) // control point 2
    points.push([seg[6], seg[7]]) // end point
  }
  
  return points
}

const ORIGINAL_POINTS = extractPoints()

// Spring physics constants
const STIFFNESS = 0.06
const DAMPING = 0.82
const MASS = 1.0
const INFLUENCE_RADIUS = 150
const DRAG_STRENGTH = 0.8
const PROPAGATION_FACTOR = 0.3

export function SoftBodyThree() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pointsRef = useRef<ControlPoint[]>([])
  const isDraggingRef = useRef(false)
  const dragPointRef = useRef({ x: 0, y: 0 })
  const lastDragRef = useRef({ x: 0, y: 0, time: 0 })
  const velocityRef = useRef({ x: 0, y: 0 })
  const rafRef = useRef<number>(0)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [hasInteracted, setHasInteracted] = useState(false)
  const scaleRef = useRef(1)
  const offsetRef = useRef({ x: 0, y: 0 })

  const initializePoints = useCallback(() => {
    const scale = Math.min(window.innerWidth, window.innerHeight) / 520
    const offsetX = window.innerWidth / 2 - 145 * scale
    const offsetY = window.innerHeight / 2 - 220 * scale

    scaleRef.current = scale
    offsetRef.current = { x: offsetX, y: offsetY }

    pointsRef.current = ORIGINAL_POINTS.map(([x, y]) => ({
      x: x * scale + offsetX,
      y: y * scale + offsetY,
      ox: x * scale + offsetX,
      oy: y * scale + offsetY,
      vx: 0,
      vy: 0,
    }))

    setSize({ width: window.innerWidth, height: window.innerHeight })
  }, [])

  useEffect(() => {
    initializePoints()
  }, [initializePoints])

  useEffect(() => {
    const handleResize = () => initializePoints()
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [initializePoints])

  const simulate = useCallback(() => {
    const points = pointsRef.current

    for (let i = 0; i < points.length; i++) {
      const point = points[i]

      // Spring force towards original position
      const dx = point.ox - point.x
      const dy = point.oy - point.y

      const fx = dx * STIFFNESS
      const fy = dy * STIFFNESS

      point.vx += fx / MASS
      point.vy += fy / MASS

      // Neighbor propagation for wave-like motion
      if (i > 0) {
        const prev = points[i - 1]
        point.vx += (prev.x - prev.ox) * PROPAGATION_FACTOR * 0.015
        point.vy += (prev.y - prev.oy) * PROPAGATION_FACTOR * 0.015
      }
      if (i < points.length - 1) {
        const next = points[i + 1]
        point.vx += (next.x - next.ox) * PROPAGATION_FACTOR * 0.015
        point.vy += (next.y - next.oy) * PROPAGATION_FACTOR * 0.015
      }

      point.vx *= DAMPING
      point.vy *= DAMPING

      point.x += point.vx
      point.y += point.vy
    }

    // Apply drag influence
    if (isDraggingRef.current) {
      const dragX = dragPointRef.current.x
      const dragY = dragPointRef.current.y
      const velX = velocityRef.current.x
      const velY = velocityRef.current.y

      for (const point of points) {
        const dx = dragX - point.x
        const dy = dragY - point.y
        const dist = Math.sqrt(dx * dx + dy * dy)

        if (dist < INFLUENCE_RADIUS) {
          const influence = Math.pow(1 - dist / INFLUENCE_RADIUS, 2.5) * DRAG_STRENGTH
          point.x += velX * influence
          point.y += velY * influence
          
          // Direct pull
          point.vx += dx * 0.008 * influence
          point.vy += dy * 0.008 * influence
        }
      }
    }
  }, [])

  const render = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx || pointsRef.current.length === 0) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)

    simulate()

    const points = pointsRef.current

    // Draw thick stroke path
    ctx.beginPath()
    ctx.moveTo(points[0].x, points[0].y)

    // Draw bezier curves through the points
    let idx = 1
    for (let i = 0; i < BEZIER_SEGMENTS.length; i++) {
      const cp1 = points[idx]
      const cp2 = points[idx + 1]
      const end = points[idx + 2]
      ctx.bezierCurveTo(cp1.x, cp1.y, cp2.x, cp2.y, end.x, end.y)
      idx += 3
    }

    ctx.strokeStyle = "#0a0a0a"
    ctx.lineWidth = 55 * scaleRef.current
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.stroke()

    rafRef.current = requestAnimationFrame(render)
  }, [simulate])

  useEffect(() => {
    if (size.width > 0) {
      rafRef.current = requestAnimationFrame(render)
    }
    return () => cancelAnimationFrame(rafRef.current)
  }, [render, size])

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return

    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    // Check proximity to shape
    const points = pointsRef.current
    let nearShape = false
    for (const point of points) {
      const dx = x - point.x
      const dy = y - point.y
      if (Math.sqrt(dx * dx + dy * dy) < INFLUENCE_RADIUS * 1.2) {
        nearShape = true
        break
      }
    }

    if (nearShape) {
      isDraggingRef.current = true
      dragPointRef.current = { x, y }
      lastDragRef.current = { x, y, time: Date.now() }
      velocityRef.current = { x: 0, y: 0 }

      // Initial squish
      for (const point of points) {
        const dx = x - point.x
        const dy = y - point.y
        const dist = Math.sqrt(dx * dx + dy * dy)
        if (dist < INFLUENCE_RADIUS * 0.8) {
          const influence = Math.pow(1 - dist / (INFLUENCE_RADIUS * 0.8), 2) * 0.4
          const angle = Math.atan2(point.y - y, point.x - x)
          point.vx += Math.cos(angle) * 12 * influence
          point.vy += Math.sin(angle) * 12 * influence
        }
      }

      try {
        ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
      } catch {
        // Pointer may not be active (e.g., synthetic events)
      }
    }
  }, [])

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDraggingRef.current) return

    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return

    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const now = Date.now()
    const dt = Math.max(now - lastDragRef.current.time, 1)

    const rawVx = ((x - lastDragRef.current.x) / dt) * 16
    const rawVy = ((y - lastDragRef.current.y) / dt) * 16

    velocityRef.current.x = velocityRef.current.x * 0.5 + rawVx * 0.5
    velocityRef.current.y = velocityRef.current.y * 0.5 + rawVy * 0.5

    dragPointRef.current = { x, y }
    lastDragRef.current = { x, y, time: now }
  }, [])

  const handlePointerUp = useCallback(() => {
    if (!isDraggingRef.current) return

    isDraggingRef.current = false

    const vx = velocityRef.current.x
    const vy = velocityRef.current.y
    const speed = Math.sqrt(vx * vx + vy * vy)

    if (speed > 3) {
      const points = pointsRef.current
      const dragX = dragPointRef.current.x
      const dragY = dragPointRef.current.y

      for (const point of points) {
        const dx = dragX - point.x
        const dy = dragY - point.y
        const dist = Math.sqrt(dx * dx + dy * dy)

        if (dist < INFLUENCE_RADIUS * 1.5) {
          const influence = Math.pow(1 - dist / (INFLUENCE_RADIUS * 1.5), 2)
          point.vx += vx * 0.4 * influence
          point.vy += vy * 0.4 * influence
        }
      }
    }
  }, [])

  return (
    <div className="fixed inset-0 bg-white overflow-hidden touch-none select-none">
      <canvas
        ref={canvasRef}
        width={size.width}
        height={size.height}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        style={{ touchAction: "none" }}
      />
    </div>
  )
}
