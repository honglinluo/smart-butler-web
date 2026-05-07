<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { listAgents, createAgent, deleteAgent, rateAgent } from '@/api/agents'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import type { AgentInfo } from '@/types'

const agents = ref<AgentInfo[]>([])
const loading = ref(false)
const dialogVisible = ref(false)
const rateDialog = ref(false)
const submitting = ref(false)
const auth = useAuthStore()

const form = ref({ name: '', role: '', background: '', is_public: false, tools: [] as string[] })
const rateForm = ref({ agent_name: '', score: 5, comment: '' })

async function fetchAgents() {
  loading.value = true
  try {
    const res = await listAgents()
    agents.value = res.agents
  } finally {
    loading.value = false
  }
}
onMounted(fetchAgents)

async function submitCreate() {
  if (!form.value.name || !form.value.role) {
    ElMessage.warning('请填写 Agent 名称和职责')
    return
  }
  submitting.value = true
  try {
    await createAgent(form.value)
    ElMessage.success('Agent 创建成功')
    dialogVisible.value = false
    fetchAgents()
  } finally {
    submitting.value = false
  }
}

async function handleDelete(ag: AgentInfo) {
  await ElMessageBox.confirm(`确认删除 Agent「${ag.name}」？`, '提示', { type: 'warning' })
  await deleteAgent(ag.name)
  ElMessage.success('已删除')
  fetchAgents()
}

function openRate(ag: AgentInfo) {
  rateForm.value = { agent_name: ag.name, score: 5, comment: '' }
  rateDialog.value = true
}

async function submitRate() {
  await rateAgent(rateForm.value.agent_name, { score: rateForm.value.score, comment: rateForm.value.comment })
  ElMessage.success('评分成功')
  rateDialog.value = false
  fetchAgents()
}
</script>

<template>
  <div class="page-container">
    <div class="page-header">
      <h2>Agent 管理</h2>
      <el-button type="primary" icon="Plus" @click="dialogVisible = true">创建 Agent</el-button>
    </div>

    <el-table :data="agents" v-loading="loading" stripe>
      <el-table-column prop="name" label="名称" width="160" />
      <el-table-column prop="role" label="职责" min-width="200" show-overflow-tooltip />
      <el-table-column prop="source" label="来源" width="80">
        <template #default="{ row }">
          <el-tag :type="row.source === 'code' ? 'success' : 'primary'" size="small">
            {{ row.source === 'code' ? '内置' : '自定义' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="公开" width="70">
        <template #default="{ row }">
          <el-icon v-if="row.is_public" color="#67c23a"><Select /></el-icon>
        </template>
      </el-table-column>
      <el-table-column label="评分" width="100">
        <template #default="{ row }">
          <span v-if="row.avg_score">⭐ {{ row.avg_score }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="160" fixed="right">
        <template #default="{ row }">
          <el-button
            v-if="row.is_public && row.source === 'db' && row.user_id !== auth.userId"
            size="small"
            @click="openRate(row)"
          >评分</el-button>
          <el-button
            v-if="row.source === 'db' && row.user_id === auth.userId"
            type="danger"
            size="small"
            icon="Delete"
            @click="handleDelete(row)"
          />
        </template>
      </el-table-column>
    </el-table>

    <!-- 创建对话框 -->
    <el-dialog v-model="dialogVisible" title="创建 Agent" width="520px">
      <el-form label-width="90px">
        <el-form-item label="名称" required>
          <el-input v-model="form.name" placeholder="英文下划线，如 my_agent" />
        </el-form-item>
        <el-form-item label="职责" required>
          <el-input v-model="form.role" placeholder="如「数据分析助手」" />
        </el-form-item>
        <el-form-item label="背景描述">
          <el-input v-model="form.background" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="公开">
          <el-switch v-model="form.is_public" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitCreate">创建</el-button>
      </template>
    </el-dialog>

    <!-- 评分对话框 -->
    <el-dialog v-model="rateDialog" title="Agent 评分" width="380px">
      <el-form label-width="70px">
        <el-form-item label="评分">
          <el-rate v-model="rateForm.score" :max="5" />
        </el-form-item>
        <el-form-item label="评论">
          <el-input v-model="rateForm.comment" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="rateDialog = false">取消</el-button>
        <el-button type="primary" @click="submitRate">提交</el-button>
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
