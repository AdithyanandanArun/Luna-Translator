import type { ComponentProps, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppLanguageProvider } from '../lib/AppLanguageProvider'
import { translateUiLabel, type AppLanguage } from '../lib/i18n'
import { ConsumerRecordShare } from './ConsumerRecordShare'
import { SessionShareDialog, shareQRCopy } from './SessionShareDialog'

vi.mock('react-dom', async (importOriginal) => ({
  ...await importOriginal<typeof import('react-dom')>(),
  createPortal: (children: ReactNode) => children,
}))

const languages: AppLanguage[] = ['en', 'de', 'id', 'tr']
const chinese = /\p{Script=Han}/u
const noop = () => {}
const html = (language: AppLanguage, node: ReactNode) => (
  renderToStaticMarkup(<AppLanguageProvider initialLanguage={language}>{node}</AppLanguageProvider>)
)
const dialog = (props: Partial<ComponentProps<typeof SessionShareDialog>>) => (
  <SessionShareDialog link={{ token: 't', url: 'https://example.com/s/t' }} onClose={noop} {...props} />
)

describe('share dialog translation', () => {
  beforeEach(() => vi.stubGlobal('document', { body: {} }))
  afterEach(() => vi.unstubAllGlobals())

  it.each(languages)('has no Chinese in %s', (language) => {
    for (const node of [
      dialog({ canary: true, onRevoke: noop }),
      dialog({ canary: true, onRevoke: noop, revoking: true }),
      dialog({ canary: true, onRevoke: noop, revoked: true, revokeNotice: '分享链接已撤销，原链接立即失效' }),
      dialog({ meeting: true }),
      dialog({ live: true, onFinish: noop }),
      dialog({ live: true, canary: true, onFinish: noop }),
      dialog({ live: true, initialView: 'link' }),
      <ConsumerRecordShare historyId="h1" sessionId="s1" saving={false} onResolved={noop} />,
      <ConsumerRecordShare historyId="" sessionId="s1" saving onResolved={noop} />,
    ]) expect(html(language, node)).not.toMatch(chinese)
  })

  it.each(languages)('has the messages shown after a click in %s', (language) => {
    const messages = [
      '保存中，请稍等几秒钟', '无法读取分享状态，请检查网络后重试', '无法生成分享链接，请重试', '撤销未完成，请重试；暂时不要继续转发此链接',
      '分享中', '分享中，点击分享', '正在处理…', '二维码生成失败，请使用链接', '已复制分享链接', '复制未成功，请长按下方链接复制', '已交给系统分享',
      '分享未完成，请重试或复制链接', '保存二维码', '已发起二维码下载，请查看浏览器下载记录', 'Luna 实时同传', 'Luna 会议记录', 'Luna 同传记录',
      shareQRCopy(false).alt, shareQRCopy(true).alt,
    ]
    expect(messages.filter(message => chinese.test(translateUiLabel(message, language)))).toEqual([])
  })
})
