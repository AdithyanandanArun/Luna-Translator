import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppLanguageProvider } from '../lib/AppLanguageProvider'
import type { AppLanguage } from '../lib/i18n'
import { SharedLiveSession } from './SharedLiveSession'
import { SharedSessionView, type SharedSessionData, type SharedSessionViewState } from './SharedSessionPage'

const chinese = /\p{Script=Han}/u
const noop = () => {}
const data: SharedSessionData = {
  historyId: 'h1', expiresAt: '2027-01-30T12:00:00Z', aigcLabel: false,
  record: {
    id: 'h1', sessionId: 's1', createdAt: '2026-12-31T12:00:00Z', durationMs: 1000,
    sourceLanguage: 'en', targetLanguage: 'de', sourceText: 'Hello', translationText: 'Hallo', units: [],
  },
}
const html = (language: AppLanguage, node: ReactNode) => (
  renderToStaticMarkup(<AppLanguageProvider initialLanguage={language}>{node}</AppLanguageProvider>)
)
const states: SharedSessionViewState[] = [{ status: 'loading' }, { status: 'unavailable' }, { status: 'retry' }]

describe('shared session page translation', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: noop, removeItem: noop })
    vi.stubGlobal('window', { location: { search: '', pathname: '/s/a1', hostname: 'localhost' }, addEventListener: noop, removeEventListener: noop, matchMedia: () => ({ matches: false }) })
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it.each<AppLanguage>(['en', 'de', 'id', 'tr'])('has no Chinese in %s', (language) => {
    for (const state of states) expect(html(language, <SharedSessionView state={state} />)).not.toMatch(chinese)

    const page = html(language, <SharedSessionView state={{ status: 'ready', data }} />)
    const footer = page.match(/<div class="shared-session-finished-notes">[\s\S]*?<\/div>/)?.[0]
    expect(footer).toContain('2027-01-30')
    expect(footer).not.toMatch(chinese)

    const live = html(language, <SharedLiveSession token="a1" initial={data} />)
    const waiting = live.match(/class="realtime-showcase-listening"[^>]*>([^<]*)</)?.[1]
    expect(waiting).toBeTruthy()
    expect(waiting).not.toMatch(chinese)
  })

  it('stays as it was in Chinese', () => {
    expect(html('zh-CN', <SharedSessionView state={{ status: 'unavailable' }} />)).toContain('<strong>分享已失效或不存在</strong><p>该分享链接可能已过期、已被撤回，或从未存在。</p>')
  })
})
