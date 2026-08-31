import { http } from '@/utils/http'

export interface SimpleRule {
  type: string
  config: Record<string, any> // Тип правила特定 Настроить
}

export interface RuleGroup {
  operator: 'and' | 'or'
  rules: SimpleRule[]
}

export interface DispatchRule {
  rule_id: string
  name: string
  description: string
  workflow_id: string
  priority: number
  enabled: boolean
  rule_groups: RuleGroup[] // Правило组Список，组междуДа AND 关系
  metadata: Record<string, any> // 其他元Данные
}

export interface DispatchRuleConfigSchema {
  configSchema: Record<string, any>
  error?: string
}

export const dispatchApi = {
  // Загрузка所有Доступен Тип правила
  getRuleTypes: () => {
    return http.get<{ types: string[] }>('/dispatch/types')
  },

  // Загрузка所有Правило
  getRules: () => {
    return http.get<{ rules: DispatchRule[] }>('/dispatch/rules')
  },

  // ЗагрузкаПравилоНастроитьРежим
  getRuleConfigSchema: (type: string) => {
    return http.get<DispatchRuleConfigSchema>(`/dispatch/types/${type}/config-schema`)
  },

  // СоздатьПравило
  createRule: (rule: Partial<DispatchRule>) => {
    return http.post<{ rule: DispatchRule }>('/dispatch/rules', rule)
  },

  // ОбновитьПравило
  updateRule: (ruleId: string, rule: Partial<DispatchRule>) => {
    return http.put<{ rule: DispatchRule }>(`/dispatch/rules/${ruleId}`, rule)
  },

  // УдалитьПравило
  deleteRule: (ruleId: string) => {
    return http.delete(`/dispatch/rules/${ruleId}`)
  },

  // ВключитьПравило
  enableRule: (ruleId: string) => {
    return http.post(`/dispatch/rules/${ruleId}/enable`)
  },

  // ОтключитьПравило
  disableRule: (ruleId: string) => {
    return http.post(`/dispatch/rules/${ruleId}/disable`)
  }
}

const _ruleTypeLabels = {
  prefix: 'Начинается с…',
  regex: 'Регулярное выражение',
  keyword: 'Содержит слово…',
  random: 'С вероятностью…',
  sender: 'Отправитель — …',
  sender_mismatch: 'Отправитель не — …',
  bot_mention: 'Упоминание бота',
  chat_type: '聊дТип',
  im_instance: 'IMЭкземпляр',
  fallback: '任意Вход'
}
export const getRuleTypeLabel = (type: string) => {
  return _ruleTypeLabels[type as keyof typeof _ruleTypeLabels] || type
}
