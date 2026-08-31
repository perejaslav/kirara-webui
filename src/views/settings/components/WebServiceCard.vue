<script setup lang="ts">
import { onMounted } from 'vue'
import {
  NCard,
  NSpace,
  NButton,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSpin,
  NText
} from 'naive-ui'
import { useWebViewModel } from '../viewmodels/web.vm'

const { loading, formData, rules, fetchConfig, handleSubmit } = useWebViewModel()

onMounted(() => {
  fetchConfig()
})
</script>

<template>
  <n-card title="Веб-сервисНастроить" class="settings-card">
    <div style="margin-bottom: 16px">
      <n-text>
        Веб-сервис и HTTP-сервис привязаны к одному адресу и порту —
        здесь можно изменить адрес прослушивания для внешнего доступа.
      </n-text>
    </div>
    <n-spin :show="loading">
      <n-form
        :model="formData"
        :rules="rules"
        label-placement="left"
        label-width="120"
        require-mark-placement="right-hanging"
      >
        <n-form-item label="Адрес сервиса" path="host">
          <n-input v-model:value="formData.host" placeholder="Введите IP-адрес веб-сервиса" />
          <template #feedback>
            <n-text depth="3"
              >Адрес прослушивания. 0.0.0.0 — доступ извне, 127.0.0.1 — только локальный доступ.</n-text
            >
          </template>
        </n-form-item>
        <n-form-item label="СервисПорт" path="port">
          <n-input-number v-model:value="formData.port" placeholder="Введите Веб-сервисПорт" />
          <template #feedback>
            <n-text depth="3"
              >Веб-сервисСлушать  Порт，请确保该ПортНе 被其他程序占用，Нет则会导致Сервис无法Запустить。</n-text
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
