<template>
  <NForm
    ref="formRef"
    :model="form"
    :rules="rules"
    label-placement="left"
    label-width="80"
    require-mark-placement="right-hanging"
  >
    <NFormItem label="ID воркфлоу" path="workflowId">
      <NInput v-model:value="form.workflowId" placeholder="Введите ID воркфлоу, формат group:workflow" />
    </NFormItem>
    <NFormItem label="Название" path="name">
      <NInput v-model:value="form.name" placeholder="Введите ВоркфлоуНазвание" />
    </NFormItem>
    <NFormItem label="Описание" path="description">
      <NInput v-model:value="form.description" type="textarea" placeholder="Введите ВоркфлоуОписание" />
    </NFormItem>
  </NForm>
</template>

<script setup lang="ts">
import { ref, defineProps, defineExpose } from 'vue'
import { NForm, NFormItem, NInput } from 'naive-ui'
import type { FormInst } from 'naive-ui'
import type {
  FormValidate,
  FormValidateCallback,
  ShouldRuleBeApplied
} from 'naive-ui/es/form/src/interface'

interface WorkflowFormData {
  workflowId: string
  name: string
  description: string
}

const props = defineProps<{
  initialData?: Partial<WorkflowFormData>
}>()

const formRef = ref<FormInst | null>(null)
const form = ref<WorkflowFormData>({
  workflowId: props.initialData?.workflowId || '',
  name: props.initialData?.name || '',
  description: props.initialData?.description || ''
})

const rules = {
  workflowId: {
    required: true,
    message: 'Введите ID воркфлоу',
    trigger: 'blur',
    validator: (rule: any, value: string) => {
      if (!value) return false
      const parts = value.split(':')
      if (parts.length !== 2) {
        throw new Error('ID воркфлоуформатобязательно 为 group:workflow')
      }
      if (!parts[0] || !parts[1]) {
        throw new Error('group и workflow 都не может быть пустым')
      }
      return true
    }
  },
  name: {
    required: true,
    message: 'Введите ВоркфлоуНазвание',
    trigger: 'blur'
  }
}

const validate: FormValidate = async (
  callback?: FormValidateCallback,
  shouldRuleBeApplied?: ShouldRuleBeApplied
) => {
  return (await formRef.value?.validate(callback, shouldRuleBeApplied)) ?? { warnings: [] }
}

const getFormData = () => {
  return form.value
}

defineExpose({
  validate,
  getFormData
})
</script>
