import { ref } from 'vue'
import { http } from '@/utils/http'
import { useMessage } from 'naive-ui'

export interface PluginInfo {
  name: string
  package_name: string
  description: string
  version: string
  author: string
  homepage?: string
  license?: string
  is_internal: boolean
  is_enabled: boolean
  metadata?: {
    category?: string
    tags?: string[]
  }
}

export interface InstallForm {
  package_name: string
  version: string
}

export function usePluginViewModel() {
  const plugins = ref<PluginInfo[]>([])
  const loading = ref(false)
  const showInstallModal = ref(false)
  const installForm = ref<InstallForm>({
    package_name: '',
    version: ''
  })
  const message = useMessage()

  // ОбработкаОшибкаИнформация
  const handleError = (error: any, defaultMessage: string) => {
    console.error(defaultMessage + ':', error)
    if (error.response?.data?.message) {
      message.error(error.response.data.message)
    } else if (error.message) {
      message.error(error.message)
    } else {
      message.error(defaultMessage)
    }
  }

  // Загрузка所有Плагины
  const fetchPlugins = async () => {
    loading.value = true
    try {
      const { plugins: pluginList } = await http.get<{ plugins: PluginInfo[] }>('/plugin/plugins')
      plugins.value = pluginList
    } catch (error: any) {
      handleError(error, 'ЗагрузкаПлагиныСписокОшибка')
    } finally {
      loading.value = false
    }
  }

  // УстановитьПлагины
  const installPlugin = async () => {
    if (!installForm.value.package_name.trim()) {
      message.warning('Введите Плагины包名')
      return
    }

    loading.value = true
    try {
      await http.post('/plugin/plugins', installForm.value)
      showInstallModal.value = false
      await fetchPlugins()
      message.success('ПлагиныУстановитьУспешно')
    } catch (error: any) {
      handleError(error, 'УстановитьПлагиныОшибка')
    } finally {
      loading.value = false
    }
  }

  // УдалитьПлагины
  const uninstallPlugin = async (plugin: PluginInfo) => {
    if (plugin.is_internal) {
      message.warning('ВнутреннийПлагиныне может Удалить')
      return
    }

    loading.value = true
    try {
      await http.delete(`/plugin/plugins/${plugin.name}`)
      await fetchPlugins()
      message.success('ПлагиныУдалитьУспешно')
    } catch (error: any) {
      handleError(error, 'УдалитьПлагиныОшибка')
    } finally {
      loading.value = false
    }
  }

  // Включить/ОтключитьПлагины
  const togglePluginStatus = async (plugin: PluginInfo) => {
    if (plugin.is_internal) {
      message.warning('ВнутреннийПлагиныне может 被Отключить')
      return
    }

    loading.value = true
    try {
      const action = plugin.is_enabled ? 'disable' : 'enable'
      await http.post(`/plugin/plugins/${plugin.name}/${action}`)
      await fetchPlugins()
      message.success(`Плагины${plugin.is_enabled ? 'Отключить' : 'Включить'}Успешно`)
    } catch (error: any) {
      handleError(error, 'ПереключитьПлагиныСтатусОшибка')
    } finally {
      loading.value = false
    }
  }

  // ОбновитьПлагины
  const updatePlugin = async (plugin: PluginInfo) => {
    if (plugin.is_internal) {
      message.warning('ВнутреннийПлагины不支持Обновить')
      return
    }

    loading.value = true
    try {
      await http.put(`/plugin/plugins/${plugin.name}`)
      await fetchPlugins()
      message.success('ПлагиныОбновитьУспешно')
    } catch (error: any) {
      handleError(error, 'ОбновитьПлагиныОшибка')
    } finally {
      loading.value = false
    }
  }

  return {
    plugins,
    loading,
    showInstallModal,
    installForm,
    fetchPlugins,
    installPlugin,
    uninstallPlugin,
    togglePluginStatus,
    updatePlugin
  }
}
