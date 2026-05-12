<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { listTools, createTool, updateTool, deleteTool } from '@/api/tools'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import type { ToolInfo, CreateToolForm } from '@/types'
import DangerousOpsSettings from './DangerousOpsSettings.vue'

const activeTab = ref('tools')

const tools = ref<ToolInfo[]>([])
const loading = ref(false)
const createDialog = ref(false)
const editDialog = ref(false)
const submitting = ref(false)
const auth = useAuthStore()

const emptyForm = (): CreateToolForm => ({
  name: '',
  description: '',
  input_type: 'doc',
  code_source: '',
  doc: '',
  visibility: 'private',
  exec_location: 'server',
  dangerous_ops: [],
  parameters_schema: {},
})
const form = ref(emptyForm())
const editForm = ref<{
  tool_id: string
  description: string
  visibility: string
  exec_location: string
}>({ tool_id: '', description: '', visibility: 'private', exec_location: 'server' })

async function fetchTools() {
  loading.value = true
  try {
    tools.value = await listTools()
  } finally {
    loading.value = false
  }
}
onMounted(fetchTools)

async function submitCreate() {
  if (!form.value.name || !form.value.description) {
    ElMessage.warning('请填写工具名称和描述')
    return
  }
  if (form.value.input_type === 'code' && !form.value.code_source?.trim()) {
    ElMessage.warning('请填写 Python 代码')
    return
  }
  if (form.value.input_type === 'doc' && !form.value.doc?.trim()) {
    ElMessage.warning('请填写功能描述')
    return
  }
  submitting.value = true
  try {
    await createTool(form.value)
    ElMessage.success('工具创建成功')
    createDialog.value = false
    fetchTools()
  } finally {
    submitting.value = false
  }
}

function openEdit(t: ToolInfo) {
  editForm.value = {
    tool_id: t.tool_id,
    description: t.description,
    visibility: t.visibility,
    exec_location: t.exec_location,
  }
  editDialog.value = true
}

async function submitEdit() {
  submitting.value = true
  try {
    await updateTool(editForm.value.tool_id, {
      description: editForm.value.description,
      visibility: editForm.value.visibility,
      exec_location: editForm.value.exec_location,
    })
    ElMessage.success('工具更新成功')
    editDialog.value = false
    fetchTools()
  } finally {
    submitting.value = false
  }
}

async function handleDelete(t: ToolInfo) {
  await ElMessageBox.confirm(`确认删除工具「${t.name}」？`, '提示', { type: 'warning' })
  await deleteTool(t.tool_id)
  ElMessage.success('已删除')
  fetchTools()
}
</script>

<template>
  <div class="page-container">
    <el-tabs v-model="activeTab" style="margin-bottom: 16px;">
      <el-tab-pane label="工具列表" name="tools" />
      <el-tab-pane label="危险操作配置" name="dangerous-ops" />
    </el-tabs>

    <DangerousOpsSettings v-if="activeTab === 'dangerous-ops'" />

    <template v-if="activeTab === 'tools'">
    <div class="page-header">
      <h2>工具管理</h2>
      <el-button type="primary" icon="Plus" @click="() => { form = emptyForm(); createDialog = true }">
        创建工具
      </el-button>
    </div>

    <el-table :data="tools" v-loading="loading" stripe>
      <el-table-column prop="name" label="工具名称" width="160" />
      <el-table-column prop="description" label="描述" min-width="200" show-overflow-tooltip />
      <el-table-column prop="source" label="来源" width="80">
        <template #default="{ row }">
          <el-tag size="small" :type="row.source === 'code' ? 'success' : 'primary'">
            {{ row.source === 'code' ? '内置' : row.source === 'user' ? '用户' : 'Agent' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="visibility" label="可见性" width="90">
        <template #default="{ row }">
          <el-tag :type="row.visibility === 'public' ? 'success' : 'info'" size="small">
            {{ row.visibility === 'public' ? '公开' : '私有' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="exec_location" label="执行位置" width="100">
        <template #default="{ row }">
          {{ row.exec_location === 'server' ? '服务端' : '客户端' }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <template v-if="row.owner_user_id === auth.userId">
            <el-button size="small" icon="Edit" @click="openEdit(row)" />
            <el-button type="danger" size="small" icon="Delete" @click="handleDelete(row)" />
          </template>
        </template>
      </el-table-column>
    </el-table>

    <!-- 创建对话框 -->
    <el-dialog v-model="createDialog" title="创建工具" width="560px">
      <el-form label-width="90px">
        <el-form-item label="工具名称" required>
          <el-input v-model="form.name" placeholder="snake_case，如 web_search" />
        </el-form-item>
        <el-form-item label="描述" required>
          <el-input v-model="form.description" type="textarea" :rows="2" placeholder="工具功能描述" />
        </el-form-item>
        <el-form-item label="创建方式">
          <el-radio-group v-model="form.input_type">
            <el-radio value="doc">自然语言（AI 生成代码）</el-radio>
            <el-radio value="code">直接提交代码</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="form.input_type === 'doc'" label="功能描述" required>
          <el-input
            v-model="form.doc"
            type="textarea"
            :rows="4"
            placeholder="用自然语言描述工具功能，AI 将自动生成代码"
          />
        </el-form-item>
        <el-form-item v-else label="Python 代码" required>
          <el-input
            v-model="form.code_source"
            type="textarea"
            :rows="6"
            placeholder="async def execute(params, context):&#10;    ...&#10;    return {'result': ..., 'success': True, 'metadata': {}}"
          />
        </el-form-item>
        <el-form-item label="可见性">
          <el-radio-group v-model="form.visibility">
            <el-radio value="private">私有</el-radio>
            <el-radio value="public">公开</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="执行位置">
          <el-radio-group v-model="form.exec_location">
            <el-radio value="server">服务端</el-radio>
            <el-radio value="client">客户端</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createDialog = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitCreate">创建</el-button>
      </template>
    </el-dialog>

    <!-- 编辑对话框 -->
    <el-dialog v-model="editDialog" title="编辑工具" width="480px">
      <el-form label-width="90px">
        <el-form-item label="描述">
          <el-input v-model="editForm.description" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="可见性">
          <el-radio-group v-model="editForm.visibility">
            <el-radio value="private">私有</el-radio>
            <el-radio value="public">公开</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="执行位置">
          <el-radio-group v-model="editForm.exec_location">
            <el-radio value="server">服务端</el-radio>
            <el-radio value="client">客户端</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDialog = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitEdit">保存</el-button>
      </template>
    </el-dialog>
    </template>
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
