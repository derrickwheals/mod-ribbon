import { expect, mock, test } from 'claude-code/testing'

const NOW = Date.parse('2098-12-31T22:00:00Z')
const WINDOWS = [{ kind: 'five_hour', percentUsed: 18 }, { kind: 'seven_day', percentUsed: 1 }]
const PROPS = { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 12, bodyColumns: 80, scroll: { offset: 0, bodyRows: 12 }, view: {} } as const

const start = async ($: any, on: any) => {
  mock.store(on)
  mock.clock(on, { now: NOW })
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 1000000 }, rateLimits: WINDOWS } }))
  on('classic.SessionStart', () => ({}))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.classic.SessionStart({ source: 'resume', seconds_since_last_response: 3 * 86400, context_tokens: 770000, model: 'claude-opus-5-5' })
}

test('outside the terminal the band has no dark fill and paints with theme keys', async ($, on) => {
  await start($, on)
  const band = await $.ui.mount({ plugin: 'ribbon', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  const tree = JSON.stringify(await band.find({ type: 'Box' }))
  expect(tree).not.toContain('#24221c')
  expect(tree).toContain('"color":"text"')
  expect(tree).toContain('"color":"inactive"')
  await band.unmount()
})

test('the drawings carry a light and a dark palette, switched by prefers-color-scheme', async ($, on) => {
  await start($, on)
  const band = await $.ui.mount({ plugin: 'ribbon', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  const svgs = (await band.findAll({ type: 'Svg' })).map(s => String(s.props.source))
  expect(svgs.length).toBeGreaterThan(0)
  for (const src of svgs) {
    expect(src).toContain('@media (prefers-color-scheme: dark)')
    expect(src).not.toMatch(/ (fill|stroke)="#/)
  }
  await band.unmount()
})

test('the terminal keeps the warm dark band', async ($, on) => {
  await start($, on)
  const band = await $.ui.mount({ plugin: 'ribbon', surface: 'terminal', component: 'AbovePrompt', props: PROPS })
  expect(JSON.stringify(await band.find({ type: 'Box' }))).toContain('#24221c')
  await band.unmount()
})

test('on desktop the bars are small fixed-width drawings and the row drops "left"', async ($, on) => {
  await start($, on)
  const band = await $.ui.mount({ plugin: 'ribbon', surface: 'desktop', component: 'AbovePrompt', props: PROPS })
  const bars = (await band.findAll({ type: 'Svg' })).filter(s => String(s.props.alt).endsWith('% left'))
  expect(bars.map(b => b.props.width)).toEqual([48, 48])
  expect(await band.find({ text: ' 99%' })).toBeDefined()
  expect(await band.find({ text: ' 99% left' })).toBeUndefined()
  await band.unmount()
})
