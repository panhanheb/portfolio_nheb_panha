<template>
  <section>
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 class="text-xl font-semibold text-on-surface">Website content</h2>
        <p class="text-sm text-on-surface-variant">Edit the text, links and lists shown on each part of your site.</p>
      </div>

      <!-- Which language you're editing -->
      <div class="inline-flex rounded-lg border border-line bg-surface p-1 text-sm" role="tablist" aria-label="Editing language">
        <button
          v-for="l in langs"
          :key="l.value"
          type="button"
          role="tab"
          :aria-selected="lang === l.value"
          class="flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors"
          :class="lang === l.value ? 'bg-background text-on-surface shadow-sm ring-1 ring-line' : 'text-on-surface-variant hover:text-on-surface'"
          @click="lang = l.value"
        >
          <span :class="{ 'font-khmer': l.value === 'km' }">{{ l.label }}</span>
        </button>
      </div>
    </div>

    <div v-if="lang === 'km'" class="mt-4 flex items-start gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm text-on-surface-variant">
      <span class="material-symbols-outlined text-[20px] text-primary">translate</span>
      <p>
        You're editing the <strong class="text-on-surface">Khmer (ខ្មែរ)</strong> text shown when visitors choose ខ្មែរ.
        Names, emails, links, photos and icons are shared with English, so they're edited in the English tab.
        Anything left untranslated shows in English.
      </p>
    </div>

    <!-- Section switcher -->
    <div class="mt-5 flex flex-wrap gap-1.5" role="tablist" aria-label="Website sections">
      <button
        v-for="s in sections"
        :key="s.key"
        role="tab"
        :aria-selected="active === s.key"
        class="filter-btn inline-flex items-center gap-1.5"
        :class="active === s.key ? 'filter-btn-active' : 'filter-btn-idle'"
        @click="active = s.key"
      >
        <span class="material-symbols-outlined text-[16px]">{{ s.icon }}</span>
        {{ s.label }}
        <span v-if="dirty[s.key]" class="h-1.5 w-1.5 rounded-full bg-amber-500" aria-label="Unsaved changes"></span>
      </button>
    </div>

    <div v-if="loading" class="mt-6 text-sm text-on-surface-variant">Loading…</div>

    <form v-else class="card mt-5 p-5 sm:p-6" @submit.prevent="saveActive">
      <div class="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
        <div>
          <h3 class="font-semibold text-on-surface">{{ current.label }}</h3>
          <p class="text-xs text-on-surface-variant">
            {{ current.where }} ·
            <span v-if="savedAt[`${lang}:${active}`]">Last saved {{ formatDate(savedAt[`${lang}:${active}`]!) }}</span>
            <span v-else>Showing the built-in default text</span>
          </p>
        </div>
        <button type="button" class="text-sm text-on-surface-variant hover:text-primary" @click="resetActive">
          Reset to default
        </button>
      </div>

      <!-- PROFILE -->
      <div v-if="active === 'profile'" class="grid gap-4 sm:grid-cols-2">
        <label v-if="lang === 'en'"><span class="label">Name</span><input v-model="f.profile.name" required class="input" /></label>
        <label><span class="label">Role / title</span><input v-model="f.profile.role" class="input" /></label>
        <label class="sm:col-span-2"><span class="label">Availability badge</span><input v-model="f.profile.availability" class="input" placeholder="Available for freelance and full-time roles" /></label>
        <label><span class="label">Location</span><input v-model="f.profile.location" class="input" /></label>
        <template v-if="lang === 'en'">
        <label><span class="label">Time zone</span><input v-model="f.profile.timezone" class="input" placeholder="UTC+7" /></label>
        <label><span class="label">Email</span><input v-model="f.profile.email" type="email" class="input" /></label>
        <label><span class="label">GitHub URL</span><input v-model="f.profile.github_url" type="url" class="input" /></label>
        <label><span class="label">LinkedIn URL</span><input v-model="f.profile.linkedin_url" type="url" class="input" /></label>
        <label><span class="label">Facebook URL <span class="font-normal text-on-surface-variant">(also used for the Messenger button)</span></span><input v-model="f.profile.facebook_url" type="url" class="input" placeholder="https://www.facebook.com/your.name" /></label>
        <label><span class="label">Telegram username</span><input v-model="f.profile.telegram" class="input" placeholder="panhanheb" /></label>
        </template>
        <div v-if="lang === 'en'" class="sm:col-span-2">
          <span class="label">Portrait photo <span class="font-normal text-on-surface-variant">(square works best, shown in the hero)</span></span>
          <AdminImageUpload v-model="f.profile.portrait_url" folder="profile" aspect="square" />
        </div>
      </div>

      <!-- HERO -->
      <div v-else-if="active === 'hero'" class="space-y-5">
        <label class="block"><span class="label">Introduction</span><textarea v-model="f.hero.intro" rows="4" class="input"></textarea></label>
        <div>
          <span class="label">Quick facts <span class="font-normal text-on-surface-variant">(under the intro)</span></span>
          <AdminListEditor :fixed="lang === 'km'" v-model="f.hero.facts" :fields="[{ key: 'label', label: 'Label' }, { key: 'value', label: 'Value' }]" add-label="Add fact" />
        </div>
        <p class="text-xs text-on-surface-variant">Name, role, availability and photo are edited under <button type="button" class="text-primary hover:underline" @click="active = 'profile'">Profile</button>.</p>
      </div>

      <!-- ABOUT -->
      <div v-else-if="active === 'about'" class="space-y-5">
        <label class="block"><span class="label">Heading</span><input v-model="f.about.title" class="input" /></label>
        <div>
          <span class="label">Paragraphs</span>
          <AdminListEditor :fixed="lang === 'km'" v-model="f.about.paragraphs" multiline add-label="Add paragraph" />
        </div>
        <div v-if="lang === 'en'">
          <span class="label">Core stack chips</span>
          <AdminListEditor v-model="f.about.core_stack" :fields="iconItemFields" add-label="Add technology" />
        </div>
        <div>
          <span class="label">Service cards</span>
          <AdminListEditor :fixed="lang === 'km'"
            v-model="f.about.services"
            :fields="[{ key: 'title', label: 'Title' }, { key: 'icon', label: 'Icon', placeholder: 'smartphone', type: 'symbol' }, { key: 'body', label: 'Description', type: 'textarea' }]"
            add-label="Add service"
          />
          <p class="mt-1 text-xs text-on-surface-variant">Card icons use <a href="https://fonts.google.com/icons" target="_blank" rel="noopener" class="underline">Material Symbols</a> names, e.g. smartphone, web, dns, database.</p>
        </div>
      </div>

      <!-- SKILLS -->
      <div v-else-if="active === 'skills'" class="space-y-5">
        <div class="grid gap-4 sm:grid-cols-2">
          <label><span class="label">Heading</span><input v-model="f.skills.title" class="input" /></label>
          <label><span class="label">Intro line</span><input v-model="f.skills.lead" class="input" /></label>
        </div>

        <div>
          <span class="label">Skill groups</span>
          <div class="space-y-3">
            <div v-for="(group, gi) in f.skills.groups" :key="gi" class="rounded-xl border border-line p-4">
              <div class="flex flex-wrap items-end gap-2">
                <label class="min-w-[10rem] flex-1"><span class="label">Group name</span><input v-model="group.title" class="input" /></label>
                <label v-if="lang === 'en'" class="w-44">
                  <span class="label">Icon</span>
                  <div class="relative">
                    <input v-model="group.icon" class="input !pr-10" placeholder="smartphone" />
                    <span class="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[20px] text-primary">{{ group.icon }}</span>
                  </div>
                </label>
                <template v-if="lang === 'en'"><button type="button" class="btn-secondary !px-2.5" :disabled="gi === 0" aria-label="Move group up" @click="moveGroup(gi, -1)">
                  <span class="material-symbols-outlined text-[18px]">arrow_upward</span>
                </button>
                <button type="button" class="btn-secondary !px-2.5" :disabled="gi === f.skills.groups.length - 1" aria-label="Move group down" @click="moveGroup(gi, 1)">
                  <span class="material-symbols-outlined text-[18px]">arrow_downward</span>
                </button>
                <button type="button" class="btn-secondary !px-2.5 hover:!border-rose-400 hover:!text-rose-600" aria-label="Delete group" @click="removeGroup(gi)">
                  <span class="material-symbols-outlined text-[18px]">delete</span>
                </button></template>
              </div>
              <div class="mt-3">
                <AdminListEditor :fixed="lang === 'km'"
                  v-model="group.items"
                  :fields="[{ key: 'name', label: 'Skill' }, { key: 'icon', label: 'Icon', placeholder: 'devicon:flutter', type: 'icon' }, { key: 'note', label: 'Note (optional)' }]"
                  add-label="Add skill"
                />
              </div>
            </div>
          </div>
          <button v-if="lang === 'en'" type="button" class="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline" @click="f.skills.groups.push({ title: '', icon: 'code', items: [] })">
            <span class="material-symbols-outlined text-[18px]">add</span>Add group
          </button>
        </div>

        <div>
          <span class="label">"How I work" points</span>
          <AdminListEditor :fixed="lang === 'km'" v-model="f.skills.practices" add-label="Add point" />
        </div>
      </div>

      <!-- EDUCATION -->
      <div v-else-if="active === 'education'" class="space-y-5">
        <div class="grid gap-4 sm:grid-cols-2">
          <label><span class="label">Heading</span><input v-model="f.education.title" class="input" /></label>
          <label><span class="label">Intro line <span class="font-normal text-on-surface-variant">(optional)</span></span><input v-model="f.education.lead" class="input" /></label>
        </div>

        <div>
          <span class="label">Degrees & schools</span>
          <div class="space-y-3">
            <div v-for="(edu, ei) in f.education.items" :key="ei" class="rounded-xl border border-line p-4">
              <div class="mb-3 flex items-center justify-between gap-2">
                <span class="inline-flex items-center gap-2 text-sm font-medium text-on-surface">
                  <span class="material-symbols-outlined text-[20px] text-primary">school</span>
                  {{ edu.degree || 'New entry' }}
                </span>
                <div v-if="lang === 'en'" class="flex gap-1">
                  <button type="button" class="btn-secondary !px-2 !py-1" :disabled="ei === 0" aria-label="Move up" @click="moveEducation(ei, -1)">
                    <span class="material-symbols-outlined text-[18px]">arrow_upward</span>
                  </button>
                  <button type="button" class="btn-secondary !px-2 !py-1" :disabled="ei === f.education.items.length - 1" aria-label="Move down" @click="moveEducation(ei, 1)">
                    <span class="material-symbols-outlined text-[18px]">arrow_downward</span>
                  </button>
                  <button type="button" class="btn-secondary !px-2 !py-1 hover:!border-rose-400 hover:!text-rose-600" aria-label="Delete" @click="removeEducation(ei)">
                    <span class="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                </div>
              </div>
              <div class="grid gap-3 sm:grid-cols-2">
                <label class="sm:col-span-2"><span class="label">Degree / qualification *</span><input v-model="edu.degree" class="input" placeholder="Master of Information Technology Engineering (ITE)" /></label>
                <label class="sm:col-span-2"><span class="label">School / university</span><input v-model="edu.school" class="input" placeholder="Royal University of Phnom Penh (RUPP)" /></label>
                <div v-if="lang === 'en'" class="sm:col-span-2">
                  <span class="label">School logo <span class="font-normal text-on-surface-variant">(optional, square; ITE and RUPP logos are added automatically)</span></span>
                  <AdminImageUpload v-model="edu.logo" folder="education" aspect="square" />
                </div>
                <label><span class="label">Period <span class="font-normal text-on-surface-variant">(optional)</span></span><input v-model="edu.period" class="input" placeholder="2022 — 2024" /></label>
                <label><span class="label">Location <span class="font-normal text-on-surface-variant">(optional)</span></span><input v-model="edu.location" class="input" placeholder="Phnom Penh, Cambodia" /></label>
                <label class="sm:col-span-2"><span class="label">Details <span class="font-normal text-on-surface-variant">(optional: thesis, honours, focus)</span></span><textarea v-model="edu.description" rows="2" class="input"></textarea></label>
              </div>
            </div>
          </div>
          <button
            v-if="lang === 'en'"
            type="button"
            class="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            @click="f.education.items.push({ degree: '', school: '', logo: '', period: '', location: '', description: '' })"
          >
            <span class="material-symbols-outlined text-[18px]">add</span>Add degree
          </button>
          <p v-if="lang === 'km'" class="mt-1 text-xs text-on-surface-variant">Degrees are added, removed and reordered in the English tab; they appear here to translate.</p>
          <p v-else class="mt-1 text-xs text-on-surface-variant">Remove every entry to hide the Education section from your website.</p>
        </div>
      </div>

      <!-- CONTACT -->
      <div v-else-if="active === 'contact'" class="space-y-4">
        <label class="block"><span class="label">Heading</span><input v-model="f.contact.title" class="input" /></label>
        <label class="block"><span class="label">Intro text</span><textarea v-model="f.contact.lead" rows="3" class="input"></textarea></label>
        <p class="text-xs text-on-surface-variant">Email and location are edited under <button type="button" class="text-primary hover:underline" @click="active = 'profile'">Profile</button>.</p>
      </div>

      <!-- FOOTER -->
      <div v-else-if="active === 'footer'" class="space-y-5">
        <label class="block"><span class="label">Short description</span><textarea v-model="f.footer.tagline" rows="2" class="input"></textarea></label>
        <div>
          <span class="label">Services list</span>
          <AdminListEditor :fixed="lang === 'km'" v-model="f.footer.services" :fields="iconItemFields" add-label="Add service" />
        </div>
        <div v-if="lang === 'en'">
          <span class="label">Technology badges</span>
          <AdminListEditor v-model="f.footer.tech" :fields="iconItemFields" add-label="Add badge" />
        </div>
      </div>

      <!-- CHATBOT -->
      <div v-if="active === 'chatbot'" class="space-y-5">
        <div class="flex items-start gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm text-on-surface-variant">
          <span class="material-symbols-outlined text-[20px] text-primary">auto_awesome</span>
          <p>
            The bot automatically knows everything on your site: profile, about, skills, experience, projects and blog posts.
            Edit those sections and the bot picks up the changes within a minute. Use the fields below for anything extra.
          </p>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <label><span class="label">Chat window title</span><input v-model="f.chatbot.title" class="input" /></label>
          <label v-if="lang === 'en'" class="flex items-center gap-3 self-end rounded-lg border border-line px-3.5 py-2.5">
            <input v-model="f.chatbot.ai_enabled" type="checkbox" class="h-4 w-4 rounded border-line accent-primary" />
            <span class="text-sm">
              <span class="font-medium text-on-surface">AI replies</span>
              <span class="block text-xs text-on-surface-variant">Off = built-in answers only (no AI cost)</span>
            </span>
          </label>
        </div>

        <label class="block"><span class="label">Greeting message</span><textarea v-model="f.chatbot.greeting" rows="2" class="input"></textarea></label>

        <div>
          <span class="label">Suggestion buttons</span>
          <AdminListEditor :fixed="lang === 'km'"
            v-model="f.chatbot.suggestions"
            :fields="[{ key: 'label', label: 'Button label' }, { key: 'question', label: 'Question it sends' }]"
            add-label="Add suggestion"
          />
        </div>

        <label v-if="lang === 'en'" class="block">
          <span class="label">Extra instructions for the AI <span class="font-normal text-on-surface-variant">(optional)</span></span>
          <textarea
            v-model="f.chatbot.instructions"
            rows="6"
            class="input"
            placeholder="e.g. My hourly rate starts at $25. I reply within 24 hours. Always mention I can work in Khmer and English. Don't discuss pricing for projects over 3 months — ask them to email me."
          ></textarea>
          <span class="mt-1 block text-xs text-on-surface-variant">Facts, prices, policies or tone. The AI follows these and never makes up anything else.</span>
        </label>
      </div>

      <p v-if="['about', 'skills', 'footer'].includes(active)" class="mt-5 text-xs text-on-surface-variant">
        Iconify icon names (e.g. devicon:flutter, logos:dart, mdi:web) can be found at
        <a href="https://icones.js.org" target="_blank" rel="noopener" class="underline">icones.js.org</a>.
      </p>

      <div class="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
        <p v-if="notice" class="mr-auto text-sm" :class="notice.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'">{{ notice.text }}</p>
        <button type="submit" class="btn-primary" :disabled="saving">
          <Icon v-if="saving" name="mdi:loading" class="animate-spin" />
          {{ saving ? 'Saving…' : `Save ${current.label}` }}
        </button>
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useAdmin } from '~/composables/useAdmin'
import {
  useSiteContent,
  DEFAULT_CONTENT,
  DEFAULT_CONTENT_KM,
  pickTranslatable,
  localizeSection,
  stripUntranslated,
  kmKey,
  type SiteContent,
  type SiteSection
} from '~/composables/useSiteContent'
type ListField = { key: string; label: string; placeholder?: string; type?: 'text' | 'textarea' | 'icon' | 'symbol' }

const { getContent, saveContent } = useAdmin()
const { baseContent, kmContent, mergeSection } = useSiteContent()

type Lang = 'en' | 'km'
const langs: { value: Lang; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'km', label: 'ខ្មែរ' }
]
const lang = ref<Lang>('en')

const sections: { key: SiteSection; label: string; icon: string; where: string }[] = [
  { key: 'profile', label: 'Profile', icon: 'person', where: 'Used in the hero, contact section and footer' },
  { key: 'hero', label: 'Hero', icon: 'home', where: 'Top of the home page' },
  { key: 'about', label: 'About', icon: 'info', where: 'About section' },
  { key: 'skills', label: 'Skills', icon: 'construction', where: 'Skills section' },
  { key: 'education', label: 'Education', icon: 'school', where: 'Education section (after Experience)' },
  { key: 'contact', label: 'Contact', icon: 'mail', where: 'Contact section' },
  { key: 'footer', label: 'Footer', icon: 'bottom_navigation', where: 'Footer at the bottom of every page' },
  { key: 'chatbot', label: 'Chatbot', icon: 'smart_toy', where: 'AI assistant in the bottom-right corner' }
]

const iconItemFields: ListField[] = [
  { key: 'name', label: 'Name' },
  { key: 'icon', label: 'Icon', placeholder: 'devicon:flutter', type: 'icon' }
]

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))

const active = ref<SiteSection>('profile')
const current = computed(() => sections.find(s => s.key === active.value)!)
/** English form: every field. */
const form = reactive<SiteContent>(clone(DEFAULT_CONTENT))
/** Khmer form: English values with the Khmer text laid over; only translatable fields are saved. */
const formKm = reactive<SiteContent>(clone(DEFAULT_CONTENT))
/** The form for the language being edited (the template binds to this). */
const f = computed<SiteContent>(() => (lang.value === 'km' ? formKm : form))

// JSON snapshot of the last saved/loaded state, per language + section.
const saved = reactive<Record<string, string>>({})
const savedAt = reactive<Record<string, string>>({})
const snapshot = (l: Lang, key: SiteSection) =>
  JSON.stringify(l === 'km' ? pickTranslatable(key, formKm[key] as any) : form[key])

const loading = ref(true)
const saving = ref(false)
const notice = ref<{ ok: boolean; text: string } | null>(null)

const dirty = computed(() =>
  Object.fromEntries(sections.map(s => [s.key, snapshot(lang.value, s.key) !== saved[`${lang.value}:${s.key}`]])) as Record<SiteSection, boolean>
)
const anyDirty = () =>
  sections.some(s => (['en', 'km'] as Lang[]).some(l => snapshot(l, s.key) !== saved[`${l}:${s.key}`]))

watch([active, lang], () => { notice.value = null })

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

const load = async () => {
  loading.value = true
  try {
    const rows = await getContent()
    for (const s of sections) {
      const row = rows.find((r: any) => r.key === s.key)
      ;(form as any)[s.key] = mergeSection(s.key, row?.value)
      saved[`en:${s.key}`] = snapshot('en', s.key)
      if (row?.updated_at) savedAt[`en:${s.key}`] = row.updated_at

      // Khmer: saved translation, else the built-in Khmer text, laid over the English values.
      const kmRow = rows.find((r: any) => r.key === kmKey(s.key))
      const km = { ...(DEFAULT_CONTENT_KM[s.key] ?? {}), ...pickTranslatable(s.key, kmRow?.value as any) }
      ;(formKm as any)[s.key] = clone(localizeSection(s.key, form[s.key], km as any))
      saved[`km:${s.key}`] = snapshot('km', s.key)
      if (kmRow?.updated_at) savedAt[`km:${s.key}`] = kmRow.updated_at
    }
  } catch (e: any) {
    notice.value = { ok: false, text: e.message }
  } finally {
    loading.value = false
  }
}

const saveActive = async () => {
  const key = active.value
  const l = lang.value
  saving.value = true
  notice.value = null
  try {
    if (l === 'km') {
      // Text left equal to the English is saved empty, so it keeps following the English.
      const value = clone(stripUntranslated(form[key], pickTranslatable(key, formKm[key] as any)))
      await saveContent(kmKey(key), value)
      ;(kmContent.value as any)[key] = value // the public site picks it up without a reload
    } else {
      const value = clone(form[key])
      const lastEn = saved[`en:${key}`]
      const previous = lastEn ? JSON.parse(lastEn) : form[key] // English as last saved
      await saveContent(key, value)
      ;(baseContent.value as any)[key] = value
      // Rebuild the Khmer form on the new English: new items, links, icons and logos appear there too.
      const km = stripUntranslated(previous, pickTranslatable(key, formKm[key] as any))
      ;(formKm as any)[key] = clone(localizeSection(key, value, km as any))
    }
    saved[`${l}:${key}`] = snapshot(l, key)
    savedAt[`${l}:${key}`] = new Date().toISOString()
    notice.value = {
      ok: true,
      text: `${current.value.label} (${l === 'km' ? 'ខ្មែរ' : 'English'}) saved. It's live on your website now.`
    }
  } catch (e: any) {
    notice.value = { ok: false, text: e.message }
  } finally {
    saving.value = false
  }
}

const resetActive = () => {
  if (!confirm(`Replace the ${current.value.label} fields with the built-in defaults? Nothing is saved until you click Save.`)) return
  const key = active.value
  if (lang.value === 'km') {
    ;(formKm as any)[key] = clone(localizeSection(key, form[key], DEFAULT_CONTENT_KM[key] as any))
  } else {
    ;(form as any)[key] = clone(DEFAULT_CONTENT[key])
  }
}

const moveGroup = (i: number, dir: -1 | 1) => {
  const g = f.value.skills.groups
  const j = i + dir
  if (j < 0 || j >= g.length) return
  const [item] = g.splice(i, 1)
  g.splice(j, 0, item!)
}
const moveEducation = (i: number, dir: -1 | 1) => {
  const list = f.value.education.items
  const j = i + dir
  if (j < 0 || j >= list.length) return
  const [item] = list.splice(i, 1)
  list.splice(j, 0, item!)
}
const removeEducation = (i: number) => {
  if (confirm(`Delete "${f.value.education.items[i]?.degree || 'this entry'}"?`)) f.value.education.items.splice(i, 1)
}

const removeGroup = (i: number) => {
  if (confirm(`Delete the "${f.value.skills.groups[i]?.title || 'untitled'}" group and its skills?`)) f.value.skills.groups.splice(i, 1)
}

// Warn before leaving with unsaved changes (in either language).
const beforeUnload = (e: BeforeUnloadEvent) => {
  if (anyDirty()) e.preventDefault()
}
onMounted(() => {
  load()
  window.addEventListener('beforeunload', beforeUnload)
})
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))
</script>
