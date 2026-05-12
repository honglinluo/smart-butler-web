<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { ElMessageBox } from 'element-plus'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const activeMenu = computed(() => route.path)

const menus = [
  { path: '/chat',      icon: '✦', label: '智能对话' },
  { path: '/models',    icon: '◈', label: '模型管理' },
  { path: '/agents',    icon: '◉', label: 'Agent 管理' },
  { path: '/tools',     icon: '⚙', label: '工具管理' },
  { path: '/scheduler', icon: '◷', label: '定时任务' },
]

async function handleLogout() {
  await ElMessageBox.confirm('确认退出登录？', '提示', { type: 'warning' })
  await auth.logout()
  router.push('/login')
}
</script>

<template>
  <div class="main-layout">
    <!-- 侧边栏 -->
    <aside class="sidebar">
      <div class="sidebar-brand">
        <span class="brand-mark">H</span>
        <span class="brand-name">Hermes</span>
      </div>

      <nav class="sidebar-nav">
        <router-link
          v-for="m in menus"
          :key="m.path"
          :to="m.path"
          :class="['nav-item', { 'nav-item--active': activeMenu === m.path }]"
        >
          <span class="nav-icon">{{ m.icon }}</span>
          <span class="nav-label">{{ m.label }}</span>
        </router-link>
      </nav>

      <div class="sidebar-footer">
        <button class="user-btn" @click="handleLogout">
          <span class="user-avatar">{{ auth.username?.[0]?.toUpperCase() ?? 'U' }}</span>
          <span class="user-name">{{ auth.username }}</span>
          <span class="user-action">退出</span>
        </button>
      </div>
    </aside>

    <!-- 主内容 -->
    <main class="main-content">
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.main-layout {
  height: 100vh;
  display: flex;
  overflow: hidden;
}

/* ── 侧边栏 ──────────────────────────────────────────────────── */
.sidebar {
  width: 200px;
  flex-shrink: 0;
  background: #181715;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.sidebar-brand {
  height: 60px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 20px;
  border-bottom: 1px solid #2a2825;
}
.brand-mark {
  width: 28px;
  height: 28px;
  background: #cc785c;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 700;
  color: #ffffff;
  flex-shrink: 0;
}
.brand-name {
  color: #faf9f5;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.2px;
}

/* 导航菜单 */
.sidebar-nav {
  flex: 1;
  padding: 12px 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow-y: auto;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 12px;
  border-radius: 7px;
  text-decoration: none;
  color: #a09d96;
  font-size: 13px;
  font-weight: 400;
  transition: background 0.15s, color 0.15s;
}
.nav-item:hover {
  background: #252320;
  color: #faf9f5;
}
.nav-item--active {
  background: #252320;
  color: #faf9f5;
  font-weight: 500;
}
.nav-item--active .nav-icon { color: #cc785c; }

.nav-icon {
  font-size: 14px;
  width: 18px;
  text-align: center;
  flex-shrink: 0;
  color: #6c6a64;
  transition: color 0.15s;
}
.nav-label { flex: 1; }

/* 底部用户区 */
.sidebar-footer {
  padding: 12px 8px;
  border-top: 1px solid #2a2825;
}

.user-btn {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 8px 12px;
  border: none;
  background: transparent;
  border-radius: 7px;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s;
}
.user-btn:hover { background: #252320; }

.user-avatar {
  width: 26px;
  height: 26px;
  background: #cc785c;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  color: #ffffff;
  flex-shrink: 0;
}
.user-name {
  flex: 1;
  color: #a09d96;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.user-action {
  font-size: 11px;
  color: #6c6a64;
}
.user-btn:hover .user-action { color: #c64545; }

/* ── 主内容区 ────────────────────────────────────────────────── */
.main-content {
  flex: 1;
  overflow: hidden;
  background: #faf9f5;
}
</style>
