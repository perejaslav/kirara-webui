import { ref } from 'vue'
import { http } from '@/utils/http'
import { useMessage, useDialog } from 'naive-ui'
import type { FormRules } from 'naive-ui'

export interface TimezoneForm {
  timezone: string
}

export interface SystemConfig {
  system: {
    timezone: string
  }
}

export function useTimezoneViewModel() {
  const loading = ref(false)
  const message = useMessage()
  const dialog = useDialog()

  // 常用时区Список
  const timezoneOptions = ref([
    { label: '亚洲/上海 (UTC+8)', value: 'Asia/Shanghai' },
    { label: '亚洲/香港 (UTC+8)', value: 'Asia/Hong_Kong' },
    { label: '亚洲/东京 (UTC+9)', value: 'Asia/Tokyo' },
    { label: '亚洲/新加坡 (UTC+8)', value: 'Asia/Singapore' },
    { label: '欧洲/伦敦 (UTC+0)', value: 'Europe/London' },
    { label: '欧洲/巴黎 (UTC+1)', value: 'Europe/Paris' },
    { label: '美国/纽约 (UTC-5)', value: 'America/New_York' },
    { label: '美国/洛杉矶 (UTC-8)', value: 'America/Los_Angeles' },
    { label: '澳大利亚/悉尼 (UTC+10)', value: 'Australia/Sydney' }
  ])

  const formData = ref<TimezoneForm>({
    timezone: 'Asia/Shanghai'
  })

  const rules: FormRules = {
    timezone: {
      required: true,
      message: 'Выберите 时区',
      trigger: 'blur'
    }
  }

  const fetchConfig = async () => {
    loading.value = true
    try {
      const response = await http.get<SystemConfig>('/system/config')
      formData.value = {
        timezone: response.system.timezone
      }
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
        content: 'ИзменитьЧасовой пояс影响Система ВремяПоказать，Подтвердить要Изменить?？',
        positiveText: 'Подтвердить',
        negativeText: 'Отмена',
        onPositiveClick: async () => {
          try {
            await http.post('/system/config/system', {
              timezone: formData.value.timezone
            })
            message.success('Часовой поясУже Сохранить')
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
    timezoneOptions,
    fetchConfig,
    handleSubmit
  }
}
