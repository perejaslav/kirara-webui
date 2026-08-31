<template>
  <div class="mcp-detail-container">
    <n-card class="main-card" :bordered="false">
      <!-- Навигация -->
      <div class="top-actions">
        <div class="back-button">
          <n-button quaternary @click="goBack">
            <template #icon>
              <n-icon><arrow-back-outline /></n-icon>
            </template>
            Назад к списку серверов
          </n-button>
        </div>
        <div class="server-title">
          <n-icon size="24" :color="getStateColor(serverInfo?.connection_state || 'disconnected')">
            <component
              :is="serverInfo?.connection_type === 'stdio' ? TerminalOutline : GlobeOutline"
            />
          </n-icon>
          <span>{{ serverInfo?.id }}</span>
          <n-tag size="small" :type="getStateType(serverInfo?.connection_state || 'disconnected')">
            {{ formatConnectionState(serverInfo?.connection_state || 'disconnected') }}
          </n-tag>
        </div>
        <div class="top-right-actions">
          <n-space>
            <n-button
              :type="serverInfo?.connection_state === 'connected' ? 'warning' : 'success'"
              @click="serverInfo?.connection_state === 'connected' ? stopServer() : startServer()"
              :loading="isConnecting || isDisconnecting"
              :disabled="
                ['connecting', 'disconnecting'].includes(serverInfo?.connection_state || '')
              "
            >
              <template #icon>
                <n-icon>
                  <component
                    :is="serverInfo?.connection_state === 'connected' ? StopOutline : PlayOutline"
                  />
                </n-icon>
              </template>
              {{ serverInfo?.connection_state === 'connected' ? 'ОтключитьПодключить' : 'Подключиться к серверу' }}
            </n-button>
            <n-button @click="refreshDetails" :loading="isLoading">
              <template #icon>
                <n-icon><refresh-outline /></n-icon>
              </template>
              Обновить
            </n-button>
          </n-space>
        </div>
      </div>

      <!-- Карточка сервера -->
      <n-grid
        cols="24"
        :x-gap="16"
        :y-gap="16"
        class="detail-grid"
        item-responsive
        responsive="screen"
      >
        <!-- Основная информация -->
        <n-grid-item span="24 m:12">
          <n-card title="Основная информация" class="detail-card" :bordered="false">
            <n-descriptions bordered :column="1" label-placement="left">
              <n-descriptions-item label="ID сервера">
                {{ serverInfo?.id }}
              </n-descriptions-item>
              <n-descriptions-item label="Тип подключения">
                <n-tag :type="serverInfo?.connection_type === 'stdio' ? 'success' : 'info'">
                  {{ serverInfo?.connection_type }}
                </n-tag>
              </n-descriptions-item>
              <n-descriptions-item v-if="serverInfo?.connection_type === 'stdio'" label="Команда">
                <div class="code-container">
                  <code>{{ serverInfo?.command }} {{ serverInfo?.args }}</code>
                  <n-button text size="tiny" @click="copyCommand" class="copy-button">
                    <template #icon>
                      <n-icon><copy-outline /></n-icon>
                    </template>
                  </n-button>
                </div>
              </n-descriptions-item>
              <n-descriptions-item v-if="serverInfo?.connection_type === 'sse'" label="URL">
                <div class="code-container">
                  <code>{{ serverInfo?.url }}</code>
                  <n-button text size="tiny" @click="copyUrl" class="copy-button">
                    <template #icon>
                      <n-icon><copy-outline /></n-icon>
                    </template>
                  </n-button>
                </div>
              </n-descriptions-item>
              <n-descriptions-item v-if="serverInfo?.description" label="Описание">
                {{ serverInfo?.description }}
              </n-descriptions-item>
            </n-descriptions>
          </n-card>
        </n-grid-item>

        <!-- Переменные окруженияилиHeadersКарточка -->
        <n-grid-item span="24 m:12">
          <n-card
            :title="serverInfo?.connection_type === 'stdio' ? 'Переменные окружения' : 'Headers'"
            class="detail-card"
            :bordered="false"
          >
            <div v-if="!hasEnvOrHeaders" class="empty-box">
              <n-empty
                :description="`не заданы ${
                  serverInfo?.connection_type === 'stdio' ? 'Переменные окружения' : 'Headers'
                }`"
                size="small"
              />
            </div>
            <n-descriptions v-else bordered :column="1" label-placement="left">
              <n-descriptions-item v-for="(value, key) in envOrHeaders" :key="key" :label="key">
                {{ value }}
              </n-descriptions-item>
            </n-descriptions>
          </n-card>
        </n-grid-item>
      </n-grid>

      <!-- Вкладки инструментов и ресурсов -->
      <n-card class="tabs-card" :bordered="false">
        <n-tabs type="line" animated>
          <!-- Вкладка инструментов -->
          <n-tab-pane name="tools" tab="Инструмент">
            <div class="section-header">
              <n-button
                size="small"
                @click="loadTools"
                :loading="loadingTools"
                :disabled="!isConnected"
              >
                <template #icon>
                  <n-icon><refresh-outline /></n-icon>
                </template>
                Обновить инструменты
              </n-button>
            </div>

            <n-alert v-if="!isConnected" type="warning" :show-icon="true" class="section-alert">
              Подключитесь к MCP-серверу, чтобы увидеть инструменты
            </n-alert>

            <div v-else-if="loadingTools" class="loading-container">
              <n-spin size="medium" />
              <p>Загрузка инструментов......</p>
            </div>

            <n-empty v-else-if="tools.length === 0" description="Нет доступных инструментов" />

            <div v-else class="tools-list">
              <n-card v-for="tool in tools" :key="tool.name" class="tool-card" :bordered="false">
                <div class="tool-header">
                  <div class="tool-title">
                    <n-icon size="20"><terminal-outline /></n-icon>
                    <span>{{ tool.name }}</span>
                  </div>
                  <n-button size="small" @click="callTool(tool)" :disabled="!isConnected">
                    <template #icon>
                      <n-icon><play-outline /></n-icon>
                    </template>
                    Выполнить инструмент
                  </n-button>
                </div>
                <div class="tool-description">
                  {{ tool.description || 'Без описания' }}
                </div>
              </n-card>
            </div>
          </n-tab-pane>

          <!-- Вкладка ресурсов -->
          <n-tab-pane name="resources" tab="Ресурс">
            <div class="section-header">
              <n-button
                size="small"
                @click="loadResources"
                :loading="loadingResources"
                :disabled="!isConnected"
              >
                <template #icon>
                  <n-icon><refresh-outline /></n-icon>
                </template>
                Обновить ресурсы
              </n-button>
            </div>

            <n-alert v-if="!isConnected" type="warning" :show-icon="true" class="section-alert">
              Подключитесь к MCP-серверу, чтобы увидеть ресурсы
            </n-alert>

            <div v-else-if="loadingResources" class="loading-container">
              <n-spin size="medium" />
              <p>Загрузка ресурсов......</p>
            </div>

            <n-empty v-else-if="resources.length === 0" description="Нет доступных ресурсов" />

            <div v-else class="resources-list">
              <n-card
                v-for="resource in resources"
                :key="resource.id"
                class="resource-card"
                :bordered="false"
              >
                <div class="resource-header">
                  <div class="resource-title">
                    <n-icon size="20"><book-outline /></n-icon>
                    <span>{{ resource.id }}</span>
                  </div>
                  <n-button size="small" @click="viewResource(resource)" :disabled="!isConnected">
                    <template #icon>
                      <n-icon><eye-outline /></n-icon>
                    </template>
                    Просмотр
                  </n-button>
                </div>
                <div class="resource-description">
                  {{ resource.description || 'Без описания' }}
                </div>
              </n-card>
            </div>
          </n-tab-pane>

          <!-- Вкладка промптов -->
          <n-tab-pane name="prompts" tab="Промпт">
            <div class="section-header">
              <n-button
                size="small"
                @click="loadPrompts"
                :loading="loadingPrompts"
                :disabled="!isConnected"
              >
                <template #icon>
                  <n-icon><refresh-outline /></n-icon>
                </template>
                Обновить промпты
              </n-button>
            </div>

            <n-alert v-if="!isConnected" type="warning" :show-icon="true" class="section-alert">
              Подключитесь к MCP-серверу, чтобы увидеть промпты
            </n-alert>

            <div v-else-if="loadingPrompts" class="loading-container">
              <n-spin size="medium" />
              <p>Загрузка промптов......</p>
            </div>

            <n-empty v-else-if="prompts.length === 0" description="Нет доступных промптов" />

            <div v-else class="prompts-list">
              <n-card
                v-for="prompt in prompts"
                :key="prompt.id"
                class="prompt-card"
                :bordered="false"
              >
                <div class="prompt-header">
                  <div class="prompt-title">
                    <n-icon size="20"><chatbubble-outline /></n-icon>
                    <span>{{ prompt.id }}</span>
                  </div>
                  <n-button size="small" @click="samplePrompt(prompt)" :disabled="!isConnected">
                    <template #icon>
                      <n-icon><play-outline /></n-icon>
                    </template>
                    Промпт
                  </n-button>
                </div>
                <div class="prompt-description">
                  {{ prompt.description || 'Без описания' }}
                </div>
              </n-card>
            </div>
          </n-tab-pane>
        </n-tabs>
      </n-card>
    </n-card>

    <!-- Модальное окно вызова инструмента -->
    <n-modal
      v-model:show="showToolModal"
      class="tool-modal"
      preset="card"
      title="Выполнить инструмент"
      :style="{ width: '650px' }"
    >
      <div v-if="selectedTool">
        <div class="modal-description">
          {{ selectedTool.description || 'Без описания' }}
        </div>

        <n-form
          :model="toolForm"
          ref="toolFormRef"
          label-placement="left"
          label-width="100px"
          class="tool-form"
        >
          <n-form-item
            v-for="param in getToolParams(selectedTool)"
            :key="param.name"
            :label="param.name + (param.required ? ' *' : '')"
          >
            <n-input v-model:value="toolForm[param.name]" :placeholder="param.description || ''" />
          </n-form-item>
        </n-form>

        <div class="tool-response" v-if="toolResponse">
          <n-divider>Ответ инструмента</n-divider>
          <pre>{{ JSON.stringify(toolResponse, null, 2) }}</pre>
        </div>
      </div>
      <template #footer>
        <n-space justify="end">
          <n-button @click="showToolModal = false">Закрыть</n-button>
          <n-button type="primary" :loading="callingTool" @click="executeToolCall"> Выполнить </n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- Модальное окно ресурса -->
    <n-modal
      v-model:show="showResourceModal"
      class="resource-modal"
      preset="card"
      title="Содержимое ресурса"
      :style="{ width: '800px' }"
    >
      <div v-if="resourceContent">
        <n-code
          :code="
            typeof resourceContent === 'string'
              ? resourceContent
              : JSON.stringify(resourceContent, null, 2)
          "
          language="json"
          show-line-numbers
        />
      </div>
      <template #footer>
        <n-space justify="end">
          <n-button @click="showResourceModal = false">Закрыть</n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- Модальное окно промпта -->
    <n-modal
      v-model:show="showPromptModal"
      class="prompt-modal"
      preset="card"
      title="Промпт"
      :style="{ width: '800px' }"
    >
      <div v-if="selectedPrompt">
        <n-form
          :model="promptForm"
          ref="promptFormRef"
          label-placement="left"
          label-width="100px"
          class="prompt-form"
        >
          <n-form-item label="Текст промпта">
            <n-input
              v-model:value="promptForm.text"
              type="textarea"
              :rows="6"
              placeholder="Введите текст промпта..."
            />
          </n-form-item>
          <n-form-item label="Температура">
            <n-slider v-model:value="promptForm.temperature" :min="0" :max="1" :step="0.05" />
            <div class="slider-value">{{ promptForm.temperature }}</div>
          </n-form-item>
        </n-form>

        <div class="prompt-response" v-if="promptResponse">
          <n-divider>Ответ</n-divider>
          <n-card :bordered="false" class="response-card">
            {{ promptResponse }}
          </n-card>
        </div>
      </div>
      <template #footer>
        <n-space justify="end">
          <n-button @click="showPromptModal = false">Закрыть</n-button>
          <n-button type="primary" :loading="samplingPrompt" @click="executeSampling">
            Запустить
          </n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  NButton,
  NCard,
  NInput,
  NSpace,
  NModal,
  NForm,
  NFormItem,
  NIcon,
  NGrid,
  NGridItem,
  NEmpty,
  NSpin,
  NTag,
  NDivider,
  useMessage,
  useDialog,
  NTabs,
  NTabPane,
  NAlert,
  NTimeline,
  NTimelineItem,
  NDescriptions,
  NDescriptionsItem,
  NCode,
  NSlider
} from 'naive-ui'
import {
  ArrowBackOutline,
  RefreshOutline,
  PencilOutline,
  PlayOutline,
  StopOutline,
  CopyOutline,
  TerminalOutline,
  GlobeOutline,
  BookOutline,
  OpenOutline,
  EyeOutline,
  ChatbubbleOutline,
  DownloadOutline
} from '@vicons/ionicons5'
import { http } from '@/utils/http'
import { useMCPViewModel } from './mcp.vm'
import type { MCPServer, MCPTool } from './mcp.vm'

// 路由иСообщениеПромпт
const route = useRoute()
const router = useRouter()
const message = useMessage()
const dialog = useDialog()

// из  MCP ViewModel ЗагрузкаСерверДействиеМетод
const {
  getServerById,
  startServer: startMCPServer,
  stopServer: stopMCPServer,
  fetchServerTools: fetchMCPServerTools,
  openEditModal: openMCPEditModal
} = useMCPViewModel()

// Сервер ID иОсновная информация
const serverId = ref(route.params.id as string)
const serverInfo = ref<MCPServer | null>(null)
const isLoading = ref(false)
const isConnecting = ref(false)
const isDisconnecting = ref(false)

// ПодключитьЛог
interface ConnectionLog {
  state: string
  timestamp: number
  message?: string
}
const connectionLogs = ref<ConnectionLog[]>([])

// Инструменты
const tools = ref<MCPTool[]>([])
const loadingTools = ref(false)
const showToolModal = ref(false)
const selectedTool = ref<MCPTool | null>(null)
const toolForm = reactive<Record<string, any>>({})
const toolResponse = ref<any>(null)
const callingTool = ref(false)

// Ресурсы
interface MCPResource {
  id: string
  description?: string
}
const resources = ref<MCPResource[]>([])
const loadingResources = ref(false)
const showResourceModal = ref(false)
const selectedResource = ref<MCPResource | null>(null)
const resourceContent = ref<any>(null)

// Промпты
interface MCPPrompt {
  id: string
  description?: string
}
const prompts = ref<MCPPrompt[]>([])
const loadingPrompts = ref(false)
const showPromptModal = ref(false)
const selectedPrompt = ref<MCPPrompt | null>(null)
const promptForm = reactive({
  text: '',
  temperature: 0.7
})
const promptResponse = ref<string>('')
const samplingPrompt = ref(false)

// Вычисляемые свойства
const isConnected = computed(() => serverInfo.value?.connection_state === 'connected')

const envOrHeaders = computed(() => {
  if (!serverInfo.value) return {}
  return serverInfo.value.connection_type === 'stdio'
    ? serverInfo.value.env || {}
    : serverInfo.value.headers || {}
})

const hasEnvOrHeaders = computed(() => {
  return Object.keys(envOrHeaders.value).length > 0
})

// Параметры инструмента
const getToolParams = (tool: MCPTool) => {
  if (!tool.input_schema || typeof tool.input_schema !== 'object') return []

  // Из input_schema (JSON Schema) извлекаем свойства как параметры
  const schema = tool.input_schema
  const params = []

  if (schema.properties) {
    for (const [name, prop] of Object.entries<any>(schema.properties)) {
      params.push({
        name,
        description: prop.description || '',
        required: schema.required?.includes(name) || false
      })
    }
  }

  return params
}

// Инициализация
onMounted(async () => {
  await loadServerDetails()
  // Логирование начального состояния
  if (serverInfo.value) {
    addConnectionLog(serverInfo.value.connection_state)
  }
})

// Загрузка данных сервера
const loadServerDetails = async () => {
  isLoading.value = true
  try {
    serverInfo.value = await getServerById(serverId.value)
    if (isConnected.value) {
      await loadTools()
      await loadResources()
      await loadPrompts()
    }
  } catch (error) {
    console.error('Ошибка загрузки сервера:', error)
    message.error('Ошибка загрузки сервера')
  } finally {
    isLoading.value = false
  }
}

// Обновление данных сервера
const refreshDetails = async () => {
  await loadServerDetails()
}

// Назад к списку серверов
const goBack = () => {
  router.push({ name: 'mcp' })
}

// Запуск сервера
const startServer = async () => {
  if (!serverInfo.value) return

  isConnecting.value = true
  try {
    await startMCPServer(serverId.value)
    // Обновление состояния
    serverInfo.value = await getServerById(serverId.value)
    message.success('Сервер успешно подключён')
    addConnectionLog('connected', 'Сервер успешно подключён')

    // Загрузка инструментов и ресурсов
    await loadTools()
    await loadResources()
    await loadPrompts()
  } catch (error: any) {
    console.error('Ошибка подключения к серверу:', error)
    message.error('Ошибка подключения к серверу: ' + (error.message || 'Неизвестная ошибка'))
    addConnectionLog('error', 'Ошибка подключения к серверу: ' + (error.message || 'Неизвестная ошибка'))
  } finally {
    isConnecting.value = false
  }
}

// Остановка сервера
const stopServer = async () => {
  if (!serverInfo.value) return

  isDisconnecting.value = true
  try {
    await stopMCPServer(serverId.value)
    // Обновление состояния
    serverInfo.value = await getServerById(serverId.value)
    message.success('Сервер отключёнПодключить')
    addConnectionLog('disconnected', 'Сервер отключёнПодключить')
  } catch (error: any) {
    console.error('Ошибка отключения сервера:', error)
    message.error('Ошибка отключения сервера: ' + (error.message || 'Неизвестная ошибка'))
    addConnectionLog('error', 'Ошибка отключения сервера: ' + (error.message || 'Неизвестная ошибка'))
  } finally {
    isDisconnecting.value = false
  }
}

// Открытие окна редактирования
const openEditModal = () => {
  if (serverInfo.value) {
    openMCPEditModal(serverInfo.value)
  }
}

// Загрузка списка инструментов
const loadTools = async () => {
  if (!isConnected.value) return

  loadingTools.value = true
  try {
    tools.value = await fetchMCPServerTools(serverId.value)
  } catch (error) {
    console.error('Ошибка загрузки списка инструментов:', error)
    message.error('Ошибка загрузки списка инструментов')
  } finally {
    loadingTools.value = false
  }
}

// Загрузка списка ресурсов
const loadResources = async () => {
  if (!isConnected.value) return

  loadingResources.value = true
  try {
    const response = await http.get<MCPResource[]>(`/mcp/servers/${serverId.value}/resources`)
    resources.value = response || []
  } catch (error) {
    console.error('Ошибка загрузки списка ресурсов:', error)
    message.error('Ошибка загрузки списка ресурсов')
    resources.value = []
  } finally {
    loadingResources.value = false
  }
}

// Загрузка списка промптов
const loadPrompts = async () => {
  if (!isConnected.value) return

  loadingPrompts.value = true
  try {
    const response = await http.get<MCPPrompt[]>(`/mcp/servers/${serverId.value}/prompts`)
    prompts.value = response || []
  } catch (error) {
    console.error('Ошибка загрузки списка промптов:', error)
    message.error('Ошибка загрузки списка промптов')
    prompts.value = []
  } finally {
    loadingPrompts.value = false
  }
}

// Вызов инструмента
const callTool = (tool: MCPTool) => {
  selectedTool.value = tool
  // Сброс формы и ответа
  Object.keys(toolForm).forEach((key) => delete toolForm[key])
  // Инициализация полей формы
  const params = getToolParams(tool)
  if (params.length > 0) {
    params.forEach((param) => {
      toolForm[param.name] = ''
    })
  }
  toolResponse.value = null
  showToolModal.value = true
}

// Выполнить инструмент调用
const executeToolCall = async () => {
  if (!selectedTool.value) return

  callingTool.value = true
  try {
    const response = await http.post<any>(`/mcp/servers/${serverId.value}/tools/call`, {
      toolName: selectedTool.value.name,
      params: toolForm
    })
    toolResponse.value = response
    message.success('ИнструментВыполнитьУспешно')
  } catch (error: any) {
    console.error('ИнструментВыполнитьОшибка:', error)
    message.error('ИнструментВыполнитьОшибка: ' + (error.message || 'Неизвестная ошибка'))
    toolResponse.value = { error: error.message || 'Неизвестная ошибка' }
  } finally {
    callingTool.value = false
  }
}

// Просмотр
const viewResource = async (resource: MCPResource) => {
  selectedResource.value = resource
  resourceContent.value = null
  showResourceModal.value = true

  try {
    const response = await http.get<any>(`/mcp/servers/${serverId.value}/resources/${resource.id}`)
    resourceContent.value = response
  } catch (error) {
    console.error('ЗагрузкаСодержимое ресурсаОшибка:', error)
    message.error('ЗагрузкаСодержимое ресурсаОшибка')
    resourceContent.value = { error: 'ЗагрузкаРесурсОшибка' }
  }
}

// Промпт
const samplePrompt = (prompt: MCPPrompt) => {
  selectedPrompt.value = prompt
  promptForm.text = ''
  promptForm.temperature = 0.7
  promptResponse.value = ''
  showPromptModal.value = true
}

// Выполнить采样
const executeSampling = async () => {
  if (!selectedPrompt.value) return

  samplingPrompt.value = true
  try {
    const response = await http.post<{ text: string }>(
      `/mcp/servers/${serverId.value}/prompts/sample`,
      {
        promptId: selectedPrompt.value.id,
        text: promptForm.text,
        temperature: promptForm.temperature
      }
    )
    promptResponse.value = response.text || JSON.stringify(response)
  } catch (error: any) {
    console.error('Промпт采样Ошибка:', error)
    message.error('Промпт采样Ошибка: ' + (error.message || 'Неизвестная ошибка'))
    promptResponse.value = 'Ошибка: ' + (error.message || 'Неизвестная ошибка')
  } finally {
    samplingPrompt.value = false
  }
}

// ДобавитьПодключитьЛог
const addConnectionLog = (state: string, message?: string) => {
  connectionLogs.value.unshift({
    state,
    timestamp: Date.now(),
    message
  })
}

// КопироватьКоманда到剪贴板
const copyCommand = () => {
  if (!serverInfo.value) return

  const command = `${serverInfo.value.command || ''} ${serverInfo.value.args || ''}`
  navigator.clipboard.writeText(command)
  message.success('КомандаУже Копировать到剪贴板')
}

// КопироватьURL到剪贴板
const copyUrl = () => {
  if (!serverInfo.value || !serverInfo.value.url) return

  navigator.clipboard.writeText(serverInfo.value.url)
  message.success('URLУже Копировать到剪贴板')
}

// ФорматированиеПодключитьСтатус
const formatConnectionState = (state: string) => {
  const stateMap: Record<string, string> = {
    connected: 'Подключено',
    connecting: 'Подключить...',
    disconnected: 'Уже Отключить',
    disconnecting: 'Отключить...',
    error: 'Ошибка'
  }
  return stateMap[state] || state
}

// ЗагрузкаСтатус对应 Тип
const getStateType = (
  state: string
): 'success' | 'warning' | 'error' | 'info' | 'default' | undefined => {
  const typeMap: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
    connected: 'success',
    connecting: 'info',
    disconnected: 'warning',
    disconnecting: 'warning',
    error: 'error'
  }
  return typeMap[state] || 'default'
}

// ЗагрузкаСтатус对应 Цвет
const getStateColor = (state: string) => {
  const colorMap: Record<string, string> = {
    connected: '#18a058',
    connecting: '#2080f0',
    disconnected: '#d03050',
    disconnecting: '#f0a020',
    error: '#d03050'
  }
  return colorMap[state] || '#d03050'
}

// ФорматированиеВремя
const formatTime = (timestamp: number) => {
  return new Date(timestamp).toLocaleString()
}
</script>

<style scoped>
.mcp-detail-container {
  padding: 1.5rem;
  animation: fade-in 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.main-card {
  border-radius: 12px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
  overflow: hidden;
}

.top-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
}

.server-title {
  display: flex;
  align-items: center;
  font-size: 20px;
  font-weight: 600;
  gap: 12px;
}

.back-button {
  display: flex;
  align-items: center;
}

.top-right-actions {
  display: flex;
  gap: 8px;
}

.detail-grid {
  margin-bottom: 24px;
}

.detail-card {
  height: 100%;
  border-radius: 12px;
  transition: all 0.3s ease;
}

.detail-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.code-container {
  display: flex;
  align-items: center;
}

.code-container code {
  background-color: rgba(0, 0, 0, 0.04);
  padding: 4px 8px;
  border-radius: 6px;
  font-family: monospace;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
}

.copy-button {
  margin-left: 8px;
}

.tabs-card {
  border-radius: 12px;
  margin-top: 16px;
}

.section-header {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 16px;
}

.section-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.section-alert {
  margin-bottom: 16px;
}

.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 0;
  gap: 16px;
}

.loading-container p {
  color: rgba(0, 0, 0, 0.45);
}

.tools-list,
.resources-list,
.prompts-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.tool-card,
.resource-card,
.prompt-card {
  border-radius: 8px;
  transition: all 0.2s ease;
}

.tool-card:hover,
.resource-card:hover,
.prompt-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.tool-header,
.resource-header,
.prompt-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.tool-title,
.resource-title,
.prompt-title {
  display: flex;
  align-items: center;
  font-weight: 600;
  gap: 8px;
}

.tool-description,
.resource-description,
.prompt-description {
  color: rgba(0, 0, 0, 0.65);
  font-size: 14px;
  margin-top: 8px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.tool-modal,
.resource-modal,
.prompt-modal {
  width: 650px;
}

.modal-description {
  margin-bottom: 16px;
  color: rgba(0, 0, 0, 0.65);
}

.tool-form,
.prompt-form {
  margin: 16px 0;
}

.tool-response,
.prompt-response {
  margin-top: 16px;
}

.tool-response pre {
  background-color: rgba(0, 0, 0, 0.02);
  padding: 12px;
  border-radius: 8px;
  overflow: auto;
  font-family: monospace;
  font-size: 13px;
}

.response-card {
  background-color: rgba(0, 0, 0, 0.02);
  font-family: monospace;
  white-space: pre-wrap;
}

.slider-value {
  text-align: center;
  margin-top: 4px;
  color: rgba(0, 0, 0, 0.65);
}

.empty-box {
  padding: 20px 0;
  display: flex;
  justify-content: center;
}

@keyframes fade-in {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 768px) {
  .top-actions {
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
  }

  .top-right-actions {
    width: 100%;
    justify-content: space-between;
  }

  .tools-list,
  .resources-list,
  .prompts-list {
    grid-template-columns: 1fr;
  }

  .tool-modal,
  .resource-modal,
  .prompt-modal {
    width: 90vw;
  }
}
</style>
