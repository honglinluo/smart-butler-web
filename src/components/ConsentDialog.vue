<script setup lang="ts">
import { respondConsent } from '@/api/chat'

interface Props {
  requestId: string
  toolName: string
  operation: string
}

const props = defineProps<Props>()
const emit = defineEmits<{
  (e: 'resolved', decision: 'allow' | 'deny' | 'conversation'): void
}>()

const operationLabels: Record<string, string> = {
  modify:       '修改文件/数据',
  delete:       '删除文件/数据',
  cli:          '本地 CLI 命令',
  write:        '写文件/写数据库',
  admin:        '管理员操作',
  sudo:         '提权操作',
  execute_code: '执行任意代码',
}

async function decide(decision: 'allow' | 'deny' | 'conversation') {
  await respondConsent({ request_id: props.requestId, decision })
  emit('resolved', decision)
}
</script>

<template>
  <div class="consent-overlay">
    <div class="consent-dialog">
      <div class="consent-icon">⚠️</div>
      <h3 class="consent-title">危险操作确认</h3>
      <p class="consent-desc">
        工具 <strong>{{ toolName }}</strong> 即将执行危险操作：
        <strong>{{ operationLabels[operation] ?? operation }}</strong>
      </p>
      <p class="consent-hint">请选择授权方式：</p>
      <div class="consent-actions">
        <button class="btn btn-deny" @click="decide('deny')">拒绝</button>
        <button class="btn btn-allow-once" @click="decide('allow')">允许</button>
        <button class="btn btn-allow-conv" @click="decide('conversation')">当前对话允许</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.consent-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

.consent-dialog {
  background: #fff;
  border-radius: 12px;
  padding: 28px 32px;
  width: 380px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.18);
  text-align: center;
}

.consent-icon {
  font-size: 2.4rem;
  margin-bottom: 8px;
}

.consent-title {
  font-size: 1.15rem;
  font-weight: 600;
  margin: 0 0 12px;
  color: #1a1a1a;
}

.consent-desc {
  font-size: 0.92rem;
  color: #444;
  margin-bottom: 8px;
  line-height: 1.5;
}

.consent-hint {
  font-size: 0.85rem;
  color: #888;
  margin-bottom: 20px;
}

.consent-actions {
  display: flex;
  gap: 10px;
  justify-content: center;
  flex-wrap: wrap;
}

.btn {
  padding: 8px 18px;
  border: none;
  border-radius: 8px;
  font-size: 0.9rem;
  cursor: pointer;
  font-weight: 500;
  transition: opacity 0.15s;
}

.btn:hover { opacity: 0.85; }

.btn-deny         { background: #f5f5f5; color: #666; }
.btn-allow-once   { background: #4f46e5; color: #fff; }
.btn-allow-conv   { background: #059669; color: #fff; }
</style>
