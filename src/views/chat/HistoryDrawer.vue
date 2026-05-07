<script setup lang="ts">
import { ref, watch } from 'vue'
import { getChatHistory } from '@/api/chat'
import type { ChatTurn } from '@/types'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [boolean] }>()

const loading = ref(false)
const page = ref(1)
const PAGE_SIZE = 10
const total = ref(0)
const records = ref<ChatTurn[]>([])
const allClients = ref(true)

const detailVisible = ref(false)
const detailRecord = ref<ChatTurn | null>(null)

const CLIENT_LABELS: Record<string, string> = {
  api:      'API 直调',
  web:      'Web 浏览器',
  wechat:   '微信',
  wework:   '企业微信',
  dingtalk: '钉钉',
  lark:     '飞书',
  macos:    'macOS 客户端',
  ios:      'iOS',
  android:  'Android',
  unknown:  '未知',
}

function clientLabel(ct: string | undefined) {
  if (!ct) return '未知'
  return CLIENT_LABELS[ct.toLowerCase()] ?? ct
}

watch(() => props.modelValue, (val) => {
  if (val) {
    page.value = 1
    fetchHistory()
  }
})

watch(allClients, () => {
  page.value = 1
  fetchHistory()
})

async function fetchHistory() {
  loading.value = true
  try {
    const res = await getChatHistory(page.value, PAGE_SIZE, allClients.value)
    records.value = res.history
    total.value = res.total
  } finally {
    loading.value = false
  }
}

function handlePageChange(p: number) {
  page.value = p
  fetchHistory()
}

function openDetail(row: ChatTurn) {
  detailRecord.value = row
  detailVisible.value = true
}

function formatTime(ts: string) {
  return new Date(ts).toLocaleString('zh-CN')
}

function truncate(str: string, len = 40) {
  return str.length > len ? str.slice(0, len) + '…' : str
}
</script>

<template>
  <el-drawer
    :model-value="modelValue"
    title="历史记录"
    size="70%"
    destroy-on-close
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="drawer-toolbar">
      <el-switch
        v-model="allClients"
        active-text="所有客户端"
        inactive-text="当前客户端"
      />
    </div>

    <el-table :data="records" v-loading="loading" stripe style="width:100%">
      <el-table-column label="会话 ID" prop="turn_id" width="220" show-overflow-tooltip />
      <el-table-column label="用户提问" min-width="160">
        <template #default="{ row }">{{ truncate(row.user_input) }}</template>
      </el-table-column>
      <el-table-column label="模型回复" min-width="180">
        <template #default="{ row }">{{ truncate(row.assistant_response) }}</template>
      </el-table-column>
      <el-table-column label="客户端" width="110">
        <template #default="{ row }">{{ clientLabel(row.client_type) }}</template>
      </el-table-column>
      <el-table-column label="提问时间" width="170">
        <template #default="{ row }">{{ formatTime(row.timestamp) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="80" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="openDetail(row)">详情</el-button>
        </template>
      </el-table-column>
    </el-table>

    <div class="pagination">
      <el-pagination
        v-model:current-page="page"
        :page-size="PAGE_SIZE"
        :total="total"
        layout="total, prev, pager, next"
        background
        @current-change="handlePageChange"
      />
    </div>
  </el-drawer>

  <!-- 会话详情弹窗 -->
  <el-dialog v-model="detailVisible" title="会话详情" width="620px" append-to-body>
    <template v-if="detailRecord">
      <el-descriptions :column="1" border>
        <el-descriptions-item label="会话 ID" label-class-name="desc-label">
          <span class="mono">{{ detailRecord.turn_id }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="提问时间" label-class-name="desc-label">
          {{ formatTime(detailRecord.timestamp) }}
        </el-descriptions-item>
        <el-descriptions-item label="客户端" label-class-name="desc-label">
          {{ clientLabel(detailRecord.client_type) }}
        </el-descriptions-item>
        <el-descriptions-item label="用户提问" label-class-name="desc-label">
          <div class="detail-text">{{ detailRecord.user_input }}</div>
        </el-descriptions-item>
        <el-descriptions-item label="模型回复" label-class-name="desc-label">
          <div class="detail-text">{{ detailRecord.assistant_response }}</div>
        </el-descriptions-item>
      </el-descriptions>
    </template>
    <template #footer>
      <el-button @click="detailVisible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.drawer-toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 12px;
}
.pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 20px;
}
.mono {
  font-family: monospace;
  font-size: 12px;
  color: #606266;
}
.detail-text {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.7;
  max-height: 220px;
  overflow-y: auto;
  font-size: 13px;
}
</style>
