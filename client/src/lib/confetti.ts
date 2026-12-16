import confetti from 'canvas-confetti'

export function celebrate() {
  const defaults = { disableForReducedMotion: true, zIndex: 100, ticks: 250 }
  confetti({ ...defaults, particleCount: 120, spread: 80, origin: { y: 0.6 } })
  setTimeout(() => confetti({ ...defaults, particleCount: 60, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } }), 200)
  setTimeout(() => confetti({ ...defaults, particleCount: 60, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } }), 200)
}
