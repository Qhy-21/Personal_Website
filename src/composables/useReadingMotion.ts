import { onMounted, onBeforeUnmount, type Ref } from 'vue'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

export function useReadingMotion(reader: Ref<HTMLElement | null>) {
  let lenis: Lenis | undefined
  let preference: MediaQueryList | undefined

  function syncPreference() {
    lenis?.destroy()
    lenis = undefined
    reader.value?.style.removeProperty('--reading-skew')
    if (preference?.matches) return

    lenis = new Lenis({ lerp: 0.06, syncTouch: true, syncTouchLerp: 0.06, autoRaf: true })
    lenis.on('scroll', ({ velocity }) => {
      // Lenis reports signed movement; cap the angle in both directions.
      const angle = Math.max(-7, Math.min(7, velocity * 0.32))
      reader.value?.style.setProperty('--reading-skew', `${angle.toFixed(2)}deg`)
    })
  }

  onMounted(() => {
    preference = matchMedia('(prefers-reduced-motion: reduce)')
    preference.addEventListener('change', syncPreference)
    syncPreference()
  })
  onBeforeUnmount(() => {
    preference?.removeEventListener('change', syncPreference)
    lenis?.destroy()
    reader.value?.style.removeProperty('--reading-skew')
  })
}
