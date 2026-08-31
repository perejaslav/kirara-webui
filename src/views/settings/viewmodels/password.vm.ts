import { ref } from 'vue'
import { http } from '@/utils/http'
import { useMessage } from 'naive-ui'
import type { FormRules } from 'naive-ui'
import router from '@/router'

export interface PasswordForm {
  old_password: string
  new_password: string
  confirm_password: string
}

export function usePasswordViewModel() {
  const loading = ref(false)
  const message = useMessage()

  const formData = ref<PasswordForm>({
    old_password: '',
    new_password: '',
    confirm_password: ''
  })

  const rules: FormRules = {
    old_password: {
      required: true,
      message: 'Введите Текущий пароль',
      trigger: 'blur'
    },
    new_password: {
      required: true,
      message: 'Введите Новый пароль',
      trigger: 'blur'
    },
    confirm_password: {
      required: true,
      message: '请Подтвердите новый пароль',
      trigger: 'blur',
      validator: (rule: any, value: string) => {
        return value === formData.value.new_password || new Error('两разВход Пароль不一致')
      }
    }
  }

  const handleSubmit = async () => {
    if (formData.value.new_password !== formData.value.confirm_password) {
      message.error('两разВход Пароль不一致')
      return
    }
    loading.value = true
    try {
      const response: { error?: boolean; message?: string } = await http.post<{
        error?: boolean
        message?: string
      }>('/auth/change-password', {
        old_password: formData.value.old_password,
        new_password: formData.value.new_password
      })
      console.log(response)
      if (response.error) {
        message.error(response.message || 'ПарольИзменитьОшибка')
        return
      }
      message.success('ПарольИзменитьУспешно')
      formData.value = {
        old_password: '',
        new_password: '',
        confirm_password: ''
      }
      // Обновить下
      router.push('/login')
    } catch (error: any) {
      if (error.response?.data?.message) {
        message.error(error.response.data.message)
      } else {
        message.error('ПарольИзменитьОшибка')
      }
    } finally {
      loading.value = false
    }
  }

  return {
    loading,
    formData,
    rules,
    handleSubmit
  }
}
