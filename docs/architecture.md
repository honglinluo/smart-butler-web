# 智能管家 Web 前端 — 架构说明文档

## 一、项目概述

**智能管家（Smart Butler）** 是一个基于 AI 的个人助手 Web 应用，前端与 FastAPI 后端通信，提供智能对话、模型管理、Agent 配置、工具管理和定时任务五大功能模块。

| 项目名 | zhijia-client |
|--------|---------------|
| 框架   | Vue 3 + TypeScript |
| 构建工具 | Vite 8 |
| UI 库  | Element Plus 2 |
| 状态管理 | Pinia 2 |
| HTTP   | Axios 1 |
| 后端   | FastAPI（`http://localhost:8000`） |

---

## 二、目录结构

```
src/
├── api/              # HTTP 接口封装（对应后端路由）
│   ├── request.ts    # Axios 实例、拦截器
│   ├── auth.ts       # 认证（登录/注册/加密）
│   ├── chat.ts       # 对话、流式、上传、consent 响应
│   ├── models.ts     # 模型管理
│   ├── agents.ts     # Agent 管理
│   ├── tools.ts      # 工具管理 + 危险操作开关
│   └── scheduler.ts  # 定时任务
├── stores/           # Pinia 全局状态
│   ├── auth.ts       # 登录态、token、用户信息
│   └── chat.ts       # 消息列表、流式状态、pipeline、历史
├── views/            # 页面组件（路由级）
│   ├── auth/LoginView.vue
│   ├── chat/ChatView.vue          # 含 ConsentDialog 集成
│   ├── models/ModelsView.vue
│   ├── agents/AgentsView.vue
│   ├── tools/
│   │   ├── ToolsView.vue          # Tab：工具列表 / 危险操作配置
│   │   └── DangerousOpsSettings.vue  # 危险操作类型开关配置
│   └── scheduler/SchedulerView.vue
├── components/
│   ├── layout/MainLayout.vue      # 侧边栏 + 主内容框架
│   └── ConsentDialog.vue          # 危险操作授权弹窗
├── router/index.ts   # 路由定义 + 登录守卫
├── types/
│   ├── index.ts      # 所有业务类型定义
│   └── api.ts        # FastAPI 错误类型
└── utils/
    └── stream.ts     # SSE 流式对话解析器（含 consent_required 处理）
```

---

## 三、技术架构

### 3.1 请求层（`src/api/request.ts`）

所有 HTTP 请求通过统一的 Axios 实例发出，`baseURL` 为 `/api`（Vite dev 模式会代理到 `http://localhost:8000`）。

**请求拦截器**：自动从 Pinia `authStore` 读取 `token`，追加 `Authorization: Bearer <token>` 请求头。

**响应拦截器**：
- 成功时直接返回 `response.data`（FastAPI 响应体即业务数据，无包装层）。
- 401 时自动调用 `auth.logout()` 并跳转 `/login`。
- 其他错误从 `detail` 字段提取消息（FastAPI 标准错误格式），通过 `ElMessage.error` 弹出提示。

### 3.2 认证安全（RSA-OAEP-SHA256）

密码**不以明文传输**，登录/注册/修改密码流程如下：

```
1. 前端 GET /auth/public-key  →  获取 { public_key_pem, key_nonce }
2. 浏览器 Web Crypto API (RSA-OAEP-SHA256) 对密码加密
3. POST /auth/login  →  发送 { username, encrypted_password, key_nonce }
```

加密实现在 `src/api/auth.ts#encryptPassword`，使用 `crypto.subtle`（浏览器原生，无依赖）。

### 3.3 流式对话（SSE over POST）

聊天采用 **Server-Sent Events** 而非 WebSocket，通过 `fetch` + `ReadableStream` 实现（Axios 不支持流式读取，故绕过）。

实现位于 `src/utils/stream.ts`，支持完整的 SSE 事件类型：

| 事件 `type`       | 说明 |
|-------------------|------|
| `routing`         | 意图识别/路由结果（选择了哪个 Agent） |
| `planning`        | Pipeline 规划完成（含 agent 列表和描述） |
| `agent_start`     | 某个 Agent 开始执行 |
| `step_start`      | Agent 内部子步骤开始 |
| `step_done`       | Agent 内部子步骤完成 |
| `tool_call`       | 工具调用开始（含工具名和参数） |
| `tool_result`     | 工具调用成功（含结果和耗时） |
| `tool_error`      | 工具调用失败 |
| `agent_done`      | Agent 执行完成 |
| `consent_required`| 危险操作授权请求（含 `request_id`、`tool_name`、`operation`） |
| `token`           | 逐字输出的文本片段 |
| `done`            | 对话完成，携带 `turn_id` |
| `cancelled`       | 对话已被用户取消 |
| `error`           | 服务端错误消息 |

`ChatView` 通过 `chatStore.appendStreamToken()` 实时拼接文字，`chatStore.commitStream()` 在完成后将完整消息**深拷贝** Pipeline 状态并推入列表（确保历史消息 Pipeline 面板数据独立于 store 状态）。

### 3.4 状态管理

| Store | 持久化 | 内容 |
|-------|--------|------|
| `auth` | `localStorage` | `token`、`user_id`、`username` |
| `chat` | 内存 | 消息列表、流式缓冲、选中 Agent、Pipeline 执行状态 |

`chat` Store 中的 `pipeline: PipelineState` 跟踪完整的 Agent 执行过程：

```typescript
interface PipelineState {
  planAgents:        string[]               // 规划的 agent 顺序
  agentDescriptions: Record<string, string> // agent 名 → 任务描述
  agents:            PipelineAgent[]        // 运行时状态
  expanded:          boolean
  done:              boolean
  cancelled:         boolean
  routerIteration:   number                 // 重规划计数
}
```

`commitStream()` 使用 `JSON.parse(JSON.stringify(...))` 深拷贝 `pipeline`，与 store 的响应式代理解耦，确保历史消息的 Pipeline 面板不受后续 reset 影响。

### 3.5 危险操作授权流程（ConsentDialog）

当 SSE 收到 `consent_required` 事件时，`ChatView` 弹出 `ConsentDialog`，挂起流式输出等待用户决策：

```
SSE consent_required → pendingConsent ref 赋值 → ConsentDialog 显示
  ↓ 用户选择
respondConsent(request_id, decision) → POST /chat/consent
  ↓ 服务端 Future resolved
  → 工具恢复执行 → SSE 继续输出 → ConsentDialog 关闭
```

三种决策：
- **拒绝**：工具返回错误，LLM 知晓并给出提示
- **允许**：仅本次调用放行
- **当前对话允许**：本轮所有危险操作自动放行，不再弹窗

### 3.5 路由守卫

`router/index.ts` 的 `beforeEach` 钩子：未登录（`!auth.isLoggedIn`）访问非 `public` 路由时，重定向到 `/login?redirect=<原路径>`。

---

## 四、功能模块说明

### 4.1 认证（`/login`）

- 同一页面支持**登录**和**注册**切换。
- 密码通过 RSA-OAEP 加密后与 `key_nonce` 一起提交。
- 登录成功后 token 存入 `localStorage` 并自动跳转。

### 4.2 智能对话（`/chat`）

- 左上角可选 Agent（可选），不选则使用系统默认。
- 消息通过 SSE 流式返回，实时渲染逐字动画。
- 历史记录通过 `GET /chat/history` 在页面加载时拉取（最多 20 条，最新在底部）。
- `Ctrl+Enter` 快捷键发送消息。

### 4.3 模型管理（`/models`）

- 展示所有可用大语言模型列表。
- 可添加新模型（需填 model_name、API URL、可选 API Key、类型）。
- "设为当前"按钮调用 `POST /models/change`，切换激活模型；当前激活模型显示"使用中"标签。
- 系统内置模型显示"系统默认"标签（`is_system_default: true`）。

### 4.4 Agent 管理（`/agents`）

- Agent 分两种来源：`code`（内置/代码定义）和 `db`（用户自定义）。
- 只有自己创建的 Agent（`user_id === auth.userId`）可以删除。
- 他人公开的 Agent（`is_public === true && source === 'db'`）可以评分（1-5 星 + 评论）。
- 创建时可指定：名称（英文下划线）、职责、背景描述、是否公开。

### 4.5 工具管理（`/tools`）

页面包含两个 Tab：

**工具列表**
- 工具执行位置分 `server`（服务端运行）和 `client`（客户端运行）两种。
- 两种创建方式：自然语言（AI 生成代码）/ 直接提交代码。
- 只有 `owner_user_id === auth.userId` 的工具可以编辑/删除。

**危险操作配置**（`DangerousOpsSettings.vue`）
- 列出全部危险操作类型（修改、删除、执行命令等）。
- 每行显示操作名、说明，以及「开启/关闭授权」Toggle 按钮。
- 关闭授权后，该类操作执行时不再弹窗，自动放行。
- 调用 `GET /tools/dangerous-ops` 加载状态，`PATCH /tools/dangerous-ops/{op_type}` 切换。

### 4.6 定时任务（`/scheduler`）

支持 7 种触发类型：

| 类型 | 说明 | 必填字段 |
|------|------|---------|
| `daily` | 每天 | `hour`, `minute` |
| `weekly` | 每周 | `weekday`, `hour`, `minute` |
| `monthly` | 每月 | `day_of_month`, `hour`, `minute` |
| `workday` | 工作日 | `hour`, `minute` |
| `weekend` | 周末/节假日 | `hour`, `minute` |
| `once` | 一次性 | `run_at`（datetime） |
| `cron` | Cron 表达式 | `cron_expr`（分 时 日 月 周） |

支持 2 种执行动作：

| 动作 | 必填字段 |
|------|---------|
| `reminder` | `reminder_text`（推送文本） |
| `agent` | `agent_name`，可选 `agent_prompt` |

时间字段 `hour/minute` 以 **CST（UTC+8）** 为准。

---

## 五、前后端接口映射

| 模块 | 前端 API 文件 | 后端路由前缀 |
|------|-------------|------------|
| 认证 | `src/api/auth.ts` | `/auth` |
| 对话 | `src/api/chat.ts` | `/chat` |
| 模型 | `src/api/models.ts` | `/models` |
| Agent | `src/api/agents.ts` | `/agents` |
| 工具 | `src/api/tools.ts` | `/tools` |
| 调度 | `src/api/scheduler.ts` | `/scheduler` |

**代理配置**（`vite.config.ts`）：开发环境下所有 `/api/*` 请求代理到 `http://localhost:8000/*`（去掉 `/api` 前缀）。

---

## 六、类型系统

所有业务类型定义在 `src/types/index.ts`，关键类型：

```typescript
// 调度任务枚举
type TaskType   = 'once' | 'daily' | 'weekly' | 'monthly' | 'workday' | 'weekend' | 'cron'
type ActionType = 'reminder' | 'agent'
type TaskStatus = 'active' | 'paused' | 'done' | 'cancelled' | 'failed'

// 工具
interface ToolInfo {
  exec_location: 'server' | 'client'  // 注意：不是 'local'/'remote'
  source: string                        // 'code' | 'user' | 'agent'
}

// 危险操作类型开关状态
interface DangerousOpStatus {
  op_type:    string   // 操作类型标识，如 "modify" / "delete"
  label:      string   // 可读名称，如 "修改文件/数据"
  is_enabled: boolean  // true=需授权（默认），false=自动放行
}

// SSE 流式事件
type SseEventType =
  | 'routing' | 'planning'
  | 'agent_start' | 'agent_done'
  | 'step_start' | 'step_done'
  | 'tool_call' | 'tool_result' | 'tool_error'
  | 'consent_required'
  | 'token' | 'done' | 'cancelled' | 'error'

interface SseEvent {
  type:            SseEventType
  text?:           string      // token 事件
  turn_id?:        string      // done / cancelled 事件
  message?:        string      // error 事件
  request_id?:     string      // consent_required 事件
  tool_name?:      string      // consent_required 事件
  operation?:      string      // consent_required 事件
  consent_options?: string[]   // consent_required 事件（可选决策列表）
}

// Pipeline Agent 状态
interface PipelineAgent {
  name:            string
  taskDescription: string
  status:          'running' | 'done' | 'error'
  steps:           PipelineStep[]
  tools:           PipelineTool[]
  replanCount:     number
}
```

---

## 七、构建与部署

```bash
# 开发
npm install
npm run dev           # 启动于 http://localhost:3000，/api 代理到后端 :8000

# 生产构建
npm run build         # 产物在 dist/
npm run preview       # 本地预览产物

# 类型检查
npx tsc --noEmit
```

生产部署时需通过 Nginx 或其他反向代理将 `/api` 请求转发到后端服务，并配置 SPA 的 `try_files` 使前端路由正常工作。
