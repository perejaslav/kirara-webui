import { ref, reactive, computed } from 'vue'
import { http } from '@/utils/http'
import { useMessage, useDialog } from 'naive-ui'
import type { Ref } from 'vue'

export interface MediaMetadata {
  filename: string
  content_type: string
  size: number
  upload_time: string
  source?: string
  tags: string[]
  references: string[]
}

export interface MediaItem {
  id: string
  url: string
  thumbnail_url?: string
  metadata: MediaMetadata
}

export interface MediaListResponse {
  items: MediaItem[]
  total: number
  has_more: boolean
}

export interface MediaSearchParams {
  query?: string
  content_type?: string
  start_date?: string
  end_date?: string
  tags?: string[]
  page: number
  page_size: number
}

// Интерфейс обработки ссылок
export interface ReferenceHandler {
  view: (key: string, module?: string) => void
  delete: (key: string, module?: string) => Promise<boolean>
}

export interface ReferenceRow {
  module: string
  key: string
}

// Добавить：Интерфейс системной информации
export interface SystemInfo {
  cleanup_duration: number
  auto_remove_unreferenced: boolean
  last_cleanup_time?: number
  total_media_count: number
  total_media_size: number
  disk_total: number
  disk_used: number
  disk_free: number
}

export function useMediaViewModel() {
  // Статус
  const mediaList = ref<MediaItem[]>([])
  const loading = ref(false)
  const total = ref(0)
  const selectedMediaIds = ref<string[]>([])

  // ПредпросмотрСтатус
  const showPreviewModal = ref(false)
  const previewItem = ref<MediaItem | null>(null)

  // ПоискПараметр
  const searchParams = reactive<MediaSearchParams>({
    query: '',
    content_type: undefined,
    start_date: undefined,
    end_date: undefined,
    tags: [],
    page: 1,
    page_size: 20
  })

  // Диапазон дат
  const dateRange = ref<[string, string] | null>(null)

  const message = useMessage()
  const dialog = useDialog()

  // Добавить：Системная информация и статус настроек
  const systemInfo = ref<SystemInfo | null>(null)
  const systemInfoLoading = ref(false)
  const showConfigModal = ref(false)
  // 用于Окно редактирования，初始值в Настройка после загрузки системной информации
  const configCleanupDuration = ref<number | null>(null)
  const configAutoRemoveUnreferenced = ref<boolean | null>(null)

  // Стратегия обработки ссылок
  const referenceHandlers: Record<string, ReferenceHandler> = {
    // Обработчик по умолчанию - 用于нереализованный модуль
    default: {
      view: (key: string, module?: string) => {
        message.info(`Просмотр${module || ''}Ссылка功能Пока не реализовано`)
        console.log('Не реализовано — просмотр ссылки::', module, key)
      },
      delete: async (key: string, module?: string) => {
        message.info(`Удалить${module || ''}Ссылка功能Пока не реализовано`)
        console.log('Не реализовано — удаление ссылки::', module, key)
        return false
      }
    }
  }

  // Просмотр ссылки
  const viewReference = (module: string, key: string) => {
    const handler = referenceHandlers[module] || referenceHandlers.default
    handler.view(key, module)
  }

  // Удалить ссылку
  const deleteReference = async (reference: ReferenceRow) => {
    const { module, key } = reference

    // Использование策略РежимОбработка不同Тип Ссылка
    const handler = referenceHandlers[module] || referenceHandlers.default
    const success = await handler.delete(key, module)

    // При успешном удалении — убрать из UI...Удалить该Ссылка
    if (success && previewItem.value && previewItem.value.metadata.references) {
      const index = previewItem.value.metadata.references.indexOf(key)
      if (index !== -1) {
        // Создать новый массив ссылок（не изменяя исходный массив）
        const newReferences = [...previewItem.value.metadata.references]
        newReferences.splice(index, 1)
        previewItem.value.metadata.references = newReferences
        message.success('Ссылка удалена')
      }
    }
  }

  // Регистрация обработчика ссылок
  const registerReferenceHandler = (module: string, handler: ReferenceHandler) => {
    referenceHandlers[module] = handler
  }

  // ОшибкаОбработка
  const handleError = (error: any, defaultMessage: string) => {
    console.error('МедиаОшибка:', error)
    if (error.response?.data?.error) {
      message.error(error.response.data.error)
    } else if (error.message) {
      message.error(error.message)
    } else {
      message.error(defaultMessage)
    }
  }

  // Добавить：Загрузка системной информации
  const fetchSystemInfo = async () => {
    systemInfoLoading.value = true
    try {
      const response = await http.get<SystemInfo>('/media/system')
      systemInfo.value = response
      // Инициализация окна настроек
      configCleanupDuration.value = response.cleanup_duration
      configAutoRemoveUnreferenced.value = response.auto_remove_unreferenced
    } catch (error) {
      handleError(error, 'Ошибка загрузки системной информации')
      systemInfo.value = null // 出错时清空
    } finally {
      systemInfoLoading.value = false
    }
  }

  const saveConfig = async () => {
    if (configCleanupDuration.value === null || configAutoRemoveUnreferenced.value === null) {
      message.error('Поле настройки не может быть пустым')
      return
    }
    try {
      await http.post('/media/system/config', {
        cleanup_duration: configCleanupDuration.value,
        auto_remove_unreferenced: configAutoRemoveUnreferenced.value
      })
      message.success('НастроитьСохранено')
      showConfigModal.value = false
      // Перезагрузка системной информации
      fetchSystemInfo()
    } catch (error) {
      handleError(error, 'СохранитьНастроитьОшибка')
    }
  }

  // Открытие окна настроек
  const openConfigModal = () => {
    // Загрузка актуальных настроек при открытии
    if (systemInfo.value) {
      configCleanupDuration.value = systemInfo.value.cleanup_duration
      configAutoRemoveUnreferenced.value = systemInfo.value.auto_remove_unreferenced
      showConfigModal.value = true
    } else {
      // Если системная информация ещё не загружена — загрузить
      fetchSystemInfo().then(() => {
        if (systemInfo.value) {
          showConfigModal.value = true
        }
      })
    }
  }

  // Загрузка списка медиа
  const fetchMediaList = async () => {
    try {
      // Преобразование даты
      if (dateRange.value) {
        searchParams.start_date = dateRange.value[0]
        searchParams.end_date = dateRange.value[1]
      } else {
        searchParams.start_date = undefined
        searchParams.end_date = undefined
      }

      const response = await http.post<MediaListResponse>('/media/list', searchParams)

      mediaList.value = response.items

      total.value = response.total
    } catch (error) {
      handleError(error, 'Ошибка загрузки списка медиа')
    } finally {
      loading.value = false
    }
  }

  // Поиск
  const handleSearch = () => {
    fetchMediaList()
  }

  // СброситьПоиск
  const resetSearch = () => {
    searchParams.query = ''
    searchParams.content_type = undefined
    dateRange.value = null
    searchParams.start_date = undefined
    searchParams.end_date = undefined
    fetchMediaList()
  }

  // Выбор медиа
  const toggleSelectMedia = (id: string) => {
    const index = selectedMediaIds.value.indexOf(id)
    if (index === -1) {
      selectedMediaIds.value.push(id)
    } else {
      selectedMediaIds.value.splice(index, 1)
    }
  }

  // Изменение чекбокса
  const handleCheckboxChange = (checked: boolean, id: string) => {
    if (checked) {
      if (!selectedMediaIds.value.includes(id)) {
        selectedMediaIds.value.push(id)
      }
    } else {
      const index = selectedMediaIds.value.indexOf(id)
      if (index !== -1) {
        selectedMediaIds.value.splice(index, 1)
      }
    }
  }

  // Предпросмотр медиа
  const handlePreview = (item: MediaItem) => {
    previewItem.value = item
    showPreviewModal.value = true
  }

  // Удаление одного файла
  const handleDeleteMedia = async (item: MediaItem | null) => {
    if (!item) return

    dialog.warning({
      title: 'ПодтвердитьУдалить',
      content: `Удалить файл "${item.metadata.filename}" ?？`,
      positiveText: 'Подтвердить',
      negativeText: 'Отмена',
      onPositiveClick: async () => {
        try {
          await http.delete(`/media/delete/${item.id}`)
          message.success('УдалитьУспешно')
          showPreviewModal.value = false
          fetchMediaList()
          // если в 选...Список...，也要Удалить
          const index = selectedMediaIds.value.indexOf(item.id)
          if (index !== -1) {
            selectedMediaIds.value.splice(index, 1)
          }
        } catch (error) {
          handleError(error, 'УдалитьОшибка')
        }
      }
    })
  }

  // МассовоУдалить
  const handleBatchDelete = async () => {
    if (selectedMediaIds.value.length === 0) return

    dialog.warning({
      title: 'Подтвердите массовое удаление',
      content: `Удалить выбранные...  ${selectedMediaIds.value.length}  файлов?？`,
      positiveText: 'Подтвердить',
      negativeText: 'Отмена',
      onPositiveClick: async () => {
        try {
          await http.post('/media/batch-delete', {
            ids: selectedMediaIds.value
          })
          message.success(`Удалено  ${selectedMediaIds.value.length}  файлов`)
          selectedMediaIds.value = []
          fetchMediaList()
        } catch (error) {
          handleError(error, 'МассовоУдалитьОшибка')
        }
      }
    })
  }

  const getPreviewUrl = (id: string) => {
    return http.url(`/media/preview/${id}?auth_token=${http.getAuthToken()}`)
  }

  const getRawUrl = (id: string) => {
    return http.url(`/media/file/${id}?auth_token=${http.getAuthToken()}`)
  }

  // Скачать медиа
  const downloadMedia = (item: MediaItem | null) => {
    if (!item) return

    const link = document.createElement('a')
    link.href = getRawUrl(item.id)
    link.download = item.metadata.filename
    link.target = '_blank'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // СодержимоеТипОпция
  const contentTypeOptions = [
    { label: '图片', value: 'image/' },
    { label: '视频', value: 'video/' },
    { label: '音频', value: 'audio/' },
    { label: '文档', value: 'application/' }
  ]

  // Форматированиефункция
  const formatFileSize = (size: number) => {
    if (size < 1024) {
      return size + ' B'
    } else if (size < 1024 * 1024) {
      return (size / 1024).toFixed(2) + ' KB'
    } else if (size < 1024 * 1024 * 1024) {
      return (size / (1024 * 1024)).toFixed(2) + ' MB'
    } else {
      return (size / (1024 * 1024 * 1024)).toFixed(2) + ' GB'
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString()
  }

  const formatDateTime = (dateInput: string | number | Date | undefined | null) => {
    if (!dateInput) {
      return 'N/A' // Обработка空值или无效值
    }
    // если ВходДачисло字（Время戳），先转换为毫с
    const timestamp = typeof dateInput === 'number' ? dateInput * 1000 : dateInput
    try {
      const date = new Date(timestamp)
      // 检查ДатаДаНет有效
      if (isNaN(date.getTime())) {
        return '无效Дата'
      }
      return date.toLocaleString()
    } catch (e) {
      console.error('Error formatting date:', dateInput, e)
      return 'ФорматированиеОшибка'
    }
  }

  const selectAll = () => {
    selectedMediaIds.value = mediaList.value.map((item) => item.id)
  }

  // Выбрать无СсылкаРесурс
  const cleanupUnreferenced = async () => {
    dialog.warning({
      title: 'ПодтвердитьДействие',
      content: `这个Действие会清理所有Не 被Ссылка Ресурс，Подтвердить继续?？`,
      positiveText: 'Подтвердить',
      negativeText: 'Отмена',
      onPositiveClick: async () => {
        try {
          await http.post('/media/system/cleanup-unreferenced')
          message.success('清理Успешно')
          await fetchMediaList()
          await fetchSystemInfo()
        } catch (error) {
          handleError(error, '清理Ошибка')
        }
      }
    })
  }

  return {
    // Статус
    mediaList,
    loading,
    total,
    selectedMediaIds,
    showPreviewModal,
    previewItem,
    searchParams,
    dateRange,
    contentTypeOptions,
    systemInfo,
    systemInfoLoading,
    showConfigModal,
    configCleanupDuration,
    configAutoRemoveUnreferenced,

    // Метод
    fetchMediaList,
    handleSearch,
    resetSearch,
    toggleSelectMedia,
    handleCheckboxChange,
    handlePreview,
    handleDeleteMedia,
    handleBatchDelete,
    getPreviewUrl,
    getRawUrl,
    downloadMedia,
    selectAll,
    cleanupUnreferenced,
    // ДобавитьМетод
    fetchSystemInfo,
    saveConfig,
    openConfigModal,

    // Ссылкасвязанный с 
    viewReference,
    deleteReference,
    registerReferenceHandler,

    // Инструментфункция
    formatFileSize,
    formatDate,
    formatDateTime
  }
}
