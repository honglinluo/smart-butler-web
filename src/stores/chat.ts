import { defineStore } from 'pinia'
import type { ChatMessage, ChatTurn, PipelineAgent, PipelineState } from '@/types'
import type { PlanningData } from '@/utils/stream'
import { getChatHistory } from '@/api/chat'

const PAGE_SIZE = 10

function turnsToMessages(turns: ChatTurn[]): ChatMessage[] {
  return turns.flatMap((t) => [
    { role: 'user' as const, content: t.user_input, turn_id: t.turn_id, timestamp: t.timestamp },
    { role: 'assistant' as const, content: t.assistant_response, turn_id: t.turn_id, timestamp: t.timestamp },
  ])
}

function emptyPipeline(): PipelineState {
  return {
    planAgents: [],
    agentDescriptions: {},
    agents: [],
    expanded: true,
    done: false,
    cancelled: false,
    routerIteration: 1,
  }
}

export const useChatStore = defineStore('chat', {
  state: () => ({
    messages: [] as ChatMessage[],
    streaming: false,
    streamingText: '',
    selectedAgent: '' as string,
    historyTotal: 0,
    historyPage: 0,
    historyLoading: false,
    hasMoreHistory: false,
    pipeline: emptyPipeline() as PipelineState,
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
        const pipeline = this.pipeline.done || this.pipeline.cancelled
          ? JSON.parse(JSON.stringify(this.pipeline))
          : undefined
        this.messages.push({ role: 'assistant', content: this.streamingText, pipeline })
        this.streamingText = ''
      }
      this.streaming = false
      this.pipeline = emptyPipeline()
    },

    commitCancelled() {
      if (this.streamingText) {
        this.messages.push({
          role: 'assistant',
          content: this.streamingText + ' [已取消]',
          pipeline: JSON.parse(JSON.stringify({ ...this.pipeline, cancelled: true, done: true })),
        })
        this.streamingText = ''
      }
      this.streaming = false
      this.pipeline = emptyPipeline()
    },

    // ── pipeline 事件处理 ────────────────────────────────────────

    pipelinePlanning(data: PlanningData) {
      if (data.isReplan) {
        // 重规划：更新描述和 planAgents，保留已执行 agents 的历史
        this.pipeline.planAgents = data.planAgents
        this.pipeline.agentDescriptions = {
          ...this.pipeline.agentDescriptions,
          ...data.agentDescriptions,
        }
        this.pipeline.routerIteration = (data.iteration ?? 0) + 1
      } else {
        this.pipeline.planAgents = data.planAgents
        this.pipeline.agentDescriptions = data.agentDescriptions
        this.pipeline.routerIteration = 1
      }
    },

    pipelineAgentStart(agentName: string) {
      const exists = this.pipeline.agents.find((a) => a.name === agentName)
      if (!exists) {
        this.pipeline.agents.push({
          name: agentName,
          taskDescription: this.pipeline.agentDescriptions[agentName],
          status: 'running',
          steps: [],
          tools: [],
          replanCount: 0,
        })
      }
    },

    pipelineAgentDone(agentName: string) {
      const agent = this.pipeline.agents.find((a) => a.name === agentName)
      if (agent) agent.status = 'done'
    },

    pipelineStepStart(agentName: string, stepId: string, description: string) {
      const agent = this._getOrCreateAgent(agentName)
      const existing = agent.steps.find((s) => s.id === stepId)
      if (!existing) {
        agent.steps.push({ id: stepId, description, status: 'running' })
      }
    },

    pipelineStepDone(agentName: string, stepId: string, success: boolean, result: string) {
      const agent = this.pipeline.agents.find((a) => a.name === agentName)
      if (!agent) return
      const step = agent.steps.find((s) => s.id === stepId)
      if (step) {
        step.status = success ? 'done' : 'error'
        step.result = result
      }
    },

    pipelineToolCall(agentName: string, toolName: string, args: string) {
      const agent = this._getOrCreateAgent(agentName)
      agent.tools.push({ toolName, args, status: 'running' })
    },

    pipelineToolResult(agentName: string, toolName: string, result: string, elapsedMs?: number) {
      const agent = this.pipeline.agents.find((a) => a.name === agentName)
      if (!agent) return
      const tool = [...agent.tools].reverse().find((t) => t.toolName === toolName && t.status === 'running')
      if (tool) {
        tool.result = result
        tool.elapsedMs = elapsedMs
        tool.status = 'done'
      }
    },

    pipelineToolError(agentName: string, toolName: string, error: string) {
      const agent = this.pipeline.agents.find((a) => a.name === agentName)
      if (!agent) return
      const tool = [...agent.tools].reverse().find((t) => t.toolName === toolName && t.status === 'running')
      if (tool) {
        tool.error = error
        tool.status = 'error'
      }
    },

    pipelineMarkDone() {
      this.pipeline.done = true
    },

    togglePipelineExpand() {
      this.pipeline.expanded = !this.pipeline.expanded
    },

    pipelineRouterReplan(reason: string, iteration: number, newAgents: string[]) {
      this.pipeline.routerReplanReason = reason
      this.pipeline.routerIteration = iteration + 1
      // 将之前运行中的 agents 标为 done，为下一轮腾空
      for (const ag of this.pipeline.agents) {
        if (ag.status === 'running') ag.status = 'done'
      }
      // 预登记新 agent 名称（描述在后续 planning 事件更新）
      for (const name of newAgents) {
        const exists = this.pipeline.agents.find((a) => a.name === name)
        if (!exists) {
          this.pipeline.agents.push({
            name,
            taskDescription: this.pipeline.agentDescriptions[name],
            status: 'running',
            steps: [],
            tools: [],
            replanCount: 0,
          })
        }
      }
    },

    pipelineAgentReplan(agentName: string, _reason: string, iteration: number) {
      const agent = this.pipeline.agents.find((a) => a.name === agentName)
      if (agent) {
        agent.replanCount = iteration
        // 清空旧步骤，准备接收新一轮步骤
        agent.steps = []
      }
    },

    // ── 历史记录 ─────────────────────────────────────────────────

    async loadHistory() {
      const res = await getChatHistory(1, PAGE_SIZE)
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
      this.pipeline = emptyPipeline()
    },

    // ── 内部工具 ─────────────────────────────────────────────────

    _getOrCreateAgent(agentName: string): PipelineAgent {
      let agent = this.pipeline.agents.find((a) => a.name === agentName)
      if (!agent) {
        agent = {
          name: agentName,
          taskDescription: this.pipeline.agentDescriptions[agentName],
          status: 'running',
          steps: [],
          tools: [],
          replanCount: 0,
        }
        this.pipeline.agents.push(agent)
      }
      return agent
    },
  },
})
