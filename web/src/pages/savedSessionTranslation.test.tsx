import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { FinishedSessionView, type FinishedSessionData } from '../components/FinishedSessionView'
import { HistorySessionSummary } from '../components/HistorySessionSummary'
import { AudioPlayerPill, SessionAudioDownloads } from '../components/SessionAudioDownloads'
import { AppLanguageProvider } from '../lib/AppLanguageProvider'
import { buildConsumerHistoryInput, type ConsumerHistoryRecord } from '../lib/consumerHistory'
import { finishedSessionDataFromRecord } from '../lib/finishedSessionData'
import * as sessionLabels from '@simultrans/core/sessionLabels'
import { translateUiLabel, type AppLanguage } from '../lib/i18n'
import { ConsumerHistoryListView, ConsumerHistorySettings, ConsumerHistoryTranscriptDownload } from './ConsumerHistoryPage'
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

  it.each(languages)('has every scene, title and setting name in %s', (language) => {
    const labels = [
      sessionLabels.TTS_MODEL_LABELS, sessionLabels.NOISE_PRESET_LABELS, sessionLabels.SERVICE_LABELS,
      sessionLabels.VAD_LOUDNESS_MODE_LABELS, sessionLabels.VOICE_MODE_LABELS, sessionLabels.FONT_SIZE_LABELS,
    ].flatMap(table => Object.values(table)).concat('保留原声音色', '系统音色', '译音')
    expect(labels.filter(label => chinese.test(translateUiLabel(label, language)))).toEqual([])

    for (const context of [{ title: '同传记录' }, { mode: 'solo' }, { mode: 'duo' }, ...['listen', 'speak', 'conversation', 'meeting'].map(scene => ({ scene }))]) {
      expect(html(language, <HistorySessionSummary context={context} />)).not.toMatch(chinese)
    }
  })

  it.each(languages)('translates combined values in %s', (language) => {
    const combined = {
      ...record, title: '同传记录',
      settings: { ...record.settings, targetLanguages: ['zh', 'de'], audio: { route: 'speaker', captureSource: 'mic', scoWaitMs: 5 } },
      devices: { inputs: [{ side: 'a', label: 'Mic 1' }, { side: 'b', label: 'Mic 2' }], outputs: [{ side: 'shared', label: 'Speaker' }] },
    } as ConsumerHistoryRecord
    const settings = html(language, <ConsumerHistorySettings record={combined} />)
    expect(settings).toContain(`${translateUiLabel('中文', language)} / Deutsch`)
    expect(settings).toContain(`${translateUiLabel('甲方', language)}: Mic 1; ${translateUiLabel('乙方', language)}: Mic 2`)
    expect(settings).not.toMatch(chinese)

    const list = html(language, <ConsumerHistoryListView records={[combined]} ongoing={null} chineseNames />)
    expect(list).toContain(translateUiLabel('阿拉伯语', language))
    expect(list).not.toMatch(chinese)

    const meeting = { ...finishedSessionDataFromRecord(record), scene: 'meeting', meetingRows: [], meetingSpeakerCount: 3 } as FinishedSessionData
    const summary = html(language, <FinishedSessionView data={meeting} archives={null} readOnly />).match(/<div class="showcase-finished-summary[\s\S]*?<\/div>/)?.[0]
    expect(summary).toContain(': 3')
    expect(summary).not.toMatch(chinese)
  })

  it('keeps the Chinese settings as they were', () => {
    const devices = { inputs: [{ side: 'a', label: 'Mic 1' }, { side: 'b', label: 'Mic 2' }], outputs: [] }
    expect(html('zh-CN', <ConsumerHistorySettings record={{ ...record, devices } as unknown as ConsumerHistoryRecord} />)).toContain('甲：Mic 1；乙：Mic 2')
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
