import { ref, computed, type Ref } from 'vue'
import { http } from '@/utils/http'
import { useMessage, useDialog } from 'naive-ui'
import { useRouter, useRoute } from 'vue-router'
import { format } from 'date-fns'

export interface TracingViewModel<S extends TraceStatistics> {
  traces: Ref<TraceBase[]>
  formattedStatistics: Ref<{ label: string; value: string | number; type?: string }[] | null>
  traceDetail: Ref<TraceBase | null>
  isConnected: Ref<boolean>
  isLoading: Ref<boolean>
  totalTraces: Ref<number>
  currentPage: Ref<number>
  pageSize: Ref<number>
  totalPages: Ref<number>
  filterParams: Ref<{ [key: string]: string | null }>
  filterOptions: Ref<{ [key: string]: { label: string; value: string }[] }>
  fetchTraces: () => Promise<void>
  fetchStatistics: () => Promise<void>
  getTraceDetail: (traceId: string) => Promise<TraceBase | null>
  viewTraceDetail: (traceId: string) => void
  goBackToList: () => void
  connectWebSocket: () => Promise<void>
  disconnectWebSocket: () => void
  resetFilter: () => void
  applyFilter: () => void
  handlePageChange: (page: number) => void
  handlePageSizeChange: (size: number) => void
  refreshData: () => void
  initialize: () => Promise<void>
  formatDate: (date: string | Date | null | undefined) => string
  formatDuration: (durationMs: number | null) => string
  formatTokens: (tokens: number | null) => string
}
// 基础Интерфейс定义
export interface TraceBase {
  id: number
  trace_id: string
  request_time: string
  response_time: string | null
  duration: number | null
  status: 'pending' | 'success' | 'failed'
  error: string | null
  request: any
  response: any
}

// ПагинацияОтветИнтерфейс
export interface PagedResponse<T> {
  items: T[]
  total: number
  page: number
  page_size: number
  total_pages: number
}

// 基础СтатистикаИнформацияИнтерфейс
export interface TraceStatistics {}

// 基础Журнал器委托Интерфейс
export interface TracerDelegate<T extends TraceBase, S extends TraceStatistics> {
  getFilterOptions(): { [key: string]: { label: string; value: string }[] }
  updateFilterOptions?(stats: S): void
  getTableColumns(baseVM: TracingViewModel<S>): any[]
  formatStatistics(stats: S): { label: string; value: string | number; type?: string }[]
  getDetailFields(): { label: string; key: string; formatter?: (value: any) => any }[]
}

// LLMЖурнал记录Интерфейс
export interface LLMTrace extends TraceBase {
  model_id: string
  backend_name: string
  prompt_tokens: number | null
  completion_tokens: number | null
  total_tokens: number | null
  cached_tokens: number | null
}

/**
 * Журнал视图Модель
 * @param traceType ЖурналТип
 * @param delegate Журнал器委托
 */
export function useTracingViewModel<S extends TraceStatistics>(
  traceType: string = 'llm',
  delegate: TracerDelegate<any, S>
): TracingViewModel<S> {
  const router = useRouter()
  const route = useRoute()
  const message = useMessage()
  const dialog = useDialog()

  // Статус
  const traces = ref<TraceBase[]>([])
  const statistics = ref<S | null>(null)
  const traceDetail = ref<TraceBase | null>(null)
  const isConnected = ref(false)
  const isLoading = ref(false)
  const totalTraces = ref(0)
  const currentPage = ref(1)
  const pageSize = ref(20)
  const totalPages = ref(1)

  // WebSocketсвязанный с 
  let socket: WebSocket | null = null
  let reconnectTimer: number | null = null
  let reconnectAttempts = 0
  const maxReconnectAttempts = 5
  const reconnectInterval = 3000

  // 过滤иПоиск
  const filterParams = ref({
    modelId: null as string | null,
    backendName: null as string | null,
    status: null as string | null,
    query: ''
  })

  // 过滤Опция
  const filterOptions = computed(() => delegate.getFilterOptions())

  // СтатистикаИнформацияФорматирование
  const formattedStatistics = computed(() => {
    if (!statistics.value) return []
    return delegate.formatStatistics(statistics.value as S)
  })

  // API路径构造
  const getApiPrefix = () => `/tracing/${traceType}`

  // ЗагрузкаЖурнал记录Список
  const fetchTraces = async () => {
    try {
      isLoading.value = true
      const response = await http.post<PagedResponse<TraceBase>>(`${getApiPrefix()}/traces`, {
        page: currentPage.value,
        page_size: pageSize.value,
        model_id: filterParams.value.modelId,
        backend_name: filterParams.value.backendName,
        status: filterParams.value.status,
        query: filterParams.value.query || undefined
      })

      traces.value = response.items
      totalTraces.value = response.total
      totalPages.value = response.total_pages
    } catch (error) {
      message.error('ЗагрузкаЖурнал记录Ошибка')
      console.error('ЗагрузкаЖурнал记录Ошибка:', error)
    } finally {
      isLoading.value = false
    }
  }

  // ЗагрузкаСтатистикаИнформация
  const fetchStatistics = async () => {
    try {
      const response = await http.get<S>(`${getApiPrefix()}/statistics`)
      statistics.value = response

      // Обновить过滤Опция
      if (delegate.updateFilterOptions) {
        delegate.updateFilterOptions(response as any)
      }
    } catch (error) {
      console.error('ЗагрузкаСтатистикаИнформацияОшибка:', error)
    }
  }

  // ЗагрузкаЖурналПодробнее
  const getTraceDetail = async (traceId: string) => {
    try {
      isLoading.value = true
      const response = await http.get<TraceBase>(`${getApiPrefix()}/detail/${traceId}`)
      traceDetail.value = response
      return response
    } catch (error) {
      message.error('ЗагрузкаЖурналПодробнееОшибка')
      console.error('ЗагрузкаЖурналПодробнееОшибка:', error)
      return null
    } finally {
      isLoading.value = false
    }
  }

  // WebSocketПодключитьУправление
  const connectWebSocket = async () => {
    try {
      if (socket && socket.readyState !== WebSocket.CLOSED) {
        socket.close()
      }

      socket = http.ws('/tracing/ws')

      socket.onopen = () => {
        socket!.send(
          JSON.stringify({
            token: localStorage.getItem('token') || ''
          })
        )

        socket!.send(
          JSON.stringify({
            action: 'subscribe',
            tracer_type: traceType
          })
        )

        isConnected.value = true
        reconnectAttempts = 0
        if (reconnectTimer !== null) {
          clearTimeout(reconnectTimer)
          reconnectTimer = null
        }
      }

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          handleWebSocketMessage(data)
        } catch (error) {
          console.error('ОбработкаWebSocketСообщениеОшибка:', error)
        }
      }

      socket.onclose = handleWebSocketClose
      socket.onerror = handleWebSocketError
    } catch (error) {
      console.error('ПодключитьWebSocketОшибка:', error)
      isConnected.value = false
      message.error('ПодключитьЖурналСистемаОшибка')
    }
  }

  // WebSocketСообщениеОбработка
  const handleWebSocketMessage = (data: any) => {
    if (data.type === 'new' || data.type === 'update') {
      if (currentPage.value === 1 && !hasActiveFilters()) {
        updateTracesList(data)
      }
      if (traceDetail.value?.trace_id === data.data.trace_id) {
        traceDetail.value = data.data
      }
      fetchStatistics()
    }
  }

  // 检查ДаНет有活动 过滤шт.件
  const hasActiveFilters = () => {
    return (
      filterParams.value.modelId ||
      filterParams.value.backendName ||
      filterParams.value.status ||
      filterParams.value.query
    )
  }

  // ОбновитьЖурналСписок
  const updateTracesList = (data: any) => {
    const trace = data.data
    if (data.type === 'new') {
      traces.value = [trace, ...traces.value].slice(0, pageSize.value)
      totalTraces.value += 1
    } else {
      const index = traces.value.findIndex((t) => t.trace_id === trace.trace_id)
      if (index !== -1) {
        traces.value[index] = trace
      }
    }
  }

  // WebSocketЗакрытьОбработка
  const handleWebSocketClose = (event: CloseEvent) => {
    isConnected.value = false
    if (!event.wasClean && reconnectAttempts < maxReconnectAttempts) {
      reconnectTimer = window.setTimeout(() => {
        reconnectAttempts++
        connectWebSocket()
      }, reconnectInterval)
    } else if (reconnectAttempts >= maxReconnectAttempts) {
      message.error('重连КоличествоУже 达上限，Вручную Обновить страницу重试')
    }
  }

  // WebSocketОшибкаОбработка
  const handleWebSocketError = (error: Event) => {
    console.error('WebSocketОшибка:', error)
    isConnected.value = false
    message.error('ПодключитьЖурналСистемаОшибка')
  }

  // ОтключитьWebSocketПодключить
  const disconnectWebSocket = () => {
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    if (socket) {
      socket.onclose = null
      socket.close()
      socket = null
      isConnected.value = false
    }
  }

  // ПросмотрПодробнее
  const viewTraceDetail = (traceId: string) => {
    router.push(`/tracing/${traceType}/detail/${traceId}`)
  }

  // 返回Список
  const goBackToList = () => {
    router.push(`/tracing/${traceType}`)
  }

  // 过滤器Действие
  const resetFilter = () => {
    filterParams.value = {
      modelId: null,
      backendName: null,
      status: null,
      query: ''
    }
    currentPage.value = 1
    fetchTraces()
  }

  const applyFilter = () => {
    currentPage.value = 1
    fetchTraces()
  }

  // ПагинацияДействие
  const handlePageChange = (page: number) => {
    currentPage.value = page
    fetchTraces()
  }

  const handlePageSizeChange = (size: number) => {
    pageSize.value = size
    currentPage.value = 1
    fetchTraces()
  }

  // ОбновитьДанные
  const refreshData = () => {
    disconnectWebSocket()
    fetchTraces()
    fetchStatistics()
    connectWebSocket()
  }

  // Форматированиефункция
  const formatDate = (date: string | Date | null | undefined) => {
    if (!date) return '---'
    try {
      const dateObj = typeof date === 'string' ? new Date(date) : date
      return format(dateObj, 'yyyy-MM-dd HH:mm:ss')
    } catch (error) {
      return String(date)
    }
  }

  const formatDuration = (durationMs: number | null) => {
    if (durationMs === null) return 'Не 知'
    return durationMs < 1000
      ? `${durationMs.toFixed(2)} 毫с`
      : `${(durationMs / 1000).toFixed(2)} с`
  }

  const formatTokens = (tokens: number | null) => {
    if (tokens === null || tokens === undefined) return 'Не 知'
    return tokens.toLocaleString()
  }

  // Инициализация
  const initialize = async () => {
    const query = route.query
    if (query.model) {
      filterParams.value.modelId = query.model as string
    }
    if (query.backend) {
      filterParams.value.backendName = query.backend as string
    }

    await fetchTraces()
    await fetchStatistics()
    connectWebSocket()
  }

  return {
    // Статус
    traces,
    formattedStatistics,
    traceDetail,
    isConnected,
    isLoading,
    totalTraces,
    currentPage,
    pageSize,
    totalPages,
    filterParams,
    filterOptions,

    // Метод
    fetchTraces,
    fetchStatistics,
    getTraceDetail,
    viewTraceDetail,
    goBackToList,
    connectWebSocket,
    disconnectWebSocket,
    resetFilter,
    applyFilter,
    handlePageChange,
    handlePageSizeChange,
    refreshData,
    initialize,

    // Форматированиефункция
    formatDate,
    formatDuration,
    formatTokens
  }
}
