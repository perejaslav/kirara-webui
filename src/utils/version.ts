import { compare as semverCompare } from 'semver'

export const version = {
  /**
   * ЗагрузкаТекущийВерсия WebUI
   */
  getCurrentVersion(): string {
    return import.meta.env.VITE_APP_VERSION.replace(/^v/, '') || '0.0.0'
  },

  /**
   * 比较两个Версия号
   * @param version1 Версия号1
   * @param version2 Версия号2
   * @returns если  version1 > version2 返回 1，если  version1 < version2 返回 -1，если 相等返回 0
   */
  compare(version1: string, version2: string): number {
    try {
      const result = semverCompare(version1, version2)
      return result === null ? 0 : result
    } catch (error) {
      console.error('Версия号форматОшибка', error)
      return 0
    }
  }
}
