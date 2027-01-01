import type { AppLanguage } from './i18n'

const languageLabels: Record<string, string> = {
  auto: '自动', zh: '中', en: '英', ja: '日', ko: '韩', de: '德', fr: '法', ru: '俄', pt: '葡',
  es: '西', it: '意', ar: '阿', id: '印', vi: '越', th: '泰', ms: '马', ur: '乌', tr: '土', sw: '斯',
  sv: '瑞', nl: '荷', da: '丹', yue: '粤',
}

/** Short name on the language buttons: one Chinese character in the Chinese app, the language code (EN, DE) in the others. */
export function shortLanguageLabel(code: string, appLanguage: AppLanguage): string {
  return (appLanguage === 'zh-CN' && languageLabels[code]) || code.toUpperCase()
}
