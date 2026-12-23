import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

/*
 * POST /api/chat end to end, with the Nitro helpers stubbed, the data sources mocked and a fake
 * Workers AI binding. No network: OpenAI and Gemini have no key, Supabase is a fake client.
 */

const inserted: Record<string, unknown>[] = []

vi.mock('../server/utils/portfolio', async () => {
  const { DEFAULT_CONTENT, DEFAULT_EXPERIENCES, clone } = await import('#shared/siteContent')
  const { contentKm, POSTS, PROJECTS } = await import('./helpers/chatFixtures')
  return {
    getPortfolioContext: vi.fn(async () => ({
      content: clone(DEFAULT_CONTENT),
      contentKm: contentKm(),
      experiences: clone(DEFAULT_EXPERIENCES),
      projects: clone(PROJECTS),
      posts: clone(POSTS),
      research: [],
    })),
  }
})
vi.mock('../server/utils/llms', () => ({
  collectLlmsInput: vi.fn(async () => ({
    skills: [{ slug: 'nuxt-development', name: 'Nuxt development', description: 'Build Nuxt 4 apps.', category: 'Web' }],
    docs: [],
  })),
}))
vi.mock('../server/utils/githubRepos', async () => {
  const { REPOS } = await import('./helpers/chatFixtures')
  return { loadPublicRepos: vi.fn(async () => REPOS) }
})
vi.mock('../server/utils/siteLocale', () => ({
  getSiteLocale: (event: any) => ({
    locale: event.host.startsWith('km.') ? 'km' : 'en',
    origin: `https://${event.host}`,
    origins: { en: 'https://nhebpanha.cyou', km: 'https://km.nhebpanha.cyou' },
  }),
}))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ from: () => ({ insert: (rows: Record<string, unknown>[]) => { inserted.push(...rows); return Promise.resolve({ error: null }) } }) }),
}))

const config = {
  openaiApiKey: '', openaiModel: '', geminiApiKey: '', workersAiModel: '', supabaseServiceRoleKey: 'service-role',
  public: { supabaseUrl: 'https://db.example.supabase.co', supabaseAnonKey: 'anon', siteUrl: '' },
}

let handler: (event: any) => Promise<any>
beforeAll(async () => {
  vi.stubEnv('OPENAI_API_KEY', '')
  vi.stubEnv('GEMINI_API_KEY', '')
  vi.stubGlobal('defineEventHandler', (fn: unknown) => fn)
  vi.stubGlobal('useRuntimeConfig', () => config)
  vi.stubGlobal('getRequestHeader', (event: any, name: string) => event.headers[name])
  vi.stubGlobal('readBody', async (event: any) => event.body)
  vi.stubGlobal('getRequestHost', (event: any) => event.host)
  vi.stubGlobal('getRequestProtocol', () => 'https')
  vi.stubGlobal('createError', (o: { statusCode: number; statusMessage: string }) => Object.assign(new Error(o.statusMessage), o))
  handler = (await import('../server/api/chat.post')).default as any
})
beforeEach(async () => {
  inserted.length = 0
  ;(await import('../server/utils/chatSemantic')).resetChatSemantic()
})
afterEach(() => vi.restoreAllMocks())

const SESSION = '0f8fad5b-d9cb-469f-a165-70867728950e'
const EMBEDDING_MODEL = '@cf/baai/bge-m3'
/** A text's "meaning" for the fake embedding model: whether it is about delivery. */
const fakeVector = (text: string) => [/driver|delivery|courier/i.test(text) ? 1 : 0, 0.2]
/** Workers AI: `reply` answers the chat models; the embedding model gets vectors, or `embeddings`' error. */
const fakeAi = (reply: (model: string) => unknown, embeddings: 'vectors' | Error = new Error('no embeddings here')) => ({
  run: vi.fn(async (model: string, inputs: any) => {
    if (model === EMBEDDING_MODEL) {
      if (embeddings instanceof Error) throw embeddings
      return { shape: [inputs.text.length, 2], data: inputs.text.map(fakeVector) }
    }
    const out = reply(model)
    if (out instanceof Error) throw out
    return out
  }),
})
const chatCalls = (ai: ReturnType<typeof fakeAi>) => ai.run.mock.calls.filter(([model]) => model !== EMBEDDING_MODEL)
const request = (body: unknown, ai?: ReturnType<typeof fakeAi>, host = 'nhebpanha.cyou', headers: Record<string, string> = {}) => ({
  host, headers, body, waitUntil: vi.fn(), context: ai ? { cloudflare: { env: { AI: ai } } } : {},
})

describe('POST /api/chat', () => {
  it('asks Workers AI in Khmer with the matching details and the conversation, then cleans the reply', async () => {
    const ai = fakeAi(() => ({ response: '**ត្រូវហើយ** Panha ចេះ Laravel។ មើល https://evil.example.com/x និង https://km.nhebpanha.cyou/#skills' }))
    const event = request({
      prompt: 'តើ Panha ចេះ Laravel ទេ?',
      history: [
        { role: 'model', parts: [{ text: 'សួស្តី! ខ្ញុំជាជំនួយការ AI របស់ Panha។' }] },
        { role: 'user', parts: [{ text: 'សួស្តី' }] },
        { role: 'model', parts: [{ text: 'សួស្តី! តើខ្ញុំអាចជួយអ្វីបាន?' }] },
      ],
      sessionId: SESSION,
    }, ai, 'km.nhebpanha.cyou')

    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const res = await handler(event)

    expect(res.responseText).toBe('ត្រូវហើយ Panha ចេះ Laravel។ មើល និង https://km.nhebpanha.cyou/#skills')
    // The AI gave no follow-up questions: Khmer ones from the portfolio.
    expect(res.suggestions).toHaveLength(3)
    expect(res.suggestions[0]).toMatch(/^តើ Panha /)
    expect(Object.keys(res)).toEqual(['responseText', 'suggestions'])
    const [, inputs] = chatCalls(ai)[0]!
    expect(inputs.max_tokens).toBe(520)
    const messages = inputs.messages as { role: string; content: string }[]
    expect(messages.map(m => m.role)).toEqual(['system', 'user', 'assistant', 'user'])
    expect(messages[3]!.content).toBe('តើ Panha ចេះ Laravel ទេ?')
    expect(messages[0]!.content).toContain('Backend skills: Laravel (REST APIs)')
    expect(messages[0]!.content).toContain('Reply in natural, polite Khmer.')
    expect(messages[0]!.content).toContain('https://km.nhebpanha.cyou/#contact')
    expect(inserted).toEqual([{ user_prompt: 'តើ Panha ចេះ Laravel ទេ?', bot_response: res.responseText, session_id: SESSION }])
    expect(event.waitUntil).toHaveBeenCalled()
  })

  it('answers from the portfolio when every AI model fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ai = fakeAi(() => new Error('daily free allocation used up'))
    const res = await handler(request({ prompt: 'Does he know Laravel?', history: [] }, ai))
    expect(chatCalls(ai)).toHaveLength(2)
    expect(chatCalls(ai)[0]![1].max_tokens).toBe(340)
    expect(res.responseText).toMatch(/^Yes\. Laravel is one of Panha's Backend skills/)
  })

  it('shows the follow-up questions the AI ends with as buttons, not in the reply', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ai = fakeAi(() => ({ response: 'Panha builds Flutter apps and Laravel APIs. https://nhebpanha.cyou/#skills\n\nFOLLOW_UPS: What projects has he built? | Where has he worked? | See https://evil.example.com?' }))
    const res = await handler(request({ prompt: 'What are his skills?' }, ai))
    expect(res.responseText).toBe('Panha builds Flutter apps and Laravel APIs. https://nhebpanha.cyou/#skills')
    expect(res.suggestions).toEqual(['What projects has he built?', 'Where has he worked?'])
    expect(inserted[0]!.bot_response).toBe(res.responseText)
  })

  it('gives the AI the details closest in meaning when the words match nothing', async () => {
    const ai = fakeAi(() => ({ response: 'RED ANT Driver is the app for couriers.' }), 'vectors')
    const res = await handler(request({ prompt: 'Anything for couriers?' }, ai))
    expect(res.responseText).toBe('RED ANT Driver is the app for couriers.')
    const system = chatCalls(ai)[0]![1].messages[0].content as string
    expect(system.split('DETAILS FOR THIS QUESTION')[1]).toContain('Project RED ANT Driver (Delivery App)')
    expect(system).toMatch(/^You are Panha AI/)
    expect(ai.run.mock.calls.some(([model, inputs]) => model === EMBEDDING_MODEL && inputs.text[0] === 'Anything for couriers?')).toBe(true)

    // Without the embedding model, the words alone find nothing to send.
    ;(await import('../server/utils/chatSemantic')).resetChatSemantic()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const wordsOnly = fakeAi(() => ({ response: 'I have no details on that.' }))
    await handler(request({ prompt: 'Anything for couriers?' }, wordsOnly))
    expect(chatCalls(wordsOnly)[0]![1].messages[0].content).not.toContain('Project RED ANT Driver (Delivery App)')
  })

  it('falls back when the AI reply is only a made-up link', async () => {
    const res = await handler(request({ prompt: 'How can I contact him?' }, fakeAi(() => ({ response: 'https://fake.example.com' }))))
    expect(res.responseText).toMatch(/^You can reach Panha by email at nhebpanha78@gmail\.com/)
  })

  it('does not call the AI when AI replies are turned off in /admin', async () => {
    const { getPortfolioContext } = await import('../server/utils/portfolio')
    const ctx = await getPortfolioContext({} as any)
    vi.mocked(getPortfolioContext).mockResolvedValueOnce({ ...ctx, content: { ...ctx.content, chatbot: { ...ctx.content.chatbot, ai_enabled: false } } })
    const ai = fakeAi(() => ({ response: 'from the AI' }))
    const res = await handler(request({ prompt: 'What projects have you built?' }, ai))
    expect(ai.run).not.toHaveBeenCalled()
    expect(res.responseText).toMatch(/^Panha's projects include:/)
    expect(res.suggestions).toEqual(['Tell me more about RED ANT Express', "What is on Panha's GitHub?", "What are Panha's main skills?"])
  })

  it('greets in the site\'s language when there is no question', async () => {
    expect((await handler(request({ prompt: '   ' }, undefined, 'km.nhebpanha.cyou'))).responseText).toMatch(/^សួស្តី!/)
    expect((await handler(request({}))).responseText).toMatch(/^Hi! I'm Panha's assistant/)
  })

  it('refuses an oversized request before reading it', async () => {
    await expect(handler(request({ prompt: 'x' }, undefined, 'nhebpanha.cyou', { 'content-length': '100000' }))).rejects.toMatchObject({ statusCode: 413 })
  })

  it('does not wait more than a moment for a slow skills registry', async () => {
    const { collectLlmsInput } = await import('../server/utils/llms')
    vi.mocked(collectLlmsInput).mockReturnValueOnce(new Promise(() => {}))
    const started = Date.now()
    const res = await handler(request({ prompt: 'What agent skills has he published?' }))
    expect(Date.now() - started).toBeLessThan(4000)
    expect(res.responseText).toContain('https://skill.nhebpanha.cyou')
  })
})
