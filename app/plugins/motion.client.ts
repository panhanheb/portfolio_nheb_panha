import type { Directive } from 'vue'

/**
 * Small motion helpers for the public site.
 *
 *  v-tilt    3D tilt + cursor spotlight on cards (mouse/pen only, never on touch).
 *  v-reveal  adds `is-revealed` when the element scrolls into view; optional delay in ms:
 *            v-reveal or v-reveal="150"
 *
 * Both do nothing for visitors who ask for reduced motion.
 */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

type TiltEl = HTMLElement & { __tilt?: { move: (e: PointerEvent) => void; enter: (e: PointerEvent) => void; leave: () => void } }

const tilt: Directive<TiltEl, number | undefined> = {
  mounted(el, binding) {
    if (reducedMotion()) return
    const max = binding.value ?? 6 // degrees
    el.classList.add('tilt-card')
    let frame = 0

    const enter = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      // Cards use a staggered transition-delay for the scroll reveal; drop it so the tilt is instant.
      el.style.transitionDelay = '0ms'
      el.style.transition = 'transform 0.18s ease-out, border-color 0.2s, box-shadow 0.3s'
      el.style.willChange = 'transform'
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        const x = (e.clientX - r.left) / r.width // 0..1
        const y = (e.clientY - r.top) / r.height
        el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`)
        el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`)
        el.style.transform = `perspective(900px) rotateX(${((0.5 - y) * max).toFixed(2)}deg) rotateY(${((x - 0.5) * max).toFixed(2)}deg) translateY(-4px)`
      })
    }
    const leave = () => {
      cancelAnimationFrame(frame)
      el.style.transition = 'transform 0.5s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s, box-shadow 0.3s'
      el.style.transform = ''
      el.style.willChange = ''
    }

    el.__tilt = { move, enter, leave }
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
  },
  beforeUnmount(el) {
    if (!el.__tilt) return
    el.removeEventListener('pointerenter', el.__tilt.enter)
    el.removeEventListener('pointermove', el.__tilt.move)
    el.removeEventListener('pointerleave', el.__tilt.leave)
  }
}

type RevealEl = HTMLElement & { __reveal?: IntersectionObserver }

const reveal: Directive<RevealEl, number | string | undefined> = {
  mounted(el, binding) {
    el.classList.add('motion-reveal')
    const delay = Number(binding.value) || 0
    if (delay) el.style.setProperty('--reveal-delay', `${delay}ms`)
    if (reducedMotion()) {
      el.classList.add('is-revealed')
      return
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some(e => e.isIntersecting)) {
        el.classList.add('is-revealed')
        io.disconnect()
      }
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' })
    io.observe(el)
    el.__reveal = io
  },
  beforeUnmount(el) {
    el.__reveal?.disconnect()
  }
}

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive('tilt', tilt)
  nuxtApp.vueApp.directive('reveal', reveal)
})
