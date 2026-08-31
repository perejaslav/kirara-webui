import { ref, h } from 'vue'
import { http } from '@/utils/http'
import { useMessage } from 'naive-ui'
import type { FormRules, SelectOption } from 'naive-ui'

export interface UpdateForm {
  pypi_registry: string
  npm_registry: string
}

export interface UpdateConfig {
  update: UpdateForm
}

export function useUpdateViewModel() {
  const loading = ref(false)
  const message = useMessage()

  const formData = ref<UpdateForm>({
    pypi_registry: 'https://pypi.org/simple',
    npm_registry: 'https://registry.npmjs.org'
  })

  const rules: FormRules = {
    pypi_registry: {
      required: true,
      message: 'Выберите илиВходИсточник PyPI',
      trigger: 'blur'
    },
    npm_registry: {
      required: true,
      message: 'Выберите илиВходNPM镜像Источник',
      trigger: 'blur'
    }
  }

  // 预设 镜像ИсточникОпция
  const pypiRegistryOptions: SelectOption[] = [
    {
      label: 'PyPI 官方',
      value: 'https://pypi.org/simple',
      description: 'https://pypi.org/simple'
    },
    {
      label: '阿里云镜像',
      value: 'https://mirrors.aliyun.com/pypi/simple',
      description: 'https://mirrors.aliyun.com/pypi/simple'
    },
    {
      label: '清华镜像',
      value: 'https://pypi.tuna.tsinghua.edu.cn/simple',
      description: 'https://pypi.tuna.tsinghua.edu.cn/simple'
    }
  ]

  const npmRegistryOptions: SelectOption[] = [
    {
      label: 'NPM 官方',
      value: 'https://registry.npmjs.org',
      description: 'https://registry.npmjs.org'
    },
    {
      label: '淘宝镜像',
      value: 'https://registry.npmmirror.com',
      description: 'https://registry.npmmirror.com'
    }
  ]

  const fetchConfig = async () => {
    loading.value = true
    try {
      const response = await http.get<UpdateConfig>('/system/config')
      formData.value = response.update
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
      await http.post('/system/config/update', formData.value)
      message.success('СохранитьНастроитьУспешно')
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

  const renderLabel = (option: SelectOption) => {
    return h('div', {}, `${option.label} (${option.description || '自定义'})`)
  }

  return {
    loading,
    formData,
    rules,
    pypiRegistryOptions,
    npmRegistryOptions,
    renderLabel,
    fetchConfig,
    handleSubmit
  }
}
