<!-- LLM ЖурналПодробнееКомпонент -->
<template>
  <div class="trace-detail">
    <n-card title="Детали LLM-запроса" class="detail-card">
      <!-- Панель действий -->
      <template #header-extra>
        <n-space align="center" :size="12">
          <n-button type="default" @click="goBackToList" class="action-button">
            <template #icon>
              <n-icon><arrow-back-outline /></n-icon>
            </template>
            返回Список
          </n-button>
          <n-button type="primary" @click="refreshData" :loading="isLoading" class="action-button">
            <template #icon>
              <n-icon><refresh-outline /></n-icon>
            </template>
            Обновить
          </n-button>
        </n-space>
      </template>

      <n-spin :show="isLoading">
        <!-- 404Статус -->
        <n-result
          v-if="!traceDetail && !isLoading"
          status="404"
          title="Не 找到记录"
          description="Запрос 记录不есть  илиУже 被Удалить"
          class="not-found"
        >
        </n-result>

        <template v-else>
          <!-- Основная информация -->
          <div class="section">
            <n-card title="Основная информация" class="info-card">
              <n-descriptions :column="3" bordered>
                <n-descriptions-item label="ЖурналID">
                  <n-text code class="trace-id">{{ traceDetail?.trace_id }}</n-text>
                </n-descriptions-item>
                <n-descriptions-item label="ЗапросВремя">
                  {{ formatDate(traceDetail?.request_time) }}
                </n-descriptions-item>
                <n-descriptions-item label="Время ответа">
                  {{ formatDate(traceDetail?.response_time) }}
                </n-descriptions-item>
                <n-descriptions-item label="Затраты времени">
                  {{ formatDuration(traceDetail?.duration) }}
                </n-descriptions-item>
                <n-descriptions-item label="Статус">
                  <n-tag :type="getStatusType(traceDetail?.status)" size="small" class="status-tag">
                    {{ getStatusText(traceDetail?.status) }}
                  </n-tag>
                </n-descriptions-item>
                <n-descriptions-item v-if="traceDetail?.error" label="ОшибкаИнформация">
                  <n-text type="error" class="error-text">{{ traceDetail.error }}</n-text>
                </n-descriptions-item>
              </n-descriptions>
            </n-card>
          </div>

          <!-- LLMИнформация -->
          <div class="section">
            <n-card title="LLMИнформация" class="info-card">
              <n-descriptions :column="3" bordered>
                <n-descriptions-item label="Модель">
                  <n-tag type="primary" size="small" class="model-tag">
                    {{ (traceDetail as any)?.model_id }}
                  </n-tag>
                </n-descriptions-item>
                <n-descriptions-item label="Бэкенд">
                  <n-tag type="info" size="small" class="backend-tag">
                    {{ (traceDetail as any)?.backend_name }}
                  </n-tag>
                </n-descriptions-item>
                <n-descriptions-item label="Всего Token">
                  {{ formatTokens((traceDetail as any)?.total_tokens) }}
                </n-descriptions-item>
                <n-descriptions-item label="ПромптToken">
                  {{ formatTokens((traceDetail as any)?.prompt_tokens) }}
                </n-descriptions-item>
                <n-descriptions-item label="补全Token">
                  {{ formatTokens((traceDetail as any)?.completion_tokens) }}
                </n-descriptions-item>
                <n-descriptions-item label="缓存Token">
                  {{ formatTokens((traceDetail as any)?.cached_tokens) }}
                </n-descriptions-item>
              </n-descriptions>
            </n-card>
          </div>

          <!-- ЗапросСодержимое -->
          <div class="section">
            <n-card title="ЗапросСодержимое" class="content-card">
              <div class="content-actions">
                <n-space>
                  <n-button
                    size="small"
                    @click="copyToClipboard(formatJSON(traceDetail?.request))"
                    class="copy-button"
                  >
                    <template #icon>
                      <n-icon><copy-outline /></n-icon>
                    </template>
                    Копировать
                  </n-button>
                  <n-button size="small" @click="toggleRequestExpand" class="expand-button">
                    <template #icon>
                      <n-icon>
                        <contract-outline v-if="isRequestExpanded" />
                        <expand-outline v-else />
                      </n-icon>
                    </template>
                    {{ isRequestExpanded ? 'Свернуть' : 'Развернуть' }}
                  </n-button>
                </n-space>
              </div>
              <div class="code-container" :class="{ expanded: isRequestExpanded }">
                <n-code
                  :code="formatJSON(traceDetail?.request)"
                  language="json"
                  :word-wrap="true"
                  :show-line-numbers="true"
                  :highlight-current-line="true"
                  class="code-block"
                />
              </div>
            </n-card>
          </div>

          <!-- ОтветСодержимое -->
          <div class="section">
            <n-card title="ОтветСодержимое" class="content-card">
              <div class="content-actions">
                <n-space>
                  <n-button
                    size="small"
                    @click="copyToClipboard(formatJSON(traceDetail?.response))"
                    class="copy-button"
                  >
                    <template #icon>
                      <n-icon><copy-outline /></n-icon>
                    </template>
                    Копировать
                  </n-button>
                  <n-button size="small" @click="toggleResponseExpand" class="expand-button">
                    <template #icon>
                      <n-icon>
                        <contract-outline v-if="isResponseExpanded" />
                        <expand-outline v-else />
                      </n-icon>
                    </template>
                    {{ isResponseExpanded ? 'Свернуть' : 'Развернуть' }}
                  </n-button>
                </n-space>
              </div>
              <div class="code-container" :class="{ expanded: isResponseExpanded }">
                <n-code
                  :code="formatJSON(traceDetail?.response)"
                  language="json"
                  :word-wrap="true"
                  :show-line-numbers="true"
                  :highlight-current-line="true"
                  class="code-block"
                />
              </div>
            </n-card>
          </div>
        </template>
      </n-spin>
    </n-card>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import {
  NCard,
  NButton,
  NIcon,
  NSpace,
  NSpin,
  NResult,
  NDescriptions,
  NDescriptionsItem,
  NTag,
  NText,
  NCode
} from 'naive-ui'
import {
  ArrowBackOutline,
  RefreshOutline,
  CopyOutline,
  ExpandOutline,
  ContractOutline
} from '@vicons/ionicons5'
import { useLLMTracingViewModel } from './llm-tracing.vm'

const route = useRoute()
const traceId = route.params.traceId as string

const {
  traceDetail,
  isLoading,
  getTraceDetail,
  connectWebSocket,
  disconnectWebSocket,
  goBackToList,
  formatDate,
  formatDuration,
  formatTokens
} = useLLMTracingViewModel()

// Развернуть/СвернутьСтатус
const isRequestExpanded = ref(false)
const isResponseExpanded = ref(false)

// ПереключитьЗапросСодержимоеРазвернутьСтатус
const toggleRequestExpand = () => {
  isRequestExpanded.value = !isRequestExpanded.value
}

// ПереключитьОтветСодержимоеРазвернутьСтатус
const toggleResponseExpand = () => {
  isResponseExpanded.value = !isResponseExpanded.value
}

// Копировать到剪贴板
const copyToClipboard = (text: string) => {
  navigator.clipboard
    .writeText(text)
    .then(() => {
      // 可以Добавитьодин УспешноПромпт
      console.log('СодержимоеУже Копировать到剪贴板')
    })
    .catch((err) => {
      console.error('КопироватьОшибка:', err)
    })
}

// ФорматированиеJSON
const formatJSON = (data: any) => {
  try {
    return JSON.stringify(data, null, 2)
  } catch (error) {
    return String(data)
  }
}

// ЗагрузкаСтатусТип
const getStatusType = (status: string | undefined) => {
  const statusMap = {
    pending: 'warning',
    success: 'success',
    failed: 'error'
  }
  return statusMap[status || 'pending'] || 'warning'
}

// ЗагрузкаСтатус文本
const getStatusText = (status: string | undefined) => {
  const statusMap = {
    pending: 'Запрос...',
    success: 'Успешно',
    failed: 'Ошибка'
  }
  return statusMap[status || 'pending'] || 'Запрос...'
}

// ОбновитьДанные
const refreshData = async () => {
  await getTraceDetail(traceId)
}

onMounted(async () => {
  await getTraceDetail(traceId)
  connectWebSocket()
})

onUnmounted(() => {
  disconnectWebSocket()
})
</script>

<style scoped>
/* 继承基础ЖурналПодробнее 样式 */
.trace-detail {
  padding: 1.5rem;
  animation: fade-in 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.detail-card {
  min-height: calc(100vh - 28px);
  border-radius: 20px;
  background-color: var(--card-bg-color);
  box-shadow: var(--box-shadow);
}

/* Действие按钮样式 */
.action-button {
  height: 40px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s ease;
}

.action-button:hover {
  transform: translateY(-2px);
  box-shadow: var(--box-shadow-hover);
}

/* 404Статус样式 */
.not-found {
  padding: 48px;
  background-color: var(--bg-color);
  border-radius: 16px;
  margin: 24px 0;
}

/* Содержимое区域样式 */
.section {
  margin-bottom: 24px;
  animation: slide-up 0.4s ease;
}

.info-card,
.content-card {
  border-radius: 16px;
  background-color: var(--bg-color);
  transition: all 0.3s ease;
  overflow: hidden;
}

.info-card:hover,
.content-card:hover {
  box-shadow: var(--box-shadow-hover);
}

/* ОписаниеСписок样式 */
:deep(.n-descriptions) {
  background-color: var(--card-bg-color);
  border-radius: 12px;
  overflow: hidden;
}

:deep(.n-descriptions-table-header) {
  background-color: var(--bg-color);
}

/* Вкладка样式 */
.trace-id {
  font-family: monospace;
  padding: 4px 8px;
  background-color: var(--card-bg-color);
  border-radius: 4px;
}

.status-tag {
  padding: 2px 12px;
  border-radius: 12px;
}

.model-tag,
.backend-tag {
  padding: 2px 12px;
  border-radius: 12px;
}

/* Код块容器 */
.code-container {
  position: relative;
  max-height: 300px;
  overflow: auto;
  transition: max-height 0.3s ease;
  border-radius: 8px;
}

.code-container.expanded {
  max-height: 800px;
}

/* Код块样式 */
.code-block {
  font-family: 'Fira Code', 'Consolas', monospace;
  font-size: 0.9rem;
  line-height: 1.5;
}

:deep(.n-code) {
  border-radius: 8px;
}

:deep(.n-code-line-numbers) {
  border-right: 1px solid rgba(255, 255, 255, 0.1);
}

:deep(.n-code-word-wrap) {
  word-break: break-word;
}

/* 高亮Текущийстрока */
:deep(.n-code-current-line) {
  background-color: rgba(255, 255, 255, 0.05);
}

/* 自定义滚动шт. */
.code-container::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

.code-container::-webkit-scrollbar-track {
  background: rgba(0, 0, 0, 0.1);
  border-radius: 4px;
}

.code-container::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.2);
  border-radius: 4px;
}

.code-container::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.3);
}

/* СодержимоеДействие按钮 */
.content-actions {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}

.copy-button,
.expand-button {
  border-radius: 8px;
  transition: all 0.2s ease;
}

.copy-button:hover,
.expand-button:hover {
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

/* Ошибка文本 */
.error-text {
  padding: 4px 8px;
  background-color: rgba(237, 60, 80, 0.1);
  border-radius: 4px;
}

/* 动画 */
@keyframes fade-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

@keyframes slide-up {
  from {
    opacity: 0;
    transform: translateY(20px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Ответкоррекция */
@media (max-width: 768px) {
  .trace-detail {
    padding: 1rem;
  }

  :deep(.n-descriptions) {
    font-size: 0.9rem;
  }

  .code-container {
    max-height: 200px;
  }

  .code-container.expanded {
    max-height: 500px;
  }
}
</style>
