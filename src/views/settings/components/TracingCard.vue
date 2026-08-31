<script setup lang="ts">
import { onMounted } from 'vue'
import { NCard, NSpace, NButton, NForm, NFormItem, NSwitch, NSpin, NText } from 'naive-ui'
import { useTracingViewModel } from '../viewmodels/tracing.vm'

const { loading, formData, fetchConfig, handleSubmit } = useTracingViewModel()

onMounted(() => {
  fetchConfig()
})
</script>

<template>
  <n-card title="Журнал" class="settings-card">
    <div style="margin-bottom: 16px">
      <n-text> Настройте журналирование для отладки и анализа. </n-text>
    </div>
    <n-spin :show="loading">
      <n-form
        :model="formData"
        label-placement="left"
        label-width="160"
        require-mark-placement="right-hanging"
      >
        <n-form-item label="Записывать полное содержимое LLM-запросов" path="llm_tracing_content">
          <n-switch v-model:value="formData.llm_tracing_content" />
          <template #feedback>
            <n-text depth="3"> При включении записывается всё содержимое LLM-запросов и ответов. Может содержать чувствительные данные.ция </n-text>
          </template>
        </n-form-item>
      </n-form>
      <div style="margin-top: 24px">
        <n-space justify="end">
          <n-button type="primary" :loading="loading" @click="handleSubmit"> СохранитьНастроить </n-button>
        </n-space>
      </div>
    </n-spin>
  </n-card>
</template>

<style scoped>
.settings-card {
  max-width: 800px;
  margin: 0 auto;
}
</style>
