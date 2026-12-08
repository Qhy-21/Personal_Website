<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import skills, { groupKeys, groupNameMap } from '../data/skills.js'
import mlCards from '../data/mlCards.js'
import PageIntro from '../components/PageIntro.vue'

const { locale, t } = useI18n()
const en = computed(() => locale.value === 'en')
const selected = shallowRef<string | null>(null)
const hovered = shallowRef<string | null>(null)
type Topic = { name: string; description?: string }
const openId = computed(() => selected.value ?? hovered.value)
const accents = ['#bd6390', '#5688bc', '#388b7f', '#8767bf', '#ac7746', '#537f9b']
const translations: Record<string, string> = {
  '数据结构与算法': 'Data structures & algorithms',
  '计算机网络': 'Computer networks',
  '机器学习理论': 'Machine learning theory',
}
const cards = computed(() => [
  ...groupKeys.map((key: string, index: number) => ({
    id: ['code', 'server', 'interface', 'network'][index],
    title: groupNameMap[key][en.value ? 'en' : 'zh-CN'],
    featured: false,
    summary: '',
    groups: [{ title: '', items: skills[key].map(({ name }: Topic): Topic => ({ name: en.value ? translations[name] ?? name : name })) }],
  })),
  ...[
    { id: 'model', title: en.value ? 'Models & Evaluation' : '模型与评估', summary: en.value ? 'Algorithms, validation & features' : '算法原理 · 验证方法 · 特征工程', indices: [0, 1, 3] },
    { id: 'lab', title: en.value ? 'Data Science Lab' : '数据科学实验室', summary: en.value ? 'Python experiments & data tools' : 'Python 实验 · 数据处理与可视化', indices: [2, 4] },
  ].map(({ id, title, summary, indices }) => ({
    id, title, summary, featured: true,
    groups: indices.map(index => ({
      title: (en.value ? mlCards[index].titleEn : mlCards[index].title).replace(/^[^\p{L}\p{N}]+/u, ''),
      items: en.value ? mlCards[index].topicsEn : mlCards[index].topics,
    })),
  })),
])

function preview(event: PointerEvent, id: string) {
  if (selected.value) return
  if (event.pointerType === 'mouse' && matchMedia('(hover: hover) and (pointer: fine)').matches) hovered.value = id
}

function close(event: KeyboardEvent) {
  const open = openId.value
  if (!open) return
  selected.value = null
  hovered.value = null
  const grid = event.currentTarget as HTMLElement
  grid.querySelector<HTMLButtonElement>(`#skill-title-${open}`)?.focus()
}

function toggle(id: string) {
  selected.value = selected.value === id ? null : id
  hovered.value = null
}
</script>

<template>
  <section class="section skills-page">
    <PageIntro eyebrow="SKILL INDEX" :title="t('nav.skills')">
      <span class="skills-hint skills-hint--pointer">{{ en ? 'Hover to preview · Click to open' : '悬停预览 · 点击展开' }}</span>
      <span class="skills-hint skills-hint--touch">{{ en ? 'Tap to expand or collapse' : '轻触展开或收起' }}</span>
    </PageIntro>

    <div class="skill-grid" @keydown.esc="close">
      <article
        v-for="(card, index) in cards"
        :key="card.id"
        class="skill-tile"
        :class="`skill-tile--${card.id}`"
        :data-open="openId === card.id"
        :data-selected="selected === card.id"
        :data-featured="card.featured"
        :style="{ '--tile-accent': accents[index] }"
        @pointerenter="preview($event, card.id)"
        @pointerleave="hovered === card.id && (hovered = null)"
      >
        <div class="tile-surface">
          <button type="button" class="tile-trigger" :id="`skill-title-${card.id}`" :aria-expanded="openId === card.id" :aria-controls="`skill-${card.id}`" @click="toggle(card.id)">
            <svg class="tile-glyph" viewBox="0 0 64 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
              <g v-if="card.id === 'code'"><path class="glyph-a" d="M22 12 10 24l12 12"/><path d="m37 10-10 28"/><path class="glyph-b" d="m42 12 12 12-12 12"/></g>
              <g v-else-if="card.id === 'server'"><rect x="11" y="9" width="42" height="12" rx="3"/><rect x="11" y="27" width="42" height="12" rx="3"/><path class="glyph-a" d="M17 15h6m-6 18h6"/><circle cx="46" cy="15" r="1"/><circle cx="46" cy="33" r="1"/></g>
              <g v-else-if="card.id === 'interface'"><rect x="9" y="7" width="46" height="34" rx="4"/><path d="M9 16h46m-38 9h11m-11 7h11"/><rect class="glyph-a" x="34" y="23" width="12" height="11" rx="1"/></g>
              <g v-else-if="card.id === 'network'"><path d="m14 24 18-13 18 13-18 13-18-13m18-13v26"/><circle class="glyph-a" cx="32" cy="24" r="7"/><circle cx="14" cy="24" r="2"/><circle cx="50" cy="24" r="2"/></g>
              <g v-else-if="card.id === 'model'"><path d="M11 8v31h43"/><path class="glyph-a" d="M16 33c6-1 10-3 14-11s9-10 22-11" pathLength="1"/></g>
              <g v-else><path class="glyph-a" d="M21 23h22l7 11a4 4 0 0 1-3 6H17a4 4 0 0 1-3-6Zm0 0 5-8V7m17 16-5-8V7M24 7h16"/><circle class="glyph-b" cx="32" cy="31" r="2"/></g>
            </svg>
            <span class="tile-title">{{ card.title }}</span>
            <span v-if="card.summary" class="tile-summary" aria-hidden="true">{{ card.summary }}</span>
            <span class="tile-toggle" aria-hidden="true">{{ selected === card.id ? '−' : '+' }}</span>
          </button>
          <div :id="`skill-${card.id}`" class="tile-reveal" :inert="openId !== card.id" role="region" :aria-labelledby="`skill-title-${card.id}`">
            <div class="tile-details">
              <div v-for="group in card.groups" :key="group.title" class="tile-group" :class="{ 'tile-group--topics': card.featured }">
                <h3 v-if="group.title">{{ group.title }}</h3>
                <ul>
                  <li v-for="item in group.items" :key="item.name">
                    <template v-if="item.description">
                      <strong>{{ item.name }}</strong>
                      <span>{{ item.description }}</span>
                    </template>
                    <template v-else>{{ item.name }}</template>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.skills-hint { font-size: 13px; color: var(--text-muted); }
.skills-hint--pointer { display: none; }
@media (hover: hover) and (pointer: fine) {
  .skills-hint--pointer { display: inline; }
  .skills-hint--touch { display: none; }
}
.skill-grid {
  display: grid;
  gap: clamp(8px, 1.25vw, 16px);
  --wide: 1.95fr;
  grid-template-columns: minmax(112px, var(--c1, 1.03fr)) minmax(112px, var(--c2, .75fr)) minmax(112px, var(--c3, 1.32fr));
  transition: grid-template-columns .55s cubic-bezier(.22, 1, .36, 1);
}
.skill-grid:has(> [data-selected='true'][data-featured='true']) {
  --wide: 4.6fr;
}
@media (min-width: 641px) {
  .skill-grid:has(> [data-open='true'][data-featured='true']:nth-child(3n+1)) { --c1: var(--wide); }
  .skill-grid:has(> [data-open='true'][data-featured='true']:nth-child(3n+2)) { --c2: var(--wide); }
  .skill-grid:has(> [data-open='true'][data-featured='true']:nth-child(3n)) { --c3: var(--wide); }
}
.skill-tile {
  min-width: 0;
  --cover-height: clamp(120px, 14vw, 166px);
}
/* The grid cell stays hoverable as the visible surface fits its content. */
.tile-surface {
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--tile-accent) 5%, var(--bg-card));
  container-type: inline-size;
  transition: border-color .3s, background .3s;
}
.skill-tile:nth-child(n+4) { --cover-height: clamp(146px, 18vw, 210px); }
.skill-grid:has(> [data-selected='true'][data-featured='true']) > [data-open='false'] { --cover-height: 110px; }
.skill-tile[data-open='true'] .tile-surface {
  border-color: color-mix(in srgb, var(--tile-accent) 65%, var(--border));
  background: color-mix(in srgb, var(--tile-accent) 7%, var(--bg-card));
}
.tile-trigger {
  display: grid;
  align-content: center;
  justify-items: start;
  gap: 8px;
  position: relative;
  min-width: 0;
  width: 100%;
  min-height: var(--cover-height);
  padding: clamp(12px, 2vw, 24px);
  border: 0;
  background: transparent;
  color: var(--text);
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.tile-trigger:focus-visible, .tile-details:focus-visible { outline: 2px solid var(--accent); outline-offset: -4px; }
.tile-title { font: 500 clamp(13px, 7cqi, 23px)/1.3 var(--font-display); overflow-wrap: anywhere; }
.tile-summary { color: var(--text-muted); font-size: 12px; line-height: 1.45; }
[data-open='true'] .tile-summary { display: none; }
@container (max-width: 165px) {
  .tile-trigger { padding-inline: 10px; }
  .tile-toggle { inset: 8px 8px auto auto; }
  .tile-summary { display: none; }
}
.tile-toggle { position: absolute; inset: 12px 12px auto auto; color: var(--text-muted); font: 16px/1 var(--font-mono); }
.tile-glyph { width: clamp(38px, 6vw, 64px); height: auto; color: var(--tile-accent); }
.tile-reveal {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows .55s cubic-bezier(.22, 1, .36, 1);
}
.tile-details { min-height: 0; overflow: clip; }
[data-open='true'] .tile-trigger { min-height: 44px; display: flex; align-items: center; padding-block: 10px; padding-inline-end: 32px; gap: 8px; }
[data-open='true'] .tile-glyph { width: 34px; flex-shrink: 0; }
[data-open='true'] .tile-reveal { grid-template-rows: 1fr; }
.tile-group { margin-inline: clamp(12px, 2vw, 24px); }
.tile-group:last-child { margin-bottom: 14px; }
/* Hover is a short preview; opening the card reveals its natural height. */
[data-featured='true'][data-selected='false'] .tile-details { max-height: 230px; }
[data-featured='true'][data-selected='false'] .tile-group:nth-child(n+2),
[data-featured='true'][data-selected='false'] .tile-group li:nth-child(n+4) { display: none; }
[data-featured='true'][data-selected='false'] .tile-group:first-child { margin-bottom: 14px; }
.tile-group + .tile-group { margin-top: 15px; }
.tile-group h3 { margin: 0 0 5px; font-size: 13px; }
.tile-group ul { display: flex; flex-wrap: wrap; gap: 4px; list-style: none; margin: 0; padding: 0; }
.tile-group li { max-width: 100%; overflow-wrap: anywhere; padding: 2px 6px; border: 1px solid var(--border); border-radius: 5px; background: var(--bg-card); color: var(--text-muted); font-size: 12px; }
.tile-group--topics ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 180px), 1fr)); gap: 6px; }
.tile-group--topics li { display: grid; align-content: start; gap: 2px; padding: 7px 9px; line-height: 1.45; }
.tile-group--topics strong { color: var(--text); font-size: 13px; font-weight: 600; }
.glyph-a, .glyph-b { transform-box: fill-box; transform-origin: center; }
[data-open='true'].skill-tile--code .glyph-a { animation: bracket-left .55s ease-out; }
[data-open='true'].skill-tile--code .glyph-b { animation: bracket-right .55s ease-out; }
[data-open='true'].skill-tile--server .glyph-a { animation: signal .55s ease-out; }
[data-open='true'].skill-tile--interface .glyph-a { animation: arrange .55s ease-out; }
[data-open='true'].skill-tile--network .glyph-a { animation: pulse-node .55s ease-out; }
[data-open='true'].skill-tile--model .glyph-a { stroke-dasharray: 1; animation: plot .55s ease-out; }
[data-open='true'].skill-tile--lab .glyph-b { animation: bubble .55s ease-out; }
@keyframes bracket-left { 50% { transform: translateX(-5px); } }
@keyframes bracket-right { 50% { transform: translateX(5px); } }
@keyframes signal { 0%, 65% { opacity: .25; } 35% { opacity: 1; } }
@keyframes arrange { from { transform: translate(-12px, 4px) scale(.6); } }
@keyframes pulse-node { 50% { transform: scale(1.45); opacity: .4; } }
@keyframes plot { from { stroke-dashoffset: 1; } }
@keyframes bubble { from { transform: translateY(5px) scale(.5); opacity: .2; } 65% { transform: translateY(-8px); } }
@media (max-width: 640px) {
  .skill-grid {
    --wide: 1.55fr;
    grid-template-columns: minmax(0, var(--c1, .88fr)) minmax(0, var(--c2, 1.12fr));
  }
  .skill-tile { --cover-height: 110px; }
  .skill-tile:nth-child(n+3) { --cover-height: 128px; }
  .skill-tile:nth-child(n+5) { --cover-height: 148px; }
  .skill-grid:has(> [data-selected='true'][data-featured='true']) { --wide: 2.65fr; }
  .skill-grid:has(> [data-open='true'][data-featured='true']:nth-child(odd)) { --c1: var(--wide); }
  .skill-grid:has(> [data-open='true'][data-featured='true']:nth-child(even)) { --c2: var(--wide); }
}
@media (prefers-reduced-motion: reduce) {
  .skill-grid, .tile-surface, .tile-reveal { transition: none; }
  .tile-glyph * { animation: none !important; }
}
</style>
