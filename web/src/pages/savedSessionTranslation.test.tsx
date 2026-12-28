import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { FinishedSessionView } from '../components/FinishedSessionView'
import { AudioPlayerPill, SessionAudioDownloads } from '../components/SessionAudioDownloads'
import { AppLanguageProvider } from '../lib/AppLanguageProvider'
import { buildConsumerHistoryInput, type ConsumerHistoryRecord } from '../lib/consumerHistory'
import { finishedSessionDataFromRecord } from '../lib/finishedSessionData'
import { translateUiLabel, type AppLanguage } from '../lib/i18n'
import { ConsumerHistorySettings, ConsumerHistoryTranscriptDownload } from './ConsumerHistoryPage'
import { chineseLanguageNames } from './MultilingualShowcasePage'

const languages: AppLanguage[] = ['en', 'de', 'id', 'tr']
const chinese = /\p{Script=Han}/u
const noop = vi.fn()

const record = {
  ...buildConsumerHistoryInput({
    sessionId: 'one', provider: 'openai', sourceLanguage: 'en', durationMs: 60_000, targetLanguages: ['ar', 'de'],
    rows: ['ar', 'de'].map(language => ({
      id: 'community-utterance', layoutLanguage: language, source: 'Hello.', startMs: 0, translations: { [language]: 'OK.' },
    })),
  }),
  id: 'h1', createdAt: '2026-12-28T00:00:00Z', title: 'Test', titleStatus: 'ready',
  settings: {
    mode: 'solo', sourceLanguage: 'auto', targetLanguages: ['de'], translationModel: 'pro', ttsModel: 'qwentts-sc', noisePreset: 'phone-call',
    service: 'websocket', echoCancellation: true, deepFilterNet: false, vadLoudnessMode: 'p90_400ms', vadLoudnessThresholdDbfs: -45,
    voiceClone: true, voiceMode: 'default', fontSize: 'standard',
  },
} as ConsumerHistoryRecord

const html = (language: AppLanguage, node: ReactNode) => (
  renderToStaticMarkup(<AppLanguageProvider initialLanguage={language}>{node}</AppLanguageProvider>)
)

describe('saved session page translation', () => {
  it.each(languages)('has no Chinese in %s', (language) => {
    for (const node of [
      <SessionAudioDownloads archives={null} sessionIds={['one']} playingKey="" onPlay={noop} />,
      <SessionAudioDownloads archives={{}} sessionIds={['one']} playingKey="" onPlay={noop} />,
      <AudioPlayerPill label="WAV" url="blob:a" filename="a.wav" playing={false} currentTime={0} duration={1} rate={1} onToggle={noop} onSeekFraction={noop} onSeekBy={noop} onCycleRate={noop} />,
      <ConsumerHistoryTranscriptDownload record={record} />,
      <ConsumerHistorySettings record={record} />,
    ]) expect(html(language, node)).not.toMatch(chinese)

    const page = html(language, <FinishedSessionView data={finishedSessionDataFromRecord(record)} archives={null} readOnly />)
    const summary = page.match(/<div class="showcase-finished-summary[\s\S]*?<\/div>/)?.[0]
    expect(summary).toContain(translateUiLabel('阿拉伯语', language))
    expect(summary).not.toMatch(chinese)
  })

  it.each(languages)('has every language name in %s', (language) => {
    expect(Object.values(chineseLanguageNames).filter(name => chinese.test(translateUiLabel(name, language)))).toEqual([])
  })

  it('names the audio tracks in the app language', () => {
    const audio = new Blob([new Uint8Array(100)])
    const tracks = <SessionAudioDownloads archives={{ one: { input: audio, outputs: { de: audio } } }} sessionIds={['one']} playingKey="" onPlay={noop} />
    expect(html('en', tracks)).toContain('Play Original audio')
    expect(html('en', tracks)).toContain('Translation audio (Deutsch)')
    expect(html('zh-CN', tracks)).toContain('播放原音频')
    expect(html('zh-CN', tracks)).toContain('Deutsch译文音频')
  })
})
