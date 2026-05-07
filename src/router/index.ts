import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'Login',
      component: () => import('@/views/auth/LoginView.vue'),
      meta: { public: true },
    },
    {
      path: '/',
      component: () => import('@/components/layout/MainLayout.vue'),
      redirect: '/chat',
      children: [
        {
          path: 'chat',
          name: 'Chat',
          component: () => import('@/views/chat/ChatView.vue'),
          meta: { title: '智能对话' },
        },
        {
          path: 'models',
          name: 'Models',
          component: () => import('@/views/models/ModelsView.vue'),
          meta: { title: '模型管理' },
        },
        {
          path: 'agents',
          name: 'Agents',
          component: () => import('@/views/agents/AgentsView.vue'),
          meta: { title: 'Agent 管理' },
        },
        {
          path: 'tools',
          name: 'Tools',
          component: () => import('@/views/tools/ToolsView.vue'),
          meta: { title: '工具管理' },
        },
        {
          path: 'scheduler',
          name: 'Scheduler',
          component: () => import('@/views/scheduler/SchedulerView.vue'),
          meta: { title: '定时任务' },
        },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (!to.meta.public && !auth.isLoggedIn) {
    return { name: 'Login', query: { redirect: to.fullPath } }
  }
})

export default router
