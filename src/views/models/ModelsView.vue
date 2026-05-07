<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { listModels, createModel, changeModel } from '@/api/models'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { ModelInfo, CreateModelForm } from '@/types'

const models = ref<ModelInfo[]>([])
const loading = ref(false)
const dialogVisible = ref(false)
const submitting = ref(false)

const form = ref<CreateModelForm>({
  model_name: '',
  url: '',
  api_key: '',
  model_type: 'text',
})

async function fetchModels() {
  loading.value = true
  try {
    models.value = await listModels()
  } finally {
    loading.value = false
  }
}

onMounted(fetchModels)

function openCreate() {
  form.value = { model_name: '', url: '', api_key: '', model_type: 'text' }
  dialogVisible.value = true
}

async function submitCreate() {
  if (!form.value.model_name || !form.value.url) {
    ElMessage.warning('请填写模型名称和 URL')
    return
  }
  submitting.value = true
  try {
    await createModel(form.value)
    ElMessage.success('模型创建成功')
    dialogVisible.value = false
    fetchModels()
  } finally {
    submitting.value = false
  }
}

async function handleChange(model: ModelInfo) {
  await ElMessageBox.confirm(`确认将「${model.model_name}」设为当前使用的模型？`, '提示', { type: 'info' })
  await changeModel(model.id)
  ElMessage.success('已切换模型')
  fetchModels()
}
</script>

<template>
  <div class="page-container">
    <div class="page-header">
      <h2>模型管理</h2>
      <el-button type="primary" icon="Plus" @click="openCreate">添加模型</el-button>
    </div>

    <el-table :data="models" v-loading="loading" stripe>
      <el-table-column prop="model_name" label="模型名称" min-width="160">
        <template #default="{ row }">
          {{ row.model_name }}
          <el-tag v-if="row.is_system_default" type="info" size="small" style="margin-left:6px">系统默认</el-tag>
          <el-tag v-if="row.state === 1" type="success" size="small" style="margin-left:6px">使用中</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="url" label="API 地址" min-width="200" show-overflow-tooltip />
      <el-table-column prop="model_type" label="类型" width="100" />
      <el-table-column label="操作" width="120" fixed="right">
        <template #default="{ row }">
          <el-button
            v-if="row.state !== 1"
            type="primary"
            size="small"
            @click="handleChange(row)"
          >
            设为当前
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" title="添加模型" width="500px">
      <el-form label-width="90px">
        <el-form-item label="模型名称" required>
          <el-input v-model="form.model_name" placeholder="如 qwen2.5" />
        </el-form-item>
        <el-form-item label="API 地址" required>
          <el-input v-model="form.url" placeholder="如 http://localhost:11434" />
        </el-form-item>
        <el-form-item label="API Key">
          <el-input v-model="form.api_key" placeholder="无则留空" show-password />
        </el-form-item>
        <el-form-item label="模型类型">
          <el-select v-model="form.model_type" style="width:100%">
            <el-option label="文本对话" value="text" />
            <el-option label="多模态" value="multimodal" />
            <el-option label="图像生成" value="image" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitCreate">
          创建并测试
        </el-button>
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
