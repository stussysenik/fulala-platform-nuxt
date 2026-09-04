/**
 * autofit — fit a locked, print-like composition into its frame, measured in
 * real pixels. Faithful port of the reference $lib/canvas/autofit.ts.
 *
 * Containment is an invariant of the renderer: rendered state must never
 * overflow its frame, so the export/TV never crops and never truncates.
 *   • content shorter than the frame → leave it to flex distribution (scale 1).
 *   • content taller than the frame → scale the whole block down uniformly so
 *     the entire export fits, preserving print proportions. Never clips.
 *
 * Measures frame.clientHeight vs the content's natural scrollHeight and re-runs
 * on any size/content change (ResizeObserver + MutationObserver + image load).
 * Pass `{ enabled: false }` for free-placement canvas mode.
 */
export interface AutofitOptions {
  enabled?: boolean
}

export function autofit(node: HTMLElement, options: AutofitOptions = {}) {
  const frame = node.parentElement
  if (!frame) return

  let enabled = options.enabled !== false
  let raf = 0
  let busy = false

  const clear = () => {
    node.style.transform = ''
    node.style.height = ''
    node.style.transformOrigin = ''
  }

  const fit = () => {
    raf = 0
    if (!enabled) {
      clear()
      return
    }
    busy = true
    node.style.transform = 'none'
    node.style.height = '100%'
    const frameH = frame.clientHeight
    const natH = node.scrollHeight
    if (frameH > 0 && natH > frameH + 1) {
      node.style.height = `${natH}px`
      node.style.transformOrigin = 'top center'
      node.style.transform = `scale(${frameH / natH})`
    }
    requestAnimationFrame(() => {
      busy = false
    })
  }

  const schedule = () => {
    if (busy || raf) return
    raf = requestAnimationFrame(fit)
  }

  const ro = new ResizeObserver(schedule)
  ro.observe(frame)
  ro.observe(node)
  const mo = new MutationObserver(schedule)
  mo.observe(node, { childList: true, subtree: true, characterData: true })
  node.addEventListener('load', schedule, true)
  if (typeof window !== 'undefined') window.addEventListener('load', schedule)

  schedule()

  return {
    update(next: AutofitOptions = {}) {
      const nextEnabled = next.enabled !== false
      if (nextEnabled === enabled) return
      enabled = nextEnabled
      if (!enabled) clear()
      schedule()
    },
    destroy() {
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect()
      mo.disconnect()
      node.removeEventListener('load', schedule, true)
      if (typeof window !== 'undefined') window.removeEventListener('load', schedule)
    },
  }
}
