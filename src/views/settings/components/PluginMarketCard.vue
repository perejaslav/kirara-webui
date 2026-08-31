<script setup lang="ts">
import { onMounted } from 'vue'
import { NCard, NSpace, NButton, NForm, NFormItem, NInput, NSpin, NText } from 'naive-ui'
import { usePluginViewModel } from '../viewmodels/plugin.vm'

const { loading, formData, rules, fetchConfig, handleSubmit } = usePluginViewModel()

onMounted(() => {
  fetchConfig()
})
</script>

<template>
  <n-card title="Маркет плагинов" class="settings-card">
    <n-spin :show="loading">
      <n-form
        :model="formData"
        :rules="rules"
        label-placement="left"
        label-width="120"
        require-mark-placement="right-hanging"
      >
        <n-form-item label="Адрес маркета" path="market_base_url">
          <n-input v-model:value="formData.market_base_url" placeholder="Введите базовый URL маркета" />
          <template #feedback>
            <n-text depth="3"
              >Адрес API маркета плагинов. Изменение может повлиять на установку плагиновьиОбновить</n-text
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
