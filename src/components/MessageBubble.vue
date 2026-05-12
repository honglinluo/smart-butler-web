<script setup lang="ts">
import { computed, ref } from 'vue'
import { renderMarkdown } from '@/utils/markdown'

const props = defineProps<{
  role: 'user' | 'assistant'
  content: string
  active?: boolean
}>()
const emit = defineEmits<{ quote: [string] }>()

const copied = ref(false)

const rendered = computed(() =>
  props.role === 'assistant' ? renderMarkdown(props.content) : '',
)

function copyAll() {
  navigator.clipboard.writeText(props.content).then(() => {
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  })
}

function quoteThis() {
  emit('quote', props.content)
}

// 代码块"复制代码"按钮通过事件委托处理
function onBubbleClick(e: MouseEvent) {
  const btn = (e.target as HTMLElement).closest('[data-copy-code]') as HTMLElement | null
  if (!btn) return
  e.stopPropagation()
  const code = decodeURIComponent(btn.dataset.copyCode ?? '')
  navigator.clipboard.writeText(code).then(() => {
    const prev = btn.textContent
    btn.textContent = '已复制 ✓'
    setTimeout(() => { btn.textContent = prev ?? '复制代码' }, 2000)
  })
}
</script>

<template>
  <div class="mb-wrap" :class="[`mb-${role}`, { 'mb-active': active }]">
    <!-- 气泡主体 -->
    <div class="mb-bubble" @click="onBubbleClick">
      <div v-if="role === 'assistant'" v-html="rendered" />
      <template v-else>{{ content }}</template>
    </div>

    <!-- 操作栏：hover 时浮现 -->
    <div class="mb-actions">
      <button class="mb-action-btn" @click="copyAll">
        {{ copied ? '已复制 ✓' : '复制' }}
      </button>
      <button class="mb-action-btn" @click="quoteThis">引用</button>
    </div>
  </div>
</template>

<style scoped>
/* ── 外层容器 ── */
.mb-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-width: 100%;
}

/* ── 气泡主体（继承 ChatView 的 CSS 变量）── */
.mb-bubble {
  display: inline-block;
  border-radius: 12px;
  padding: 10px 14px;
  font-size: 14px;
  line-height: 1.65;
  word-break: break-word;
  max-width: 100%;
  transition: box-shadow 0.2s;
}
.mb-user .mb-bubble {
  background: var(--primary, #cc785c);
  color: var(--on-primary, #fff);
  border-radius: 12px 4px 12px 12px;
  white-space: pre-wrap;
}
.mb-assistant .mb-bubble {
  background: #ffffff;
  border: 1px solid var(--hairline-soft, #ebe6df);
  color: var(--body, #3d3d3a);
  border-radius: 4px 12px 12px 12px;
}
.mb-active .mb-bubble {
  box-shadow: 0 0 0 2px rgba(204, 120, 92, 0.35);
}

/* ── 操作栏 ── */
.mb-actions {
  display: flex;
  gap: 4px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s;
}
.mb-user .mb-actions { justify-content: flex-end; }
.mb-wrap:hover .mb-actions {
  opacity: 1;
  pointer-events: auto;
}
.mb-action-btn {
  height: 22px;
  padding: 0 8px;
  border: 1px solid var(--hairline, #e6dfd8);
  border-radius: 4px;
  background: var(--canvas, #faf9f5);
  color: var(--muted, #6c6a64);
  font-size: 11px;
  cursor: pointer;
  transition: background 0.12s, color 0.12s;
}
.mb-action-btn:hover {
  background: var(--surface-card, #efe9de);
  color: var(--primary, #cc785c);
}

/* ── Markdown 内容（v-html 穿透）── */
.mb-assistant .mb-bubble :deep(p) { margin: 0 0 8px; }
.mb-assistant .mb-bubble :deep(p:last-child) { margin-bottom: 0; }
.mb-assistant .mb-bubble :deep(h1),
.mb-assistant .mb-bubble :deep(h2),
.mb-assistant .mb-bubble :deep(h3) {
  font-weight: 600;
  margin: 12px 0 6px;
  color: var(--ink, #141413);
}
.mb-assistant .mb-bubble :deep(ul),
.mb-assistant .mb-bubble :deep(ol) {
  padding-left: 20px;
  margin: 6px 0;
}
.mb-assistant .mb-bubble :deep(li) { margin: 3px 0; }
.mb-assistant .mb-bubble :deep(blockquote) {
  border-left: 3px solid var(--hairline, #e6dfd8);
  margin: 8px 0;
  padding: 4px 12px;
  color: var(--muted, #6c6a64);
}
.mb-assistant .mb-bubble :deep(a) {
  color: var(--primary, #cc785c);
  text-decoration: underline;
}
.mb-assistant .mb-bubble :deep(img) {
  max-width: 100%;
  border-radius: 6px;
}
.mb-assistant .mb-bubble :deep(table) {
  border-collapse: collapse;
  width: 100%;
  margin: 8px 0;
  font-size: 13px;
}
.mb-assistant .mb-bubble :deep(th),
.mb-assistant .mb-bubble :deep(td) {
  border: 1px solid var(--hairline, #e6dfd8);
  padding: 6px 10px;
  text-align: left;
}
.mb-assistant .mb-bubble :deep(th) {
  background: var(--surface-soft, #f5f0e8);
  font-weight: 600;
}
.mb-assistant .mb-bubble :deep(code:not(.hljs)) {
  background: var(--surface-soft, #f5f0e8);
  padding: 1px 5px;
  border-radius: 4px;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 0.88em;
  color: var(--primary, #cc785c);
}
.mb-assistant .mb-bubble :deep(hr) {
  border: none;
  border-top: 1px solid var(--hairline, #e6dfd8);
  margin: 12px 0;
}

/* ── 代码块 ── */
.mb-assistant .mb-bubble :deep(.md-code-block) {
  border: 1px solid var(--hairline, #e6dfd8);
  border-radius: 8px;
  overflow: hidden;
  margin: 8px 0;
}
.mb-assistant .mb-bubble :deep(.md-code-header) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--surface-soft, #f5f0e8);
  padding: 5px 12px;
  border-bottom: 1px solid var(--hairline, #e6dfd8);
}
.mb-assistant .mb-bubble :deep(.md-code-lang) {
  font-size: 11px;
  color: var(--muted, #6c6a64);
  font-family: 'JetBrains Mono', ui-monospace, monospace;
}
.mb-assistant .mb-bubble :deep(.md-copy-btn) {
  font-size: 11px;
  color: var(--muted, #6c6a64);
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  transition: color 0.12s;
}
.mb-assistant .mb-bubble :deep(.md-copy-btn:hover) {
  color: var(--primary, #cc785c);
}
.mb-assistant .mb-bubble :deep(pre) {
  margin: 0;
  padding: 12px;
  overflow-x: auto;
  font-size: 13px;
}
.mb-assistant .mb-bubble :deep(pre code) {
  background: none;
  padding: 0;
  color: inherit;
}
</style>
