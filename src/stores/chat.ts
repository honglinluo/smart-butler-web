import { defineStore } from 'pinia'
import type { ChatMessage, ChatTurn } from '@/types'
import { getChatHistory } from '@/api/chat'

const PAGE_SIZE = 10

function turnsToMessages(turns: ChatTurn[]): ChatMessage[] {
  return turns.flatMap((t) => [
    { role: 'user' as const, content: t.user_input, turn_id: t.turn_id, timestamp: t.timestamp },
    { role: 'assistant' as const, content: t.assistant_response, turn_id: t.turn_id, timestamp: t.timestamp },
  ])
}

export const useChatStore = defineStore('chat', {
  state: () => ({
    messages: [] as ChatMessage[],
    streaming: false,
    streamingText: '',
    selectedAgent: '' as string,
    historyTotal: 0,
    historyPage: 0,       // 0 = 未加载
    historyLoading: false,
    hasMoreHistory: false,
  }),
  actions: {
    addMessage(msg: ChatMessage) {
      this.messages.push(msg)
    },
    appendStreamToken(token: string) {
      this.streamingText += token
    },
    commitStream() {
      if (this.streamingText) {
        this.messages.push({ role: 'assistant', content: this.streamingText })
        this.streamingText = ''
      }
      this.streaming = false
    },
    async loadHistory() {
      const res = await getChatHistory(1, PAGE_SIZE)
      // API 返回最新在前，反转后最新在底部，每条 turn 展开为 user + assistant 两条消息
      this.messages = turnsToMessages([...res.history].reverse())
      this.historyTotal = res.total
      this.historyPage = 1
      this.hasMoreHistory = res.total > PAGE_SIZE
    },
    async loadMoreHistory() {
      if (this.historyLoading || !this.hasMoreHistory) return
      this.historyLoading = true
      const nextPage = this.historyPage + 1
      try {
        const res = await getChatHistory(nextPage, PAGE_SIZE)
        const older = turnsToMessages([...res.history].reverse())
        this.messages = [...older, ...this.messages]
        this.historyPage = nextPage
        this.hasMoreHistory = nextPage * PAGE_SIZE < res.total
      } finally {
        this.historyLoading = false
      }
    },
    clearMessages() {
      this.messages = []
      this.streamingText = ''
      this.historyPage = 0
      this.historyTotal = 0
      this.hasMoreHistory = false
    },
  },
})
