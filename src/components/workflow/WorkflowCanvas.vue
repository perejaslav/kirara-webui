<script setup lang="ts">
import { ref, onMounted, watch, computed, onBeforeUnmount, nextTick } from 'vue'
import {
  NScrollbar,
  NButton,
  NModal,
  NForm,
  NFormItem,
  NInput,
  useMessage,
  NSpin,
  NSpace,
  NIcon,
  useLoadingBar,
  NTooltip,
  NInputNumber
} from 'naive-ui'
import {
  SaveOutline,
  RefreshOutline,
  DownloadOutline,
  SettingsOutline,
  CloseOutline
} from '@vicons/ionicons5'
import { getTypeCompatibility, type BlockOutput, type BlockType } from '@/api/block'
import type { BlockInstance, Wire, WorkflowConfig } from '@/api/workflow'
import { workflowEditorModel } from '@/store/workflow-editor'
import { getTypeColor } from '@/utils/node-colors'
// Импорт vue-flow связанный с Компонент
import { VueFlow, useVueFlow, Panel, connectionExists } from '@vue-flow/core'
import { Background } from '@vue-flow/background'
import { Controls } from '@vue-flow/controls'
import CustomNode from './nodes/CustomNode.vue'
import CodeNode from './nodes/CodeNode.vue'
import NodeConfigPanel from './NodeConfigPanel.vue'
import NodeListPanel from './NodeListPanel.vue'
import '@vue-flow/core/dist/style.css'
import '@vue-flow/core/dist/theme-default.css'
import '@vue-flow/controls/dist/style.css'
import '@vue-flow/minimap/dist/style.css'
import type { Connection, Edge, EdgeUpdateEvent, Node } from '@vue-flow/core'
import { MarkerType } from '@vue-flow/core'
import { useLayout } from './useLayout'
// ==================== определение свойств и событий ====================
const props = defineProps<{
  blocks: BlockInstance[]
  wires: Wire[]
  blockTypes: BlockType[]
  initialName?: string
  initialDescription?: string
  initialWorkflowId?: string
  initialConfig?: WorkflowConfig
  loading?: boolean
}>()

const emit = defineEmits<{
  'update:blocks': [blocks: BlockInstance[]]
  'update:wires': [wires: Wire[]]
  save: [name: string, description: string, workflowId: string]
}>()

// ==================== СтатусУправление ====================
const typeCompatibility = ref<Record<string, Record<string, boolean>>>({})
const intent = workflowEditorModel.getIntent()
const viewState = workflowEditorModel.getViewState()

// Состояние кнопок панели инструментов
const saving = ref(false)
const importing = ref(false)
const resetting = ref(false)

// Состояние диалога настроек
const showSettingsModal = ref(false)
const message = useMessage()
const loadingBar = useLoadingBar()

const formRef = ref()
const formValue = ref({
  workflowId: '',
  name: '',
  description: '',
  config: {
    max_execution_time: 0
  }
})

// ИнициализацияID воркфлоу
viewState.value.workflowId =
  'user:' + Array.from({ length: 5 }, () => Math.floor(Math.random() * 36).toString(36)).join('')
viewState.value.name = formValue.value.name
viewState.value.description = formValue.value.description

// ФормаПроверкаПравило
const formRules = {
  workflowId: {
    required: true,
    trigger: ['blur', 'input'],
    validator: (rule: any, value: string) => {
      if (!value) {
        return new Error('ID воркфлоуне может быть пустым')
      }
      if (!/^[^:]+:[^:]+$/.test(value)) {
        return new Error('ID воркфлоудолжен быть  group_id:workflow_id  формат')
      }
      return true
    }
  },
  name: {
    required: true,
    trigger: ['blur', 'input'],
    message: 'ВоркфлоуНазваниене может быть пустым'
  }
}

// ==================== Настройки Vue Flow ====================
const {
  nodes,
  edges,
  removeEdges,
  addEdges,
  setNodes,
  setEdges,
  fitView,
  addNodes,
  project,
  getSelectedNodes,
  removeSelectedNodes
} = useVueFlow()

const { layout } = useLayout()
const selectedNode = computed(() =>
  getSelectedNodes.value.length > 0 ? getSelectedNodes.value[0] : null
)

// Проверка подключения
const isValidConnection = (connection: Connection) => {
  // Загрузка исходного и целевого узлов
  const sourceNode = nodes.value.find((node) => node.id === connection.source)
  const targetNode = nodes.value.find((node) => node.id === connection.target)
  if (!sourceNode || !targetNode) return false

  // Загрузка выхода источника и входа цели Тип
  const sourceOutput = sourceNode.data.outputs.find(
    (output) => output.name === connection.sourceHandle
  )
  const sourceBlockType = props.blockTypes.find(
    (type) => type.type_name === sourceNode.data.blockType.type_name
  )
  const targetInput = targetNode.data.inputs.find((input) => input.name === connection.targetHandle)
  const targetBlockType = props.blockTypes.find(
    (type) => type.type_name === targetNode.data.blockType.type_name
  )
  if (!sourceOutput || !targetInput || !sourceBlockType || !targetBlockType) return false

  // Проверка совместимости типов
  let sourceType = null
  let targetType = null
  // если это кодовый узел，则Использовать настроенный... Тип
  if (sourceNode.data.blockType.type_name == 'internal:code') {
    sourceType = sourceNode.data.config.outputs.find(
      (output: any) => output.name === connection.sourceHandle
    )?.type
  } else {
    sourceType = sourceBlockType.outputs.find(
      (output: any) => output.name === connection.sourceHandle
    )?.type
  }

  if (targetNode.data.blockType.type_name == 'internal:code') {
    targetType = targetNode.data.config.inputs.find(
      (input: any) => input.name === connection.targetHandle
    )?.type
  } else {
    targetType = targetBlockType.inputs.find(
      (input: any) => input.name === connection.targetHandle
    )?.type
  }
  if (!sourceType || !targetType) return false
  // Проверка по таблице совместимости типов
  return typeCompatibility.value[sourceType]?.[targetType] === true
}

// Изменённый onConnect функция
const handleConnect = (params: Connection) => {
  // make sure the connection is not already exists
  if (connectionExists(params, edges.value)) {
    return
  }
  if (isValidConnection(params)) {
    const edge = buildEdge(params)
    if (edge) {
      addEdges([edge])
      updateWires()
      updateBlocks()
    }
  } else {
    message.error('Типы несовместимы — подключение невозможно')
  }
}

const handleEdgeUpdate = ({ edge, connection }: EdgeUpdateEvent) => {
  if (connectionExists(connection, edges.value)) {
    return
  }
  if (isValidConnection(connection)) {
    // Удалить старый 线，создать новый 线
    const newEdge = buildEdge(connection)
    if (newEdge) {
      removeEdges([edge])
      if (edges.value.find((e) => e.id === newEdge.id) === undefined) {
        addEdges([newEdge])
      }
      updateWires()
    }
  } else {
    message.error('Типы несовместимы — подключение невозможно')
  }
}

const buildEdge = (params: Connection): Edge | null => {
  // ЗагрузкаИсточникУзелТипиВыходТип
  const sourceBlock = viewState.value.blocks.find((block) => block.name === params.source)
  if (!sourceBlock) return null

  const blockType = props.blockTypes.find((type) => type.type_name === sourceBlock.type_name)
  if (!blockType) return null

  let type = null
  if (blockType.type_name == 'internal:code') {
    type = sourceBlock.config.outputs.find(
      (output: any) => output.name === params.sourceHandle
    )?.type
  } else {
    type = blockType.outputs.find(
      (output: BlockOutput) => output.name === params.sourceHandle
    )?.type
  }
  if (!type) return null

  return {
    ...params,
    id: `${params.source}-${params.sourceHandle}-${params.target}-${params.targetHandle}`,
    markerEnd: MarkerType.ArrowClosed,
    style: { stroke: getTypeColor(type).color_on, strokeWidth: 2 },
    class: 'workflow-edge',
    updatable: true
  }
}

// ==================== Функции преобразования данных ====================
//  BlockInstance → узел vue-flow
const convertCustomNodeToVueFlowNode = (block: BlockInstance, blockType: BlockType): Node => {
  return {
    id: block.name,
    type: 'custom', // пользовательский тип узла
    position: { x: block.position.x, y: block.position.y },
    data: {
      label: blockType.label,
      blockType: blockType,
      config: block.config || {},
      inputs: blockType.inputs,
      outputs: blockType.outputs
    }
  }
}

const convertCodeNodeToVueFlowNode = (block: BlockInstance, blockType: BlockType): Node => {
  return {
    id: block.name,
    type: 'code', // пользовательский тип узла
    position: { x: block.position.x, y: block.position.y },
    data: {
      label: blockType.label,
      blockType: blockType,
      config: block.config || {},
      inputs: block.config?.inputs || [],
      outputs: block.config?.outputs || []
    }
  }
}

const convertBlocksToNodes = (blocks: BlockInstance[]): Node[] => {
  return blocks
    .map((block) => {
      const blockType = props.blockTypes.find((type) => type.type_name === block.type_name)
      if (!blockType) return null
      if (blockType.type_name == 'internal:code') {
        return convertCodeNodeToVueFlowNode(block, blockType)
      }
      return convertCustomNodeToVueFlowNode(block, blockType)
    })
    .filter((it) => it !== null)
}

//  Wire → ребро vue-flow
const convertWiresToEdges = (wires: Wire[]): Edge[] => {
  return wires
    .map((wire) => {
      const block = viewState.value.blocks.find((block) => block.name === wire.source_block)
      if (!block) return null

      // Создание объекта Connection，然后через функцию buildEdge
      const connection: Connection = {
        source: wire.source_block,
        sourceHandle: wire.source_output,
        target: wire.target_block,
        targetHandle: wire.target_input
      }

      return buildEdge(connection) as Edge
    })
    .filter((it) => it !== null)
}

//  Узел vue-flow → BlockInstance
const convertNodesToBlocks = (): BlockInstance[] => {
  return nodes.value.map((node) => {
    return {
      type_name: node.data?.blockType?.type_name,
      name: node.id,
      config: node.data?.config || {},
      position: {
        x: Math.round(node.position.x),
        y: Math.round(node.position.y)
      }
    }
  })
}

//  Ребро vue-flow → Wire
const convertEdgesToWires = (): Wire[] => {
  return edges.value.map((edge) => ({
    source_block: edge.source,
    source_output: edge.sourceHandle || '',
    target_block: edge.target,
    target_input: edge.targetHandle || ''
  }))
}

// ==================== Функции обновления данных ====================

const debounce = (func: () => void, delay: number) => {
  let timer: number | null = null
  return function (this: any, ...args: any[]) {
    return new Promise<void>((resolve) => {
      if (timer === null) {
        timer = window.setTimeout(() => {
          func.apply(this, args)
          timer = null
          resolve()
        }, delay)
      } else {
        resolve()
      }
    })
  }
}
// Обновление данных блока
const updateBlocks = debounce(() => {
  const blocks = convertNodesToBlocks()
  intent.updateBlocks(blocks)
  console.log('updateBlocks', blocks)
  emit('update:blocks', blocks)
}, 500)

// Обновление данных связи
const updateWires = debounce(() => {
  const wires = convertEdgesToWires()
  intent.updateWires(wires)
  console.log('updateWires', wires)
  emit('update:wires', wires)
}, 500)

// Восстановление графа
const restoreGraph = () => {
  const vueFlowNodes = convertBlocksToNodes(viewState.value.blocks)
  const vueFlowEdges = convertWiresToEdges(viewState.value.wires)

  setNodes(vueFlowNodes)
  setEdges(vueFlowEdges)
  // если есть   position не заданы  случай，则использовать автолayout
  if (vueFlowNodes.every((block) => block.position.x == 0 && block.position.y == 0)) {
    console.log('layout', vueFlowNodes.length, vueFlowEdges.length)
    setNodes(layout(vueFlowNodes, vueFlowEdges, 'LR'))
  }
  nextTick(() => {
    fitView()
  })
}

// ==================== Обработчики событий ====================
// Обработчик сохранения
const handleSave = async () => {
  try {
    await updateBlocks()
    const errors = await formRef.value?.validate()
    if (errors?.length > 0 || !formValue.value.name || !formValue.value.workflowId) {
      message.error('Данные воркфлоу требуют изменений')
      showSettingsModal.value = true
      return
    }
    saving.value = true
    loadingBar.start()
    showSettingsModal.value = false
    await updateWires()
    emit('save', formValue.value.name, formValue.value.description, formValue.value.workflowId)
  } catch (error: any) {
    message.error(error?.message || 'Не удалось сохранить')
  } finally {
    saving.value = false
    loadingBar.finish()
  }
}

// Обработчик сброса
const handleReset = () => {
  resetting.value = true
  loadingBar.start()
  // Обновить страницу
  window.location.reload()
}

// Обработчик отмены
const handleUndo = () => {
  if (!viewState.value.canUndo) return
  intent.undo()
  workflowEditorModel.performActionWithoutHistory(() => {
    restoreGraph()
  })
}

// Обработчик повтора
const handleRedo = () => {
  if (!viewState.value.canRedo) return
  intent.redo()
  workflowEditorModel.performActionWithoutHistory(() => {
    restoreGraph()
  })
}

// Обработчик импорта
const handleImport = async () => {
  try {
    importing.value = true
    loadingBar.start()
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'
    input.onchange = async (e: Event) => {
      const file = (e.target as HTMLInputElement).files?.[0]
      if (file) {
        const reader = new FileReader()
        reader.onload = (e) => {
          try {
            const data = JSON.parse(e.target?.result as string)
            if (data.blocks && data.wires) {
              intent.saveToHistory()
              workflowEditorModel.performActionWithoutHistory(() => {
                const vueFlowNodes = convertBlocksToNodes(data.blocks)
                const vueFlowEdges = convertWiresToEdges(data.wires)

                setNodes(vueFlowNodes)
                setEdges(vueFlowEdges)
              })
              updateBlocks()
              updateWires()
              message.success('ИмпортУспешно')
            }
          } catch (error) {
            message.error('Ошибка импорта：неверный формат файла')
          }
        }
        reader.readAsText(file)
      }
    }
    input.click()
  } finally {
    importing.value = false
    loadingBar.finish()
  }
}

// Обработчик возврата
const handleBack = () => {
  if (window.confirm('Покинуть страницу?？Несохранённые  изменения могут быть потеряны！')) {
    window.history.back()
  }
}

// Обработчик редактирования информации
const handleEditInfo = () => {
  formValue.value = {
    workflowId: viewState.value.workflowId || '',
    name: viewState.value.name || '',
    description: viewState.value.description || '',
    config: viewState.value.config || {}
  }
  showSettingsModal.value = true
}

// ==================== Функции инициализации ====================
// Инициализация данных графа
let _graphDataInitialized = false
const initGraphData = async () => {
  // Загрузка типов блоков и таблицы совместимости
  const compatibility = await getTypeCompatibility()
  typeCompatibility.value = compatibility

  // Восстановление данных
  if ((props.blocks.length > 0 || props.wires.length > 0) && props.initialConfig) {
    if (_graphDataInitialized) return
    _graphDataInitialized = true
    // Обновить viewState
    intent.initialize({
      blocks: props.blocks,
      wires: props.wires,
      blockTypes: props.blockTypes,
      name: props.initialName,
      description: props.initialDescription,
      workflowId: props.initialWorkflowId,
      config: props.initialConfig
    })
    workflowEditorModel.performActionWithoutHistory(() => {
      console.log('restoreGraph', props.blocks.length, props.wires.length, props.initialConfig)
      restoreGraph()
    })
  }
}

// Инициализация свойств
const initPropertiesData = () => {
  viewState.value.name = props.initialName || ''
  viewState.value.description = props.initialDescription || ''
  viewState.value.workflowId = props.initialWorkflowId || ''

  formValue.value = {
    workflowId: props.initialWorkflowId || ':',
    name: props.initialName || '',
    description: props.initialDescription || ''
  }
  if (formValue.value.workflowId == ':') {
    formValue.value.workflowId =
      'user:' +
      Array.from({ length: 5 }, () => Math.floor(Math.random() * 36).toString(36)).join('')
  }
}

// ==================== Хуки жизненного цикла и слушатели 器 ====================

// Слушать  props изменение
watch([() => props.blocks, () => props.wires, () => props.blockTypes], initGraphData, {
  deep: true
})
watch(
  [() => props.initialName, () => props.initialDescription, () => props.initialWorkflowId],
  initPropertiesData,
  { deep: true }
)

// Подтверждение ухода со страницы
const beforeunloadHandler = (event: BeforeUnloadEvent) => {
  event.preventDefault()
  event.returnValue = 'Покинуть страницу?？Несохранённые  изменения могут быть потеряны。'
  return event.returnValue
}

// Монтирование компонента
onMounted(() => {
  // Регистрация пользовательских типов узлов
  // const { addNodeTypes } = useVueFlow()
  // addNodeTypes({ custom: CustomNode })

  initGraphData()
  initPropertiesData()

  // Горячие клавиши
  document.addEventListener('keydown', (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      if (e.shiftKey) {
        handleRedo()
      } else {
        handleUndo()
      }
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault()
      handleSave()
    }
  })

  // Подтверждение при уходе со страницы
  window.addEventListener('beforeunload', beforeunloadHandler)
})

// КомпонентУдалить
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', beforeunloadHandler)
})

// Закрытие панели настройки узла
const closeNodeConfig = () => {
  removeSelectedNodes(getSelectedNodes.value)
}

// Обработчик drag & drop
const onDrop = (event: DragEvent) => {
  if (!event.dataTransfer) return

  const data = event.dataTransfer.getData('application/vueflow')
  if (!data) return

  try {
    const blockType = JSON.parse(data) as BlockType

    // Загрузка позиции на холсте 位置
    const { x, y } = project({ x: event.clientX, y: event.clientY })

    // Генерация уникального ID
    const baseName = blockType.type_name.split('.').pop() || 'node'
    let newId = baseName
    let counter = 1

    while (nodes.value.some((node) => node.id === newId)) {
      newId = `${baseName}_${counter}`
      counter++
    }
    var type = 'custom'
    if (blockType.type_name == 'internal:code') {
      type = 'code'
    }

    // Создание нового узла
    const newNode = {
      id: newId,
      type: type,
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
    updateBlocks()
  } catch (error) {
    console.error('ДобавитьУзелОшибка:', error)
  }
}
</script>

<template>
  <div class="workflow-canvas">
    <VueFlow
      :nodes="nodes"
      :edges="edges"
      fit-view-on-init
      @nodes-change="updateBlocks"
      @edges-change="updateWires"
      @edge-update="handleEdgeUpdate"
      @connect="handleConnect"
      :default-zoom="1"
      :min-zoom="0.2"
      :max-zoom="4"
      :snap-to-grid="true"
      class="vue-flow-canvas"
      @drop="onDrop"
      @dragover.prevent
    >
      <template #node-custom="customNodeProps">
        <CustomNode v-bind="customNodeProps" :isValidConnection="isValidConnection" />
      </template>
      <template #node-code="codeNdoeProps">
        <CodeNode v-bind="codeNdoeProps" :isValidConnection="isValidConnection" />
      </template>
      <Background pattern-color="#aaa" :gap="20" />
      <Controls />
      <Panel position="top-center" class="toolbar">
        <NSpace>
          <NTooltip placement="bottom" trigger="hover">
            <template #trigger>
              <NButton
                quaternary
                circle
                :loading="saving"
                @click="handleSave"
                class="toolbar-button"
              >
                <template #icon>
                  <NIcon>
                    <SaveOutline />
                  </NIcon>
                </template>
              </NButton>
            </template>
            <span>Сохранить воркфлоу</span>
          </NTooltip>
          <NTooltip placement="bottom" trigger="hover">
            <template #trigger>
              <NButton
                quaternary
                circle
                :loading="resetting"
                @click="handleReset"
                class="toolbar-button"
              >
                <template #icon>
                  <NIcon>
                    <RefreshOutline />
                  </NIcon>
                </template>
              </NButton>
            </template>
            <span>СброситьВоркфлоу</span>
          </NTooltip>
          <NTooltip placement="bottom" trigger="hover">
            <template #trigger>
              <NButton
                quaternary
                circle
                :loading="importing"
                @click="handleImport"
                class="toolbar-button"
              >
                <template #icon>
                  <NIcon>
                    <DownloadOutline />
                  </NIcon>
                </template>
              </NButton>
            </template>
            <span>ИмпортВоркфлоу</span>
          </NTooltip>
          <NTooltip placement="bottom" trigger="hover">
            <template #trigger>
              <NButton quaternary circle @click="handleEditInfo" class="toolbar-button">
                <template #icon>
                  <NIcon>
                    <SettingsOutline />
                  </NIcon>
                </template>
              </NButton>
            </template>
            <span>РедактироватьВоркфлоуИнформация</span>
          </NTooltip>
        </NSpace>
      </Panel>
      <Panel position="top-right" style="margin: 0; height: 100%">
        <NodeConfigPanel
          v-if="selectedNode"
          :selected-node="selectedNode"
          @close="closeNodeConfig"
          :block-types="props.blockTypes"
          :type-compatibility="typeCompatibility"
        />
      </Panel>
      <Panel position="top-left" style="margin: 0; height: 100%">
        <NodeListPanel :block-types="props.blockTypes"></NodeListPanel>
      </Panel>
    </VueFlow>

    <!-- НастройкаДиалог -->
    <NModal
      v-model:show="showSettingsModal"
      preset="card"
      title="ВоркфлоуНастройка"
      class="settings-modal"
      :style="{ width: '600px' }"
    >
      <NForm
        ref="formRef"
        :model="formValue"
        :rules="formRules"
        label-placement="left"
        label-width="100"
        require-mark-placement="right-hanging"
        size="medium"
        class="settings-form"
      >
        <NFormItem label="ID воркфлоу" path="workflowId">
          <NInput v-model:value="formValue.workflowId" placeholder="Введите  group_id:workflow_id" />
        </NFormItem>
        <NFormItem label="Название" path="name">
          <NInput v-model:value="formValue.name" placeholder="Введите ВоркфлоуНазвание" />
        </NFormItem>
        <NFormItem label="Описание" path="description">
          <NInput
            v-model:value="formValue.description"
            type="textarea"
            placeholder="Введите ВоркфлоуОписание"
          />
        </NFormItem>
        <NFormItem label="МаксимумВыполнитьВремя(с)" path="config.max_execution_time">
          <NInputNumber
            v-model:value="formValue.config.max_execution_time"
            placeholder="Выполнить超过此Время后强制Остановить"
            :min="0"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showSettingsModal = false"> Отмена </NButton>
          <NButton type="primary" :loading="saving" @click="handleSave"> Сохранить </NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- Загрузка遮罩 -->
    <div v-if="props.loading" class="loading-overlay">
      <NSpin size="large" />
    </div>
  </div>
</template>

<style>
.workflow-canvas {
  width: 100vw;
  height: calc(100vh - 28px);
  position: fixed;
  top: 0;
  left: 0;
  background: var(--background-color);
  z-index: 2;
}

.vue-flow-canvas {
  width: 100%;
  height: 100%;
}

.toolbar {
  padding: 0.5rem;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(10px);
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  animation: slide-in 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  display: flex;
  justify-content: center;
  z-index: 100;
}

.toolbar > * {
  margin: 0 0.5rem;
}

.toolbar-button {
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.toolbar-button:hover {
  transform: translateY(-2px);
  background-color: rgba(0, 122, 255, 0.1);
}

.toolbar-button:active {
  transform: translateY(0);
}

.settings-modal {
  animation: fade-in 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.settings-form {
  margin: 1rem 0;
}

@keyframes slide-in {
  from {
    opacity: 0;
    transform: translateX(-20px);
  }

  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes fade-in {
  from {
    opacity: 0;
    transform: scale(0.95);
  }

  to {
    opacity: 1;
    transform: scale(1);
  }
}

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(255, 255, 255, 0.8);
  z-index: 200;
  display: flex;
  justify-content: center;
  align-items: center;
}

.selected {
  box-shadow: 0 0 0 1px #007bff;
}

/* Добавить边缘选...样式 */
.workflow-edge {
  transition: all 0.2s ease;
}

.workflow-edge.selected {
  filter: drop-shadow(0 0 3px rgba(0, 123, 255, 0.5));
  animation: edge-blink 1.5s infinite;
}

@keyframes edge-blink {
  0% {
    filter: drop-shadow(0 0 3px rgba(0, 123, 255, 0.2));
  }

  50% {
    filter: drop-shadow(0 0 5px rgba(0, 123, 255, 1));
  }

  100% {
    filter: drop-shadow(0 0 3px rgba(0, 123, 255, 0.2));
  }
}
</style>
