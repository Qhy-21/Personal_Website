<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick, inject } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { listEntries } from '../composables/useJournal.js'
import { defaultEntries } from '../data/journal/journalConfig.js'
import MarkdownBody from '../components/journal/MarkdownBody.vue'
import SiteIcon from '../components/SiteIcon.vue'
import { useDialog } from '../composables/useDialog.ts'

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n()
const compactHeader = inject('readingHeaderCompact', ref(false))

const COLLAPSE_DISTANCE = 96
const EXPAND_DISTANCE = 48
const TOP_BUFFER = 32
let scrollTurn = 0
let essayJump = null

const category = computed(() => {
  if (route.path.includes('/articles')) return 'articles'
  if (route.path.includes('/essays')) return 'essays'
  if (route.path.includes('/poems')) return 'poems'
  return null
})

const slug = computed(() => route.params.slug || null)

const content = ref('')
const entries = ref([])
const loading = ref(false)
const mobileSidebarOpen = ref(false)
const { dialogRef } = useDialog(mobileSidebarOpen)

function entryHref(entry) {
  return `/journal/${category.value}/${entry.slug}`
}

function entryDisplayTitle(entry) {
  if (locale.value !== 'en') return entry.title
  if (entry.titleEn) return entry.titleEn
  const numberedTitle = entry.title.match(/^第(\d+)篇$/)
  return numberedTitle ? `Entry ${numberedTitle[1]}` : entry.title
}

function navigateEntry(event, entry) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  event.preventDefault()
  goToEntry(entry)
}

function scrollBehavior() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
}

// ===== 随笔模式：全部铺开 + 目录滚动联动 =====
const isEssayMode = computed(() => category.value === 'essays')
const essayRefs = ref([])
const activeEssaySlug = ref('')

// 统一的高亮判断（随笔模式用滚动位置，其他模式用路由 slug）
const activeSlug = computed(() =>
  isEssayMode.value ? activeEssaySlug.value : slug.value
)

function setEssayRef(el, idx) {
  if (el) essayRefs.value[idx] = el
}

const categoryTitle = computed(() => {
  if (category.value === 'articles') return t('journal.articles')
  if (category.value === 'essays') return t('journal.essays')
  if (category.value === 'poems') return t('journal.poems')
  return ''
})

const currentIndex = computed(() => {
  if (!slug.value || entries.value.length === 0) return -1
  return entries.value.findIndex((e) => e.slug === slug.value)
})

const prevEntry = computed(() => {
  if (currentIndex.value <= 0) return null
  return entries.value[currentIndex.value - 1]
})

const nextEntry = computed(() => {
  if (currentIndex.value < 0 || currentIndex.value >= entries.value.length - 1) return null
  return entries.value[currentIndex.value + 1]
})

const entryMeta = computed(() => {
  if (!slug.value) return null
  return entries.value.find((e) => e.slug === slug.value) || null
})

const entryTitle = computed(() => {
  if (!entryMeta.value) return ''
  return entryDisplayTitle(entryMeta.value)
})

// 随笔不展示上一篇/下一篇（已全部铺开）
const showPager = computed(() => !isEssayMode.value)

// 按 journalConfig 配置解析出目标文章（支持标题/序号），匹配不到回退第一篇
function resolveDefaultEntry(list) {
  const configured = defaultEntries[category.value]
  if (configured !== '' && configured != null) {
    let found = null
    if (typeof configured === 'number') {
      found = list[configured - 1]
    } else {
      const trimmed = String(configured).trim()
      if (/^\d+$/.test(trimmed)) {
        found = list[Number(trimmed) - 1]
      } else {
        found = list.find((e) => e.title === trimmed)
      }
    }
    if (found) return found
  }
  return list[0]
}

function clampScrollTop(top) {
  // Ignore rubber-band overscroll at either end of the page.
  const { scrollHeight, clientHeight } = document.documentElement
  return Math.max(0, Math.min(top, scrollHeight - clientHeight))
}

function finishEssayJump() {
  if (!essayJump) return
  essayJump = null
  scrollTurn = clampScrollTop(window.scrollY)
}

function onScrollKey(event) {
  if (essayJump && ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) finishEssayJump()
}

function updateReadingHeader() {
  const top = clampScrollTop(window.scrollY)
  if (essayJump) {
    scrollTurn = top
    if (Math.abs(top - essayJump.top) <= 2 || performance.now() >= essayJump.deadline) essayJump = null
    return
  }
  if (mobileSidebarOpen.value || document.activeElement?.closest('#site-navigation')) {
    scrollTurn = top
    return
  }
  if (top <= TOP_BUFFER) {
    compactHeader.value = false
    scrollTurn = 0
    return
  }
  // Track distance from the most recent high/low point, not one scroll event.
  scrollTurn = compactHeader.value ? Math.max(scrollTurn, top) : Math.min(scrollTurn, top)
  const change = compactHeader.value ? scrollTurn - top >= EXPAND_DISTANCE : top - scrollTurn >= COLLAPSE_DISTANCE
  if (change) {
    compactHeader.value = !compactHeader.value
    scrollTurn = top
  }
}

function scrollToEssay(index, behavior) {
  const target = essayRefs.value[index]
  if (!target) return
  const header = document.querySelector('.site-header')
  const content = header?.querySelector('.site-header-content')
  const stickyBottom = content ? content.getBoundingClientRect().height + (parseFloat(getComputedStyle(header).top) || 0) : 0
  const top = clampScrollTop(window.scrollY + target.getBoundingClientRect().top - stickyBottom - 20)
  // A contents jump should keep the header height used to align its target.
  essayJump = behavior === 'smooth' && Math.abs(top - window.scrollY) > 2
    ? { top, deadline: performance.now() + 1200 }
    : null
  window.scrollTo({ top, behavior })
  scrollTurn = clampScrollTop(window.scrollY)
}

async function load() {
  if (!category.value) return
  compactHeader.value = false
  essayJump = null
  scrollTurn = clampScrollTop(window.scrollY)
  loading.value = true
  try {
    entries.value = listEntries(category.value)
    if (entries.value.length === 0) {
      content.value = ''
      return
    }

    // 随笔模式：全部铺开，按配置定位到推荐篇（滚动 + 高亮）
    if (isEssayMode.value) {
      const target = resolveDefaultEntry(entries.value)
      activeEssaySlug.value = target.slug
      // 等 DOM 渲染完再滚动到对应随笔
      nextTick(() => scrollToEssay(entries.value.indexOf(target), 'instant'))
      return
    }

    // 其他模式：单篇展示，无 slug 时按配置跳转
    if (!slug.value) {
      const target = resolveDefaultEntry(entries.value)
      router.replace(`/journal/${category.value}/${target.slug}`)
      return
    }
    const entry = entries.value.find((e) => e.slug === slug.value)
    content.value = entry?.body || ''
  } finally {
    loading.value = false
  }
}

function goToEntry(e) {
  mobileSidebarOpen.value = false
  if (isEssayMode.value) {
    // 随笔模式：平滑滚动到对应随笔
    scrollToEssay(entries.value.findIndex((item) => item.slug === e.slug), scrollBehavior())
  } else {
    router.push(`/journal/${category.value}/${e.slug}`)
    window.scrollTo({ top: 0, behavior: scrollBehavior() })
  }
}

const reader = ref(null)
const progress = ref(0)
const showProgress = computed(() => isEssayMode.value ? entries.value.length > 0 : Boolean(content.value))
let progressFrame = 0
let readerObserver

function updateProgress() {
  progressFrame = 0
  let body = reader.value?.querySelector('.markdown-body')
  if (body) updateReadingHeader()
  if (isEssayMode.value && body) {
    // Use the same reading line for the active essay and the directory.
    const line = (document.querySelector('.site-header-content')?.getBoundingClientRect().bottom ?? 0) + 24
    let low = 0
    let high = entries.value.length
    while (low < high) {
      const mid = (low + high) >>> 1
      if ((essayRefs.value[mid]?.getBoundingClientRect().top ?? Infinity) <= line) low = mid + 1
      else high = mid
    }
    const index = Math.max(0, low - 1)
    activeEssaySlug.value = entries.value[index]?.slug ?? ''
    body = essayRefs.value[index]?.querySelector('.markdown-body')
  }
  if (!body) {
    progress.value = 0
    return
  }
  const { top, height } = body.getBoundingClientRect()
  progress.value = height > 0
    ? Math.floor(100 * Math.max(0, Math.min(1, (window.innerHeight - top) / height)))
    : 0
}

function scheduleProgress() {
  if (!progressFrame) progressFrame = requestAnimationFrame(updateProgress)
}

onMounted(() => {
  readerObserver = new ResizeObserver(scheduleProgress)
  const headerContent = document.querySelector('.site-header-content')
  if (headerContent) readerObserver.observe(headerContent)
  document.addEventListener('scrollend', finishEssayJump)
  window.addEventListener('wheel', finishEssayJump, { passive: true })
  window.addEventListener('touchmove', finishEssayJump, { passive: true })
  window.addEventListener('keydown', onScrollKey)
  window.addEventListener('scroll', scheduleProgress, { passive: true })
  window.addEventListener('resize', scheduleProgress)
  scheduleProgress()
})
watch(reader, (element, previous) => {
  if (previous) readerObserver?.unobserve(previous)
  if (element) readerObserver?.observe(element)
  scheduleProgress()
}, { flush: 'post' })
watch([content, entries, slug], scheduleProgress, { flush: 'post' })
onBeforeUnmount(() => {
  compactHeader.value = false
  readerObserver?.disconnect()
  document.removeEventListener('scrollend', finishEssayJump)
  window.removeEventListener('wheel', finishEssayJump)
  window.removeEventListener('touchmove', finishEssayJump)
  window.removeEventListener('keydown', onScrollKey)
  window.removeEventListener('scroll', scheduleProgress)
  window.removeEventListener('resize', scheduleProgress)
  cancelAnimationFrame(progressFrame)
})

onMounted(load)
watch(() => route.fullPath, load)
</script>

<template>
  <Teleport to="#reading-header-slot">
    <div class="reader-toolbar" :class="{ 'is-compact': compactHeader }">
      <div v-if="showProgress" class="reading-progress" role="progressbar" :aria-label="locale === 'en' ? 'Reading progress' : '正文阅读进度'" :aria-valuenow="progress" aria-valuemin="0" aria-valuemax="100">
        <span class="reading-progress-track" aria-hidden="true"><span :style="{ width: `${progress}%` }"></span></span>
        <span class="reading-progress-value" aria-hidden="true">{{ progress }}%</span>
      </div>
      <nav class="detail-nav" :aria-label="locale === 'en' ? 'Reading location' : '阅读位置'">
        <router-link to="/journal" class="reader-back"><SiteIcon name="arrow-left" />{{ t('journal.backToJournal') }}</router-link>
        <span v-if="categoryTitle" class="detail-breadcrumb">
          <span aria-hidden="true">/</span>
          <span class="breadcrumb-current">{{ categoryTitle }}</span>
          <template v-if="entryTitle">
            <span aria-hidden="true">/</span>
            <span class="breadcrumb-entry" aria-current="page">{{ entryTitle }}</span>
          </template>
        </span>
      </nav>
    </div>
  </Teleport>
  <div class="journal-detail">
    <!-- Loading -->
    <div v-if="loading" class="detail-loading">
      <p>{{ t('site.loading') }}</p>
    </div>

    <!-- Empty -->
    <div v-else-if="entries.length === 0" class="detail-empty">
      <h1>{{ categoryTitle }}</h1>
      <p>{{ t('journal.noContent') }}</p>
    </div>

    <!-- ===== Reader Layout ===== -->
    <div v-else class="reader-layout">
      <!-- Left: 全部文章目录 -->
      <aside class="article-sidebar">
        <div class="sidebar-header">
          <span class="sidebar-title">{{ categoryTitle }}</span>
          <span class="sidebar-count">{{ entries.length }} {{ locale === 'en' ? 'entries' : '篇' }}</span>
        </div>
        <nav class="sidebar-nav">
          <a
            v-for="(entry, idx) in entries"
            :key="entry.slug"
            :href="entryHref(entry)"
            :aria-current="entry.slug === activeSlug ? 'page' : undefined"
            class="sidebar-item"
            :class="{ 'sidebar-item--active': entry.slug === activeSlug }"
            @click="navigateEntry($event, entry)"
          >
            <span class="sidebar-num">{{ String(idx + 1).padStart(2, '0') }}</span>
            <span class="sidebar-info">
              <span class="sidebar-entry-title">{{
                entryDisplayTitle(entry)
              }}</span>
              <span v-if="entry.date" class="sidebar-entry-date">{{ entry.date }}</span>
            </span>
          </a>
        </nav>
      </aside>

      <!-- Right: 文章内容 -->
      <div ref="reader" class="reader-main">
        <div class="reading-eyebrow"><span>QHY / {{ category === 'poems' ? 'POETRY' : category === 'essays' ? 'FRAGMENTS' : 'STORIES' }}</span><span v-if="entryMeta?.date">{{ entryMeta.date }}</span></div>
        <!-- 随笔模式：全部铺开，序号 + 正文 -->
        <template v-if="isEssayMode">
          <h1 class="essay-collection-title">{{ categoryTitle }}</h1>
          <div
            v-for="(entry, idx) in entries"
            :key="entry.slug"
            :ref="(el) => setEssayRef(el, idx)"
            class="essay-block"
          >
            <div class="essay-number">{{ idx + 1 }}</div>
            <MarkdownBody :content="entry.rawBody" category="essays" />
          </div>
        </template>

        <!-- 其他模式：单篇展示 -->
        <template v-else>
          <MarkdownBody :content="content" :category="category" />

          <!-- Prev / Next -->
          <nav v-if="showPager && (prevEntry || nextEntry)" class="entry-pager">
            <button
              v-if="prevEntry"
              type="button"
              class="btn btn-ghost btn-sm entry-pager-btn entry-pager-btn--prev"
              @click="goToEntry(prevEntry)"
            >
              <span class="pager-label">{{ locale === 'en' ? 'Previous entry' : '上一篇' }}</span>
              <span class="pager-title">
                &larr; {{ entryDisplayTitle(prevEntry) }}
              </span>
            </button>
            <span v-else class="entry-pager-spacer"></span>
            <button
              v-if="nextEntry"
              type="button"
              class="btn btn-ghost btn-sm entry-pager-btn entry-pager-btn--next"
              @click="goToEntry(nextEntry)"
            >
              <span class="pager-label">{{ locale === 'en' ? 'Next entry' : '下一篇' }}</span>
              <span class="pager-title">
                {{ entryDisplayTitle(nextEntry) }} &rarr;
              </span>
            </button>
          </nav>
        </template>
      </div>
    </div>

    <!-- ===== Mobile: FAB + overlay ===== -->
    <div v-if="entries.length > 0" class="sidebar-mobile">
      <button type="button" class="sidebar-fab" @click="mobileSidebarOpen = !mobileSidebarOpen" :aria-label="t('journal.toc')" :aria-expanded="mobileSidebarOpen" aria-controls="mobile-reading-contents">
        <SiteIcon name="book" /><span>{{ t('journal.toc') }}</span>
      </button>
      <Teleport to="body">
        <Transition name="sidebar-slide">
          <div v-if="mobileSidebarOpen" class="sidebar-overlay" @click.self="mobileSidebarOpen = false">
            <div id="mobile-reading-contents" ref="dialogRef" class="sidebar-panel" role="dialog" aria-modal="true" :aria-label="t('journal.toc')" tabindex="-1">
              <div class="sidebar-panel-header">
                <span class="sidebar-panel-title">{{ categoryTitle }}</span>
                <button type="button" class="sidebar-panel-close" @click="mobileSidebarOpen = false" :aria-label="locale === 'en' ? 'Close contents' : '关闭目录'"><SiteIcon name="close" /></button>
              </div>
              <nav class="sidebar-panel-nav">
                <a
                  v-for="(entry, idx) in entries"
                  :key="entry.slug"
                  :href="entryHref(entry)"
                  :aria-current="entry.slug === activeSlug ? 'page' : undefined"
                  class="sidebar-item"
                  :class="{ 'sidebar-item--active': entry.slug === activeSlug }"
                  @click="navigateEntry($event, entry)"
                >
                  <span class="sidebar-num">{{ String(idx + 1).padStart(2, '0') }}</span>
                  <span class="sidebar-info">
                    <span class="sidebar-entry-title">{{
                      entryDisplayTitle(entry)
                    }}</span>
                    <span v-if="entry.date" class="sidebar-entry-date">{{ entry.date }}</span>
                  </span>
                </a>
              </nav>
            </div>
          </div>
        </Transition>
      </Teleport>
    </div>
  </div>
</template>

<style scoped>
.reader-toolbar { background: var(--bg-card); border: 1px solid var(--border); border-top: 0; border-radius: 0 0 var(--radius-md) var(--radius-md); box-shadow: var(--shadow-sm); }
.reading-progress { display: flex; align-items: center; gap: 8px; padding: 2px 12px; border-bottom: 1px solid var(--border); }
.reading-progress-track { flex: 1; height: 2px; background: var(--border-strong); }
.reading-progress-track > span { display: block; height: 100%; background: var(--accent); }
.reading-progress-value { color: var(--text-muted); text-align: end; min-width: 4ch; font: 11px/1.1 var(--font-mono); font-variant-numeric: tabular-nums; }

.journal-detail { padding-bottom: 48px; }
.detail-empty h1 { font: 500 34px/1.5 var(--font-display); color: var(--text); margin: 0 0 20px; }
.detail-nav { display: flex; align-items: center; gap: 12px; padding-inline: 14px; }
.reader-back { display: inline-flex; flex: none; align-items: center; gap: 8px; min-height: 44px; color: var(--text); font-size: 14px; white-space: nowrap; }
.reader-back :deep(svg) { width: 18px; height: 18px; }
.reader-back:hover { color: var(--accent); }
.reader-back:focus-visible { outline-offset: 2px; border-radius: var(--radius-sm); }
.detail-breadcrumb { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 13px; color: var(--text-muted); white-space: nowrap; }
.breadcrumb-current { color: var(--text); }
.breadcrumb-entry { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.detail-loading, .detail-empty { text-align: center; padding: 96px 24px; color: var(--text-muted); font-size: 16px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius-lg); }
.detail-empty h1 { font-size: clamp(26px, 3vw, 32px); }
.reader-layout { display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: clamp(32px, 5vw, 72px); align-items: flex-start; }
.article-sidebar { position: sticky; top: var(--header-offset, 112px); max-height: calc(100dvh - var(--header-offset, 112px) - 32px); overflow-y: auto; scrollbar-width: thin; padding-right: 12px; }
.sidebar-header { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 16px; padding: 0 10px 16px; border-bottom: 1px solid var(--border); }
.sidebar-title { font-family: var(--font-display); font-size: 20px; font-weight: 500; color: var(--text); }
.sidebar-count { font-family: var(--font-mono); font-size: 12px; color: var(--text-muted); }
.sidebar-nav, .sidebar-panel-nav { display: flex; flex-direction: column; gap: 6px; }
.sidebar-item { display: flex; gap: 12px; padding: 12px 10px; min-height: 48px; border-radius: var(--radius-sm); border-left: 2px solid transparent; transition: color var(--duration-fast) ease, background var(--duration-fast) ease; text-decoration: none; color: var(--text-muted); }
.sidebar-item:hover { background: var(--bg-elevated); color: var(--text); }
.sidebar-item--active { background: var(--accent-light); border-left-color: var(--accent); }
.sidebar-item:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.sidebar-num { font-family: var(--font-mono); font-size: 11px; color: var(--text-muted); flex-shrink: 0; padding-top: 3px; font-variant-numeric: tabular-nums; }
.sidebar-info { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.sidebar-entry-title { font-size: 14px; line-height: 1.6; color: inherit; overflow-wrap: anywhere; }
.sidebar-item--active .sidebar-entry-title, .sidebar-item--active .sidebar-num { color: var(--accent); font-weight: 600; }
.sidebar-entry-date { font-family: var(--font-mono); font-size: 11px; color: var(--text-muted); }
.reader-main { min-width: 0; padding: clamp(28px, 4vw, 52px); background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-lg); box-shadow: var(--shadow-sm); }
.reading-eyebrow { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 32px; font-family: var(--font-mono); font-size: 11px; letter-spacing: .1em; color: var(--text-muted); }
.reader-main :deep(.markdown-body) {  font-size: 17px; line-height: 1.95; color: var(--text); }
.reader-main :deep(.markdown-body h1) { font-family: var(--font-display); font-size: clamp(24px, 2.5vw, 32px); font-weight: 500; color: var(--text); padding-bottom: 20px; margin-bottom: 28px; line-height: 1.5; letter-spacing: .02em; }
.reader-main :deep(.markdown-body h2), .reader-main :deep(.markdown-body h3) { font-family: var(--font-display); color: var(--text); line-height: 1.6; }
.reader-main :deep(.markdown-body p) { line-height: 2; margin-bottom: 24px; }
.reader-main :deep(.poem-body p) { line-height: 2.25; }
.reader-main :deep(.markdown-body a) { text-decoration: underline; text-underline-offset: 4px; }
.reader-main :deep(.markdown-body pre) { max-width: 100%; }
.essay-collection-title { font-family: var(--font-display); font-size: clamp(24px, 2.5vw, 32px); font-weight: 500; margin: 0 0 32px; line-height: 1.4; }
.essay-block { margin-bottom: 48px; padding-bottom: 40px; border-bottom: 1px solid var(--border); }
.essay-block:last-child { border-bottom: 0; margin-bottom: 0; padding-bottom: 0; }
.essay-number { font-family: var(--font-mono); font-size: 13px; color: var(--accent); margin-bottom: 20px; font-variant-numeric: tabular-nums; }
.essay-number::before { content: '— '; }
.entry-pager { display: flex; justify-content: space-between; gap: 16px; margin-top: 48px; padding-top: 24px; border-top: 1px solid var(--border); }
.entry-pager-btn { flex: 1; min-width: 0; max-width: 48%; display: flex; flex-direction: column; align-items: flex-start; gap: 8px; text-align: left; padding: 16px; }
.entry-pager-btn--next { text-align: right; align-items: flex-end; }
.entry-pager-btn:hover { background: var(--accent-light); }
.pager-label { font-size: 12px; color: var(--text-muted); }
.pager-title { font-size: 14px; line-height: 1.6; color: var(--text); overflow-wrap: anywhere; }
.entry-pager-spacer { flex: 1; }
.sidebar-mobile { display: none; }
.sidebar-fab { position: fixed; bottom: max(24px, env(safe-area-inset-bottom)); right: 20px; z-index: 90; min-height: 48px; border-radius: 28px; border: 1px solid var(--border-strong); padding: 12px 18px; background: var(--bg-card); color: var(--accent); cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; box-shadow: var(--shadow-md); font-family: var(--font-body); font-size: 14px; }
.sidebar-fab :deep(svg), .sidebar-panel-close :deep(svg) { width: 20px; height: 20px; }
.sidebar-fab:hover { border-color: var(--accent); background: var(--bg-elevated); }
.sidebar-overlay { position: fixed; inset: 0; z-index: 200; background: rgb(20 14 31 / .5); backdrop-filter: blur(6px); }
.sidebar-panel { position: absolute; top: 0; right: 0; bottom: 0; width: min(360px, 75vw); background: var(--bg-card); border-left: 1px solid var(--border-strong); padding: max(24px, env(safe-area-inset-top)) 20px max(24px, env(safe-area-inset-bottom)); overflow-y: auto; box-shadow: var(--shadow-md); }
.sidebar-panel-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; padding-bottom: 16px; border-bottom: 1px solid var(--border); }
.sidebar-panel-title { font-family: var(--font-display); font-size: 24px; font-weight: 500; color: var(--text); }
.sidebar-panel-close { appearance: none; border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-muted); cursor: pointer; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; border-radius: 50%; }
.sidebar-panel-close:hover { color: var(--accent); }
.sidebar-slide-enter-active { transition: opacity 200ms ease; }
.sidebar-slide-enter-active .sidebar-panel { transition: transform 250ms var(--ease-out); }
.sidebar-slide-leave-active { transition: opacity 150ms ease; }
.sidebar-slide-leave-active .sidebar-panel { transition: transform 180ms var(--ease-out); }
.sidebar-slide-enter-from, .sidebar-slide-leave-to { opacity: 0; }
.sidebar-slide-enter-from .sidebar-panel, .sidebar-slide-leave-to .sidebar-panel { transform: translateX(100%); }
@media (max-width: 1023px) {
  .reader-layout { display: block; max-width: 780px; margin-inline: auto; }
  .article-sidebar { display: none; }
  .sidebar-mobile { display: block; }
  .journal-detail { padding-bottom: 72px; }
}
@media (max-width: 600px) {
  .reader-main { padding: 28px 20px; }
  .reader-main :deep(.markdown-body) { font-size: 16px; }
  .reader-main :deep(.markdown-body h1) { font-size: 24px; }
  .reading-eyebrow { margin-bottom: 24px; font-size: 10px; }
  .essay-collection-title { font-size: 24px; }
  .entry-pager { flex-direction: column; }
  .entry-pager-btn { max-width: none; width: 100%; }
  .entry-pager-btn--next { text-align: left; align-items: flex-start; }
}
@media (max-width: 640px) {
  .journal-detail { padding-bottom: 60px; }
  .detail-nav { gap: 8px; padding-inline: 10px; }
  .reader-back { gap: 6px; font-size: 13px; }
  .detail-breadcrumb { gap: 6px; font-size: 11px; }
  .reader-main { padding: 18px 14px; }
  .reading-eyebrow { margin-bottom: 16px; gap: 8px; font-size: 9px; }
  .reader-main :deep(.markdown-body) { font-size: 16px; line-height: 1.9; }
  .reader-main :deep(.markdown-body h1) { font-size: 22px; padding-bottom: 16px; margin-bottom: 18px; }
  .reader-main :deep(.markdown-body h2) { font-size: 21px; margin-top: 26px; }
  .reader-main :deep(.markdown-body p) { margin-bottom: 18px; line-height: 1.95; }
  .reader-main :deep(.poem-body p) { line-height: 2.1; }
  .essay-collection-title { font-size: 22px; margin-bottom: 24px; }
  .essay-block { margin-bottom: 28px; padding-bottom: 24px; }
  .essay-number { margin-bottom: 12px; }
  .entry-pager { margin-top: 28px; padding-top: 18px; gap: 12px; }
  .entry-pager-btn { padding: 12px; min-height: 44px; }
  .sidebar-fab { right: 12px; bottom: max(16px, env(safe-area-inset-bottom)); min-height: 44px; padding: 10px 14px; font-size: 13px; }
  .sidebar-panel { padding-inline: 16px; }
  .detail-loading, .detail-empty { padding: 44px 18px; }
  .detail-empty h1 { font-size: 22px; margin-bottom: 14px; }
}
/* On short landscape screens, the expanded main navigation already shares the logo row. */
@media (min-width: 700px) and (max-width: 980px) and (max-height: 500px) {
  .reader-toolbar.is-compact { display: grid; grid-template-columns: minmax(0, 1fr) 30%; align-items: center; }
  .reader-toolbar.is-compact .reading-progress { grid-row: 1; grid-column: 2; border-bottom: 0; }
  .reader-toolbar.is-compact .detail-nav { grid-row: 1; grid-column: 1; }
}
@media (prefers-reduced-motion: reduce) { .sidebar-slide-enter-active, .sidebar-slide-leave-active, .sidebar-slide-enter-active .sidebar-panel, .sidebar-slide-leave-active .sidebar-panel { transition: none; } }
</style>
