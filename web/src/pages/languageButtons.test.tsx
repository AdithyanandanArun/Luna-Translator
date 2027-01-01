import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ShowcaseLanguagePicker } from '../components/ShowcaseLanguagePicker'
import { AppLanguageProvider } from '../lib/AppLanguageProvider'
import type { AppLanguage } from '../lib/i18n'
import { CompletedLanguageSwitch, LanguageDirectionSelect, SoloTranscriptRow } from './MultilingualShowcasePage'

const languages: AppLanguage[] = ['en', 'de', 'id', 'tr']
const chinese = /\p{Script=Han}/u
const noop = () => {}
const feedback = { get: () => undefined, toggle: noop, submitDislike: noop } as Parameters<typeof SoloTranscriptRow>[0]['feedback']
const html = (language: AppLanguage, node: ReactNode) => (
  renderToStaticMarkup(<AppLanguageProvider initialLanguage={language}>{node}</AppLanguageProvider>)
)
const direction = (
  <LanguageDirectionSelect sourceLanguage="zh" sourceOptions={['zh', 'en']} selected={['en', 'ko', 'fr']} allowedTargets={new Set(['en', 'ko', 'fr'])}
    disabled={false} open={null} onOpenChange={noop} onSourceChange={noop} onToggle={noop} />
)
const tabs = <CompletedLanguageSwitch groups={[{ languages: ['en', 'fr'], value: 'en', onChange: noop }]} />
const duoDirection = (
  <LanguageDirectionSelect side="甲" sourceLanguage="zh" sourceOptions={['zh', 'en']} selected={['en']} allowedTargets={new Set(['en'])}
    disabled={false} open={null} onOpenChange={noop} onSourceChange={noop} onToggle={noop} />
)
const duoTabs = <CompletedLanguageSwitch groups={(['甲', '乙'] as const).map(side => ({ side, sourceLanguage: 'auto', languages: ['en', 'fr'], value: 'en', onChange: noop }))} />
// Mixed groups use the plain tabs, with the side in front.
const mixedTabs = <CompletedLanguageSwitch groups={[{ side: '甲', languages: ['en', 'fr'], value: 'en', onChange: noop }, { languages: ['en'], value: 'en', onChange: noop }]} />
const row = (playable: boolean, fullTrack = false) => (
  <SoloTranscriptRow row={{ id: 'r1', primaryLanguage: 'en', source: 'Bonjour.', startMs: 0, translations: { en: 'Hello.' } }} variant="history"
    targetLanguages={['en', 'fr']} primaryLanguage="en" terminal feedback={feedback} showFeedback={false} sourcePlayable={playable}
    playableLanguages={new Set(playable ? ['en'] : [])} fullTrackLanguages={new Set(fullTrack ? ['en'] : [])}
    onPrimaryLanguage={noop} typewriterEnabled={false} onTextProgress={noop} />
)
const menu = <ShowcaseLanguagePicker ariaLabel="X" value={['en']} options={[{ code: 'en', label: 'EN', name: 'English' }]} open onOpenChange={noop} onSelect={noop} />

describe('language buttons', () => {
  it.each(languages)('have no Chinese in %s', (language) => {
    for (const node of [direction, tabs, duoDirection, duoTabs, mixedTabs, row(false), row(true), row(true, true), menu]) expect(html(language, node)).not.toMatch(chinese)
    expect(html(language, direction)).toContain('<strong>ZH</strong>')
    expect(html(language, direction)).toContain('<strong>EN \\ KO \\ FR</strong>')
    expect(html(language, tabs)).toContain('<span>FR</span>')
  })

  it('stay as they were in Chinese', () => {
    expect(html('zh-CN', direction)).toContain('<strong>英 \\ 韩 \\ 法</strong>')
    expect(html('zh-CN', tabs)).toContain('<span>法</span>')
    expect(html('zh-CN', duoDirection)).toContain('aria-label="甲的输入语言"')
    expect(html('zh-CN', duoTabs)).toContain('aria-label="选择乙的查看语言"')
    expect(html('zh-CN', mixedTabs)).toContain('aria-label="显示甲的English译文"')
    expect(html('zh-CN', row(true, true))).toContain('播放English完整译文音频')
  })
})
