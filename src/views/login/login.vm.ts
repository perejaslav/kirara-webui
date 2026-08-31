import { ref } from 'vue'
import { useRouter } from 'vue-router'
import type { FormRules } from 'naive-ui'
import { authApi } from '@/api/auth'

export function useLoginViewModel() {
  const router = useRouter()
  const isFirstTime = ref(false)
  const loading = ref(false)
  const formModel = ref({
    password: '',
    confirmPassword: ''
  })

  // ФормаПроверкаПравило
  const rules: FormRules = {
    password: [
      { required: true, message: 'Введите пароль' },
      { min: 6, message: 'ПарольДлинане может Меньше6位' }
    ],
    confirmPassword: [
      {
        required: true,
        message: 'Подтвердите пароль',
        trigger: ['input', 'blur']
      },
      {
        validator: (rule, value) => {
          return value === formModel.value.password
        },
        message: '两разВход Пароль不一致',
        trigger: ['input', 'blur']
      }
    ]
  }

  // 检查ДаНет首раз访问
  const checkFirstTime = async () => {
    try {
      const { is_first_time } = await authApi.checkFirstTime()
      isFirstTime.value = is_first_time
    } catch (error) {
      if (error instanceof Error && error.message === 'No password set') {
        isFirstTime.value = true
      }
    }
  }

  // ОбработкаВойти/Задать пароль
  const handleSubmit = async () => {
    if (isFirstTime.value && formModel.value.password !== formModel.value.confirmPassword) {
      return
    }

    loading.value = true
    try {
      const { access_token } = await authApi.login(formModel.value.password)
      localStorage.setItem('token', access_token)
      router.push('/')
    } finally {
      loading.value = false
    }
  }

  return {
    isFirstTime,
    loading,
    formModel,
    rules,
    handleSubmit,
    checkFirstTime
  }
}
