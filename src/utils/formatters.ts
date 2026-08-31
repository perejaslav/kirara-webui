/**
 * Форматирование大число字为紧凑表示形式 (например,  1.2k, 3.4M).
 * Использование Intl.NumberFormat 以获得更好 本地化и准确性。
 *
 * @param num 要Форматирование число字или可以解析为число字 字符串。
 * @param options Intl.NumberFormat  Опция，允许自定义формат。
 * @returns Форматирование后 字符串，если Вход无效则返回 'N/A'。
 */
export const formatLargeNumber = (
  num: number | string | undefined | null,
  options?: Intl.NumberFormatOptions
): string => {
  // 尝试Вход转换为число字
  const numericValue = typeof num === 'string' ? parseFloat(num) : num

  // 检查ДаНет为有效число字
  if (typeof numericValue !== 'number' || isNaN(numericValue)) {
    // 对于无效Вход返回 'N/A' или其他占位符
    return 'N/A'
  }

  // По умолчаниюФорматированиеОпция：紧凑表示法，最多一位小число
  const defaultOptions: Intl.NumberFormatOptions = {
    notation: 'compact',
    maximumFractionDigits: 1,
    minimumFractionDigits: 0, // 允许整число（например,  1k 而不Да 1.0k）
    ...options // 允许调用者覆盖По умолчаниюОпция
  }

  try {
    return new Intl.NumberFormat('en-US', defaultOptions).format(numericValue)
  } catch (error) {
    console.error('Форматированиечисло字时出错:', error)
    // 发生Ошибка时回退到简单 字符串转换
    return numericValue.toString()
  }
}
