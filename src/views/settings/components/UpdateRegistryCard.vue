<script setup lang="ts">
import { onMounted } from 'vue'
import { NCard, NSpace, NButton, NForm, NFormItem, NSelect, NSpin, NText } from 'naive-ui'
import { useUpdateViewModel } from '../viewmodels/update.vm'

const {
  loading,
  formData,
  rules,
  pypiRegistryOptions,
  npmRegistryOptions,
  renderLabel,
  fetchConfig,
  handleSubmit
} = useUpdateViewModel()

onMounted(() => {
  fetchConfig()
})
</script>

<template>
  <n-card title="ОбновитьИсточникНастроить" class="settings-card">
    <div style="margin-bottom: 16px">
      <n-text>
        Настроенные источники влияют на установку плагинов и проверку обновлений.
        Выберите подходящий источник в зависимости от сети для более быстрой загрузки.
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
        <n-form-item label="Источник PyPI" path="pypi_registry">
          <n-select
            v-model:value="formData.pypi_registry"
            :options="pypiRegistryOptions"
            :render-label="renderLabel"
            filterable
            tag
            placeholder="Выберите или введите адрес PyPI"
          />
          <template #feedback>
            <n-text depth="3"
              >Источник для скачивания Python-пакетов. Выберите ближайший для скорости.</n-text
            >
          </template>
        </n-form-item>
        <n-form-item label="NPM镜像Источник" path="npm_registry">
          <n-select
            v-model:value="formData.npm_registry"
            :options="npmRegistryOptions"
            :render-label="renderLabel"
            filterable
            tag
            placeholder="Выберите илиВходNPM镜像ИсточникАдрес"
          />
          <template #feedback>
            <n-text depth="3"
              >用于Скачать前端依赖 镜像Источник，国内Пользователь可以Выбрать淘宝镜像以提高Скачать速度</n-text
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
