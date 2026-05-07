<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { listTasks, createTask, deleteTask } from '@/api/scheduler'
import { listAgents } from '@/api/agents'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { SchedulerTask, CreateTaskForm, AgentInfo, TaskType, ActionType } from '@/types'

const tasks = ref<SchedulerTask[]>([])
const agents = ref<AgentInfo[]>([])
const loading = ref(false)
const dialogVisible = ref(false)
const submitting = ref(false)

const emptyForm = (): CreateTaskForm => ({
  name: '',
  task_type: 'daily',
  action_type: 'reminder',
  hour: 9,
  minute: 0,
  notify_on_done: true,
})
const form = ref<CreateTaskForm>(emptyForm())

const taskTypeOptions: { label: string; value: TaskType }[] = [
  { label: '每天', value: 'daily' },
  { label: '每周', value: 'weekly' },
  { label: '每月', value: 'monthly' },
  { label: '工作日', value: 'workday' },
  { label: '周末/节假日', value: 'weekend' },
  { label: '一次性', value: 'once' },
  { label: 'Cron 表达式', value: 'cron' },
]

const actionTypeOptions: { label: string; value: ActionType }[] = [
  { label: '提醒通知', value: 'reminder' },
  { label: '调用 Agent', value: 'agent' },
]

const weekdayOptions = [
  { label: '周一', value: 0 },
  { label: '周二', value: 1 },
  { label: '周三', value: 2 },
  { label: '周四', value: 3 },
  { label: '周五', value: 4 },
  { label: '周六', value: 5 },
  { label: '周日', value: 6 },
]

const statusTagType = (s: string) => {
  const map: Record<string, string> = {
    active: 'success',
    paused: 'warning',
    done: 'info',
    cancelled: 'danger',
    failed: 'danger',
  }
  return map[s] || 'info'
}

const statusLabel = (s: string) => {
  const map: Record<string, string> = {
    active: '活跃',
    paused: '暂停',
    done: '完成',
    cancelled: '已取消',
    failed: '失败',
  }
  return map[s] || s
}

async function fetchAll() {
  loading.value = true
  try {
    const [tRes, aRes] = await Promise.all([listTasks(), listAgents()])
    tasks.value = tRes.tasks
    agents.value = aRes.agents
  } finally {
    loading.value = false
  }
}
onMounted(fetchAll)

function openCreate() {
  form.value = emptyForm()
  dialogVisible.value = true
}

async function submitCreate() {
  if (!form.value.name) {
    ElMessage.warning('请填写任务名称')
    return
  }
  if (form.value.task_type === 'cron' && !form.value.cron_expr) {
    ElMessage.warning('请填写 Cron 表达式')
    return
  }
  if (form.value.action_type === 'reminder' && !form.value.reminder_text) {
    ElMessage.warning('请填写提醒文本')
    return
  }
  if (form.value.action_type === 'agent' && !form.value.agent_name) {
    ElMessage.warning('请选择 Agent')
    return
  }
  submitting.value = true
  try {
    await createTask(form.value)
    ElMessage.success('任务创建成功')
    dialogVisible.value = false
    fetchAll()
  } finally {
    submitting.value = false
  }
}

async function handleDelete(task: SchedulerTask) {
  await ElMessageBox.confirm(`确认取消任务「${task.name}」？`, '提示', { type: 'warning' })
  await deleteTask(task.task_id)
  ElMessage.success('已取消')
  fetchAll()
}

function formatTime(task: SchedulerTask) {
  if (task.task_type === 'cron') return task.cron_expr || '-'
  if (task.task_type === 'once') return task.run_at ? new Date(task.run_at).toLocaleString('zh-CN') : '-'
  const h = String(task.hour + 8).padStart(2, '0')
  const m = String(task.minute).padStart(2, '0')
  return `${h}:${m}`
}
</script>

<template>
  <div class="page-container">
    <div class="page-header">
      <h2>定时任务</h2>
      <el-button type="primary" icon="Plus" @click="openCreate">创建任务</el-button>
    </div>

    <el-table :data="tasks" v-loading="loading" stripe>
      <el-table-column prop="name" label="任务名称" width="160" />
      <el-table-column label="类型" width="100">
        <template #default="{ row }">
          <el-tag size="small" type="primary">{{ row.task_type }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="动作" width="100">
        <template #default="{ row }">
          {{ row.action_type === 'reminder' ? '提醒' : 'Agent' }}
        </template>
      </el-table-column>
      <el-table-column label="触发时间" width="130">
        <template #default="{ row }">{{ formatTime(row) }}</template>
      </el-table-column>
      <el-table-column label="下次执行" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">
          {{ row.next_run_at ? new Date(row.next_run_at).toLocaleString('zh-CN') : '-' }}
        </template>
      </el-table-column>
      <el-table-column label="状态" width="90">
        <template #default="{ row }">
          <el-tag :type="statusTagType(row.status)" size="small">
            {{ statusLabel(row.status) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="80" fixed="right">
        <template #default="{ row }">
          <el-button
            v-if="row.status === 'active' || row.status === 'paused'"
            type="danger"
            size="small"
            icon="Delete"
            @click="handleDelete(row)"
          />
        </template>
      </el-table-column>
    </el-table>

    <!-- 创建对话框 -->
    <el-dialog v-model="dialogVisible" title="创建定时任务" width="520px">
      <el-form label-width="110px">
        <el-form-item label="任务名称" required>
          <el-input v-model="form.name" placeholder="如「每日早报」" />
        </el-form-item>

        <el-form-item label="触发类型" required>
          <el-select v-model="form.task_type" style="width:100%">
            <el-option
              v-for="o in taskTypeOptions"
              :key="o.value"
              :label="o.label"
              :value="o.value"
            />
          </el-select>
        </el-form-item>

        <!-- cron 表达式 -->
        <el-form-item v-if="form.task_type === 'cron'" label="Cron 表达式" required>
          <el-input v-model="form.cron_expr" placeholder="分 时 日 月 周，如 0 8 * * *" />
        </el-form-item>

        <!-- 一次性：指定时间 -->
        <el-form-item v-else-if="form.task_type === 'once'" label="执行时间" required>
          <el-date-picker
            v-model="form.run_at"
            type="datetime"
            placeholder="选择执行时间"
            style="width:100%"
          />
        </el-form-item>

        <!-- 每周：星期 + 时间 -->
        <template v-else-if="form.task_type === 'weekly'">
          <el-form-item label="星期" required>
            <el-select v-model="form.weekday" style="width:100%">
              <el-option v-for="o in weekdayOptions" :key="o.value" :label="o.label" :value="o.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="触发时间（CST）">
            <el-time-picker
              :model-value="new Date(2000, 0, 1, form.hour, form.minute)"
              format="HH:mm"
              @change="(v: Date) => { if (v) { form.hour = v.getHours(); form.minute = v.getMinutes() } }"
              style="width:100%"
            />
          </el-form-item>
        </template>

        <!-- 每月：日期 + 时间 -->
        <template v-else-if="form.task_type === 'monthly'">
          <el-form-item label="每月第几天" required>
            <el-input-number v-model="form.day_of_month" :min="1" :max="31" style="width:100%" />
          </el-form-item>
          <el-form-item label="触发时间（CST）">
            <el-time-picker
              :model-value="new Date(2000, 0, 1, form.hour, form.minute)"
              format="HH:mm"
              @change="(v: Date) => { if (v) { form.hour = v.getHours(); form.minute = v.getMinutes() } }"
              style="width:100%"
            />
          </el-form-item>
        </template>

        <!-- 其他：只需时间 -->
        <el-form-item v-else label="触发时间（CST）">
          <el-time-picker
            :model-value="new Date(2000, 0, 1, form.hour, form.minute)"
            format="HH:mm"
            @change="(v: Date) => { if (v) { form.hour = v.getHours(); form.minute = v.getMinutes() } }"
            style="width:100%"
          />
        </el-form-item>

        <el-form-item label="执行动作" required>
          <el-radio-group v-model="form.action_type">
            <el-radio v-for="o in actionTypeOptions" :key="o.value" :value="o.value">
              {{ o.label }}
            </el-radio>
          </el-radio-group>
        </el-form-item>

        <!-- 提醒文本 -->
        <el-form-item v-if="form.action_type === 'reminder'" label="提醒文本" required>
          <el-input v-model="form.reminder_text" type="textarea" :rows="3" placeholder="触发时推送的提醒内容" />
        </el-form-item>

        <!-- Agent 配置 -->
        <template v-else>
          <el-form-item label="选择 Agent" required>
            <el-select v-model="form.agent_name" clearable placeholder="请选择" style="width:100%">
              <el-option v-for="ag in agents" :key="ag.name" :label="ag.name" :value="ag.name" />
            </el-select>
          </el-form-item>
          <el-form-item label="任务描述">
            <el-input v-model="form.agent_prompt" type="textarea" :rows="3" placeholder="Agent 收到的任务内容（可选）" />
          </el-form-item>
        </template>

        <el-form-item label="完成后通知">
          <el-switch v-model="form.notify_on_done" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitCreate">创建</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.page-container { padding: 24px; height: 100%; overflow-y: auto; }
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}
.page-header h2 { font-size: 18px; font-weight: 600; color: #303133; }
</style>
