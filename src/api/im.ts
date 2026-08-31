import { http } from '@/utils/http'

export interface IMPlatform {
  name: string
  adapter: string
  config: Record<string, any>
  enable: boolean
  accounts: IMAccount[]
}

export interface IMAccount {
  id: string
  platform: string
  name: string
  status: 'online' | 'offline'
  config: Record<string, any>
}

export interface IMAdapterInfo {
  name: string
  localized_name: string | null
  localized_description: string | null
  detail_info_markdown: string | null
}

export interface UserProfile {
  user_id: string
  username: string
  display_name: string
  description: string
  avatar_url: string
}

export interface IMAdapter {
  name: string
  adapter: string
  is_running: boolean
  enable: boolean
  config: Record<string, any>
  bot_profile: UserProfile | null
}

// Тип адаптера枚举
export enum AdapterType {
  // 主动类 - один Настроитьпункт对应один botЭкземпляр
  ACTIVE = 'active',
  // 被动类 - 1对多，один Настроитьпункт对应多个botЭкземпляр
  PASSIVE_MANY = 'passive_many',
  // 被动类 - 1对1，один Настроитьпункт对应один botЭкземпляр
  PASSIVE_ONE = 'passive_one'
}

// АдаптерЭкземплярИнтерфейс
export interface IMAdapterInstance {
  id: string
  adapter_name: string
  name: string
  status: 'online' | 'offline'
  config: Record<string, any>
  created_at: string
  updated_at: string
}

// АдаптерПодробнееИнтерфейс
export interface IMAdapterDetail {
  name: string
  adapter: string
  type: AdapterType
  is_running: boolean
  config: Record<string, any>
  bot_profile: UserProfile | null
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
      readonly?: boolean
    }
  >
  required?: string[]
}

export const imApi = {
  /**
   * ЗагрузкаТип адаптераСписок
   */
  getAdapterTypes() {
    return http.get<{ types: string[]; adapters: Record<string, IMAdapterInfo> }>('/im/types')
  },

  /**
   * ЗагрузкаАдаптерСписок
   */
  getAdapters() {
    return http.get<{ adapters: IMAdapter[] }>('/im/adapters')
  },

  /**
   * ЗагрузкаАдаптерПодробнее
   */
  getAdapter(adapterId: string) {
    return http.get<{ adapter: IMAdapter }>(`/im/adapters/${adapterId}`)
  },

  /**
   * ЗагрузкаАдаптер详细Информация（СодержитТипиЭкземпляр）
   */
  getAdapterDetail(adapterId: string) {
    return http.get<{ adapter: IMAdapterDetail }>(`/im/adapters/${adapterId}`)
  },

  /**
   * СоздатьАдаптер
   */
  createAdapter(adapter: Omit<IMAdapter, 'is_running'>) {
    return http.post<{ adapter: IMAdapter }>('/im/adapters', adapter)
  },

  /**
   * ОбновитьАдаптер
   */
  updateAdapter(adapterId: string, adapter: Omit<IMAdapter, 'is_running'>) {
    return http.put<{ adapter: IMAdapter }>(`/im/adapters/${adapterId}`, adapter)
  },

  /**
   * УдалитьАдаптер
   */
  deleteAdapter(adapterId: string) {
    return http.delete<void>(`/im/adapters/${adapterId}`)
  },

  /**
   * ЗапуститьАдаптер
   */
  startAdapter(adapterId: string) {
    return http.post<void>(`/im/adapters/${adapterId}/start`)
  },

  /**
   * ОстановитьАдаптер
   */
  stopAdapter(adapterId: string) {
    return http.post<void>(`/im/adapters/${adapterId}/stop`)
  },

  /**
   * ЗагрузкаАдаптерНастроитьРежим
   */
  getAdapterConfigSchema(adapterType: string) {
    return http.get<{ configSchema: ConfigSchema }>(`/im/types/${adapterType}/config-schema`)
  }
}
