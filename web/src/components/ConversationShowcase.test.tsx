import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { useAudioDevices } from '@simultrans/ui-shared/src/useAudioDevices'
import { AppLanguageProvider } from '../lib/AppLanguageProvider'
import type { AppLanguage } from '../lib/i18n'
import type { MultilingualShowcaseRow } from '../lib/multilingualShowcase'
import { ConversationShowcase } from './ConversationShowcase'
import { ConversationTranscript } from './HomeConversation'

// The real frame renders the settings only once the drawer has been opened.
vi.mock('../pages/MultilingualShowcasePage', async (importOriginal) => ({
  ...await importOriginal<typeof import('../pages/MultilingualShowcasePage')>(),
  ShowcaseFrame: ({ settings, toolbar, notice, infoNotice, welcomeTitle, welcomeSubtitle }: Record<string, ReactNode>) => (
    <main>{settings}{toolbar}{notice}{infoNotice}{welcomeTitle}{welcomeSubtitle}</main>
  ),
}))

const chinese = /\p{Script=Han}/u
const languages: AppLanguage[] = ['en', 'de', 'id', 'tr']

function screen(language: AppLanguage, streamOutputSelectionSupported: boolean) {
  const audioDevices = {
    inputDevices: [], outputDevices: [], initialized: true, permissionGranted: true, mediaDeviceSupported: true,
    streamOutputSelectionSupported, defaultInputDeviceLabel: '', defaultOutputDeviceLabel: '', error: '', refresh: vi.fn(),
  } as unknown as ReturnType<typeof useAudioDevices>
  return renderToStaticMarkup(
    <AppLanguageProvider initialLanguage={language}>
      <ConversationShowcase audioDevices={audioDevices} fontSize="medium" sessionMode="consumer" meetingAvailable onHomeModeChange={vi.fn()} />
    </AppLanguageProvider>,
  )
}

describe('Conversation mode', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn(), removeItem: vi.fn() })
    vi.stubGlobal('window', { location: { search: '', pathname: '/', hostname: 'localhost' }, addEventListener: vi.fn(), removeEventListener: vi.fn(), matchMedia: () => ({ matches: false }) })
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it.each(languages)('has no Chinese on the start screen and in the settings in %s', (language) => {
    for (const outputSelection of [true, false]) {
      const html = screen(language, outputSelection)
      expect(html).toContain('conversation-settings-side')
      expect(html.match(/[^<>]*\p{Script=Han}[^<>]*/gu) ?? []).toEqual([])
    }
  })

  it('keeps the Chinese app as it was', () => {
    const html = screen('zh-CN', false)
    for (const text of ['上方屏幕（对方）', '下方屏幕（自己）', 'aria-label="上方屏幕语言"', 'aria-label="下方屏幕输出设备：跟随系统"', 'aria-label="选择上方屏幕输入设备"', 'English ⇄ 中文', '面对面对话']) {
      expect(html).toContain(text)
    }
  })

  it.each(languages)('has only the native language name in Chinese on the live screen in %s', (language) => {
    const row: MultilingualShowcaseRow = {
      id: 'a', source: 'Hello', sourceLanguage: 'en', startMs: 0, committed: true, translations: { en: 'Hello', zh: '' }, outputAudioStarts: {}, outputAudioEnds: {},
    }
    for (const speakingControls of [true, false]) {
      const html = renderToStaticMarkup(
        <AppLanguageProvider initialLanguage={language}>
          <ConversationTranscript languages={['en', 'zh']} rowsByLanguage={{ en: [row], zh: [row] }} activeSide="top" onActiveSideChange={vi.fn()} speakingControls={speakingControls} />
        </AppLanguageProvider>,
      )
      expect(html).toContain('<span lang="zh">中文</span>')
      expect(html.replace('<span lang="zh">中文</span>', '')).not.toMatch(chinese)
    }
  })

  it('shows the caption labels of both sides in the app language', () => {
    const row: MultilingualShowcaseRow = {
      id: 'a', source: 'Hello', sourceLanguage: 'en', startMs: 0, committed: true, translations: { en: 'Hi', zh: 'Hi' }, outputAudioStarts: {}, outputAudioEnds: {},
    }
    const labels = (language: AppLanguage) => [...renderToStaticMarkup(
      <AppLanguageProvider initialLanguage={language}>
        <ConversationTranscript languages={['en', 'zh']} rowsByLanguage={{ en: [row], zh: [row] }} activeSide="top" onActiveSideChange={vi.fn()} speakingControls />
      </AppLanguageProvider>,
    ).matchAll(/<p class="home-conversation-(?:original|translation)"[^>]*><span>([^<]*)</g)].map(match => match[1])
    expect(labels('tr')).toEqual(['Orijinal', 'Çeviri', 'Orijinal', 'Çeviri'])
    expect(labels('zh-CN')).toEqual(['Original', 'Translated', '原文', '译文'])
  })
})
