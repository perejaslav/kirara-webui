import { ref, onUnmounted } from 'vue'
import { http } from '@/utils/http'
import { useMessage, useDialog } from 'naive-ui'
import type { FormRules, FormItemRule } from 'naive-ui'

export interface FrpcForm {
  enable: boolean
  server_addr: string
  server_port: number
  token: string
  remote_port: number
  custom_domains: string
}

export interface FrpcStatus {
  is_running: boolean
  is_installed: boolean
  config: FrpcForm
  version: string
  remote_url: string
  error_message: string
  download_progress: number
}

export function useFrpcViewModel() {
  const loading = ref(false)
  const downloading = ref(false)
  const message = useMessage()
  const status = ref<FrpcStatus | null>(null)
  const downloadProgress = ref(0)
  const downloadStatus = ref<'idle' | 'downloading' | 'completed' | 'error'>('idle')
  const downloadErrorMessage = ref('')
  let eventSource: EventSource | null = null

  const formData = ref<FrpcForm>({
    enable: false,
    server_addr: '',
    server_port: 7000,
    token: '',
    remote_port: 0,
    custom_domains: ''
  })

  const rules: FormRules = {
    server_addr: {
      required: true,
      message: 'Введите СерверАдрес',
      trigger: ['input', 'blur']
    },
    server_port: [
      {
        validator: (rule: FormItemRule, value: number) => {
          return value > 0 && value < 65536
        }
      }
    ],
    remote_port: [
      {
        validator: (rule: FormItemRule, value: number) => {
          return (
            (value >= 0 && value < 65536) || new Error('Портобязательно в 0-65535между，0表示随机分配')
          )
        }
      }
    ]
  }

  const fetchStatus = async () => {
    loading.value = true
    try {
      const response = await http.get<FrpcStatus>('/frpc/status')
      status.value = response
      formData.value = response.config
    } catch (error: any) {
      if (error.response?.data?.message) {
        message.error(error.response.data.message)
      } else {
        message.error('ЗагрузкаFRPСтатусОшибка')
      }
    } finally {
      loading.value = false
    }
  }

  const handleSubmit = async () => {
    loading.value = true
    try {
      const response = await http.post<FrpcStatus>('/frpc/config', formData.value)
      status.value = response
      message.success('НастроитьУже Сохранить')
    } catch (error: any) {
      if (error.response?.data?.message) {
        message.error(error.response.data.message)
      } else {
        message.error('СохранитьНастроитьОшибка')
      }
    } finally {
      loading.value = false
    }
  }

  const startFrpc = async () => {
    loading.value = true
    try {
      const response = await http.post<FrpcStatus>('/frpc/start')
      status.value = response
      message.success('FRPСервисУже Запустить')
    } catch (error: any) {
      if (error.response?.data?.message) {
        message.error(error.response.data.message)
      } else {
        message.error('ЗапуститьFRPСервисОшибка')
      }
    } finally {
      loading.value = false
    }
  }

  const stopFrpc = async () => {
    loading.value = true
    try {
      const response = await http.post<FrpcStatus>('/frpc/stop')
      status.value = response
      message.success('FRPСервисУже Остановить')
    } catch (error: any) {
      if (error.response?.data?.message) {
        message.error(error.response.data.message)
      } else {
        message.error('ОстановитьFRPСервисОшибка')
      }
    } finally {
      loading.value = false
    }
  }

  const downloadFrpc = async () => {
    // если Уже 经в Скачать...，不重复Скачать
    if (downloading.value) return

    // СброситьСкачатьСтатус
    downloading.value = true
    downloadStatus.value = 'downloading'
    downloadProgress.value = 0
    downloadErrorMessage.value = ''

    // ЗакрытьДо Подключить
    if (eventSource) {
      eventSource.close()
      eventSource = null
    }

    try {
      // ЗагрузкаТекущий协议и主机
      const host = window.location.host
      const baseUrl = `${window.location.protocol}//${host}/backend-api/api`

      // Использованиеfetch替代EventSource实现SSE
      const response = await http.fetch(`/frpc/download`, {
        credentials: 'include',
        headers: {
          Accept: 'text/event-stream'
        }
      })

      if (!response.ok) {
        throw new Error(`HTTPОшибка: ${response.status}`)
      }

      // ЗагрузкаОтвет reader
      const reader = response.body?.getReader()
      if (!reader) {
        throw new Error('无法ЗагрузкаОтвет流')
      }

      // 用于解析SSEСообщение функция
      const processSSE = async () => {
        let buffer = ''

        try {
          while (true) {
            const { done, value } = await reader.read()

            if (done) {
              console.log('SSE流Уже Закрыть')
              break
            }

            // Uint8Array转换为字符串并Добавить到缓冲区
            buffer += new TextDecoder().decode(value)

            // Обработка缓冲区... 所有完整Сообщение
            const lines = buffer.split('\n\n')
            buffer = lines.pop() || '' // 保留最后один 不完整 Сообщение

            for (const line of lines) {
              if (line.trim() === '') continue

              // Извлечениеdata字段
              const dataMatch = line.match(/^data: (.+)$/m)
              if (dataMatch && dataMatch[1]) {
                try {
                  const data = JSON.parse(dataMatch[1])
                  downloadProgress.value = data.progress
                  downloadStatus.value = data.status

                  if (data.error_message) {
                    downloadErrorMessage.value = data.error_message
                  }

                  // если Скачать完成или出错，ЗакрытьПодключить
                  if (data.status === 'completed') {
                    message.success('FRP КлиентСкачатьУспешно')
                    fetchStatus() // ОбновитьСтатус
                    downloading.value = false // ОбновитьСкачатьСтатус
                    reader.cancel()
                    break
                  } else if (data.status === 'error') {
                    message.error(data.error_message || 'Скачать FRP КлиентОшибка')
                    downloading.value = false
                    reader.cancel()
                    break
                  }
                } catch (error) {
                  console.error('解析 SSE СообщениеОшибка', error)
                }
              }
            }
          }
        } catch (error) {
          console.error('ОбработкаSSE流时出错', error)
          downloadStatus.value = 'error'
          downloadErrorMessage.value = 'ОбработкаСкачать进度ДанныеОшибка'
          message.error('ОбработкаСкачать进度ДанныеОшибка')
          downloading.value = false
        }
      }

      // НачалоОбработкаSSE流
      processSSE()
    } catch (error: any) {
      downloadStatus.value = 'error'
      downloadErrorMessage.value = error.message || 'Скачать FRP КлиентОшибка'
      message.error(error.message || 'Скачать FRP КлиентОшибка')
      downloading.value = false
    }
  }

  // КомпонентУдалить时不再нужно ЗакрытьEventSource
  onUnmounted(() => {
    // если 有活跃 Скачать，可以в 这里Отмена
    if (downloading.value) {
      downloading.value = false
    }
  })

  return {
    loading,
    downloading,
    status,
    formData,
    rules,
    downloadProgress,
    downloadStatus,
    downloadErrorMessage,
    fetchStatus,
    handleSubmit,
    startFrpc,
    stopFrpc,
    downloadFrpc
  }
}
