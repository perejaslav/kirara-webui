import { ref, h } from 'vue'
import { http } from '@/utils/http'
import { useMessage, useDialog } from 'naive-ui'

export interface TracingForm {
  llm_tracing_content: boolean
}

export interface TracingConfig {
  tracing: {
    llm_tracing_content: boolean
  }
}

export function useTracingViewModel() {
  const loading = ref(false)
  const message = useMessage()
  const dialog = useDialog()

  const formData = ref<TracingForm>({
    llm_tracing_content: false
  })

  const fetchConfig = async () => {
    loading.value = true
    try {
      const response = await http.get<TracingConfig>('/system/config')
      formData.value = {
        llm_tracing_content: response.tracing.llm_tracing_content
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
      if (formData.value.llm_tracing_content) {
        dialog.warning({
          title: 'Включение журналирования содержимого LLM',
          style: {
            width: '550px',
            fontSize: '14px'
          },
          content: () =>
            h(
              'div',
              { style: { whiteSpace: 'pre-line' } },
              `
Вы собираетесь включить журналирование содержимого LLM. Внимательно прочитайте условия и оцените риски:

1. 1. Описание функции:
   - После включения система будет полностью записывать все LLM-запросы и ответы, включая исходные запросы пользователя и ответы системы以及交互Время等元Данные。
   - Все записи хранятся не менее 30 календарных дней.

2. 2. Предупреждение о рисках:
   - Данные могут содержать чувствительную информацию: персональные данные, коммерческую тайну и т.д.
   - Существуют риски безопасности, включая несанкционированный доступ и утечки из-за уязвимостей.

3. 3. Обязанности пользователя:
   - Если вы предоставляете сервис третьим лицам, вы обязаны в пользовательском соглашении...чётко указать условия журналирования и получить явное согласие пользователей.
   - Вы обязуетесь соблюдать законодательство, вести аудит доступа к данным и регулярно оценивать риски.

4. 4. Отказ от ответственности:
   - Все данные хранятся на вашем сервере. Команда Kirara AI не обрабатывает и не имеет доступа к записям и не несёт ответственности за последствия включения функции.
   - Убытки из-за неисполнения обязанностей по информированию, недостаточной защиты или нарушения закона несёте вы.

Подтвердите, что вы полностью понимаете и принимаете условия выше и берёте ответственность за безопасность данных.
        `
            ),
          positiveText: 'Подтвердить включение',
          negativeText: 'Отмена',
          onPositiveClick: async () => {
            await saveConfig()
          },
          onNegativeClick: () => {
            formData.value.llm_tracing_content = false
            loading.value = false
          }
        })
      } else {
        await saveConfig()
      }
    } catch (error) {
      loading.value = false
    }
  }

  const saveConfig = async () => {
    try {
      await http.post('/system/config/tracing', {
        llm_tracing_content: formData.value.llm_tracing_content
      })
      message.success('Настройки журналирования сохранены')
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

  return {
    loading,
    formData,
    fetchConfig,
    handleSubmit
  }
}
