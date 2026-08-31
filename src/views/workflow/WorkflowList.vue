<script setup lang="ts">
import { ref, onMounted, h, computed } from 'vue'
import { useRouter } from 'vue-router'
import {
  NSpace,
  NCard,
  NButton,
  NDataTable,
  NPopconfirm,
  useMessage,
  NEmpty,
  NSkeleton,
  NTag,
  NTooltip,
  NIcon,
  NModal,
  NForm,
  NFormItem,
  NInput,
  NBadge
} from 'naive-ui'
import type { DataTableColumns } from 'naive-ui'
import { listWorkflows, deleteWorkflow, getWorkflow, createWorkflow } from '@/api/workflow'
import {
  CreateOutline,
  TrashOutline,
  AddOutline,
  CopyOutline,
  DownloadOutline
} from '@vicons/ionicons5'
import WorkflowForm from '@/components/workflow/WorkflowForm.vue'
import type { ComponentPublicInstance } from 'vue'
import type { FormValidate } from 'naive-ui/es/form/src/interface'

const router = useRouter()
const message = useMessage()

interface Workflow {
  group_id: string
  workflow_id: string
  name: string
  description: string
  block_count: number
  metadata?: Record<string, any>
}

const workflows = ref<Workflow[]>([])
const loading = ref(false)
const deleting = ref<string>('')
const showCopyModal = ref(false)
const copyLoading = ref(false)
const currentWorkflow = ref<Workflow | null>(null)
const copyFormRef = ref<WorkflowFormInstance | null>(null)

interface WorkflowFormInstance extends ComponentPublicInstance {
  validate: FormValidate
  getFormData: () => {
    workflowId: string
    name: string
    description: string
  }
}

const columns: DataTableColumns<Workflow> = [
  {
    title: 'ID',
    key: 'id',
    width: 200,
    ellipsis: {
      tooltip: true
    }
  },
  {
    title: 'Название',
    key: 'name',
    width: 200,
    render(row) {
      return h(NTooltip, null, {
        trigger: () => h('span', { class: 'workflow-name' }, row.name),
        default: () => row.name
      })
    }
  },
  {
    title: 'Описание',
    key: 'description',
    ellipsis: {
      tooltip: true
    }
  },
  {
    title: 'Блоков',
    key: 'block_count',
    width: 100,
    render(row) {
      return h(
        NTag,
        {
          type: 'info',
          round: true,
          size: 'small'
        },
        {
          default: () => row.block_count
        }
      )
    }
  },
  {
    title: 'Действие',
    key: 'actions',
    width: 220,
    render(row) {
      const id = `${row.group_id}:${row.workflow_id}`
      return h(NSpace, null, {
        default: () => [
          h(
            NButton,
            {
              quaternary: true,
              size: 'small',
              onClick: () => handleEdit(row),
              class: 'action-button'
            },
            {
              icon: () => h(NIcon, null, { default: () => h(CreateOutline) }),
              default: () => 'Редактировать'
            }
          ),
          h(
            NButton,
            {
              quaternary: true,
              size: 'small',
              onClick: () => handleCopy(row),
              class: 'action-button'
            },
            {
              icon: () => h(NIcon, null, { default: () => h(CopyOutline) }),
              default: () => 'Копировать'
            }
          ),
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleDelete(row),
              class: deleting.value === id ? 'deleting' : ''
            },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    quaternary: true,
                    size: 'small',
                    type: 'error',
                    class: 'action-button'
                  },
                  {
                    icon: () => h(NIcon, null, { default: () => h(TrashOutline) }),
                    default: () => 'Удалить'
                  }
                ),
              default: () => 'ПодтвердитьУдалить该Воркфлоу？'
            }
          )
        ]
      })
    }
  }
]

const fetchWorkflows = async () => {
  loading.value = true
  try {
    const { workflows: data } = await listWorkflows()
    workflows.value = data
  } catch (error) {
    message.error('ЗагрузкаСписок воркфлоуОшибка')
  } finally {
    loading.value = false
  }
}

const handleCreate = () => {
  // 打开新страница面
  window.open('/workflow/editor', '_blank')
}

const handleEdit = (row: Workflow) => {
  // 打开新страница面
  window.open(`/workflow/editor/${row.group_id}:${row.workflow_id}`, '_blank')
}

const handleDelete = async (row: Workflow) => {
  const id = `${row.group_id}:${row.workflow_id}`
  deleting.value = id
  try {
    await deleteWorkflow(row.group_id, row.workflow_id)
    message.success('УдалитьУспешно')
    await fetchWorkflows()
  } catch (error) {
    message.error('УдалитьОшибка')
  } finally {
    deleting.value = ''
  }
}

const handleCopy = (row: Workflow) => {
  currentWorkflow.value = row
  showCopyModal.value = true
}

const confirmCopy = async () => {
  if (!copyFormRef.value) return

  const valid = await copyFormRef.value.validate()
  if (valid.warnings?.length || !currentWorkflow.value) return

  const formData = copyFormRef.value.getFormData()
  const [newGroupId, newWorkflowId] = formData.workflowId.split(':')

  copyLoading.value = true
  try {
    // 1. Загрузка原ВоркфлоуПодробнее
    const { workflow: originalWorkflow } = await getWorkflow(
      currentWorkflow.value.group_id,
      currentWorkflow.value.workflow_id
    )

    // 2. Создать新Воркфлоу
    await createWorkflow(newGroupId, newWorkflowId, {
      group_id: newGroupId,
      workflow_id: newWorkflowId,
      name: formData.name,
      description: formData.description,
      blocks: originalWorkflow.blocks,
      wires: originalWorkflow.wires
    })

    message.success('КопироватьУспешно')
    showCopyModal.value = false
    fetchWorkflows()
  } catch (error: any) {
    message.error(`КопироватьОшибка: ${error.message || 'Неизвестная ошибка'}`)
  } finally {
    copyLoading.value = false
  }
}

const cancelCopy = () => {
  showCopyModal.value = false
}

const displayWorkflows = computed(() => {
  return workflows.value.map((workflow) => {
    return {
      ...workflow,
      id: workflow.group_id + ':' + workflow.workflow_id
    }
  })
})

onMounted(() => {
  fetchWorkflows()
})
</script>

<template>
  <div class="workflow-list">
    <n-card title="ВоркфлоуУправление" class="workflow-card">
      <template #header-extra>
        <n-button type="primary" @click="handleCreate" class="create-button">
          <template #icon>
            <n-icon>
              <AddOutline />
            </n-icon>
          </template>
          СоздатьВоркфлоу
        </n-button>
      </template>

      <div v-if="loading" class="loading-skeleton">
        <n-skeleton text :repeat="3" />
      </div>

      <n-empty v-else-if="displayWorkflows.length === 0" description="Нет Воркфлоу">
        <template #extra>
          <n-button type="primary" @click="handleCreate" class="create-button">
            СоздатьВоркфлоу
          </n-button>
        </template>
      </n-empty>

      <n-data-table
        v-else
        :columns="columns"
        :data="displayWorkflows"
        :loading="loading"
        class="workflow-table"
        :row-class-name="() => 'workflow-row'"
        :pagination="{
          pageSize: 10
        }"
      />
    </n-card>

    <!-- КопироватьВоркфлоуДиалог -->
    <n-modal v-model:show="showCopyModal" preset="dialog" title="КопироватьВоркфлоу">
      <WorkflowForm
        ref="copyFormRef"
        :initial-data="{
          workflowId: currentWorkflow
            ? `${currentWorkflow.group_id}:${currentWorkflow.workflow_id}_copy`
            : '',
          name: currentWorkflow ? `${currentWorkflow.name} (Копировать)` : '',
          description: currentWorkflow?.description || ''
        }"
      />

      <template #action>
        <n-button @click="cancelCopy">Отмена</n-button>
        <n-button type="primary" :loading="copyLoading" @click="confirmCopy"> ПодтвердитьКопировать </n-button>
      </template>
    </n-modal>
  </div>
</template>

<style scoped>
.workflow-list {
  height: 100%;
  padding: 16px;
}

.workflow-card {
  animation: fade-in 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  margin-bottom: 24px;
}

.loading-skeleton {
  padding: 24px 0;
}

.workflow-table {
  border-radius: var(--border-radius);
  overflow: hidden;
}

.workflow-table :deep(.workflow-row) {
  transition: background-color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  cursor: pointer;
}

.workflow-table :deep(.workflow-row:hover) {
  background-color: rgba(64, 128, 255, 0.05);
}

.workflow-name {
  font-weight: 500;
  color: var(--primary-color);
}

.action-button {
  display: flex;
  align-items: center;
  gap: 4px;
}

.action-button:hover {
  background-color: rgba(64, 128, 255, 0.1);
}

.deleting {
  opacity: 0.5;
  pointer-events: none;
}

.create-button {
  display: flex;
  align-items: center;
  gap: 4px;
}

@media (max-width: 768px) {
  .workflow-list {
    padding: 0;
  }

  .workflow-card {
    margin-bottom: 16px;
  }
}
</style>
