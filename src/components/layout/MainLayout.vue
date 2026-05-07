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
  { path: '/chat',      icon: 'ChatDotRound', label: '智能对话' },
  { path: '/models',    icon: 'Cpu',          label: '模型管理' },
  { path: '/agents',    icon: 'Avatar',       label: 'Agent 管理' },
  { path: '/tools',     icon: 'Tools',        label: '工具管理' },
  { path: '/scheduler', icon: 'Timer',        label: '定时任务' },
]

async function handleLogout() {
  await ElMessageBox.confirm('确认退出登录？', '提示', { type: 'warning' })
  await auth.logout()
  router.push('/login')
}
</script>

<template>
  <el-container class="main-layout">
    <!-- 侧边栏 -->
    <el-aside width="200px" class="sidebar">
      <div class="sidebar-brand">
        <span class="brand-icon">🏠</span>
        <span class="brand-name">智能管家</span>
      </div>

      <el-menu
        :default-active="activeMenu"
        router
        class="sidebar-menu"
      >
        <el-menu-item
          v-for="m in menus"
          :key="m.path"
          :index="m.path"
        >
          <el-icon><component :is="m.icon" /></el-icon>
          <span>{{ m.label }}</span>
        </el-menu-item>
      </el-menu>

      <div class="sidebar-footer">
        <el-dropdown @command="handleLogout">
          <div class="user-info">
            <el-avatar size="small" icon="UserFilled" />
            <span class="username">{{ auth.username }}</span>
            <el-icon><ArrowRight /></el-icon>
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="logout">退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </el-aside>

    <!-- 主内容区 -->
    <el-main class="main-content">
      <RouterView />
    </el-main>
  </el-container>
</template>

<style scoped>
.main-layout {
  height: 100vh;
}
.sidebar {
  background: #1a1a2e;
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
  border-bottom: 1px solid #2d2d4a;
}
.brand-icon { font-size: 22px; }
.brand-name {
  color: #fff;
  font-size: 16px;
  font-weight: 700;
}
.sidebar-menu {
  flex: 1;
  border: none;
  background: transparent;
  --el-menu-text-color: #b0b0cc;
  --el-menu-active-color: #fff;
  --el-menu-hover-bg-color: #2d2d4a;
  --el-menu-active-bg-color: #7c3aed;
  --el-menu-bg-color: transparent;
}
.sidebar-footer {
  padding: 16px;
  border-top: 1px solid #2d2d4a;
}
.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 6px 8px;
  border-radius: 8px;
  transition: background 0.2s;
}
.user-info:hover { background: #2d2d4a; }
.username {
  color: #b0b0cc;
  font-size: 13px;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.main-content {
  background: #f5f7fa;
  padding: 0;
  overflow: hidden;
}
</style>
