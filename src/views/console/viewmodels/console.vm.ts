import { ref, computed } from 'vue'
import { http } from '@/utils/http'
import { useMessage, useDialog } from 'naive-ui'

// Логшт.目Интерфейс
export interface LogEntry {
  type: string
  level: string
  content: string
  timestamp: string
  tag: string
}

export function useConsoleViewModel() {
  const message = useMessage()
  const dialog = useDialog()
  const logs = ref<LogEntry[]>([])
  const isConnected = ref(false)
  const isLoading = ref(false)
  const filterText = ref('')
  let socket: WebSocket | null = null
  let reconnectTimer: number | null = null
  let reconnectAttempts = 0
  const maxReconnectAttempts = 5
  const reconnectInterval = 3000 // 3с

  // 过滤后 Лог
  const filteredLogs = computed(() => {
    if (!filterText.value) {
      return logs.value
    }
    return logs.value.filter(
      (log) =>
        log.content.toLowerCase().includes(filterText.value.toLowerCase()) ||
        log.tag.toLowerCase().includes(filterText.value.toLowerCase()) ||
        log.level.toLowerCase().includes(filterText.value.toLowerCase())
    )
  })

  // Обновить过滤文本
  const updateFilterText = (value: string) => {
    filterText.value = value
  }

  // ОбработкаЛогСообщение
  const processLogMessage = (data: LogEntry) => {
    if (data.type === 'log') {
      // ДобавитьЛог前缀，根据Лог级别
      let prefix = ''
      switch (data.level.toUpperCase()) {
        case 'ERROR':
          prefix = '[ERROR] '
          break
        case 'WARNING':
          prefix = '[WARNING] '
          break
        case 'INFO':
          prefix = '[INFO] '
          break
        case 'DEBUG':
          prefix = '[DEBUG] '
          break
        default:
          prefix = ''
      }

      logs.value.push(data)
      // 保持ЛогКоличествов 合理Диапазон内，避免内存占用过大
      if (logs.value.length > 1000) {
        logs.value = logs.value.slice(-1000)
      }
    }
  }

  // ПодключитьWebSocket
  const connect = () => {
    if (socket) {
      disconnect()
    }

    isLoading.value = true

    try {
      const token = localStorage.getItem('token') || ''

      const socket = http.ws('/system/logs')

      socket.onopen = () => {
        socket!!.send(
          JSON.stringify({
            type: 'auth',
            token: token
          })
        )

        isConnected.value = true
        isLoading.value = false
        message.success('Подключено到СерверЛог')
        logs.value = [
          {
            type: 'log',
            level: 'INFO',
            content: 'Подключено到СерверЛог，正в Загрузка历史Лог...',
            timestamp: new Date().toISOString(),
            tag: 'WebUI'
          }
        ]
        // Сбросить重连计число
        reconnectAttempts = 0
        // 清除任何待Обработка 重连计时器
        if (reconnectTimer !== null) {
          clearTimeout(reconnectTimer)
          reconnectTimer = null
        }
      }

      socket.onmessage = (event) => {
        try {
          const parsedData = JSON.parse(event.data)
          if (Array.isArray(parsedData)) {
            parsedData.forEach((item) => {
              processLogMessage(item)
            })
          } else {
            processLogMessage(parsedData)
          }
        } catch (error) {
          // если 不ДаJSONформат，直接Добавить为Лог
          logs.value.push(event.data)
        }
      }

      socket.onclose = (event) => {
        isConnected.value = false
        isLoading.value = false

        // 非НормаЗакрыть时尝试重连
        if (!event.wasClean && reconnectAttempts < maxReconnectAttempts) {
          logs.value.push({
            type: 'log',
            level: 'INFO',
            content: `ПодключитьОтключить，${reconnectInterval / 1000}с后尝试重新Подключить...`,
            timestamp: new Date().toISOString(),
            tag: 'WebUI'
          })
          reconnectTimer = window.setTimeout(() => {
            reconnectAttempts++
            logs.value.push({
              type: 'log',
              level: 'INFO',
              content: `正в 尝试重新Подключить (${reconnectAttempts}/${maxReconnectAttempts})...`,
              timestamp: new Date().toISOString(),
              tag: 'WebUI'
            })
            connect()
          }, reconnectInterval)
        } else if (reconnectAttempts >= maxReconnectAttempts) {
          logs.value.push({
            type: 'log',
            level: 'ERROR',
            content: '重连КоличествоУже 达上限，Вручную Обновить страницу重试',
            timestamp: new Date().toISOString(),
            tag: 'WebUI'
          })
          message.error('重连КоличествоУже 达上限，Вручную Обновить страницу重试')
        } else {
          logs.value.push({
            type: 'log',
            level: 'ERROR',
            content: 'иСервер ПодключитьУже Отключить',
            timestamp: new Date().toISOString(),
            tag: 'WebUI'
          })
        }
      }

      socket.onerror = (error) => {
        isConnected.value = false
        isLoading.value = false
        message.error('Подключиться к серверуЛогОшибка')
        logs.value.push({
          type: 'log',
          level: 'ERROR',
          content: 'Подключиться к серверуЛогОшибка',
          timestamp: new Date().toISOString(),
          tag: 'WebUI'
        })
        console.error('WebSocketОшибка:', error)
      }
    } catch (error) {
      isLoading.value = false
      message.error('Подключиться к серверуЛогОшибка')
      console.error('WebSocketПодключитьОшибка:', error)
    }
  }

  // ОтключитьWebSocketПодключить
  const disconnect = () => {
    // 清除重连计时器
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }

    if (socket) {
      // 标记为НормаЗакрыть
      socket.onclose = null
      socket.close()
      socket = null
      isConnected.value = false
    }
  }

  // ПерезапускСервер
  const restartServer = async () => {
    if (!isConnected.value) {
      message.warning('Не подключено到Сервер')
      return
    }

    dialog.warning({
      title: 'ПодтвердитьПерезапуск',
      content: 'Подтвердить要ПерезапускСервер?？Перезапуск过程...Сервис暂时Недоступен。',
      positiveText: 'ПодтвердитьПерезапуск',
      negativeText: 'Отмена',
      onPositiveClick: async () => {
        try {
          isLoading.value = true
          await http.post('/system/restart')
          message.success('ПерезапускКомандаУже 发送')
          logs.value.push({
            type: 'log',
            level: 'INFO',
            content: 'ПерезапускКомандаУже 发送',
            timestamp: new Date().toISOString(),
            tag: 'WebUI'
          })

          // ОтключитьТекущийПодключить，等待СерверПерезапуск
          disconnect()

          // 延迟5с后尝试重新Подключить
          logs.value.push({
            type: 'log',
            level: 'INFO',
            content: '等待СерверПерезапуск，5с后尝试重新Подключить...',
            timestamp: new Date().toISOString(),
            tag: 'WebUI'
          })
          setTimeout(() => {
            reconnectAttempts = 0 // Сбросить重连计число
            connect()
          }, 5000)
        } catch (error) {
          isLoading.value = false
          message.error('ПерезапускСерверОшибка')
          console.error('ПерезапускСерверОшибка:', error)
          logs.value.push({
            type: 'log',
            level: 'ERROR',
            content: 'ПерезапускСерверОшибка',
            timestamp: new Date().toISOString(),
            tag: 'WebUI'
          })
        }
      }
    })
  }

  return {
    logs,
    isConnected,
    isLoading,
    filterText,
    filteredLogs,
    connect,
    disconnect,
    restartServer,
    updateFilterText
  }
}
