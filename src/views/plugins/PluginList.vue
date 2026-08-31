<script setup lang="ts">
import { h, onMounted } from 'vue'
import {
  NCard,
  NSpace,
  NButton,
  NDataTable,
  NTag,
  NSwitch,
  NModal,
  NForm,
  NFormItem,
  NInput,
  NSpin,
  NIcon
} from 'naive-ui'
import type { DataTableColumns } from 'naive-ui'
import { useRouter } from 'vue-router'
import { usePluginViewModel } from './plugin.vm'
import type { PluginInfo } from './plugin.vm'
import { AddOutline } from '@vicons/ionicons5'

const router = useRouter()
const {
  plugins,
  loading,
  showInstallModal,
  installForm,
  fetchPlugins,
  installPlugin,
  uninstallPlugin,
  togglePluginStatus,
  updatePlugin
} = usePluginViewModel()

const createColumns = (): DataTableColumns<PluginInfo> => {
  return [
    {
      title: 'Название',
      key: 'name',
      render(row) {
        return h('div', {}, [
          h('div', {}, row.name),
          h('div', { style: 'font-size: 12px; color: var(--n-text-color-3);' }, row.package_name)
        ])
      }
    },
    {
      title: 'Описание',
      key: 'description'
    },
    {
      title: 'Версия',
      key: 'version'
    },
    {
      title: '作者',
      key: 'author'
    },
    {
      title: 'Тип',
      key: 'is_internal',
      render(row) {
        return h(
          NTag,
          {
            type: row.is_internal ? 'info' : 'success'
          },
          { default: () => (row.is_internal ? 'ВнутреннийПлагины' : '第三方Плагины') }
        )
      }
    },
    {
      title: 'Статус',
      key: 'is_enabled',
      render(row) {
        return h(NSwitch, {
          value: row.is_enabled,
          disabled: row.is_internal,
          onUpdateValue: () => togglePluginStatus(row)
        })
      }
    },
    {
      title: 'Действие',
      key: 'actions',
      render(row) {
        return h(
          NSpace,
          {},
          {
            default: () => [
              h(
                NButton,
                {
                  size: 'small',
                  disabled: row.is_internal,
                  onClick: () => updatePlugin(row)
                },
                { default: () => 'Обновить' }
              ),
              h(
                NButton,
                {
                  size: 'small',
                  type: 'error',
                  disabled: row.is_internal,
                  onClick: () => uninstallPlugin(row)
                },
                { default: () => 'Удалить' }
              )
            ]
          }
        )
      }
    }
  ]
}

onMounted(() => {
  fetchPlugins()
})
</script>

<template>
  <div class="plugin-list">
    <n-space vertical :size="16">
      <n-card title="УстановленныеПлагины">
        <template #header-extra>
          <NButton type="primary" @click="showInstallModal = true" class="create-button">
            <template #icon>
              <NIcon>
                <AddOutline />
              </NIcon>
            </template>
            УстановитьПлагины
          </NButton>
        </template>
        <n-spin :show="loading">
          <n-data-table :columns="createColumns()" :data="plugins" />
        </n-spin>
      </n-card>
    </n-space>

    <!-- УстановитьПлагиныФорма -->
    <n-modal v-model:show="showInstallModal">
      <n-card style="width: 400px" title="УстановитьПлагины">
        <n-form :model="installForm" label-placement="left" label-width="100">
          <n-form-item label="Pypi 包名" path="package_name">
            <n-input
              v-model:value="installForm.package_name"
              placeholder="Введите Плагины  Pypi 包名"
            />
          </n-form-item>
          <n-form-item label="Версия" path="version">
            <n-input v-model:value="installForm.version" placeholder="Введите Версия号（необязательно）" />
          </n-form-item>
        </n-form>
        <template #footer>
          <n-space justify="end">
            <n-button @click="showInstallModal = false">Отмена</n-button>
            <n-button type="primary" :loading="loading" @click="installPlugin">Подтвердить</n-button>
          </n-space>
        </template>
      </n-card>
    </n-modal>
  </div>
</template>

<style scoped>
.plugin-list {
  height: 100%;
}
</style>
