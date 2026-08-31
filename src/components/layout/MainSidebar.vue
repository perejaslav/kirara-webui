<script setup lang="ts">
import { computed, h } from 'vue'
import { NMenu } from 'naive-ui'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import type { MenuOption } from 'naive-ui'
import {
  ChatboxOutline,
  ServerOutline,
  ExtensionPuzzleOutline,
  GitNetworkOutline,
  BookOutline,
  HomeOutline,
  SettingsOutline,
  TerminalOutline,
  ImageOutline,
  AnalyticsOutline
} from '@vicons/ionicons5'
import IconMCP from '@/components/icons/IconMCP.vue'
import { NIcon } from 'naive-ui'
import { useAppStore } from '@/stores/app'
import { t } from '@/locales'

const route = useRoute()
const appStore = useAppStore()
const router = useRouter()

function renderIcon(icon: unknown) {
  return () => h(NIcon, null, { default: () => h(icon as never) })
}

const menuOptions: MenuOption[] = [
  {
    label: () => t('nav.guide'),
    key: 'guide',
    icon: renderIcon(HomeOutline)
  },
  {
    label: () => t('nav.console'),
    key: 'console',
    icon: renderIcon(TerminalOutline)
  },
  {
    label: () => t('nav.tracing'),
    key: 'tracing',
    icon: renderIcon(AnalyticsOutline)
  },
  {
    label: () => t('nav.im'),
    key: 'im',
    icon: renderIcon(ChatboxOutline)
  },
  {
    label: () => t('nav.llm'),
    key: 'llm',
    icon: renderIcon(ServerOutline)
  },
  {
    label: () => t('nav.workflow'),
    key: 'workflow',
    icon: renderIcon(GitNetworkOutline)
  },
  {
    label: () => t('nav.mcp'),
    key: 'mcp',
    icon: renderIcon(IconMCP)
  },
  {
    label: () => t('nav.media'),
    key: 'media',
    icon: renderIcon(ImageOutline)
  },
  {
    label: () => t('nav.plugins'),
    key: 'plugins',
    icon: renderIcon(ExtensionPuzzleOutline)
  },
  {
    label: () => t('nav.settings'),
    key: 'settings',
    icon: renderIcon(SettingsOutline)
  }
]

const activeKey = computed(() => route.path.split('/')[1])
const handleUpdateValue = (key: string) => {
  router.push(`/${key}`)
  appStore.setCurrentModule(key)
}
</script>

<template>
  <n-menu
    :value="activeKey"
    :options="menuOptions"
    :collapsed="appStore.showDrawer ? false : appStore.siderCollapsed"
    :collapsed-width="64"
    :collapsed-icon-size="22"
    @update:value="handleUpdateValue"
  />
</template>

<style scoped>
:deep(.n-menu-item) {
  height: 48px;
}
:deep(.n-menu-item-content__icon) {
  font-size: 20px;
}

:deep(.n-menu-item-content-header) {
  font-size: 14px;
}
</style>
