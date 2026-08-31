<script setup lang="ts">
import { onMounted } from 'vue'
import { NCard, NSpace, NButton, NForm, NFormItem, NSelect, NSpin, NText } from 'naive-ui'
import { useTimezoneViewModel } from '../viewmodels/timezone.vm'

const { loading, formData, rules, timezoneOptions, fetchConfig, handleSubmit } =
  useTimezoneViewModel()

onMounted(() => {
  fetchConfig()
})
</script>

<template>
  <n-card title="Часовой пояс" class="settings-card">
    <div style="margin-bottom: 16px">
      <n-text> Часовой пояс влияет на отображение времени. В Windows изменение не применяется. </n-text>
    </div>
    <n-spin :show="loading">
      <n-form
        :model="formData"
        :rules="rules"
        label-placement="left"
        label-width="120"
        require-mark-placement="right-hanging"
      >
        <n-form-item label="Часовой пояс" path="timezone">
          <n-select
            v-model:value="formData.timezone"
            :options="timezoneOptions"
            placeholder="Выберите Часовой пояс"
            filterable
          />
          <template #feedback>
            <n-text depth="3"
              >Часовой пояс влияет на отображение времени. Выберите свой регион.</n-text
            >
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
