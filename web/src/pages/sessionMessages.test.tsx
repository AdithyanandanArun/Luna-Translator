import type { ComponentProps } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sessionTimeLimitNotice } from '@simultrans/core/sessionCompletion'
import {
  CONSUMER_PREFLIGHT_FAILED_MESSAGE, MULTILINGUAL_PAGE_EXIT_MESSAGE, MULTILINGUAL_PRIVACY_STOPPED_MESSAGE,
} from '@simultrans/ui-shared/src/hooks/useMultilingualRealtimeSession'
import { AppLanguageProvider } from '../lib/AppLanguageProvider'
import type { AppLanguage } from '../lib/i18n'
import { ShowcaseFrame } from './MultilingualShowcasePage'

const chinese = /\p{Script=Han}/u
const noop = () => {}

function frame(language: AppLanguage, props: Partial<ComponentProps<typeof ShowcaseFrame>>) {
  return renderToStaticMarkup(
    <AppLanguageProvider initialLanguage={language}>
      <ShowcaseFrame mode="solo" status="recording" fontSize="medium" paused={false} muted={false} busy settings={null} toolbar={null}
        notice="" welcomeTitle="" welcomeSubtitle="" hasContent controlDisabled={false} onModeChange={noop} onControl={noop} onMute={noop} onPause={noop} onComplete={noop}
        onLeave={async () => {}} leaveReady={false} {...props}>
        <p />
      </ShowcaseFrame>
    </AppLanguageProvider>,
  )
}
const texts = (html: string, className: string) => (
  [...html.matchAll(new RegExp(`class="[^"]*${className}[^"]*"[^>]*>([^<]*)<`, 'g'))].map(match => match[1])
)

describe('messages during a session', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: noop, removeItem: noop })
    vi.stubGlobal('window', { location: { search: '', pathname: '/', hostname: 'localhost' }, addEventListener: noop, removeEventListener: noop, matchMedia: () => ({ matches: false }) })
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it.each<AppLanguage>(['en', 'de', 'id', 'tr'])('are shown in the app language in %s', (language) => {
    for (const notice of [
      '未获得麦克风权限，请在浏览器地址栏允许后重试。', '麦克风权限未开启，请在浏览器地址栏允许后重试。', '翻译服务暂时不可用，请重试。',
      CONSUMER_PREFLIGHT_FAILED_MESSAGE, MULTILINGUAL_PAGE_EXIT_MESSAGE, MULTILINGUAL_PRIVACY_STOPPED_MESSAGE,
    ]) {
      for (const onNoticeAction of [undefined, noop]) {
        const html = frame(language, { notice, onNoticeAction })
        const [shown] = texts(html, 'realtime-showcase-notice-text')
        expect(shown).toBeTruthy()
        expect(shown).not.toMatch(chinese)
        expect(html.match(/realtime-showcase-notice-close" aria-label="([^"]*)"/)?.[1]).not.toMatch(chinese)
      }
    }
    for (const infoNoticeDismissible of [false, true]) {
      const [shown] = texts(frame(language, { infoNotice: sessionTimeLimitNotice, infoNoticeDismissible }), 'realtime-showcase-notice-text')
      expect(shown).toBeTruthy()
      expect(shown).not.toMatch(chinese)
    }
    expect(texts(frame(language, {}), 'showcase-confirm-dialog__lead')[0]).not.toMatch(chinese)
  })

  it('keep a message that has no translation, and stay as they were in Chinese', () => {
    expect(texts(frame('de', { notice: 'Provider completion timed out' }), 'realtime-showcase-notice-text')).toEqual(['Provider completion timed out'])
    expect(texts(frame('zh-CN', { notice: '翻译服务暂时不可用，请重试。' }), 'realtime-showcase-notice-text')).toEqual(['翻译服务暂时不可用，请重试。'])
  })
})
