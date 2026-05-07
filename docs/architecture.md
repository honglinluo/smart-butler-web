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
│   ├── chat.ts       # 对话、流式、上传
│   ├── models.ts     # 模型管理
│   ├── agents.ts     # Agent 管理
│   ├── tools.ts      # 工具管理
│   └── scheduler.ts  # 定时任务
├── stores/           # Pinia 全局状态
│   ├── auth.ts       # 登录态、token、用户信息
│   └── chat.ts       # 消息列表、流式状态、历史
├── views/            # 页面组件（路由级）
│   ├── auth/LoginView.vue
│   ├── chat/ChatView.vue
│   ├── models/ModelsView.vue
│   ├── agents/AgentsView.vue
│   ├── tools/ToolsView.vue
│   └── scheduler/SchedulerView.vue
├── components/
│   └── layout/MainLayout.vue  # 侧边栏 + 主内容框架
├── router/index.ts   # 路由定义 + 登录守卫
├── types/
│   ├── index.ts      # 所有业务类型定义
│   └── api.ts        # FastAPI 错误类型
└── utils/
    └── stream.ts     # SSE 流式对话解析器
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

实现位于 `src/utils/stream.ts`，支持四种 SSE 事件类型：

| 事件 `type` | 说明 |
|-------------|------|
| `routing`   | 意图识别/路由结果（选择了哪个 Agent） |
| `token`     | 逐字输出的文本片段 |
| `done`      | 对话完成，携带 `turn_id` |
| `error`     | 服务端错误消息 |

`ChatView` 通过 `chatStore.appendStreamToken()` 实时拼接文字，`chatStore.commitStream()` 在完成后将完整消息推入列表。

### 3.4 状态管理

| Store | 持久化 | 内容 |
|-------|--------|------|
| `auth` | `localStorage` | `token`、`user_id`、`username` |
| `chat` | 内存 | 消息列表、流式缓冲、选中 Agent |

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

- 工具执行位置分 `server`（服务端运行）和 `client`（客户端运行）两种。
- 两种创建方式：
  - **自然语言**（`input_type: 'doc'`）：填写功能描述，AI 自动生成 Python 代码。
  - **直接提交代码**（`input_type: 'code'`）：手写 `async def execute(params, context)` 函数体。
- 只有 `owner_user_id === auth.userId` 的工具可以编辑/删除。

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

// SSE 流式事件
interface SseEvent {
  type: 'routing' | 'token' | 'done' | 'error'
  text?: string       // token 事件
  turn_id?: string    // done 事件
  message?: string    // error 事件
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
