<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { ElMessage } from 'element-plus'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()

const mode = ref<'login' | 'register'>('login')
const loading = ref(false)
const form = reactive({ username: '', password: '' })

async function submit() {
  if (!form.username || !form.password) {
    ElMessage.warning('请填写用户名和密码')
    return
  }
  loading.value = true
  try {
    if (mode.value === 'login') {
      await auth.login({ username: form.username, password: form.password })
      const redirect = (route.query.redirect as string) || '/'
      router.push(redirect)
    } else {
      await auth.register({ username: form.username, password: form.password })
      ElMessage.success('注册成功，请登录')
      mode.value = 'login'
    }
  } catch {
    // 错误已由全局请求拦截器统一弹窗处理
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <div class="login-card">
      <div class="brand">
        <span class="logo">🏠</span>
        <h1>智能管家</h1>
        <p>您的私人 AI 助理平台</p>
      </div>

      <el-form @submit.prevent="submit">
        <el-form-item>
          <el-input
            v-model="form.username"
            placeholder="用户名"
            prefix-icon="User"
            size="large"
          />
        </el-form-item>
        <el-form-item>
          <el-input
            v-model="form.password"
            type="password"
            placeholder="密码"
            prefix-icon="Lock"
            size="large"
            show-password
            @keyup.enter="submit"
          />
        </el-form-item>
        <el-button
          type="primary"
          size="large"
          style="width: 100%"
          :loading="loading"
          native-type="submit"
        >
          {{ mode === 'login' ? '登录' : '注册' }}
        </el-button>
      </el-form>

      <div class="switch-mode">
        <template v-if="mode === 'login'">
          没有账号？
          <el-link type="primary" @click="mode = 'register'">立即注册</el-link>
        </template>
        <template v-else>
          已有账号？
          <el-link type="primary" @click="mode = 'login'">返回登录</el-link>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}
.login-card {
  background: #fff;
  border-radius: 16px;
  padding: 40px;
  width: 380px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
}
.brand {
  text-align: center;
  margin-bottom: 32px;
}
.logo {
  font-size: 48px;
}
.brand h1 {
  font-size: 24px;
  font-weight: 700;
  color: #303133;
  margin: 8px 0 4px;
}
.brand p {
  color: #909399;
  font-size: 13px;
}
.switch-mode {
  text-align: center;
  margin-top: 16px;
  color: #909399;
  font-size: 13px;
}
</style>
