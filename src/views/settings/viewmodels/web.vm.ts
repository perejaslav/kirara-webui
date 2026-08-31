import { ref } from 'vue'
import { http } from '@/utils/http'
import { useMessage, useDialog } from 'naive-ui'
import type { FormRules, FormItemRule } from 'naive-ui'

export interface WebForm {
  host: string
  port: number
}

export interface WebConfig {
  web: WebForm
}

export function useWebViewModel() {
  const loading = ref(false)
  const message = useMessage()
  const dialog = useDialog()

  const formData = ref<WebForm>({
    host: '127.0.0.1',
    port: 8080
  })

  const rules: FormRules = {
    host: {
      required: true,
      message: 'Введите СервисАдрес',
      trigger: 'blur'
    },
    port: [
      {
        required: true,
        message: 'Введите СервисПорт',
        trigger: 'blur'
      },
      {
        validator: (rule: FormItemRule, value: number) => {
          return (value > 0 && value < 65536) || new Error('Портобязательно в 1-65535между')
        }
      }
    ]
  }

  const fetchConfig = async () => {
    loading.value = true
    try {
      const response = await http.get<WebConfig>('/system/config')
      formData.value = response.web
    } catch (error: any) {
      if (error.response?.data?.message) {
        message.error(error.response.data.message)
      } else {
        message.error('ЗагрузкаНастроитьОшибка')
      }
    } finally {
      loading.value = false
    }
  }

  const handleSubmit = async () => {
    loading.value = true
    try {
      dialog.warning({
        title: 'ИзменитьПодтвердить',
        content:
          'ИзменитьВеб-сервисНастроить可能会导致Сервис暂时Недоступен，Изменить后нужно ПерезапускСервис才能生效。если Настроить了Ошибка АдресилиПорт，可能会导致无法访问Web界面，请ПодтвердитьНастроить正确。ДаНет继续？',
        positiveText: 'Подтвердить',
        negativeText: 'Отмена',
        onPositiveClick: async () => {
          try {
            const response = await http.post<{ status: string; restart_required: boolean }>(
              '/system/config/web',
              formData.value
            )
            if (response.restart_required) {
              dialog.warning({
                title: 'ПерезапускПодтвердить',
                content: `Сервисв 5с后Перезапуск，新 Слушать Адрес为：http://${formData.value.host}:${formData.value.port}，请自строка访问。`,
                positiveText: '知道了',
                closable: false,
                maskClosable: false,
                onPositiveClick: async () => {
                  message.success('НастроитьУже Сохранить，正в ПерезапускСервис...')
                  dialog.destroyAll()
                  await http.post('/system/restart')
                }
              })
            }
          } catch (error: any) {
            if (error.response?.data?.message) {
              message.error(error.response.data.message)
            } else {
              message.error('СохранитьНастроитьОшибка')
            }
          }
        }
      })
    } finally {
      loading.value = false
    }
  }

  return {
    loading,
    formData,
    rules,
    fetchConfig,
    handleSubmit
  }
}
