import type { ModelInfo } from '@/components/form/types'
import { http } from '@/utils/http'

export interface LLMBackend {
  name: string
  adapter: string
  config: Record<string, any>
  enable: boolean
  models: ModelInfo[]
}

export interface ConfigSchema {
  title: string
  type: string
  properties: Record<
    string,
    {
      title: string
      type: string
      description?: string
      default?: any
      minimum?: number
      maximum?: number
      enum?: any[]
      enumNames?: string[]
    }
  >
  required?: string[]
}

export const llmApi = {
  /**
   * ЗагрузкаТип адаптераСписок
   */
  getAdapterTypes() {
    return http.get<{ types: string[] }>('/llm/types')
  },

  /**
   * ЗагрузкаБэкендСписок
   */
  getBackends() {
    return http.get<{ data: { backends: LLMBackend[] } }>('/llm/backends')
  },

  /**
   * СоздатьБэкенд
   */
  createBackend(backend: LLMBackend) {
    return http.post<{ data: LLMBackend }>('/llm/backends', backend)
  },

  /**
   * ОбновитьБэкенд
   */
  updateBackend(name: string, backend: LLMBackend) {
    return http.put<{ data: LLMBackend }>(`/llm/backends/${name}`, backend)
  },

  /**
   * УдалитьБэкенд
   */
  deleteBackend(name: string) {
    return http.delete<void>(`/llm/backends/${name}`)
  },

  /**
   * Включить/ОтключитьБэкенд
   */
  toggleBackend(name: string, enable: boolean) {
    return http.post<void>(`/llm/backends/${name}/${enable ? 'enable' : 'disable'}`)
  },

  /**
   * ЗагрузкаАдаптерНастроитьРежим
   */
  getAdapterConfigSchema(adapterType: string) {
    return http.get<{ configSchema: ConfigSchema }>(`/llm/types/${adapterType}/config-schema`)
  },

  /**
   * ЗагрузкаАдаптер支持自动检测Модель
   */
  getAdapterSupportsAutoDetectModels(adapterType: string) {
    return http.get<{ supportsAutoDetectModels: boolean }>(
      `/llm/types/${adapterType}/supports-auto-detect-models`
    )
  },

  /**
   * ЗагрузкаБэкенд支持 МодельСписок
   */
  getBackendModels(backendName: string) {
    return http.get<{ models: ModelInfo[] }>(`/llm/backends/${backendName}/auto-detect-models`)
  }
}
