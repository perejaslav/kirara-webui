<script setup lang="ts">
import { ref, watch, computed, onMounted } from 'vue'
import { useMessage, NModal, NCard } from 'naive-ui'
import { llmApi } from '@/api/llm'
import type { LLMBackend, ConfigSchema } from '@/api/llm'
import type { ModelInfo } from '@/components/form/types'

// ИмпортКомпонент
import LLMAdapterList from '@/components/llm/LLMAdapterList.vue'
import LLMAdapterConfig from '@/components/llm/LLMAdapterConfig.vue'
import LLMEmptyState from '@/components/llm/LLMEmptyState.vue'
import LLMModelForm from '@/components/llm/LLMModelForm.vue'
import LLMConfirmContent from '@/components/llm/LLMConfirmContent.vue'

const $message = useMessage()
const isAutoDetectModelsSupported = ref(false)
const showConfirmModal = ref(false)
const autoDetectLoading = ref(false)
const selectedAdapter = ref('')
const adapters = ref<LLMBackend[]>([])
const adapterTypes = ref<string[]>([])
const configSchema = ref<ConfigSchema | null>(null)
const loading = ref(false)

// МодельРедактироватьсвязанный с 
const showModelModal = ref(false)
const modelEditMode = ref<'add' | 'edit'>('add')
const modelEditIndex = ref(-1)
const currentModel = ref<ModelInfo>({
  id: '',
  type: '',
  ability: 0
})

// 根据Тип модели定义不同 能力Опция
const modelAbilities: Record<string, { label: string; value: number }[]> = {
  llm: [
    { label: '聊д对话', value: (1 << 1) + (1 << 2) + (1 << 3) },
    { label: '图像Вход', value: 1 << 4 },
    { label: '图像Выход', value: 1 << 5 },
    { label: '音频Вход', value: 1 << 6 },
    { label: '音频Выход', value: 1 << 7 },
    { label: 'функция调用', value: 1 << 8 }
  ],
  embedding: [
    { label: '文本嵌入', value: 1 << 1 },
    { label: '图像嵌入', value: 1 << 2 },
    { label: '音频嵌入', value: 1 << 3 },
    { label: '视频嵌入', value: 1 << 4 },
    { label: 'Массово调用', value: 1 << 5 }
  ],
  image_generation: [
    { label: '文生图', value: 1 << 1 },
    { label: '图生图', value: 1 << 2 },
    { label: '局部重绘', value: 1 << 3 },
    { label: '图像扩展', value: 1 << 4 },
    { label: '图像放大', value: 1 << 5 }
  ],
  audio: [
    { label: '音频Вход', value: 1 << 6 },
    { label: '音频Выход', value: 1 << 7 }
  ]
}

// Текущий选... АдаптерЭкземпляр
const currentAdapter = ref<LLMBackend | null>(null)

// Сохранить原始АдаптерНазвание
const originalAdapterName = ref('')

// УдалитьПодтвердитьОкно
const showDeleteConfirmModal = ref(false)

// ЗагрузкаТип адаптераиЭкземпляр
const fetchAdapters = async () => {
  try {
    const typesResponse = await llmApi.getAdapterTypes()
    adapterTypes.value = Array.isArray(typesResponse) ? typesResponse : typesResponse.types

    const adaptersResponse = await llmApi.getBackends()
    adapters.value = Array.isArray(adaptersResponse)
      ? adaptersResponse
      : adaptersResponse.data.backends
  } catch (error: any) {
    $message.error(`ЗагрузкаАдаптерОшибка: ${error.message || error}`)
  }
}

// ЗагрузкаАдаптерНастроитьРежим
const fetchAdapterConfigSchema = async (adapterType: string, overrideConfig: boolean = false) => {
  try {
    loading.value = true
    const { configSchema: configSchemaData } = await llmApi.getAdapterConfigSchema(adapterType)
    if (currentAdapter.value && overrideConfig) {
      currentAdapter.value!!.config = {}
    }
    configSchema.value = configSchemaData
  } catch (error: any) {
    $message.error(`ЗагрузкаАдаптерНастроитьРежимОшибка: ${error.message || error}`)
    configSchema.value = null
  } finally {
    loading.value = false
  }
}

// ОбработкаАдаптерВыбрать
const handleAdapterSelect = async (adapter: LLMBackend) => {
  selectedAdapter.value = adapter.name
  currentAdapter.value = {
    name: '',
    adapter: '',
    config: {},
    enable: true,
    models: []
  }
  currentAdapter.value = { ...adapter }
  originalAdapterName.value = adapter.name
}

// Создать新Настроить
const handleCreateAdapter = async (adapter: string | null = null) => {
  currentAdapter.value = {
    name: '',
    adapter: adapter ?? '',
    config: {},
    enable: true,
    models: []
  }
  // Создать新Настроить时，清空原始Название
  originalAdapterName.value = ''
}

const isCreating = computed(() => {
  const existingAdapter = adapters.value.find((a) => a.name === originalAdapterName.value)
  return !existingAdapter
})

// СохранитьНастроить
const handleSave = async () => {
  try {
    if (!currentAdapter.value?.name || !currentAdapter.value?.adapter) {
      throw new Error('Введите 完整 НастроитьИнформация')
    }

    if (isCreating.value) {
      await llmApi.createBackend(currentAdapter.value)
      $message.success('СоздатьУспешно')
    } else {
      await llmApi.updateBackend(originalAdapterName.value, currentAdapter.value)
      $message.success('Сохранено')
    }
    await fetchAdapters()
    // Обновить原始Название为新Название
    originalAdapterName.value = currentAdapter.value.name
    return true
  } catch (error: any) {
    $message.error(`Не удалось сохранить: ${error.message || 'Неизвестная ошибка'}`)
    return false
  }
}

// ПереключитьВключитьСтатус
const toggleEnable = async () => {
  try {
    if (!currentAdapter.value) {
      throw new Error('ТекущийНастроитьпусто')
    }
    currentAdapter.value.enable = !currentAdapter.value.enable
    await handleSave()
  } catch (error: any) {
    currentAdapter.value!!.enable = !currentAdapter.value!!.enable // 恢复Статус
    throw error
  }
}

// 自动检测Модель
const handleAutoDetectModels = async () => {
  showConfirmModal.value = true
}

const confirmAutoDetect = async () => {
  autoDetectLoading.value = true
  try {
    if (await handleSave()) {
      currentAdapter.value!!.models = (await llmApi.getBackendModels(currentAdapter.value!!.name))
        .models as ModelInfo[]
      await handleSave() // Сохранить检测到 Список моделей
    }
  } catch (error: any) {
    $message.error(`自动检测МодельОшибка: ${error.message || error}`)
  } finally {
    autoDetectLoading.value = false
    showConfirmModal.value = false
  }
}

const cancelAutoDetect = () => {
  showConfirmModal.value = false
}

// ОбработкаДобавить модель
const handleAddModel = () => {
  modelEditMode.value = 'add'
  modelEditIndex.value = -1
  currentModel.value = {
    id: '',
    type: 'llm',
    ability: 0
  }
  showModelModal.value = true
}

// ОбработкаРедактироватьМодель
const handleEditModel = (index: number, model: ModelInfo) => {
  modelEditMode.value = 'edit'
  modelEditIndex.value = index
  currentModel.value = { ...model }
  showModelModal.value = true
}

// ОбработкаЗакрытьМодельОкно
const handleModelModalCancel = () => {
  showModelModal.value = false
}

// СохранитьМодель
const saveModel = (model: ModelInfo) => {
  if (!currentAdapter.value?.models) {
    currentAdapter.value!!.models = []
  }

  if (modelEditMode.value === 'add') {
    currentAdapter.value!!.models.push(model)
  } else {
    currentAdapter.value!!.models[modelEditIndex.value] = model
  }

  showModelModal.value = false
  $message.success(`${modelEditMode.value === 'add' ? 'Добавить' : 'Редактировать'}МодельУспешно`)
}

// УдалитьНастроить
const handleDelete = () => {
  showDeleteConfirmModal.value = true
}

const confirmDelete = async () => {
  try {
    if (!currentAdapter.value?.name) {
      throw new Error('ТекущийНастроитьпусто')
    }
    await llmApi.deleteBackend(currentAdapter.value.name)
    $message.success('УдалитьУспешно')
    currentAdapter.value = null
  } catch (error: any) {
    $message.error(`УдалитьОшибка: ${error.message || 'Неизвестная ошибка'}`)
  } finally {
    await fetchAdapters()
    showDeleteConfirmModal.value = false
  }
}

const cancelDelete = () => {
  showDeleteConfirmModal.value = false
}

// Слушать Тип адаптераизменение
watch(
  () => currentAdapter.value?.adapter,
  async (newAdapter) => {
    if (newAdapter) {
      await fetchAdapterConfigSchema(newAdapter)
    }
  }
)

watch(
  () => currentAdapter.value,
  async (newAdapter) => {
    if (newAdapter?.adapter && newAdapter?.name) {
      isAutoDetectModelsSupported.value = (
        await llmApi.getAdapterSupportsAutoDetectModels(newAdapter.adapter)
      ).supportsAutoDetectModels
    } else {
      isAutoDetectModelsSupported.value = true
    }
  },
  { deep: true }
)

// Инициализация
onMounted(() => {
  fetchAdapters()
})
</script>

<template>
  <div class="llm-container">
    <!-- АдаптерСписок -->
    <LLMAdapterList
      :adapters="adapters"
      :selectedAdapter="selectedAdapter"
      @select="handleAdapterSelect"
      @create="handleCreateAdapter"
    />

    <!-- Основная область -->
    <template v-if="currentAdapter">
      <LLMAdapterConfig
        :adapter="currentAdapter"
        :adapterTypes="adapterTypes"
        :configSchema="configSchema"
        :loading="loading"
        :isCreating="isCreating"
        :isAutoDetectModelsSupported="isAutoDetectModelsSupported"
        :modelAbilities="modelAbilities"
        @save="handleSave"
        @delete="handleDelete"
        @add-model="handleAddModel"
        @edit-model="handleEditModel"
        @auto-detect-models="handleAutoDetectModels"
      />
    </template>
    <template v-else>
      <LLMEmptyState :adapterTypes="adapterTypes" @create="handleCreateAdapter" />
    </template>
  </div>

  <!-- 自动检测ПодтвердитьОкно -->
  <n-modal v-model:show="showConfirmModal" class="custom-modal">
    <n-card style="width: 400px" :bordered="false" size="huge" role="dialog" aria-modal="true">
      <LLMConfirmContent
        title="Подтвердить"
        content="自动检测前会自动СохранитьТекущийНастроить，请确保 API Информация正确填写，然后点击继续。"
        confirmText="继续"
        :loading="autoDetectLoading"
        @confirm="confirmAutoDetect"
        @cancel="cancelAutoDetect"
      />
    </n-card>
  </n-modal>

  <!-- УдалитьНастроитьПодтвердитьОкно -->
  <n-modal v-model:show="showDeleteConfirmModal" class="custom-modal">
    <n-card style="width: 400px" :bordered="false" size="huge" role="dialog" aria-modal="true">
      <LLMConfirmContent
        title="ПодтвердитьУдалить"
        content="Подтвердить要Удалить此Настроить?？Удалить后无法恢复。"
        confirmText="Удалить"
        confirmType="error"
        @confirm="confirmDelete"
        @cancel="cancelDelete"
      />
    </n-card>
  </n-modal>

  <!-- Добавить/РедактироватьМодельОкно -->
  <n-modal v-model:show="showModelModal" preset="card" style="width: 800px" class="custom-modal">
    <template #header>
      {{ modelEditMode === 'add' ? 'Добавить модель' : 'РедактироватьМодель' }}
    </template>
    <LLMModelForm
      :modelInfo="currentModel"
      :modelEditMode="modelEditMode"
      :modelAbilities="modelAbilities"
      @save="saveModel"
      @cancel="handleModelModalCancel"
    />
  </n-modal>
</template>

<style scoped>
.llm-container {
  display: grid;
  grid-template-columns: 280px 1fr;
  height: calc(100vh - 28px);
  background-color: var(--bg-color);
  transition: all var(--transition-duration) var(--transition-timing-function);
  animation: fade-in 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.custom-modal .n-card {
  border-radius: var(--border-radius);
  box-shadow: var(--box-shadow);
}

/* Ответкоррекция */
@media (max-width: 768px) {
  .llm-container {
    grid-template-columns: 1fr;
  }
}
</style>
