<script setup lang="ts">
import { ref, computed } from 'vue'
import {
  NCard,
  NInput,
  NIcon,
  NCollapse,
  NCollapseItem,
  NEmpty,
  NScrollbar,
  NTag,
  NTooltip,
  NText,
  NDivider
} from 'naive-ui'
import { SearchOutline, AppsOutline, FilterOutline } from '@vicons/ionicons5'
import { useVueFlow } from '@vue-flow/core'
import type { BlockType } from '@/api/block'
import { getTypeColor } from '@/utils/node-colors'

const props = defineProps<{
  blockTypes: BlockType[]
}>()

const { addNodes, getNodes, project } = useVueFlow()

// Поиск功能
const searchQuery = ref('')
const isSearching = computed(() => searchQuery.value.trim().length > 0)

// 按类别Группа 区块Тип
const groupedBlockTypes = computed(() => {
  const groups: Record<string, BlockType[]> = {}

  // 过滤Поиск结果
  const filteredTypes = props.blockTypes.filter((blockType) => {
    if (!isSearching.value) return true

    const query = searchQuery.value.toLowerCase()
    return (
      blockType.type_name.toLowerCase().includes(query) ||
      blockType.label.toLowerCase().includes(query) ||
      blockType.description?.toLowerCase().includes(query)
    )
  })

  // 按 groupId Группа
  filteredTypes.forEach((blockType) => {
    // из  type_name ...Извлечение groupId (通常Да第一Часть)
    const groupId = blockType.type_name.split(':')[0] || '其他'
    if (!groups[groupId]) {
      groups[groupId] = []
    }
    groups[groupId].push(blockType)
  })

  return groups
})

// ЗагрузкаГруппа Сортировка
const sortedGroupKeys = computed(() => {
  const keys = Object.keys(groupedBlockTypes.value)

  // 自定义Сортировка逻辑
  const groupOrder = ['internal', 'system', 'mcp', 'game']

  return keys.sort((a, b) => {
    const indexA = groupOrder.indexOf(a)
    const indexB = groupOrder.indexOf(b)

    if (indexA !== -1 && indexB !== -1) return indexA - indexB
    if (indexA !== -1) return -1
    if (indexB !== -1) return 1
    return a.localeCompare(b)
  })
})

// ЗагрузкаГруппа ПоказатьНазвание
const getGroupDisplayName = (groupId: string) => {
  const groupNameMap: Record<string, string> = {
    internal: 'ВнутреннийКомпонент',
    system: 'СистемаКомпонент',
    mcp: 'MCPКомпонент',
    game: '娱乐Компонент'
  }

  return groupNameMap[groupId] || groupId
}

// 拖拽НачалоОбработка
const onDragStart = (event: DragEvent, blockType: BlockType) => {
  if (event.dataTransfer) {
    event.dataTransfer.setData('application/vueflow', JSON.stringify(blockType))
    event.dataTransfer.effectAllowed = 'move'
  }
}

// Обработка拖放到画布上
const onDrop = (event: DragEvent) => {
  if (!event.dataTransfer) return

  const data = event.dataTransfer.getData('application/vueflow')
  if (!data) return

  try {
    const blockType = JSON.parse(data) as BlockType

    // Загрузка позиции на холсте 位置
    const { x, y } = project({ x: event.clientX, y: event.clientY })

    // Генерация уникального ID
    const existingNodes = getNodes.value
    const baseName = blockType.type_name.split(':').pop() || 'node'
    let newId = baseName
    let counter = 1

    while (existingNodes.some((node) => node.id === newId)) {
      newId = `${baseName}_${counter}`
      counter++
    }

    // Создание нового узла
    const newNode = {
      id: newId,
      type: 'custom',
      position: { x, y },
      data: {
        label: blockType.label,
        blockType: blockType,
        config: {},
        inputs: blockType.inputs,
        outputs: blockType.outputs
      }
    }

    addNodes([newNode])
  } catch (error) {
    console.error('ДобавитьУзелОшибка:', error)
  }
}

// 根据ТипЗагрузкаЦвет样式
const getBlockTypeColor = (blockType: BlockType) => {
  // если 有Выход，Использование第один Выход ТипЦвет
  if (blockType.outputs && blockType.outputs.length > 0) {
    return getTypeColor(blockType.outputs[0].type).color_on
  }
  // если 有Вход，Использование第один Вход ТипЦвет
  if (blockType.inputs && blockType.inputs.length > 0) {
    return getTypeColor(blockType.inputs[0].type).color_on
  }
  // По умолчаниюЦвет
  return '#909399'
}

// ЗагрузкаУзел短ID
const getShortId = (typeName: string) => {
  const parts = typeName.split(':')
  return parts[parts.length - 1] || typeName
}
</script>

<template>
  <div class="node-list-panel">
    <div class="panel-header">
      <NIcon size="18" class="header-icon">
        <AppsOutline />
      </NIcon>
      <span class="header-title">УзелСписок</span>
    </div>

    <div class="search-container">
      <NInput v-model:value="searchQuery" placeholder="ПоискУзел..." clearable class="search-input">
        <template #prefix>
          <NIcon>
            <SearchOutline />
          </NIcon>
        </template>
      </NInput>
    </div>

    <NScrollbar>
      <div v-if="Object.keys(groupedBlockTypes).length === 0" class="empty-state">
        <NEmpty description="Нет 找到Совпадение Узел" />
      </div>

      <NCollapse
        arrow-placement="right"
        :default-expanded-names="sortedGroupKeys"
        class="node-list-collapse"
      >
        <NCollapseItem
          v-for="groupId in sortedGroupKeys"
          :key="groupId"
          :title="getGroupDisplayName(groupId)"
          :name="groupId"
        >
          <div class="node-list">
            <div
              v-for="blockType in groupedBlockTypes[groupId]"
              :key="blockType.type_name"
              class="node-item"
              draggable="true"
              @dragstart="onDragStart($event, blockType)"
            >
              <div
                class="custom-node"
                :style="{ borderLeft: `3px solid ${getBlockTypeColor(blockType)}` }"
              >
                <div class="custom-node-header">
                  <div class="header-content">
                    <span class="node-label">{{ blockType.label }}</span>
                    <span class="node-id" :title="blockType.type_name"
                      >#{{ getShortId(blockType.type_name) }}</span
                    >
                  </div>
                </div>

                <div class="custom-node-body">
                  <div v-if="blockType.description" class="node-description">
                    {{ blockType.description }}
                  </div>

                  <div class="node-meta"></div>
                </div>
              </div>
            </div>
          </div>
        </NCollapseItem>
      </NCollapse>
    </NScrollbar>

    <div class="drag-hint">
      <NIcon size="16" class="hint-icon">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M14 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0z"></path>
          <path d="M18 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0z"></path>
          <path d="M8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0z"></path>
          <path d="M10 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0z"></path>
          <path d="M18 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0z"></path>
          <path d="M8 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0z"></path>
        </svg>
      </NIcon>
      <span>拖拽Узел到画布...</span>
    </div>
  </div>
</template>

<style scoped>
.node-list-panel {
  width: 340px;
  background-color: rgba(255, 255, 255, 0.8);
  backdrop-filter: blur(10px);
  border-radius: 0;
  transition: all 0.3s ease;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 20px 14px;
}

.header-icon {
  color: #1890ff;
}

.header-title {
  font-weight: 600;
  font-size: 16px;
  color: #1f2937;
}

.search-container {
  margin: 12px;
}

.search-input {
  border-radius: 8px;
}

.node-list-collapse {
  margin: 0 auto;
  width: 300px;
}

.empty-state {
  padding: 20px 0;
  display: flex;
  justify-content: center;
}

.node-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.node-item {
  cursor: grab;
  transition: all 0.2s ease;
  user-select: none;
}

.node-item:active {
  cursor: grabbing;
}

/* 自定义Узел样式 - 参考 CustomNode.vue */
.custom-node {
  background: linear-gradient(to bottom, #f8f9fa, #ffffff);
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  border: 1px solid rgba(0, 0, 0, 0.06);
  transition: all 0.2s ease;
}

.node-item:hover .custom-node {
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.15);
  transform: translateY(-2px);
}

.custom-node-header {
  padding: 10px 14px;
  font-weight: 500;
  color: #333;
  border-bottom: 1px solid rgba(0, 0, 0, 0.04);
  font-size: 14px;
}

.header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.node-label {
  flex-grow: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.node-id {
  font-size: 11px;
  color: rgba(0, 0, 0, 0.45);
  background-color: rgba(0, 0, 0, 0.04);
  padding: 2px 5px;
  border-radius: 4px;
  margin-left: 6px;
  font-family: monospace;
  cursor: default;
  flex-shrink: 0;
}

.custom-node-body {
  display: flex;
  flex-direction: column;
}

.node-description {
  padding: 10px;
  font-size: 12px;
  color: #6b7280;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
}

.node-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.drag-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px;
  background-color: #f9fafb;
  border-radius: 6px;
  margin-top: 12px;
  font-size: 12px;
  color: #6b7280;
}

.hint-icon {
  color: #9ca3af;
}
</style>
