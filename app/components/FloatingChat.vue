<template>
  <div class="fixed bottom-6 right-6 z-[100] flex flex-col items-end pointer-events-none font-body">
    <!-- Chat Window -->
    <Transition name="chat-window">
      <div v-if="isOpen" class="chat-container mb-4 pointer-events-auto">

        <!-- Header -->
        <div class="chat-header glass-divider flex items-center justify-between border-b px-4 py-3">
          
          
          <div class="flex items-center gap-3">
            <div class="h-10 w-10 shrink-0">
              <ChatPortraitAvatar />
            </div>
            <div>
              <h3 class="text-sm font-semibold text-on-surface">{{ bot.title }}</h3>
              <div class="flex items-center gap-1.5">
                <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                <span class="text-xs text-on-surface-variant">{{ hasAdminReply ? t('chat.statusOwner', { name: ownerName }) : t('chat.status') }}</span>
              </div>
            </div>
          </div>

          <button @click="isOpen = false" class="flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-white/30 hover:text-on-surface dark:hover:bg-white/10" :aria-label="t('chat.close')">
            <span class="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <!-- Quick Suggestions Bar -->
        <div class="glass-divider flex gap-1.5 overflow-x-auto border-b px-3 py-2 custom-scrollbar">
          <button v-for="chip in bot.suggestions" :key="chip.label" :disabled="isTyping" @click="sendQuick(chip)"
                  class="glass-chip whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium text-on-surface-variant transition-colors hover:border-primary/50 hover:text-on-surface">
            {{ chip.label }}
          </button>
        </div>

        <!-- Messages Area -->
        <div ref="messageContainer" class="messages flex-1 overflow-y-auto p-4 space-y-3.5 custom-scrollbar">
          <!-- New messages glide in; ones already there when the window opens don't animate. -->
          <TransitionGroup name="msg" tag="div" class="space-y-3.5">
          <div v-for="(msg, index) in displayMessages" :key="msg.id || index"
               :class="['flex flex-col', msg.role === 'user' ? 'items-end' : 'items-start']">
            <span v-if="msg.role === 'admin'" class="bubble-label inline-flex items-center gap-1.5">
              <img src="/image/panha_avatar.jpg" alt="" class="h-4 w-4 rounded-full object-cover" />
              {{ ownerName }}
              <span class="rounded-full bg-emerald-500/15 px-1.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">{{ t('chat.live') }}</span>
            </span>
            <span v-else class="bubble-label">
              {{ msg.role === 'user' ? t('chat.you') : t('chat.assistantShort', { name: ownerName }) }}
            </span>
            <div :class="[
              'bubble text-xs leading-relaxed shadow-sm whitespace-pre-line',
              msg.role === 'user' ? 'bubble-user' : msg.role === 'admin' ? 'bubble-admin' : 'bubble-bot'
            ]">
              <!-- Links in replies become real links; the text is never parsed as HTML. -->
              <template v-if="msg.role === 'user'">{{ msg.content }}</template>
              <template v-else>
                <template v-for="(part, i) in splitChatLinks(msg.content)" :key="i">
                  <a v-if="part.href" :href="part.href" class="chat-link"
                     v-bind="isExternal(part.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {}">{{ part.text }}</a>
                  <template v-else>{{ part.text }}</template>
                </template>
              </template>
            </div>
            <!-- Follow-up questions under the latest reply: tap to ask. -->
            <div v-if="msg.suggestions?.length && index === displayMessages.length - 1 && !isTyping"
                 class="mt-2 flex max-w-[85%] flex-wrap gap-1.5" role="group" :aria-label="t('chat.followUps')">
              <button v-for="q in msg.suggestions" :key="q" type="button" @click="sendQuick({ question: q })"
                      class="glass-chip rounded-full px-3 py-1 text-left text-xs font-medium text-on-surface-variant transition-colors hover:border-primary/50 hover:text-on-surface">
                {{ q }}
              </button>
            </div>
          </div>
          </TransitionGroup>

          <!-- Typing Indicator -->
          <Transition name="msg">
          <div v-if="isTyping" class="flex flex-col items-start">
            <span class="bubble-label">{{ t('chat.assistantShort', { name: ownerName }) }}</span>
            <div class="bubble bubble-bot flex gap-1.5 shadow-sm">
              <span class="dot-bounce" style="animation-delay: 0s"></span>
              <span class="dot-bounce" style="animation-delay: 0.18s"></span>
              <span class="dot-bounce" style="animation-delay: 0.36s"></span>
            </div>
          </div>
          </Transition>
        </div>

        <!-- Input Field -->
        <div class="chat-footer glass-divider border-t p-3">
          <form @submit.prevent="handleSend" class="relative group">
            <!-- Libraries.dev Voice: the glow along the input's bottom edge rises as the visitor
                 types and gathers into a sweeping beam while the reply is on its way. -->
            <VoiceBeam :level="typingMeter" :processing="isTyping">
              <input v-model="input"
                     type="text"
                     :placeholder="t('chat.inputPlaceholder')" :aria-label="t('contact.message')"
                     class="chat-input"
                     :disabled="isTyping"
                     @input="onType" />
            </VoiceBeam>
            <button type="submit"
                    class="send-button" :aria-label="t('chat.send')"
                    :disabled="!input.trim() || isTyping">
              <span class="material-symbols-outlined text-xs">send</span>
            </button>
          </form>
        </div>
      </div>
    </Transition>

    <!-- Floating Trigger FAB -->
    <button @click="isOpen = !isOpen" 
            class="pointer-events-auto relative h-16 w-16 rounded-full transition-transform duration-300 hover:scale-105 active:scale-95"
            :aria-label="isOpen ? t('chat.close') : t('chat.openShort')" :aria-expanded="isOpen">

      <!-- The assistant portrait always stays as the button; it turns to face the cursor -->
      <span class="absolute inset-0">
        <ChatPortraitAvatar float aria-hidden="true" />
      </span>

      <!-- New replies from the owner while the chat is closed -->
      <span
        v-if="!isOpen && unreadReplies"
        class="absolute -right-0.5 -top-0.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-bold text-white shadow-lg ring-2 ring-background"
        :aria-label="t('chat.newMessages', { n: unreadReplies })"
      >{{ unreadReplies }}</span>

      <!-- Small close badge while the chat is open -->
      <span
        aria-hidden="true"
        class="glass-badge absolute -right-0.5 -top-0.5 flex h-6 w-6 items-center justify-center rounded-full text-on-surface transition-all duration-300"
        :class="isOpen ? 'scale-100 opacity-100' : 'scale-0 opacity-0'"
      >
        <span class="material-symbols-outlined text-[14px]">close</span>
      </span>
    </button>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useSiteContent } from '~/composables/useSiteContent'
import { useI18n } from '~/composables/useI18n'
import { useSupabase } from '~/composables/useSupabase'
import { splitChatLinks } from '#shared/chatLinks'
import { typingLevel } from '~/utils/voiceGlow/options'

const isOpen = ref(false)
// Links to this site's own pages open in place (a #section scrolls); others open in a new tab.
const isExternal = (href) => {
  if (!href.startsWith('http')) return false
  try { return new URL(href).origin !== window.location.origin } catch { return true }
}
const input = ref('')
const isTyping = ref(false)
const messageContainer = ref(null)

// Drives the voice glow under the input: each key press nudges it up and it settles after.
// The glow reads 1 as a loud voice, so typing stays at a murmur and the text stays readable.
// Read every frame by the glow, so it lives outside Vue's reactivity.
let typingPeak = 0
let typedAt = 0
const typingMeter = () => typingLevel(typingPeak, performance.now() - typedAt)
const onType = () => {
  typingPeak = Math.min(0.35, typingMeter() + 0.12)
  typedAt = performance.now()
}

// Title, greeting and suggestion buttons are edited in /admin -> Website -> Chatbot.
const { content, load } = useSiteContent()
const { t } = useI18n()
load()
const bot = computed(() => content.value.chatbot)
const ownerName = computed(() => content.value.profile.name.trim().split(/\s+/).pop() || 'Owner')

// The greeting is always the first bubble, so it updates when content loads.
// Roles: user (visitor), assistant (AI/bot), admin (live reply from the owner).
const messages = ref([])
const displayMessages = computed(() => [{ role: 'assistant', content: bot.value.greeting }, ...messages.value])
const hasAdminReply = computed(() => messages.value.some(m => m.role === 'admin'))

/* -------- Conversation memory + live replies from the owner (/admin) -------- */
const STORAGE_KEY = 'portfolio-chat-v1'
const sessionId = ref('')
const lastReplyAt = ref('1970-01-01T00:00:00Z')
const unreadReplies = ref(0)
const { getClient } = useSupabase()
let pollTimer

const save = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      sessionId: sessionId.value,
      lastReplyAt: lastReplyAt.value,
      messages: messages.value.slice(-60)
    }))
  } catch { /* storage unavailable: chat still works for this page view */ }
}

const restore = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
    if (saved?.sessionId) sessionId.value = saved.sessionId
    if (saved?.lastReplyAt) lastReplyAt.value = saved.lastReplyAt
    if (Array.isArray(saved?.messages)) messages.value = saved.messages
  } catch { /* ignore */ }
  if (!sessionId.value) {
    sessionId.value = (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`)
  }
}

// Ask Supabase for new replies to this visitor's session (only after they've said something).
const checkReplies = async () => {
  if (!messages.value.some(m => m.role === 'user')) return
  const client = getClient()
  if (!client) return
  try {
    const { data, error } = await client.rpc('get_chat_replies', { p_session: sessionId.value, p_since: lastReplyAt.value })
    if (error || !data?.length) return
    const known = new Set(messages.value.filter(m => m.id).map(m => m.id))
    const fresh = data.filter(r => !known.has(r.id))
    if (!fresh.length) return
    for (const r of fresh) messages.value.push({ role: 'admin', content: r.message, id: r.id, at: r.created_at })
    lastReplyAt.value = data[data.length - 1].created_at
    if (!isOpen.value) unreadReplies.value += fresh.length
    save()
    scrollToBottom()
  } catch { /* offline: try again next round */ }
}

// Check more often while the chat is open.
const schedulePolling = () => {
  clearInterval(pollTimer)
  pollTimer = setInterval(checkReplies, isOpen.value ? 8000 : 30000)
}

onMounted(() => {
  restore()
  checkReplies()
  schedulePolling()
  document.addEventListener('visibilitychange', onVisible)
})
onBeforeUnmount(() => {
  clearInterval(pollTimer)
  document.removeEventListener('visibilitychange', onVisible)
})
const onVisible = () => { if (document.visibilityState === 'visible') checkReplies() }

const sendQuick = (chip) => {
  if (isTyping.value) return
  input.value = chip.question || chip.label
  handleSend()
}

const handleSend = async () => {
  const prompt = input.value.trim()
  if (!prompt) return

  messages.value.push({ role: 'user', content: prompt })
  input.value = ''
  isTyping.value = true
  scrollToBottom()

  try {
    const history = displayMessages.value.slice(0, -1).map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }]
    }))

    const data = await $fetch('/api/chat', {
      method: 'POST',
      body: { prompt, history, sessionId: sessionId.value }
    })

    // Up to three follow-up questions, shown as buttons under the reply.
    const suggestions = Array.isArray(data.suggestions)
      ? data.suggestions.filter(q => typeof q === 'string' && q.trim()).slice(0, 3)
      : []
    messages.value.push({ role: 'assistant', content: data.responseText, suggestions })
  } catch {
    messages.value.push({ role: 'assistant', content: t('chat.error') })
  } finally {
    isTyping.value = false
    save()
    scrollToBottom()
  }
}

// Glide to the newest message (instant when the window first opens).
const scrollToBottom = async (smooth = true) => {
  await nextTick()
  const el = messageContainer.value
  if (!el) return
  el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'instant' })
}

watch(isOpen, (open) => {
  if (open) {
    unreadReplies.value = 0
    scrollToBottom(false)
    checkReplies()
  }
  schedulePolling()
})
</script>

<style scoped>
.chat-container {
  width: min(360px, calc(100vw - 2rem));
  height: 500px;
  max-height: calc(100vh - 140px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 20px;
  color: rgb(var(--text-rgb));
  /* Frosted glass */
  background:
    radial-gradient(120% 80% at 0% 0%, rgb(var(--accent-rgb) / 0.16), transparent 60%),
    radial-gradient(100% 70% at 100% 100%, rgb(var(--accent-rgb) / 0.12), transparent 60%),
    rgb(255 255 255 / 0.55);
  -webkit-backdrop-filter: blur(22px) saturate(160%);
  backdrop-filter: blur(22px) saturate(160%);
  border: 1px solid rgb(255 255 255 / 0.6);
  box-shadow:
    0 24px 60px -12px rgb(15 23 42 / 0.35),
    inset 0 1px 0 rgb(255 255 255 / 0.7);
}
.dark .chat-container {
  background:
    radial-gradient(120% 80% at 0% 0%, rgb(var(--accent-rgb) / 0.18), transparent 60%),
    radial-gradient(100% 70% at 100% 100%, rgb(var(--accent-rgb) / 0.12), transparent 60%),
    rgb(24 24 27 / 0.55);
  border-color: rgb(255 255 255 / 0.12);
  box-shadow:
    0 24px 60px -12px rgb(0 0 0 / 0.6),
    inset 0 1px 0 rgb(255 255 255 / 0.08);
}

.glass-divider { border-color: rgb(255 255 255 / 0.45); }
.dark .glass-divider { border-color: rgb(255 255 255 / 0.08); }

.glass-chip {
  border: 1px solid rgb(255 255 255 / 0.6);
  background: rgb(255 255 255 / 0.4);
}
.dark .glass-chip {
  border-color: rgb(255 255 255 / 0.12);
  background: rgb(255 255 255 / 0.05);
}

.glass-badge {
  background: rgb(255 255 255 / 0.7);
  border: 1px solid rgb(255 255 255 / 0.8);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 12px -2px rgb(15 23 42 / 0.3);
}
.dark .glass-badge {
  background: rgb(39 39 42 / 0.7);
  border-color: rgb(255 255 255 / 0.15);
}

.bubble {
  max-width: 85%;
  padding: 0.6rem 0.85rem;
  border-radius: 14px;
  font-size: 0.85rem;
  line-height: 1.5;
}

.bubble-user {
  background: rgb(var(--accent-rgb));
  color: #fff;
  border-top-right-radius: 4px;
  box-shadow: 0 6px 16px -6px rgb(var(--accent-rgb) / 0.6);
}
.dark .bubble-user {
  color: #09090b;
}

.bubble-bot {
  background: rgb(255 255 255 / 0.6);
  color: rgb(var(--text-rgb));
  border: 1px solid rgb(255 255 255 / 0.7);
  border-top-left-radius: 4px;
}
.dark .bubble-bot {
  background: rgb(255 255 255 / 0.06);
  border-color: rgb(255 255 255 / 0.1);
}

/* Links in replies: accent colour, and long URLs wrap instead of widening the bubble. */
.chat-link {
  color: rgb(var(--accent-rgb));
  font-weight: 500;
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 2px;
  overflow-wrap: anywhere;
}
.chat-link:hover { text-decoration-thickness: 2px; }

/* Live reply from the owner: green tint so it stands out from the AI. */
.bubble-admin {
  background: rgb(16 185 129 / 0.12);
  color: rgb(var(--text-rgb));
  border: 1px solid rgb(16 185 129 / 0.35);
  border-top-left-radius: 4px;
}

.bubble-label {
  margin: 0 6px 3px;
  font-size: 11px;
  font-weight: 500;
  color: rgb(var(--muted-rgb));
}

.chat-input {
  width: 100%;
  padding: 0.65rem 3rem 0.65rem 0.85rem;
  border: 1px solid rgb(255 255 255 / 0.7);
  border-radius: 12px;
  background: rgb(255 255 255 / 0.55);
  color: rgb(var(--text-rgb));
  font-size: 0.875rem;
  outline: none;
}
.dark .chat-input {
  border-color: rgb(255 255 255 / 0.12);
  background: rgb(255 255 255 / 0.05);
}
/* The voice glow's wrapper clips everything outside the input, so the focus ring sits inside. */
.chat-input:focus {
  border-color: rgb(var(--accent-rgb));
  box-shadow: inset 0 0 0 1px rgb(var(--accent-rgb) / 0.5);
}

.send-button {
  position: absolute;
  right: 0.4rem;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: 8px;
  background-color: rgb(var(--accent-rgb));
  color: #fff;
}
.dark .send-button { color: #09090b; }
.send-button:disabled { opacity: 0.4; cursor: not-allowed; }

/* Typing dots: a soft wave instead of a hard bounce. */
.dot-bounce {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgb(var(--muted-rgb));
  animation: typing-wave 1.2s ease-in-out infinite;
}
@keyframes typing-wave {
  0%, 60%, 100% { transform: translateY(0); opacity: 0.45; }
  30% { transform: translateY(-4px); opacity: 1; }
}

/* Chat window: zooms out of the robot button (bottom-right) with a soft spring. */
.chat-container {
  transform-origin: bottom right;
}
.chat-window-enter-active {
  transition:
    opacity 0.28s ease,
    transform 0.42s cubic-bezier(0.22, 1.2, 0.36, 1);
}
.chat-window-leave-active {
  transition:
    opacity 0.18s ease,
    transform 0.22s cubic-bezier(0.4, 0, 1, 1);
}
.chat-window-enter-from,
.chat-window-leave-to {
  opacity: 0;
  transform: translate3d(0, 16px, 0) scale(0.9);
}

/* Messages glide in. */
.msg-enter-active {
  transition:
    opacity 0.3s ease,
    transform 0.38s cubic-bezier(0.22, 1, 0.36, 1);
}
.msg-leave-active {
  transition: opacity 0.15s ease;
}
.msg-enter-from {
  opacity: 0;
  transform: translate3d(0, 10px, 0) scale(0.97);
}
.msg-leave-to {
  opacity: 0;
}
/* User messages grow from the right, others from the left. */
.msg-enter-from.items-end { transform-origin: right bottom; }
.msg-enter-from.items-start { transform-origin: left bottom; }

/* Keep scroll smooth and contained inside the window. */
.messages {
  overscroll-behavior: contain;
  scroll-behavior: smooth;
}

.custom-scrollbar::-webkit-scrollbar { height: 3px; width: 3px; }
.custom-scrollbar::-webkit-scrollbar-thumb { background: rgb(var(--muted-rgb) / 0.4); border-radius: 10px; }
</style>
