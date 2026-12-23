import { GoogleGenerativeAI } from '@google/generative-ai'
import { createClient } from '@supabase/supabase-js'
import { docsOrigin, skillsOrigin } from '#shared/locale'
import {
  buildChatKnowledge,
  buildChatSystemPrompt,
  chatFallbackReply,
  chatFollowUps,
  chatSearchQuery,
  cleanChatReply,
  cleanChatText,
  conversationLanguage,
  retrieveChatContext,
  sanitizeChatHistory,
  splitChatSuggestions,
  type ChatSources,
} from '../utils/chatKnowledge'
import { semanticChunkScores } from '../utils/chatSemantic'
import { loadPublicRepos } from '../utils/githubRepos'
import { collectLlmsInput } from '../utils/llms'
import { getPortfolioContext } from '../utils/portfolio'
import { getSiteLocale } from '../utils/siteLocale'
import { WORKERS_AI_MODELS, askWorkersAi, workersAiBinding, type AiChatMessage } from '../utils/workersAi'

/**
 * Portfolio chatbot ("<first name> AI").
 * Knowledge comes live from Supabase (profile, about, skills, experience, education, projects,
 * blog, research, chatbot settings, Khmer translations), the agent-skills registry, the docs
 * and the owner's public GitHub repositories. Edits made in /admin reach the bot within a
 * minute. Each message sends the AI only the parts that match it by words and, on Cloudflare,
 * by meaning (server/utils/chatKnowledge.ts, server/utils/chatSemantic.ts).
 * Answer order: OpenAI -> Gemini (each only with a key) -> Cloudflare Workers AI (no key,
 * only on Cloudflare) -> built-in answers from the same knowledge (always replies).
 * Response: { responseText, suggestions } where suggestions are 0-3 follow-up questions.
 */
// A full request (the history and the prompt, 1,000 characters each, Khmer at 3 bytes a
// character) is under 40 KB; refuse anything far bigger before parsing it.
const MAX_BODY_BYTES = 64 * 1024
const MAX_PROMPT = 1000
/** The skills registry and docs may hold up a reply this long at most; they keep loading in the background. */
const SOURCE_TIMEOUT_MS = 2_500
/** Longest reply in tokens, follow-up questions included: Khmer needs more tokens than English for the same answer. */
const MAX_TOKENS = { en: 340, km: 520 } as const

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  if (Number(getRequestHeader(event, 'content-length') || 0) > MAX_BODY_BYTES) {
    throw createError({ statusCode: 413, statusMessage: 'Payload too large' })
  }
  const body = await readBody(event).catch(() => null)
  // Anonymous per-browser chat id, so admin replies reach the right visitor.
  const sessionId = typeof body?.sessionId === 'string' && /^[A-Za-z0-9-]{20,64}$/.test(body.sessionId) ? body.sessionId : null
  const site = getSiteLocale(event)

  const ctx = await getPortfolioContext(event)
  // Keep requests small so a single visitor can't run up the AI bill.
  const prompt = cleanChatText(body?.prompt, MAX_PROMPT)
  if (!prompt) {
    return { responseText: (site.locale === 'km' ? ctx.contentKm : ctx.content).chatbot.greeting }
  }

  // Conversation so far (the client sends Gemini-style { role, parts }), trimmed and made consistent.
  const history = sanitizeChatHistory(body?.history)
  const lang = conversationLanguage(prompt, history, site.locale)

  // The registry, docs and GitHub only add detail: a slow one doesn't hold up the reply.
  let timer: ReturnType<typeof setTimeout> | undefined
  const llmsJob = collectLlmsInput(event).catch(() => null)
  try { event.waitUntil?.(llmsJob) } catch { /* not supported here */ }
  const [llms, repos] = await Promise.all([
    Promise.race([llmsJob, new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), SOURCE_TIMEOUT_MS) })]).finally(() => clearTimeout(timer)),
    loadPublicRepos(event, ctx.content.profile.github_url).catch(() => []),
  ])

  const current = {
    host: getRequestHost(event, { xForwardedHost: true }),
    protocol: getRequestProtocol(event, { xForwardedProto: true }) + ':',
  }
  const siteUrl = (config.public.siteUrl as string) || undefined
  const sources: ChatSources = {
    content: ctx.content,
    contentKm: ctx.contentKm,
    experiences: ctx.experiences,
    projects: ctx.projects,
    posts: ctx.posts,
    research: ctx.research,
    agentSkills: llms?.skills ?? [],
    docs: llms?.docs ?? [],
    repos,
    origins: {
      site: site.origins[lang],
      en: site.origins.en,
      km: site.origins.km,
      skills: skillsOrigin(current, siteUrl),
      docs: docsOrigin(current, siteUrl),
    },
  }
  const knowledge = buildChatKnowledge(sources, lang)
  const aiEnabled = ctx.content.chatbot.ai_enabled !== false
  const workersAi = workersAiBinding(event)
  // On Cloudflare, also find the parts closest in meaning (any wording, English or Khmer).
  const searchQuery = aiEnabled && workersAi ? chatSearchQuery(knowledge, prompt, history) : ''
  const semantic = searchQuery
    ? await semanticChunkScores(workersAi!, knowledge, searchQuery, job => event.waitUntil?.(job)).catch(() => undefined)
    : undefined
  const retrieval = retrieveChatContext(knowledge, prompt, history, undefined, semantic)
  const systemPrompt = buildChatSystemPrompt(knowledge, retrieval, knowledge.content.chatbot.instructions)
  const maxTokens = MAX_TOKENS[lang]

  let finalResponse = ''
  let source: 'openai' | 'gemini' | 'workers-ai' | 'built-in' = 'built-in'
  let aiError = aiEnabled ? '' : 'AI replies are turned off in /admin -> Website -> Chatbot'

  const chatMessages: AiChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...history.map(m => ({ role: m.role === 'model' ? 'assistant' as const : 'user' as const, content: m.text })),
    { role: 'user', content: prompt }
  ]

  // 1. OpenAI (preferred when NUXT_OPENAI_API_KEY is set)
  const openaiKey = ((config.openaiApiKey as string) || process.env.OPENAI_API_KEY || '').trim()
  if (aiEnabled && openaiKey) {
    const configured = ((config.openaiModel as string) || '').trim()
    const candidateModels = [...new Set([configured, 'gpt-4.1-mini', 'gpt-4o-mini'].filter(Boolean))]

    for (const model of candidateModels) {
      try {
        const res: any = await $fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${openaiKey}` },
          body: {
            model,
            max_tokens: maxTokens,
            temperature: 0.5,
            messages: chatMessages
          },
          timeout: 20000
        })
        finalResponse = res?.choices?.[0]?.message?.content?.trim() || ''
        if (finalResponse) { source = 'openai'; break }
      } catch (err: any) {
        const status = err?.response?.status || err?.statusCode
        aiError = `OpenAI ${model}: ${status ?? 'network'} ${err?.data?.error?.message || err?.message || ''}`.trim()
        console.warn(aiError)
        // A bad key or no credit won't be fixed by trying another model.
        if (status === 401 || status === 429) break
      }
    }
  }

  // 2. Gemini (backup)
  const geminiKey = ((config.geminiApiKey as string) || process.env.GEMINI_API_KEY || '').trim()
  if (aiEnabled && !finalResponse && geminiKey) {
    const genAI = new GoogleGenerativeAI(geminiKey)
    // The history already starts with a visitor turn, as Gemini requires.
    const geminiHistory = history.map(m => ({ role: m.role, parts: [{ text: m.text }] }))

    for (const modelName of ['gemini-2.5-flash', 'gemini-flash-latest']) {
      try {
        // Same reply cap as OpenAI and Workers AI, so one request can't run up a long, costly answer.
        const model = genAI.getGenerativeModel({ model: modelName, systemInstruction: systemPrompt, generationConfig: { maxOutputTokens: maxTokens, temperature: 0.5 } })
        const result = await model.startChat({ history: geminiHistory }).sendMessage(prompt)
        finalResponse = result.response.text()?.trim() || ''
        if (finalResponse) { source = 'gemini'; break }
      } catch (err: any) {
        aiError = `Gemini ${modelName}: ${err?.message || err}`
        console.warn(aiError)
      }
    }
  }

  // 3. Cloudflare Workers AI: needs no key, only the AI binding in wrangler.jsonc (absent in `nuxt dev`)
  if (aiEnabled && !finalResponse && workersAi) {
    const configured = ((config.workersAiModel as string) || '').trim()
    const result = await askWorkersAi(workersAi, chatMessages, [...new Set([configured, ...WORKERS_AI_MODELS].filter(Boolean))], undefined, maxTokens)
    if (result.text) {
      finalResponse = result.text
      source = 'workers-ai'
    } else {
      aiError = result.error
    }
  }

  // The follow-up questions the AI ended with; then plain text for the chat window, without
  // links the AI made up.
  let aiSuggestions: string[] = []
  if (finalResponse) {
    const split = splitChatSuggestions(finalResponse)
    aiSuggestions = split.suggestions
    finalResponse = cleanChatReply(split.text, knowledge)
  }

  // 4. Built-in answers from the same knowledge (no AI needed)
  if (!finalResponse) {
    finalResponse = chatFallbackReply(knowledge, retrieval)
    source = 'built-in'
    aiSuggestions = []
  }
  const suggestions = chatFollowUps(knowledge, retrieval, history, prompt, aiSuggestions)

  if (aiEnabled && !openaiKey && !geminiKey && !workersAi && !aiError) {
    aiError = 'No AI here: Workers AI only runs on Cloudflare. For `nuxt dev`, set NUXT_OPENAI_API_KEY or NUXT_GEMINI_API_KEY, then restart the dev server.'
  }

  // 5. Log the conversation for /admin -> Chat logs. waitUntil keeps the insert running on
  // Cloudflare after the reply has been sent.
  const supabaseUrl = config.public.supabaseUrl as string
  const supabaseKey = (config.supabaseServiceRoleKey || config.public.supabaseAnonKey) as string
  if (supabaseUrl?.startsWith('http') && supabaseKey) {
    try {
      const insert = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } })
        .from('chat_logs')
        .insert([{ user_prompt: prompt, bot_response: finalResponse, session_id: sessionId }])
        .then(({ error }) => { if (error) console.warn('Supabase chat_logs insert:', error.message) })
      try { event.waitUntil?.(Promise.resolve(insert).catch(() => {})) } catch { /* not supported here */ }
    } catch {
      /* ignore logging errors */
    }
  }

  // In development only, report which AI answered, why it fell back and what it was given. Never sent in production.
  return import.meta.dev
    ? {
        responseText: finalResponse,
        suggestions,
        source,
        aiError: source === 'built-in' ? aiError : undefined,
        debug: {
          lang, topics: retrieval.topics, primary: retrieval.primary, unknown: retrieval.unknownTerms, semantic: retrieval.semantic,
          chunks: retrieval.ranked.map(s => (s.similarity === undefined ? s.chunk.id : `${s.chunk.id} (${s.similarity.toFixed(2)})`)),
          promptChars: systemPrompt.length,
        },
      }
    : { responseText: finalResponse, suggestions }
})
