<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { listDangerousOps, toggleDangerousOp } from '@/api/tools'
import type { DangerousOpStatus } from '@/types'

const ops = ref<DangerousOpStatus[]>([])
const loading = ref(false)
const saving = ref<string | null>(null)

onMounted(async () => {
  loading.value = true
  try {
    ops.value = await listDangerousOps()
  } finally {
    loading.value = false
  }
})

async function toggle(op: DangerousOpStatus) {
  saving.value = op.op_type
  try {
    const res = await toggleDangerousOp(op.op_type, !op.is_enabled)
    op.is_enabled = res.is_enabled
  } catch (e) {
    console.error(e)
  } finally {
    saving.value = null
  }
}
</script>

<template>
  <div class="dop-settings">
    <h2 class="dop-title">危险操作类型配置</h2>
    <p class="dop-desc">
      关闭某类型后，执行该类操作时将不再弹出授权确认，直接执行。
    </p>

    <div v-if="loading" class="dop-loading">加载中…</div>

    <ul v-else class="dop-list">
      <li v-for="op in ops" :key="op.op_type" class="dop-item">
        <div class="dop-info">
          <span class="dop-label">{{ op.label }}</span>
          <span class="dop-type">{{ op.op_type }}</span>
        </div>
        <button
          class="toggle-btn"
          :class="op.is_enabled ? 'on' : 'off'"
          :disabled="saving === op.op_type"
          @click="toggle(op)"
        >
          {{ saving === op.op_type ? '…' : (op.is_enabled ? '已开启' : '已关闭') }}
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.dop-settings {
  max-width: 560px;
  margin: 0 auto;
  padding: 24px;
}

.dop-title {
  font-size: 1.1rem;
  font-weight: 600;
  margin-bottom: 6px;
}

.dop-desc {
  font-size: 0.88rem;
  color: #888;
  margin-bottom: 20px;
}

.dop-loading { color: #999; }

.dop-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.dop-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: #f8f8f8;
  border-radius: 8px;
}

.dop-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dop-label {
  font-size: 0.95rem;
  font-weight: 500;
  color: #222;
}

.dop-type {
  font-size: 0.78rem;
  color: #aaa;
  font-family: monospace;
}

.toggle-btn {
  padding: 5px 14px;
  border: none;
  border-radius: 6px;
  font-size: 0.85rem;
  cursor: pointer;
  font-weight: 500;
  min-width: 68px;
  transition: opacity 0.15s;
}

.toggle-btn:disabled { opacity: 0.6; cursor: default; }
.toggle-btn.on  { background: #4f46e5; color: #fff; }
.toggle-btn.off { background: #e5e7eb; color: #555; }
</style>
