import { ref } from 'vue'
import { useMessage } from 'naive-ui'
import { useAppStore } from '@/stores/app'
import { http } from '@/utils/http'
import { version } from '@/utils/version'

export interface PypiResponse {
  info: {
    version: string
  }
  urls: {
    url: string
    packagetype: string
  }[]
}

export interface UpdateResponse {
  current_backend_version: string
  latest_backend_version: string
  backend_update_available: boolean
  backend_download_url: string | null
  latest_webui_version: string
  webui_download_url: string | null
}

export interface UpdateInfo {
  current_backend_version: string
  latest_backend_version: string
  current_webui_version: string
  latest_webui_version: string
  backend_update_available: boolean
  webui_update_available: boolean
  backend_download_url: string | null
  webui_download_url: string | null
}

export interface UpdateProgress {
  step: string
  percentage: number
}

export function useUpdateViewModel() {
  const appStore = useAppStore()
  const message = useMessage()

  const showUpdateModal = ref(false)
  const updateInProgress = ref(false)
  const updateProgress = ref<UpdateProgress>({
    step: '',
    percentage: 0
  })

  // ОбработкаОшибкаИнформация
  const handleError = (error: any, defaultMessage: string) => {
    console.error(defaultMessage + ':', error)
    if (error.response?.data?.message) {
      message.error(error.response.data.message)
    } else if (error instanceof Error) {
      message.error(error.message)
    } else {
      message.error(defaultMessage)
    }
  }

  const getLatestBackendVersion = async () => {
    return await http.get<PypiResponse>('https://pypi.org/pypi/kirara-ai/json')
  }

  // Проверить обновления
  const checkUpdate = async () => {
    try {
      const data = await http.get<UpdateResponse>('/system/check-update')

      if (data.latest_backend_version == '0.0.0') {
        console.log('无法ЗагрузкаБэкенд最新Версия号，尝试本地Загрузка')
        // Уже 知最新Версия бэкенда
        try {
          const pypiData = await getLatestBackendVersion()
          data.latest_backend_version = pypiData.info.version
          data.backend_download_url =
            pypiData.urls.find((url) => url.packagetype === 'bdist_wheel')?.url ?? null
          console.log('Уже 知最新Версия бэкенда', data.latest_backend_version)
        } catch (error) {
          message.error('无法ЗагрузкаБэкенд最新Версия号，请检查网络Подключить')
          console.error(error)
        }
        try {
          data.backend_update_available =
            version.compare(data.latest_backend_version, data.current_backend_version) > 0
        } catch (error) {
          data.backend_update_available = false
        }
      }

      // ЗагрузкаТекущийВерсия WebUI
      const current_webui_version = version.getCurrentVersion()

      // 判断前端ДаНетнужно Обновить
      const webui_update_available =
        version.compare(data.latest_webui_version, current_webui_version) > 0

      const updateInfo: UpdateInfo = {
        ...data,
        current_webui_version,
        webui_update_available
      }

      if (updateInfo.backend_update_available || updateInfo.webui_update_available) {
        showUpdateModal.value = appStore.setUpdateInfo(updateInfo)
        console.log('showUpdateModal', showUpdateModal.value)
      }
    } catch (error: any) {
      handleError(error, 'Проверить обновленияОшибка')
    }
  }

  // НачалоОбновить
  const startUpdate = async () => {
    updateInProgress.value = true
    updateProgress.value = { step: '准备Обновить...', percentage: 0 }

    try {
      // НачалоОбновить
      updateProgress.value = { step: 'Скачать обновление...', percentage: 30 }

      await http.post('/system/update', {
        update_backend: appStore.updateInfo?.backend_update_available ?? false,
        update_webui: appStore.updateInfo?.webui_update_available ?? false,
        backend_download_url: appStore.updateInfo?.backend_download_url,
        webui_download_url: appStore.updateInfo?.webui_download_url
      })

      updateProgress.value = { step: 'УстановитьОбновить...', percentage: 70 }

      // ПерезапускСистема
      updateProgress.value = { step: 'ПерезапускСистема...', percentage: 90 }

      try {
        await http.post('/system/restart')
        throw new Error('ПерезапускСистемаОшибка')
      } catch (error: any) {
        // 这个Запрос不可能Успешно
        updateProgress.value = {
          step: 'Обновить完成，等待СистемаЗапустить...（若无Ответ，Вручную Обновить страницу）',
          percentage: 100
        }

        // 10с后Обновить страницу
        setTimeout(() => {
          // 重新Загрузкастраница面， Настройкаодин  query t=来Сбросить缓存
          window.location.href = window.location.href.split('?')[0] + '?t=' + Date.now()
        }, 10000)
      }
    } catch (error: any) {
      handleError(error, 'ОбновитьОшибка')
      updateInProgress.value = false
    }
  }

  // 稍后提醒
  const remindLater = () => {
    showUpdateModal.value = false
    appStore.setUpdateRemindLater()
  }

  // 跳过此Версия
  const skipVersion = () => {
    showUpdateModal.value = false
    appStore.setSkipVersion()
  }

  return {
    showUpdateModal,
    updateInProgress,
    updateProgress,
    checkUpdate,
    startUpdate,
    remindLater,
    skipVersion
  }
}
