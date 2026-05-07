<script setup lang="ts">
import { ref, onMounted, nextTick, computed } from 'vue'
import { useChatStore } from '@/stores/chat'
import { useAuthStore } from '@/stores/auth'
import { listAgents } from '@/api/agents'
import { streamChat } from '@/utils/stream'
import { ElMessage } from 'element-plus'
import type { AgentInfo } from '@/types'
import HistoryDrawer from './HistoryDrawer.vue'

const chatStore = useChatStore()
const auth = useAuthStore()

const input = ref('')
const agents = ref<AgentInfo[]>([])
const msgListRef = ref<HTMLElement | null>(null)
const activeIdx = ref<number | null>(null)
const historyDrawerVisible = ref(false)

onMounted(async () => {
  await chatStore.loadHistory()
  scrollToBottom()
  const res = await listAgents()
  agents.value = res.agents
})

function scrollToBottom() {
  nextTick(() => {
    if (msgListRef.value) {
      msgListRef.value.scrollTop = msgListRef.value.scrollHeight
    }
  })
}

async function handleScroll() {
  const el = msgListRef.value
  if (!el || el.scrollTop > 80) return
  if (!chatStore.hasMoreHistory || chatStore.historyLoading) return

  const prevScrollHeight = el.scrollHeight
  await chatStore.loadMoreHistory()
  nextTick(() => {
    el.scrollTop = el.scrollHeight - prevScrollHeight
  })
}

function scrollToMsg(idx: number) {
  activeIdx.value = idx
  const container = msgListRef.value
  const el = document.getElementById(`msg-${idx}`)
  if (!container || !el) return
  const offset = el.getBoundingClientRect().top - container.getBoundingClientRect().top
  container.scrollBy({ top: offset - 20, behavior: 'smooth' })
}

async function sendMessage() {
  const text = input.value.trim()
  if (!text || chatStore.streaming) return
  input.value = ''

  chatStore.addMessage({ role: 'user', content: text })
  chatStore.streaming = true
  chatStore.streamingText = ''
  scrollToBottom()

  try {
    await streamChat(
      { message: text, agent_name: chatStore.selectedAgent || undefined },
      auth.token,
      {
        onToken: (t) => {
          chatStore.appendStreamToken(t)
          scrollToBottom()
        },
        onDone: () => {
          chatStore.commitStream()
          scrollToBottom()
        },
        onError: (msg) => {
          chatStore.streaming = false
          ElMessage.error(msg)
        },
      },
    )
  } catch (e: unknown) {
    chatStore.streaming = false
    ElMessage.error(String(e))
  }
}

const displayMessages = computed(() => chatStore.messages)

const userMessageList = computed(() =>
  chatStore.messages
    .map((msg, idx) => ({ content: msg.content, role: msg.role, idx }))
    .filter(item => item.role === 'user')
)
</script>

<template>
  <div class="chat-view">
    <!-- 顶部工具栏 -->
    <div class="chat-header">
      <span class="chat-title">智能对话</span>
      <div class="chat-controls">
        <el-select
          v-model="chatStore.selectedAgent"
          placeholder="选择 Agent（可选）"
          clearable
          size="small"
          style="width: 180px"
        >
          <el-option
            v-for="ag in agents"
            :key="ag.name"
            :label="ag.name"
            :value="ag.name"
          />
        </el-select>
        <el-button size="small" @click="chatStore.clearMessages">清空</el-button>
      </div>
    </div>

    <!-- 主体：对话区 + 右侧历史栏 -->
    <div class="chat-body">

      <!-- 消息列表 -->
      <div ref="msgListRef" class="msg-list" @scroll="handleScroll">

        <div v-if="chatStore.historyLoading" class="history-tip">
          <el-icon class="is-loading"><Loading /></el-icon>
          加载历史记录…
        </div>
        <div
          v-else-if="chatStore.historyPage > 0 && !chatStore.hasMoreHistory && chatStore.historyTotal > 0"
          class="history-tip history-end"
        >
          已是最早记录
        </div>

        <div
          v-for="(msg, idx) in displayMessages"
          :id="`msg-${idx}`"
          :key="idx"
          :class="['msg-item', msg.role, { 'msg-active': activeIdx === idx }]"
        >
          <div class="msg-avatar">
            <el-avatar size="small" :icon="msg.role === 'user' ? 'UserFilled' : 'Service'" />
          </div>
          <div class="msg-bubble">{{ msg.content }}</div>
        </div>

        <div v-if="chatStore.streaming" class="msg-item assistant">
          <div class="msg-avatar">
            <el-avatar size="small" icon="Service" />
          </div>
          <div class="msg-bubble streaming">
            {{ chatStore.streamingText }}<span class="cursor">▋</span>
          </div>
        </div>
      </div>

      <!-- 右侧历史提问栏 -->
      <div class="chat-sidebar">
        <div class="sidebar-title">
        <span>历史提问</span>
        <el-button size="small" text type="primary" @click="historyDrawerVisible = true">更多历史</el-button>
      </div>
        <div v-if="userMessageList.length === 0" class="sidebar-empty">暂无记录</div>
        <div
          v-for="item in userMessageList"
          :key="item.idx"
          :class="['sidebar-item', { 'sidebar-item--active': activeIdx === item.idx }]"
          :title="item.content"
          @click="scrollToMsg(item.idx)"
        >
          {{ item.content.length > 15 ? item.content.slice(0, 15) + '…' : item.content }}
        </div>
      </div>
    </div>

    <HistoryDrawer v-model="historyDrawerVisible" />

    <!-- 输入区 -->
    <div class="input-area">
      <el-input
        v-model="input"
        type="textarea"
        :rows="3"
        placeholder="输入消息，Ctrl+Enter 发送"
        resize="none"
        @keydown.ctrl.enter="sendMessage"
      />
      <el-button
        type="primary"
        :loading="chatStore.streaming"
        @click="sendMessage"
      >
        发送
      </el-button>
    </div>
  </div>
</template>

<style scoped>
.chat-view {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.chat-header {
  height: 52px;
  background: #fff;
  border-bottom: 1px solid #e4e7ed;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  flex-shrink: 0;
}
.chat-title { font-size: 16px; font-weight: 600; color: #303133; }
.chat-controls { display: flex; gap: 8px; align-items: center; }

.chat-body {
  flex: 1;
  display: flex;
  overflow: hidden;
}

/* 消息列表 */
.msg-list {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.history-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  color: #909399;
  padding: 4px 0 8px;
}
.history-end { color: #c0c4cc; }
.msg-item {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  max-width: 80%;
  scroll-margin-top: 20px;
}
.msg-item.user {
  flex-direction: row-reverse;
  align-self: flex-end;
}
.msg-bubble {
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 12px;
  padding: 10px 14px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
  transition: box-shadow 0.25s;
}
.msg-item.user .msg-bubble {
  background: #7c3aed;
  color: #fff;
  border-color: #7c3aed;
}
.msg-active .msg-bubble {
  box-shadow: 0 0 0 2px #7c3aed66;
}
.streaming { border-color: #7c3aed; }
.cursor {
  display: inline-block;
  animation: blink 1s step-end infinite;
  color: #7c3aed;
}
@keyframes blink { 50% { opacity: 0 } }

/* 右侧历史提问栏 */
.chat-sidebar {
  width: 180px;
  flex-shrink: 0;
  border-left: 1px solid #e4e7ed;
  background: #fafafa;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}
.sidebar-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
  color: #909399;
  padding: 8px 8px 8px 12px;
  border-bottom: 1px solid #e4e7ed;
  flex-shrink: 0;
  letter-spacing: 0.5px;
}
.sidebar-empty {
  font-size: 12px;
  color: #c0c4cc;
  text-align: center;
  padding-top: 24px;
}
.sidebar-item {
  font-size: 12px;
  color: #606266;
  padding: 8px 12px;
  cursor: pointer;
  border-bottom: 1px solid #f0f0f0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: background 0.15s, color 0.15s;
}
.sidebar-item:hover {
  background: #f0ecff;
  color: #7c3aed;
}
.sidebar-item--active {
  background: #ede9ff;
  color: #7c3aed;
  font-weight: 500;
}

/* 输入区 */
.input-area {
  padding: 16px 20px;
  background: #fff;
  border-top: 1px solid #e4e7ed;
  display: flex;
  gap: 12px;
  align-items: flex-end;
  flex-shrink: 0;
}
.input-area .el-button {
  height: 72px;
  width: 80px;
}
</style>
