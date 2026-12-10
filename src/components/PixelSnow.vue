<script setup lang="ts">
import { onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { mountPixelSnow } from '../effects/pixelSnow.js'
import { pixelSnowConfig } from '../config/pixelSnow'

const props = defineProps<{ theme: 'light' | 'dark' }>()
const canvasRef = shallowRef<HTMLCanvasElement | null>(null)

let motion: MediaQueryList | undefined
let renderer: ReturnType<typeof mountPixelSnow>

function palette() {
  return {
    color: pixelSnowConfig.colors[props.theme],
    lightMode: props.theme === 'light',
  }
}

function syncMotion() {
  const canvas = canvasRef.value
  if (!canvas) return
  if (renderer) renderer.setPaused(motion?.matches ?? false)
  else if (!motion?.matches) renderer = mountPixelSnow(canvas, { ...pixelSnowConfig.settings, ...palette() })
}

function onContextLost(event: Event) {
  event.preventDefault()
  renderer?.dispose()
  renderer = undefined
}

// Render the new palette before the site's theme wipe takes its snapshot.
watch(() => props.theme, () => {
  if (!renderer) return
  const { color, lightMode } = palette()
  renderer.setPalette(color, lightMode)
}, { flush: 'post' })

onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  motion.addEventListener('change', syncMotion)
  syncMotion()
})

onUnmounted(() => {
  motion?.removeEventListener('change', syncMotion)
  renderer?.dispose()
})
</script>

<template>
  <canvas ref="canvasRef" class="pixel-snow" aria-hidden="true"
    @webglcontextlost="onContextLost" @webglcontextrestored="syncMotion"></canvas>
</template>

<style scoped>
.pixel-snow { position: absolute; inset: 0; display: block; width: 100%; height: 100%; pointer-events: none; }
@media (prefers-reduced-motion: reduce) { .pixel-snow { display: none; } }
</style>
