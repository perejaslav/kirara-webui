import { ref, computed } from 'vue'
import { http } from '@/utils/http'
import { useMessage, useDialog } from 'naive-ui'
import { useRouter } from 'vue-router'

// MCPСерверИнтерфейс定义
export interface MCPServer {
  id: string
  description: string | null
  connection_type: 'stdio' | 'sse'
  command: string | null
  args: string
  url: string | null
  connection_state: string
  env: Record<string, string> | null
  headers: Record<string, string> | null
}

// MCPСерверСтатистикаИнформация
export interface MCPStatistics {
  total_servers: number
  stdio_servers: number
  sse_servers: number
  connected_servers: number
  disconnected_servers: number
  error_servers: number
  total_tools: number
}

// MCPСерверИнструмент定义
export interface MCPTool {
  name: string
  description: string | null
  input_schema: Record<string, any>
}

// ПагинацияОтветИнтерфейс
export interface PagedResponse<T> {
  items: T[]
  total: number
  page: number
  page_size: number
  total_pages: number
}

/**
 * MCPСервер视图Модель
 */
export function useMCPViewModel() {
  const router = useRouter()
  const message = useMessage()
  const dialog = useDialog()

  // Статус
  const servers = ref<MCPServer[]>([])
  const statistics = ref<MCPStatistics | null>(null)
  const currentServer = ref<MCPServer | null>(null)
  const serverTools = ref<MCPTool[]>([])
  const isLoading = ref(false)
  const totalServers = ref(0)
  const currentPage = ref(1)
  const pageSize = ref(20)
  const totalPages = ref(1)

  // 过滤иПоиск
  const filterParams = ref({
    connectionType: null as string | null,
    status: null as string | null,
    query: ''
  })

  // Форма
  const formModel = ref({
    id: '',
    description: '',
    command: '',
    args: '',
    connection_type: 'stdio' as 'stdio' | 'sse',
    url: '',
    env: [] as { key: string; value: string }[],
    headers: [] as { key: string; value: string }[]
  })

  // ОкноСтатус
  const showServerModal = ref(false)
  const modalMode = ref<'create' | 'edit'>('create')

  // 过滤Опция
  const filterOptions = computed(() => ({
    connectionType: [
      { label: '标准IO', value: 'stdio' },
      { label: 'SSE', value: 'sse' }
    ],
    status: [
      { label: 'Подключено', value: 'connected' },
      { label: 'Уже Отключить', value: 'disconnected' },
      { label: 'Ошибка', value: 'error' }
    ]
  }))

  // СтатистикаИнформацияФорматирование
  const formattedStatistics = computed(() => {
    if (!statistics.value) return []

    return [
      { label: 'Всего Серверчисло', value: statistics.value.total_servers },
      { label: '标准IOСервер', value: statistics.value.stdio_servers },
      { label: 'SSEСервер', value: statistics.value.sse_servers },
      { label: 'Подключено', value: statistics.value.connected_servers, type: 'success' },
      { label: 'Уже Отключить', value: statistics.value.disconnected_servers, type: 'warning' },
      { label: 'Ошибка', value: statistics.value.error_servers, type: 'error' },
      { label: 'ИнструментВсего', value: statistics.value.total_tools, type: 'info' }
    ]
  })

  // ЗагрузкаСерверСписок
  const fetchServers = async () => {
    try {
      isLoading.value = true
      const params = {
        page: currentPage.value,
        page_size: pageSize.value,
        connection_type: filterParams.value.connectionType,
        status: filterParams.value.status,
        query: filterParams.value.query || undefined
      }

      const response = await http.get<PagedResponse<MCPServer>>('/mcp/servers', { params })
      servers.value = response.items
      totalServers.value = response.total
      totalPages.value = response.total_pages
    } catch (error) {
      message.error('ЗагрузкаMCPСерверСписокОшибка')
      console.error('ЗагрузкаMCPСерверСписокОшибка:', error)
    } finally {
      isLoading.value = false
    }
  }

  // ЗагрузкаСтатистикаИнформация
  const fetchStatistics = async () => {
    try {
      const response = await http.get<MCPStatistics>('/mcp/statistics')
      statistics.value = response
    } catch (error) {
      console.error('ЗагрузкаMCPСтатистикаИнформацияОшибка:', error)
    }
  }

  // ЗагрузкаСерверПодробнее
  const getServerDetail = async (serverId: string) => {
    try {
      isLoading.value = true
      const response = await http.get<MCPServer>(`/mcp/servers/${serverId}`)
      currentServer.value = response
      return response
    } catch (error) {
      message.error('ЗагрузкаMCPСерверПодробнееОшибка')
      console.error('ЗагрузкаMCPСерверПодробнееОшибка:', error)
      return null
    } finally {
      isLoading.value = false
    }
  }

  // ЗагрузкаСерверИнструментСписок
  const getServerTools = async (serverId: string) => {
    try {
      isLoading.value = true
      const response = await http.get<MCPTool[]>(`/mcp/servers/${serverId}/tools`)
      serverTools.value = response
      return response
    } catch (error) {
      message.error('ЗагрузкаMCPСерверИнструментСписокОшибка')
      console.error('ЗагрузкаMCPСерверИнструментСписокОшибка:', error)
      return []
    } finally {
      isLoading.value = false
    }
  }

  // СоздатьСервер
  const createServer = async () => {
    try {
      isLoading.value = true

      // ПроверкаIDДаНет唯一
      const checkResponse = await http.get<{ is_available: boolean }>(
        `/mcp/servers/check/${formModel.value.id}`
      )
      if (!checkResponse.is_available) {
        message.error('ID сервераУже есть  ，请Использование唯一 ID')
        return
      }

      // Переменные окруженияиЗапрос头из число组转换为对象формат
      const serverData = {
        ...formModel.value,
        env:
          formModel.value.env.length > 0
            ? formModel.value.env.reduce((acc, { key, value }) => {
                if (key.trim()) acc[key.trim()] = value
                return acc
              }, {} as Record<string, string>)
            : null,
        headers:
          formModel.value.headers.length > 0
            ? formModel.value.headers.reduce((acc, { key, value }) => {
                if (key.trim()) acc[key.trim()] = value
                return acc
              }, {} as Record<string, string>)
            : null
      }

      await http.post('/mcp/servers', serverData)
      message.success('MCPСерверСоздатьУспешно')
      showServerModal.value = false
      resetForm()
      fetchServers()
      fetchStatistics()
    } catch (error) {
      message.error('СоздатьMCPСерверОшибка')
      console.error('СоздатьMCPСерверОшибка:', error)
      throw error // 重新抛出Ошибка以便上层Обработка
    } finally {
      isLoading.value = false
    }
  }

  // ОбновитьСервер
  const updateServer = async () => {
    try {
      isLoading.value = true

      // Переменные окруженияиЗапрос头из число组转换为对象формат
      const serverData = {
        ...formModel.value,
        env:
          formModel.value.env.length > 0
            ? formModel.value.env.reduce((acc, { key, value }) => {
                if (key.trim()) acc[key.trim()] = value
                return acc
              }, {} as Record<string, string>)
            : null,
        headers:
          formModel.value.headers.length > 0
            ? formModel.value.headers.reduce((acc, { key, value }) => {
                if (key.trim()) acc[key.trim()] = value
                return acc
              }, {} as Record<string, string>)
            : null
      }

      await http.put(`/mcp/servers/${formModel.value.id}`, serverData)
      message.success('MCPСерверОбновитьУспешно')
      showServerModal.value = false
      resetForm()
      fetchServers()
      fetchStatistics()
    } catch (error) {
      message.error('ОбновитьMCPСерверОшибка')
      console.error('ОбновитьMCPСерверОшибка:', error)
      throw error // 重新抛出Ошибка以便上层Обработка
    } finally {
      isLoading.value = false
    }
  }

  // УдалитьСервер
  const deleteServer = async (serverId: string) => {
    try {
      isLoading.value = true
      await http.delete(`/mcp/servers/${serverId}`)
      message.success('MCPСерверУдалитьУспешно')
      fetchServers()
      fetchStatistics()
    } catch (error) {
      message.error('УдалитьMCPСерверОшибка')
      console.error('УдалитьMCPСерверОшибка:', error)
    } finally {
      isLoading.value = false
    }
  }

  // Запуск сервера改为Подключиться к серверу
  const startServer = async (serverId: string) => {
    try {
      isLoading.value = true
      await http.post(`/mcp/servers/${serverId}/start`)
      message.success('MCPСервер успешно подключён')
      fetchServers()
      fetchStatistics()
    } catch (error) {
      message.error('ПодключитьMCPСерверОшибка')
      console.error('ПодключитьMCPСерверОшибка:', error)
    } finally {
      isLoading.value = false
    }
  }

  // Остановка сервера改为ОтключитьСервер
  const stopServer = async (serverId: string) => {
    try {
      isLoading.value = true
      await http.post(`/mcp/servers/${serverId}/stop`)
      message.success('MCPСерверОтключитьУспешно')
      fetchServers()
      fetchStatistics()
    } catch (error) {
      message.error('ОтключитьMCPСерверОшибка')
      console.error('ОтключитьMCPСерверОшибка:', error)
    } finally {
      isLoading.value = false
    }
  }

  // 打开СоздатьОкно
  const openCreateModal = () => {
    modalMode.value = 'create'
    resetForm()
    showServerModal.value = true
  }

  // Открытие окна редактирования
  const openEditModal = (server: MCPServer) => {
    modalMode.value = 'edit'

    // Переменные окруженияиЗапрос头из 对象转换为число组формат
    const envArray = server.env
      ? Object.entries(server.env).map(([key, value]) => ({ key, value }))
      : []

    const headersArray = server.headers
      ? Object.entries(server.headers).map(([key, value]) => ({ key, value }))
      : []

    formModel.value = {
      id: server.id,
      description: server.description || '',
      command: server.command || '',
      args: server.args,
      connection_type: server.connection_type as 'stdio' | 'sse',
      url: server.url || '',
      env: envArray,
      headers: headersArray
    }
    showServerModal.value = true
  }

  // СохранитьСервер
  const saveServer = async () => {
    if (modalMode.value === 'create') {
      await createServer()
    } else {
      await updateServer()
    }
  }

  // СброситьФорма
  const resetForm = () => {
    formModel.value = {
      id: '',
      description: '',
      command: '',
      args: '',
      connection_type: 'stdio',
      url: '',
      env: [],
      headers: []
    }
  }

  // 过滤器Действие
  const resetFilter = () => {
    filterParams.value = {
      connectionType: null,
      status: null,
      query: ''
    }
    currentPage.value = 1
    fetchServers()
  }

  const applyFilter = () => {
    currentPage.value = 1
    fetchServers()
  }

  // ПагинацияДействие
  const handlePageChange = (page: number) => {
    currentPage.value = page
    fetchServers()
  }

  const handlePageSizeChange = (size: number) => {
    pageSize.value = size
    currentPage.value = 1
    fetchServers()
  }

  // ОбновитьДанные
  const refreshData = () => {
    fetchServers()
    fetchStatistics()
  }

  // Инициализация
  const initialize = async () => {
    await fetchServers()
    await fetchStatistics()
  }

  // Загрузка单个Сервер ИнструментСписок
  const fetchServerTools = async (serverId: string) => {
    try {
      const response = await http.get<MCPTool[]>(`/mcp/servers/${serverId}/tools`)
      return response
    } catch (error) {
      console.error('ЗагрузкаMCPСерверИнструментСписокОшибка:', error)
      return []
    }
  }

  // Загрузка单个Сервер 详细Информация
  const getServerById = async (serverId: string) => {
    try {
      isLoading.value = true
      const response = await http.get<MCPServer>(`/mcp/servers/${serverId}`)
      return response
    } catch (error) {
      console.error(`ЗагрузкаMCPСервер ${serverId} ПодробнееОшибка:`, error)
      message.error('ЗагрузкаСерверПодробнееОшибка')
      throw error
    } finally {
      isLoading.value = false
    }
  }

  return {
    // Статус
    servers,
    formattedStatistics,
    currentServer,
    serverTools,
    isLoading,
    totalServers,
    currentPage,
    pageSize,
    totalPages,
    filterParams,
    filterOptions,
    formModel,
    showServerModal,
    modalMode,

    // Метод
    fetchServers,
    fetchStatistics,
    getServerById,
    createServer,
    updateServer,
    deleteServer,
    startServer,
    stopServer,
    openCreateModal,
    openEditModal,
    saveServer,
    resetForm,
    resetFilter,
    applyFilter,
    handlePageChange,
    handlePageSizeChange,
    refreshData,
    initialize,
    fetchServerTools
  }
}
