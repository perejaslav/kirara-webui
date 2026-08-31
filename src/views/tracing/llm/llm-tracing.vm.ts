import { ref, computed, h } from 'vue'
import { useTracingViewModel } from '../tracing.vm'
import type { TraceBase, TracerDelegate, TraceStatistics } from '../tracing.vm'
import { NTag, NButton } from 'naive-ui'

// LLM Журнал记录Интерфейс
export interface LLMTrace extends TraceBase {
  model_id: string
  backend_name: string
  prompt_tokens: number | null
  completion_tokens: number | null
  total_tokens: number | null
  cached_tokens: number | null
}

// LLM СтатистикаИнформацияИнтерфейс
export interface LLMStatistics {
  overview: {
    total_tokens: number
    total_requests: number
    pending_requests: number
    success_requests: number
    failed_requests: number
  }
  daily_stats: Array<{
    date: string
    requests: number
    tokens: number
    success: number
    failed: number
  }>
  hourly_stats: Array<{
    hour: string
    requests: number
    tokens: number
  }>
  models: Array<{
    model_id: string
    count: number
    tokens: number
    avg_duration: number
  }>
  backends: Array<{
    backend_name: string
    count: number
    tokens: number
    avg_duration: number
  }>
}

// LLM Журнал器委托实现
class LLMTracerDelegate implements TracerDelegate<LLMTrace, LLMStatistics> {
  private filterOptions = ref({
    modelId: [] as { label: string; value: string }[],
    backendName: [] as { label: string; value: string }[],
    status: [
      { label: 'Запрос...', value: 'pending' },
      { label: 'Успешно', value: 'success' },
      { label: 'Ошибка', value: 'failed' }
    ]
  })

  getFilterOptions() {
    return this.filterOptions.value
  }

  updateFilterOptions(stats: LLMStatistics) {
    this.filterOptions.value = {
      ...this.filterOptions.value,
      modelId: stats.models.map((model) => ({
        label: model.model_id,
        value: model.model_id
      })),
      backendName: stats.backends.map((backend) => ({
        label: backend.backend_name,
        value: backend.backend_name
      }))
    }
  }

  getTableColumns(baseVM: ReturnType<typeof useTracingViewModel>) {
    return [
      {
        title: 'ID',
        key: 'trace_id',
        width: 120,
        ellipsis: {
          tooltip: true
        }
      },
      {
        title: 'Модель',
        key: 'model_id',
        width: 160
      },
      {
        title: 'Бэкенд',
        key: 'backend_name',
        width: 120
      },
      {
        title: 'ЗапросВремя',
        key: 'request_time',
        width: 180,
        render: (row: LLMTrace) => baseVM.formatDate(row.request_time)
      },
      {
        title: 'Статус',
        key: 'status',
        width: 100,
        render: (row: LLMTrace) => {
          const statusMap = {
            pending: { type: 'warning' as const, text: 'Запрос...' },
            success: { type: 'success' as const, text: 'Успешно' },
            failed: { type: 'error' as const, text: 'Ошибка' }
          }
          const status = statusMap[row.status] || statusMap.pending
          return h(NTag, { type: status.type, size: 'small' }, { default: () => status.text })
        }
      },
      {
        title: 'Затраты времени',
        key: 'duration',
        width: 100,
        render: (row: LLMTrace) => baseVM.formatDuration(row.duration)
      },
      {
        title: 'Tokens',
        key: 'total_tokens',
        width: 100,
        render: (row: LLMTrace) => baseVM.formatTokens(row.total_tokens)
      },
      {
        title: 'Действие',
        key: 'actions',
        width: 100,
        render: (row: LLMTrace) => {
          return h(
            NButton,
            {
              text: true,
              type: 'primary',
              onClick: () => baseVM.viewTraceDetail(row.trace_id)
            },
            { default: () => 'ПросмотрПодробнее' }
          )
        }
      }
    ]
  }

  formatStatistics(stats: LLMStatistics) {
    return [
      { label: 'Всего Запросчисло', value: stats.overview.total_requests },
      { label: 'Запрос...', value: stats.overview.pending_requests, type: 'warning' },
      { label: 'УспешноЗапрос', value: stats.overview.success_requests, type: 'success' },
      { label: 'ОшибкаЗапрос', value: stats.overview.failed_requests, type: 'error' },
      { label: 'Всего Tokenчисло', value: stats.overview.total_tokens, type: 'info' }
    ]
  }

  getDetailFields() {
    return [
      { label: 'Модель', key: 'model_id' },
      { label: 'Бэкенд', key: 'backend_name' },
      { label: 'ПромптToken', key: 'prompt_tokens' },
      { label: '补全Token', key: 'completion_tokens' },
      { label: 'Всего Token', key: 'total_tokens' },
      { label: '缓存Token', key: 'cached_tokens' }
    ]
  }
}

/**
 * LLM Журнал视图Модель
 * 扩展基础Журнал视图Модель,Добавить LLM 特定 功能
 */
export function useLLMTracingViewModel() {
  const delegate = new LLMTracerDelegate()
  const baseVM = useTracingViewModel('llm', delegate)

  // СтатусОпция
  const statusOptions = delegate.getFilterOptions().status

  // 表格столбец定义
  const columns = computed(() => delegate.getTableColumns(baseVM))

  return {
    ...baseVM,
    statusOptions,
    columns
  }
}
