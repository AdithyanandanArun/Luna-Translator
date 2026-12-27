import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ShowcaseSettingsInfoTopic } from '../lib/showcaseSettingsInfo'
import { translateUiLabel, type AppLanguage } from '../lib/i18n'
import { ShowcaseSettingsInfoButton, ShowcaseSettingsInfoDialog } from './ShowcaseSettingsInfoDialog'

const hooks = vi.hoisted(() => ({
  cursor: 0,
  slots: [] as unknown[],
  effects: [] as Array<{ deps?: unknown[]; cleanup?: (() => void) | void }>,
  effectCursor: 0,
  language: 'zh-CN' as AppLanguage,
}))

vi.mock('react', async (importOriginal) => ({
  ...await importOriginal<typeof import('react')>(),
  useRef<T>(initial: T) {
    const index = hooks.cursor++
    if (!(index in hooks.slots)) hooks.slots[index] = { current: initial }
    return hooks.slots[index]
  },
  useLayoutEffect(effect: () => (() => void) | void, deps?: unknown[]) {
    const index = hooks.effectCursor++
    const prev = hooks.effects[index]
    const changed = !prev || !deps || !prev.deps || deps.length !== prev.deps.length
      || deps.some((dep, i) => !Object.is(dep, prev.deps![i]))
    if (changed) {
      prev?.cleanup?.()
      hooks.effects[index] = { deps, cleanup: effect() }
    }
  },
}))

vi.mock('../lib/settingsCatalog', () => ({
  useSettingsCatalog: () => null,
}))

vi.mock('../lib/AppLanguageProvider', () => ({
  useAppLanguage: () => ({ translate: (source: string) => translateUiLabel(source, hooks.language) }),
}))

type Props = {
  children?: ReactNode
  className?: string
  ref?: { current: unknown }
  onClose?: (event: unknown) => void
  onCancel?: (event: unknown) => void
  onClick?: (event: unknown) => void
  onPointerDown?: (event: unknown) => void
}

function elements(node: ReactNode): ReactElement<Props>[] {
  if (Array.isArray(node)) return node.flatMap(elements)
  if (!node || typeof node !== 'object' || !('props' in node)) return []
  const element = node as ReactElement<Props>
  return [element, ...elements(element.props.children)]
}

function createFakeDialog() {
  const node = {
    open: false,
    showModal: vi.fn(() => { node.open = true }),
    close: vi.fn(() => { node.open = false }),
  }
  return node
}

function render(topic: ShowcaseSettingsInfoTopic | null, onClose: () => void, duo = false) {
  hooks.cursor = 0
  hooks.effectCursor = 0
  const tree = ShowcaseSettingsInfoDialog({ topic, onClose, duo }) as ReactElement<Props> | null
  const all = elements(tree)
  const dialogEl = all.find(element => element.type === 'dialog')
  const closeBtn = all.find(element => element.props.className === 'showcase-setting-info-close')
  return { tree, dialogEl, closeBtn }
}

function unmount() {
  for (const entry of hooks.effects) entry?.cleanup?.()
  hooks.effects = []
}

describe('ShowcaseSettingsInfoDialog', () => {
  beforeEach(() => {
    hooks.slots = []
    hooks.effects = []
    hooks.language = 'zh-CN'
  })

  it('opens a native modal <dialog> in the top layer and focuses its close button', () => {
    const onClose = vi.fn()
    const fakeDialog = createFakeDialog()
    const focus = vi.fn()

    // Seed dialogRef and closeRef before effects execute on the topic render.
    hooks.slots[0] = { current: fakeDialog }
    hooks.slots[1] = { current: { focus } }

    const { dialogEl } = render('noise', onClose)
    expect(dialogEl?.type).toBe('dialog')
    expect(dialogEl?.props.className).toBe('showcase-setting-info-overlay')
    expect(fakeDialog.showModal).toHaveBeenCalledOnce()
    expect(fakeDialog.open).toBe(true)
    expect(focus).toHaveBeenCalledOnce()
  })

  it('closes only the info dialog on Escape without propagating cancel to a parent drawer', () => {
    const onClose = vi.fn()
    const fakeDialog = createFakeDialog()
    hooks.slots[0] = { current: fakeDialog }
    hooks.slots[1] = { current: { focus: vi.fn() } }

    const { dialogEl } = render('noise', onClose)
    const preventDefault = vi.fn()
    const stopPropagation = vi.fn()
    dialogEl!.props.onCancel!({ preventDefault, stopPropagation })

    expect(preventDefault).toHaveBeenCalledOnce()
    expect(stopPropagation).toHaveBeenCalledOnce()
    expect(fakeDialog.close).toHaveBeenCalledOnce()
    expect(onClose).toHaveBeenCalledOnce()

    // A queued native close event must not fire onClose a second time.
    const closeStop = vi.fn()
    dialogEl!.props.onClose!({ currentTarget: fakeDialog, stopPropagation: closeStop })
    expect(closeStop).toHaveBeenCalledOnce()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('dismisses on backdrop click, ignores clicks inside the card, and stops propagation', () => {
    const onClose = vi.fn()
    const fakeDialog = createFakeDialog()
    hooks.slots[0] = { current: fakeDialog }
    hooks.slots[1] = { current: { focus: vi.fn() } }

    const { dialogEl } = render('tts', onClose)
    const innerStop = vi.fn()
    dialogEl!.props.onClick!({ target: {}, currentTarget: fakeDialog, stopPropagation: innerStop })
    expect(innerStop).toHaveBeenCalledOnce()
    expect(fakeDialog.close).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()

    const backdropStop = vi.fn()
    dialogEl!.props.onClick!({ target: fakeDialog, currentTarget: fakeDialog, stopPropagation: backdropStop })
    expect(backdropStop).toHaveBeenCalledOnce()
    expect(fakeDialog.close).toHaveBeenCalledOnce()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('closes via the close button, resets notification guard on reopen, and closes on unmount', () => {
    const onClose = vi.fn()
    const fakeDialog = createFakeDialog()
    const focus = vi.fn()
    hooks.slots[0] = { current: fakeDialog }
    hooks.slots[1] = { current: { focus } }

    const first = render('noise', onClose)
    first.closeBtn!.props.onClick!({})
    expect(fakeDialog.close).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)

    render(null, onClose)
    expect(fakeDialog.open).toBe(false)

    // Reopening a new topic re-calls showModal and allows dismissing again.
    const second = render('tts', onClose)
    expect(fakeDialog.showModal).toHaveBeenCalledTimes(2)
    expect(fakeDialog.open).toBe(true)
    expect(focus).toHaveBeenCalledTimes(2)

    second.closeBtn!.props.onClick!({})
    expect(onClose).toHaveBeenCalledTimes(2)

    // If unmounted while open, cleanup closes the native dialog.
    render('noise', onClose)
    expect(fakeDialog.open).toBe(true)
    unmount()
    expect(fakeDialog.open).toBe(false)
  })

  it('renders nothing during SSR when closed and renders a <dialog> with topic copy when open', () => {
    expect(renderToStaticMarkup(<ShowcaseSettingsInfoDialog topic={null} onClose={() => undefined} />)).toBe('')
    const markup = renderToStaticMarkup(<ShowcaseSettingsInfoDialog topic="noise" onClose={() => undefined} />)
    expect(markup).toContain('<dialog class="showcase-setting-info-overlay"')
    expect(markup).toContain('aria-labelledby="showcase-setting-info-title"')
    expect(markup).toContain('设备模式')
  })

  it.each(['en', 'de', 'id', 'tr'] as const)('explains the settings in %s, without Chinese text', (language) => {
    hooks.language = language
    for (const [topic, duo] of [['noise', false], ['noise', true], ['translation', true], ['tts', false]] as const) {
      const markup = renderToStaticMarkup(<>
        <ShowcaseSettingsInfoButton topic={topic} onOpen={() => undefined} />
        <ShowcaseSettingsInfoDialog topic={topic} onClose={() => undefined} duo={duo} />
      </>)
      // The CSS selects columns by their Chinese data-column names.
      expect(markup.replace(/ data-column="[^"]*"/g, '')).not.toMatch(/\p{Script=Han}|[{}（）]/u)
    }
  })

  it('marks the recommended option and keeps the CSS column names', () => {
    hooks.language = 'en'
    const markup = renderToStaticMarkup(<ShowcaseSettingsInfoDialog topic="noise" onClose={() => undefined} />)
    expect(markup).toContain('<th scope="row">Headset microphone (recommended)</th>')
    expect(markup).toContain('<th scope="col" data-column="场景">When to use</th>')
    // The stacked layout hides the header row, so every cell names its column.
    expect(markup).toContain('<span class="showcase-setting-info-label">Equipment</span>Wired or Bluetooth headphones')
  })
})
