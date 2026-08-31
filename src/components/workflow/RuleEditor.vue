<script setup lang="ts">
import { ref, onMounted } from 'vue'
import {
  NCard,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NInputNumber,
  NSwitch,
  useMessage,
  NButton
} from 'naive-ui'
import type { FormInst, FormRules } from 'naive-ui'

const props = defineProps<{
  groupId: string
  workflowId: string
}>()

const message = useMessage()
const formRef = ref<FormInst | null>(null)

const ruleTypes = [
  { label: '前缀Совпадение', value: 'prefix' },
  { label: 'Ключевое словоСовпадение', value: 'keyword' },
  { label: '正则Совпадение', value: 'regex' }
]

const formValue = ref({
  rule_id: '',
  name: '',
  description: '',
  type: 'prefix',
  pattern: '',
  keywords: '',
  priority: 5,
  enabled: true
})

const rules: FormRules = {
  rule_id: {
    required: true,
    message: 'Введите ПравилоID',
    trigger: 'blur'
  },
  name: {
    required: true,
    message: 'Введите ПравилоНазвание',
    trigger: 'blur'
  },
  type: {
    required: true,
    message: 'Выберите Тип правила',
    trigger: 'change'
  },
  pattern: {
    required: true,
    message: 'Введите СовпадениеРежим',
    trigger: 'blur'
  }
}

const handleSubmit = (e: MouseEvent) => {
  e.preventDefault()
  formRef.value?.validate(async (errors) => {
    if (!errors) {
      try {
        // TODO: СохранитьПравило
        message.success('Сохранено')
      } catch (error) {
        message.error('Не удалось сохранить')
      }
    }
  })
}
</script>

<template>
  <NCard title="Правила вызова" class="h-full">
    <NForm
      ref="formRef"
      :model="formValue"
      :rules="rules"
      label-placement="left"
      label-width="80"
      require-mark-placement="right-hanging"
    >
      <NFormItem label="ПравилоID" path="rule_id">
        <NInput v-model:value="formValue.rule_id" placeholder="Введите ПравилоID" />
      </NFormItem>

      <NFormItem label="ПравилоНазвание" path="name">
        <NInput v-model:value="formValue.name" placeholder="Введите ПравилоНазвание" />
      </NFormItem>

      <NFormItem label="ПравилоОписание" path="description">
        <NInput
          v-model:value="formValue.description"
          type="textarea"
          placeholder="Введите ПравилоОписание"
        />
      </NFormItem>

      <NFormItem label="Тип правила" path="type">
        <NSelect v-model:value="formValue.type" :options="ruleTypes" placeholder="Выберите Тип правила" />
      </NFormItem>

      <NFormItem
        v-if="formValue.type === 'prefix' || formValue.type === 'regex'"
        label="СовпадениеРежим"
        path="pattern"
      >
        <NInput
          v-model:value="formValue.pattern"
          :placeholder="formValue.type === 'prefix' ? 'Введите префикс' : 'Введите регулярное выражение'"
        />
      </NFormItem>

      <NFormItem v-if="formValue.type === 'keyword'" label="Ключевое слово" path="keywords">
        <NInput
          v-model:value="formValue.keywords"
          type="textarea"
          placeholder="Ключевые слова через запятую"
        />
      </NFormItem>

      <NFormItem label="Приоритет" path="priority">
        <NInputNumber
          v-model:value="formValue.priority"
          :min="0"
          :max="100"
          placeholder="Введите Приоритет"
        />
      </NFormItem>

      <NFormItem label="Включено" path="enabled">
        <NSwitch v-model:value="formValue.enabled" />
      </NFormItem>

      <div class="flex justify-end mt-4">
        <NButton type="primary" @click="handleSubmit">СохранитьПравило</NButton>
      </div>
    </NForm>
  </NCard>
</template>
