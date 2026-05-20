<script setup lang="ts">
import { ref, onMounted, nextTick, computed } from 'vue'
import { useChatStore } from '@/stores/chat'
import { useAuthStore } from '@/stores/auth'
import { listAgents } from '@/api/agents'
import { cancelStream as apiCancel } from '@/api/chat'
import { streamChat, abortStream, getActiveStreamId } from '@/utils/stream'
import type { AgentInfo, PipelineState } from '@/types'
import HistoryDrawer from './HistoryDrawer.vue'
import ConsentDialog from '@/components/ConsentDialog.vue'
import MessageBubble from '@/components/MessageBubble.vue'

interface ConsentRequest {
  requestId: string
  toolName: string
  operation: string
}

const pendingConsent = ref<ConsentRequest | null>(null)

const chatStore = useChatStore()
const auth = useAuthStore()

const input = ref('')
const agents = ref<AgentInfo[]>([])
const msgListRef = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLTextAreaElement | null>(null)
const historyDrawerVisible = ref(false)
const cancelling = ref(false)
const activeIdx = ref<number | null>(null)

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
  nextTick(() => { el.scrollTop = el.scrollHeight - prevScrollHeight })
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
        onPlanning: (data) => {
          chatStore.pipelinePlanning(data)
          scrollToBottom()
        },
        onAgentStart: (name) => {
          chatStore.pipelineAgentStart(name)
          scrollToBottom()
        },
        onAgentDone: (name) => {
          chatStore.pipelineAgentDone(name)
        },
        onStepStart: (agent, id, desc) => {
          chatStore.pipelineStepStart(agent, id, desc)
          scrollToBottom()
        },
        onStepDone: (agent, id, ok, result) => {
          chatStore.pipelineStepDone(agent, id, ok, result)
        },
        onToolCall: (agent, tool, args) => {
          chatStore.pipelineToolCall(agent, tool, args)
          scrollToBottom()
        },
        onToolResult: (agent, tool, result, elapsed) => {
          chatStore.pipelineToolResult(agent, tool, result, elapsed)
        },
        onToolError: (agent, tool, error) => {
          chatStore.pipelineToolError(agent, tool, error)
        },
        onToken: (t) => {
          chatStore.appendStreamToken(t)
          scrollToBottom()
        },
        onDone: () => {
          chatStore.pipelineMarkDone()
          chatStore.commitStream()
          scrollToBottom()
        },
        onError: (msg) => {
          chatStore.streaming = false
          chatStore.pipeline.done = true
          if (chatStore.streamingText) chatStore.commitStream()
          console.error('[stream error]', msg)
        },
        onCancelled: () => {
          chatStore.commitCancelled()
          scrollToBottom()
        },
        onRouterReplan: (reason, iteration, newAgents) => {
          chatStore.pipelineRouterReplan(reason, iteration, newAgents)
          scrollToBottom()
        },
        onAgentReplan: (agentName, reason, iteration) => {
          chatStore.pipelineAgentReplan(agentName, reason, iteration)
        },
        onConsentRequired: (data) => {
          pendingConsent.value = {
            requestId: data.request_id,
            toolName: data.tool_name,
            operation: data.operation,
          }
        },
      },
    )
  } catch (e) {
    chatStore.streaming = false
    console.error(e)
  }
}

async function handleCancel() {
  if (cancelling.value || !chatStore.streaming) return
  cancelling.value = true
  const streamId = getActiveStreamId()
  try {
    abortStream()
    if (streamId) await apiCancel(streamId)
  } finally {
    cancelling.value = false
  }
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault()
    sendMessage()
  }
}

const displayMessages = computed(() => chatStore.messages)

const userMessageList = computed(() =>
  chatStore.messages
    .map((msg, idx) => ({ content: msg.content, role: msg.role, idx }))
    .filter((item) => item.role === 'user'),
)

function scrollToMsg(idx: number) {
  activeIdx.value = idx
  const container = msgListRef.value
  const el = document.getElementById(`msg-${idx}`)
  if (!container || !el) return
  const offset = el.getBoundingClientRect().top - container.getBoundingClientRect().top
  container.scrollBy({ top: offset - 20, behavior: 'smooth' })
}

function handleQuote(text: string) {
  const lines = text.split('\n').map((l) => `> ${l}`).join('\n')
  input.value = input.value ? `${lines}\n\n${input.value}` : `${lines}\n\n`
  nextTick(() => {
    inputRef.value?.focus()
    // 光标移到末尾
    const len = input.value.length
    inputRef.value?.setSelectionRange(len, len)
  })
}

// ── pipeline 渲染辅助 ──────────────────────────────────────────

function pipelineHasContent(p: PipelineState) {
  return p.planAgents.length > 0 || p.agents.length > 0
}

function truncateArgs(args: string, max = 80) {
  return args.length > max ? args.slice(0, max) + '…' : args
}
</script>

<template>
  <div class="chat-view">
    <!-- 危险操作授权对话框 -->
    <ConsentDialog
      v-if="pendingConsent"
      :request-id="pendingConsent.requestId"
      :tool-name="pendingConsent.toolName"
      :operation="pendingConsent.operation"
      @resolved="pendingConsent = null"
    />

    <!-- 顶部栏 -->
    <div class="chat-header">
      <div class="header-left">
        <span class="chat-title">智能对话</span>
      </div>
      <div class="header-right">
        <select
          v-model="chatStore.selectedAgent"
          class="agent-select"
        >
          <option value="">自动选择 Agent</option>
          <option v-for="ag in agents" :key="ag.name" :value="ag.name">
            {{ ag.name }}
          </option>
        </select>
        <button class="btn-ghost" @click="historyDrawerVisible = true">历史记录</button>
        <button class="btn-ghost btn-danger-ghost" @click="chatStore.clearMessages">清空</button>
      </div>
    </div>

    <!-- 主体：消息区 + 右侧当前会话提问栏 -->
    <div class="chat-body">
    <div ref="msgListRef" class="msg-list" @scroll="handleScroll">

      <!-- 加载历史提示 -->
      <div v-if="chatStore.historyLoading" class="history-tip">
        <span class="spinner-xs"></span> 加载历史…
      </div>
      <div
        v-else-if="chatStore.historyPage > 0 && !chatStore.hasMoreHistory && chatStore.historyTotal > 0"
        class="history-tip history-end"
      >— 已是最早记录 —</div>

      <!-- 消息列表 -->
      <template v-for="(msg, idx) in displayMessages" :key="idx">
        <div :id="`msg-${idx}`" :class="['msg-row', msg.role, { 'msg-active': activeIdx === idx }]">
          <!-- 头像 -->
          <div class="msg-avatar">
            <span v-if="msg.role === 'user'" class="avatar-user">U</span>
            <span v-else class="avatar-bot">H</span>
          </div>

          <div class="msg-col">
            <div class="msg-role-label">{{ msg.role === 'user' ? '你' : 'Hermes' }}</div>
            <MessageBubble
              :role="msg.role"
              :content="msg.content"
              :active="activeIdx === idx"
              @quote="handleQuote"
            />

            <!-- 历史消息附带的 pipeline 摘要 -->
            <div
              v-if="msg.pipeline && pipelineHasContent(msg.pipeline)"
              class="pipeline-summary"
            >
              <button
                class="pipeline-toggle"
                @click="msg.pipeline.expanded = !msg.pipeline.expanded"
              >
                <span class="pipeline-toggle-icon">{{ msg.pipeline.expanded ? '▾' : '▸' }}</span>
                <span>执行详情</span>
                <span class="pipeline-badge">{{ msg.pipeline.agents.length }} 个 Agent</span>
                <span v-if="msg.pipeline.cancelled" class="badge-cancelled">已取消</span>
              </button>
              <div v-if="msg.pipeline.expanded" class="pipeline-body">
                <PipelineView :pipeline="msg.pipeline" />
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- 流式消息 -->
      <div v-if="chatStore.streaming" class="msg-row assistant">
        <div class="msg-avatar">
          <span class="avatar-bot">H</span>
        </div>
        <div class="msg-col">
          <div class="msg-role-label">Hermes</div>

          <!-- 实时 pipeline -->
          <div
            v-if="pipelineHasContent(chatStore.pipeline)"
            class="pipeline-panel"
          >
            <button class="pipeline-toggle" @click="chatStore.togglePipelineExpand()">
              <span class="pipeline-toggle-icon">{{ chatStore.pipeline.expanded ? '▾' : '▸' }}</span>
              <span v-if="!chatStore.pipeline.done" class="pipeline-running-label">
                <span class="spinner-xs"></span> 执行中…
              </span>
              <span v-else>执行详情</span>
              <span class="pipeline-badge">{{ chatStore.pipeline.agents.length }} 个 Agent</span>
            </button>
            <div v-if="chatStore.pipeline.expanded" class="pipeline-body">
              <!-- 路由重规划提示 -->
              <div v-if="chatStore.pipeline.routerReplanReason" class="replan-notice">
                ↻ 第 {{ chatStore.pipeline.routerIteration }} 轮重新规划：{{ chatStore.pipeline.routerReplanReason }}
              </div>

              <!-- Agent 列表 -->
              <div
                v-for="agent in chatStore.pipeline.agents"
                :key="agent.name"
                class="agent-block"
              >
                <!-- Agent 标题行：name + 任务描述 -->
                <div class="agent-header">
                  <span :class="['agent-status-dot', agent.status]"></span>
                  <span class="agent-title-wrap">
                    <span class="agent-name">{{ agent.name }}</span>
                    <span class="agent-task-sep"> 执行任务：</span>
                    <span class="agent-task-desc">{{ agent.taskDescription || '执行中…' }}</span>
                  </span>
                  <span v-if="agent.replanCount" class="replan-badge">第 {{ agent.replanCount + 1 }} 轮</span>
                </div>

                <!-- L2 步骤列表（序号 + 描述 + 状态图标） -->
                <div v-if="agent.steps.length" class="step-list">
                  <div
                    v-for="(step, si) in agent.steps"
                    :key="step.id"
                    class="step-item"
                  >
                    <span class="step-num">{{ si + 1 }}、</span>
                    <span class="step-desc">{{ step.description }}</span>
                    <span :class="['step-icon', step.status]">
                      {{ step.status === 'running' ? '⟳' : step.status === 'done' ? '✓' : '✗' }}
                    </span>
                  </div>
                </div>

                <!-- 工具调用 -->
                <div v-if="agent.tools.length" class="tool-list">
                  <div
                    v-for="(tool, ti) in agent.tools"
                    :key="ti"
                    class="tool-item"
                  >
                    <div class="tool-header-row">
                      <span :class="['tool-status-dot', tool.status]"></span>
                      <span class="tool-name">{{ tool.toolName }}</span>
                      <span v-if="tool.elapsedMs" class="tool-elapsed">{{ tool.elapsedMs }}ms</span>
                    </div>
                    <div class="tool-args">{{ truncateArgs(tool.args) }}</div>
                    <div v-if="tool.result" class="tool-result">↳ {{ truncateArgs(tool.result, 120) }}</div>
                    <div v-if="tool.error" class="tool-error">✗ {{ tool.error }}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 流式文本 -->
          <div v-if="chatStore.streamingText" class="msg-bubble assistant streaming">
            {{ chatStore.streamingText }}<span class="cursor">▋</span>
          </div>
          <div v-else-if="!pipelineHasContent(chatStore.pipeline)" class="msg-bubble assistant streaming thinking">
            <span class="spinner-xs"></span> 思考中…
          </div>
        </div>
      </div>

    </div>

      <!-- 右侧当前会话提问栏 -->
      <div class="chat-sidebar">
        <div class="sidebar-header">
          <span class="sidebar-title">本次提问</span>
          <button class="btn-ghost sidebar-more" @click="historyDrawerVisible = true">更多</button>
        </div>
        <div v-if="userMessageList.length === 0" class="sidebar-empty">暂无记录</div>
        <div
          v-for="item in userMessageList"
          :key="item.idx"
          :class="['sidebar-item', { 'sidebar-item--active': activeIdx === item.idx }]"
          :title="item.content"
          @click="scrollToMsg(item.idx)"
        >
          {{ item.content.length > 18 ? item.content.slice(0, 18) + '…' : item.content }}
        </div>
      </div>
    </div><!-- /.chat-body -->

    <HistoryDrawer v-model="historyDrawerVisible" />

    <!-- 输入区 -->
    <div class="input-area">
      <div class="input-wrapper">
        <textarea
          ref="inputRef"
          v-model="input"
          class="chat-input"
          placeholder="输入消息… Ctrl+Enter 发送"
          rows="3"
          :disabled="chatStore.streaming"
          @keydown="handleKeydown"
        />
        <div class="input-actions">
          <button
            v-if="chatStore.streaming"
            class="btn-cancel"
            :disabled="cancelling"
            @click="handleCancel"
          >
            {{ cancelling ? '取消中…' : '终止' }}
          </button>
          <button
            v-else
            class="btn-send"
            :disabled="!input.trim()"
            @click="sendMessage"
          >
            发送
          </button>
        </div>
      </div>
      <div class="input-hint">Ctrl+Enter 发送 · 流式输出 · 取消终止并还原对话</div>
    </div>
  </div>
</template>

<!-- 内联 PipelineView 子组件（历史消息复用） -->
<script lang="ts">
import { defineComponent } from 'vue'
import type { PropType } from 'vue'
import type { PipelineState as PS } from '@/types'

const PipelineView = defineComponent({
  name: 'PipelineView',
  props: { pipeline: { type: Object as PropType<PS>, required: true } },
  template: `
    <div>
      <div v-if="pipeline.planAgents.length" class="plan-row">
        <span class="plan-label">计划</span>
        <span v-for="a in pipeline.planAgents" :key="a" class="agent-badge">{{ a }}</span>
      </div>
      <div v-for="agent in pipeline.agents" :key="agent.name" class="agent-block">
        <div class="agent-header">
          <span :class="['agent-status-dot', agent.status]"></span>
          <span class="agent-name">{{ agent.name }}</span>
          <span class="agent-meta">
            <span v-if="agent.steps.length">{{ agent.steps.length }} 步</span>
            <span v-if="agent.tools.length">{{ agent.tools.length }} 工具</span>
          </span>
        </div>
        <div v-if="agent.steps.length" class="step-list">
          <div v-for="step in agent.steps" :key="step.id" class="step-item">
            <span :class="['step-icon', step.status]">
              {{ step.status === 'running' ? '⟳' : step.status === 'done' ? '✓' : '✗' }}
            </span>
            <span class="step-desc">{{ step.description }}</span>
          </div>
        </div>
        <div v-if="agent.tools.length" class="tool-list">
          <div v-for="(tool, ti) in agent.tools" :key="ti" class="tool-item">
            <div class="tool-header-row">
              <span :class="['tool-status-dot', tool.status]"></span>
              <span class="tool-name">{{ tool.toolName }}</span>
              <span v-if="tool.elapsedMs" class="tool-elapsed">{{ tool.elapsedMs }}ms</span>
            </div>
            <div class="tool-args">{{ tool.args.length > 80 ? tool.args.slice(0,80)+'…' : tool.args }}</div>
            <div v-if="tool.result" class="tool-result">↳ {{ tool.result.length > 120 ? tool.result.slice(0,120)+'…' : tool.result }}</div>
            <div v-if="tool.error" class="tool-error">✗ {{ tool.error }}</div>
          </div>
        </div>
      </div>
    </div>
  `,
})

export default { components: { PipelineView } }
</script>

<style scoped>
/* ── 设计变量（Claude 风格） ─────────────────────────────────── */
.chat-view {
  --canvas:        #faf9f5;
  --surface-soft:  #f5f0e8;
  --surface-card:  #efe9de;
  --surface-cream: #e8e0d2;
  --hairline:      #e6dfd8;
  --hairline-soft: #ebe6df;
  --ink:           #141413;
  --body:          #3d3d3a;
  --muted:         #6c6a64;
  --muted-soft:    #8e8b82;
  --primary:       #cc785c;
  --primary-active:#a9583e;
  --on-primary:    #ffffff;
  --success:       #5db872;
  --error:         #c64545;
  --warning:       #d4a017;
  --accent-teal:   #5db8a6;

  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--canvas);
  font-family: 'Inter', 'StyreneB', -apple-system, sans-serif;
  color: var(--ink);
}

/* ── 顶部栏 ──────────────────────────────────────────────────── */
.chat-header {
  height: 56px;
  background: var(--canvas);
  border-bottom: 1px solid var(--hairline);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  flex-shrink: 0;
}
.chat-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--ink);
}
.header-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.agent-select {
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--hairline);
  border-radius: 6px;
  background: var(--canvas);
  color: var(--body);
  font-size: 13px;
  outline: none;
  cursor: pointer;
  transition: border-color 0.15s;
}
.agent-select:hover { border-color: var(--muted-soft); }
.agent-select:focus { border-color: var(--primary); }

.btn-ghost {
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--hairline);
  border-radius: 6px;
  background: transparent;
  color: var(--muted);
  font-size: 13px;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.btn-ghost:hover { background: var(--surface-soft); color: var(--body); }
.btn-danger-ghost:hover { color: var(--error); border-color: var(--error); background: transparent; }

/* ── 主体布局 ────────────────────────────────────────────────── */
.chat-body {
  flex: 1;
  display: flex;
  overflow: hidden;
}

/* ── 消息列表 ────────────────────────────────────────────────── */
.msg-list {
  flex: 1;
  overflow-y: auto;
  padding: 32px 0;
  display: flex;
  flex-direction: column;
  gap: 0;
  scrollbar-width: thin;
  scrollbar-color: var(--hairline) transparent;
}

.history-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  color: var(--muted-soft);
  padding: 4px 0 16px;
}
.history-end { color: var(--hairline); }

/* ── 消息行 ──────────────────────────────────────────────────── */
.msg-row {
  display: flex;
  gap: 12px;
  padding: 12px 32px;
  transition: background 0.1s;
}
.msg-row:hover { background: var(--surface-soft); }
.msg-row.user {
  flex-direction: row-reverse;
}

.msg-avatar { flex-shrink: 0; }

.avatar-user,
.avatar-bot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  font-size: 13px;
  font-weight: 600;
}
.avatar-user {
  background: var(--primary);
  color: var(--on-primary);
}
.avatar-bot {
  background: var(--surface-cream);
  color: var(--muted);
}

.msg-col {
  flex: 1;
  min-width: 0;
  max-width: 720px;
}
.msg-row.user .msg-col { align-items: flex-end; display: flex; flex-direction: column; }

.msg-role-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--muted);
  margin-bottom: 4px;
  letter-spacing: 0.3px;
}

.msg-bubble {
  display: inline-block;
  border-radius: 12px;
  padding: 10px 14px;
  font-size: 14px;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-word;
  max-width: 100%;
}
.msg-bubble.user {
  background: var(--primary);
  color: var(--on-primary);
  border-radius: 12px 4px 12px 12px;
}
.msg-bubble.assistant {
  background: #ffffff;
  border: 1px solid var(--hairline-soft);
  color: var(--body);
  border-radius: 4px 12px 12px 12px;
}
.msg-bubble.streaming { border-color: var(--primary); }
.msg-bubble.thinking {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--muted);
  font-size: 13px;
  padding: 8px 12px;
}

.cursor {
  display: inline-block;
  animation: blink 1s step-end infinite;
  color: var(--primary);
}
@keyframes blink { 50% { opacity: 0 } }

/* ── 右侧当前会话历史栏 ─────────────────────────────────────── */
.chat-sidebar {
  width: 168px;
  flex-shrink: 0;
  border-left: 1px solid var(--hairline);
  background: var(--surface-soft);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px 8px;
  border-bottom: 1px solid var(--hairline-soft);
  flex-shrink: 0;
}
.sidebar-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.8px;
}
.sidebar-more {
  font-size: 11px;
  height: 24px;
  padding: 0 8px;
  border-radius: 4px;
}
.sidebar-empty {
  font-size: 12px;
  color: var(--hairline);
  text-align: center;
  padding-top: 20px;
}
.sidebar-item {
  font-size: 12px;
  color: var(--muted);
  padding: 7px 12px;
  cursor: pointer;
  border-bottom: 1px solid var(--hairline-soft);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: background 0.12s, color 0.12s;
  scroll-margin-top: 20px;
}
.sidebar-item:hover {
  background: var(--surface-card);
  color: var(--body);
}
.sidebar-item--active {
  background: var(--surface-card);
  color: var(--primary);
  font-weight: 500;
  border-left: 2px solid var(--primary);
  padding-left: 10px;
}

/* ── Pipeline 面板 ───────────────────────────────────────────── */
.pipeline-panel,
.pipeline-summary {
  margin-top: 8px;
  border: 1px solid var(--hairline);
  border-radius: 8px;
  overflow: hidden;
  background: var(--surface-soft);
  font-size: 12px;
}

.pipeline-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 8px 12px;
  background: transparent;
  border: none;
  cursor: pointer;
  font-size: 12px;
  color: var(--muted);
  text-align: left;
  transition: background 0.15s;
}
.pipeline-toggle:hover { background: var(--surface-card); }
.pipeline-toggle-icon { font-size: 10px; color: var(--muted-soft); }
.pipeline-running-label {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--primary);
  font-weight: 500;
}
.pipeline-badge {
  margin-left: auto;
  background: var(--surface-card);
  border: 1px solid var(--hairline);
  border-radius: 99px;
  padding: 1px 8px;
  font-size: 11px;
  color: var(--muted);
}
.badge-cancelled {
  background: #fce8e8;
  color: var(--error);
  border-radius: 99px;
  padding: 1px 8px;
  font-size: 11px;
}

.pipeline-body {
  padding: 8px 12px 12px;
  border-top: 1px solid var(--hairline-soft);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 计划行 */
.plan-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.plan-label {
  font-size: 11px;
  font-weight: 500;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.8px;
}
.agent-badge {
  background: var(--surface-card);
  border: 1px solid var(--hairline);
  border-radius: 99px;
  padding: 2px 8px;
  font-size: 11px;
  color: var(--body);
}

/* Agent 块 */
.agent-block {
  background: #ffffff;
  border: 1px solid var(--hairline-soft);
  border-radius: 6px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.agent-header {
  display: flex;
  align-items: center;
  gap: 6px;
}
.agent-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}
.agent-status-dot.running { background: var(--primary); animation: pulse 1.2s ease-in-out infinite; }
.agent-status-dot.done    { background: var(--success); }
.agent-status-dot.error   { background: var(--error); }
@keyframes pulse { 0%,100% { opacity: 1 } 50% { opacity: 0.4 } }

.agent-name {
  font-weight: 500;
  color: var(--body);
  font-size: 12px;
}
.agent-meta {
  margin-left: auto;
  display: flex;
  gap: 8px;
  font-size: 11px;
  color: var(--muted-soft);
}

/* 步骤列表 */
.step-list {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-left: 13px;
}
.step-item {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  font-size: 12px;
  color: var(--muted);
  line-height: 1.4;
}
.step-icon {
  font-size: 10px;
  flex-shrink: 0;
  margin-top: 1px;
}
.step-icon.running { color: var(--primary); animation: spin 1s linear infinite; }
.step-icon.done    { color: var(--success); }
.step-icon.error   { color: var(--error); }
@keyframes spin { to { transform: rotate(360deg) } }
.step-desc { color: var(--body); }

/* 工具调用列表 */
.tool-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-left: 13px;
}
.tool-item {
  background: var(--surface-soft);
  border: 1px solid var(--hairline-soft);
  border-radius: 4px;
  padding: 5px 8px;
  font-size: 11px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.tool-header-row {
  display: flex;
  align-items: center;
  gap: 5px;
}
.tool-status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}
.tool-status-dot.running { background: var(--primary); animation: pulse 1.2s ease-in-out infinite; }
.tool-status-dot.done    { background: var(--success); }
.tool-status-dot.error   { background: var(--error); }

.tool-name {
  font-weight: 500;
  color: var(--body);
  font-family: 'JetBrains Mono', ui-monospace, monospace;
}
.tool-elapsed {
  margin-left: auto;
  color: var(--muted-soft);
  font-size: 10px;
}
.tool-args {
  color: var(--muted);
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 10px;
  white-space: pre-wrap;
  word-break: break-all;
}
.tool-result {
  color: var(--success);
  font-size: 11px;
  white-space: pre-wrap;
  word-break: break-word;
}
.tool-error {
  color: var(--error);
  font-size: 11px;
}

/* ── 输入区 ───────────────────────────────────────────────────── */
.input-area {
  padding: 16px 24px 20px;
  background: var(--canvas);
  border-top: 1px solid var(--hairline);
  flex-shrink: 0;
}
.input-wrapper {
  display: flex;
  gap: 10px;
  align-items: flex-end;
}
.chat-input {
  flex: 1;
  border: 1px solid var(--hairline);
  border-radius: 10px;
  padding: 10px 14px;
  font-size: 14px;
  font-family: inherit;
  color: var(--ink);
  background: #ffffff;
  resize: none;
  outline: none;
  line-height: 1.6;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.chat-input:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(204, 120, 92, 0.12);
}
.chat-input:disabled { background: var(--surface-soft); color: var(--muted); }

.input-actions { display: flex; flex-direction: column; }
.btn-send {
  height: 40px;
  min-width: 72px;
  padding: 0 16px;
  background: var(--primary);
  color: var(--on-primary);
  border: none;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s;
}
.btn-send:hover:not(:disabled) { background: var(--primary-active); }
.btn-send:disabled { background: var(--hairline); color: var(--muted); cursor: not-allowed; }

.btn-cancel {
  height: 40px;
  min-width: 72px;
  padding: 0 16px;
  background: transparent;
  color: var(--error);
  border: 1px solid var(--error);
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s;
}
.btn-cancel:hover:not(:disabled) { background: #fce8e8; }
.btn-cancel:disabled { opacity: 0.5; cursor: not-allowed; }

.input-hint {
  margin-top: 6px;
  font-size: 11px;
  color: var(--muted-soft);
  text-align: right;
}

/* ── 微型 spinner ─────────────────────────────────────────────── */
.spinner-xs {
  display: inline-block;
  width: 10px;
  height: 10px;
  border: 1.5px solid var(--hairline);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  vertical-align: middle;
  flex-shrink: 0;
}
</style>
