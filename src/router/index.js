import { createRouter, createWebHistory } from 'vue-router'

const journalReader = {
  component: () => import('../views/JournalDetail.vue'),
  meta: { hidePixelSnow: true },
}

const routes = [
  { path: '/', name: 'Home', component: () => import('../views/Home.vue') },
  { path: '/about', name: 'About', component: () => import('../views/About.vue') },
  { path: '/skills', name: 'Skills', component: () => import('../views/Skills.vue') },
  { path: '/projects', redirect: '/' },
  { path: '/journal', name: 'Journal', component: () => import('../views/Journal.vue') },
  // Articles (文章)
  { path: '/journal/articles', name: 'JournalArticles', ...journalReader },
  { path: '/journal/articles/:slug', name: 'JournalArticle', ...journalReader },
  // Essays (随笔)
  { path: '/journal/essays', name: 'JournalEssays', ...journalReader },
  { path: '/journal/essays/:slug', name: 'JournalEssay', ...journalReader },
  // Poems (诗歌)
  { path: '/journal/poems', name: 'JournalPoems', ...journalReader },
  { path: '/journal/poems/:slug', name: 'JournalPoem', ...journalReader },
  { path: '/contact', redirect: '/about' },
  { path: '/guestbook', name: 'Guestbook', component: () => import('../views/Guestbook.vue') },
  { path: '/xusong-bot', name: 'XusongBot', component: () => import('../views/XusongBot.vue') },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash }
    // Reading pages manage their own article and essay positions.
    if (to.path.startsWith('/journal/')) return false
    return { top: 0, behavior: 'instant' }
  },
})

export default router
