/**
 * Website content types and built-in defaults.
 * Shared by the site (app/), the admin and the server (chatbot), via the #shared alias.
 */

export interface IconItem { name: string; icon: string }
export interface Fact { label: string; value: string }
export interface ServiceCard { icon: string; title: string; body: string }
export interface SkillItem { name: string; icon: string; note: string }
export interface SkillGroup { title: string; icon: string; items: SkillItem[] }
export interface EducationItem {
  degree: string
  school: string
  /** School logo (path or uploaded URL), optional */
  logo: string
  period: string
  location: string
  description: string
}

export interface SiteContent {
  profile: {
    name: string
    role: string
    availability: string
    location: string
    timezone: string
    email: string
    telegram: string
    github_url: string
    linkedin_url: string
    portrait_url: string
  }
  hero: { intro: string; facts: Fact[] }
  about: { title: string; paragraphs: string[]; core_stack: IconItem[]; services: ServiceCard[] }
  skills: { title: string; lead: string; groups: SkillGroup[]; practices: string[] }
  contact: { title: string; lead: string }
  education: {
    title: string
    lead: string
    items: EducationItem[]
  }
  footer: { tagline: string; services: IconItem[]; tech: IconItem[] }
  chatbot: {
    /** Header title in the chat window */
    title: string
    /** First message visitors see */
    greeting: string
    /** Quick question buttons: label shown, question sent */
    suggestions: { label: string; question: string }[]
    /** Extra rules/knowledge for the AI, written by the admin */
    instructions: string
    /** Use the AI model when a key is configured (off = built-in answers only) */
    ai_enabled: boolean
  }
}

export type SiteSection = keyof SiteContent

export interface Experience {
  id?: string
  period: string
  role: string
  company: string
  location: string
  type: string
  summary: string
  highlights: string[]
  tech_stack: string[]
  sort_order: number
}

export const DEFAULT_CONTENT: SiteContent = {
  profile: {
    name: 'Nheb Panha',
    role: 'Flutter & Full-Stack Developer',
    availability: 'Available for freelance and full-time roles',
    location: 'Phnom Penh, Cambodia',
    timezone: 'UTC+7',
    email: 'nhebpanha78@gmail.com',
    telegram: 'panhanheb',
    github_url: 'https://github.com/panhanheb',
    linkedin_url: 'https://linkedin.com/in/nhebpanha',
    portrait_url: '/image/panha_portrait.jpg'
  },
  hero: {
    intro:
      'I build cross-platform mobile apps and web platforms end to end, from the database and APIs to a polished interface. I work mainly with Flutter, Nuxt, Laravel and Supabase, and I bring an accounting background to products where data accuracy matters.',
    facts: [
      { label: 'Focus', value: 'Mobile & Web' },
      { label: 'Building since', value: '2022' },
      { label: 'Core stack', value: 'Flutter · Nuxt' }
    ]
  },
  about: {
    title: 'Developer with an eye for detail and data',
    paragraphs: [
      "I'm a full-stack developer based in Phnom Penh who specialises in cross-platform mobile apps with Flutter and modern web applications with Nuxt and Vue.",
      'Before software, I trained in accounting. That shapes how I work: careful data modelling, predictable state, and interfaces that make complex information easy to read.',
      'I care about clean architecture, strict typing and shipping things that hold up in production, and I enjoy owning a feature from database schema to final pixel.'
    ],
    core_stack: [
      { name: 'Flutter', icon: 'devicon:flutter' },
      { name: 'Dart', icon: 'logos:dart' },
      { name: 'Nuxt', icon: 'logos:nuxt-icon' },
      { name: 'Vue', icon: 'logos:vue' },
      { name: 'Laravel', icon: 'logos:laravel' },
      { name: 'Supabase', icon: 'logos:supabase-icon' },
      { name: 'PostgreSQL', icon: 'logos:postgresql' },
      { name: 'TypeScript', icon: 'logos:typescript-icon' }
    ],
    services: [
      { icon: 'smartphone', title: 'Mobile apps', body: 'Cross-platform Flutter apps for iOS and Android with clean state management (BLoC, Riverpod) and offline support.' },
      { icon: 'web', title: 'Web applications', body: 'Fast, responsive Nuxt and Vue apps with TypeScript, accessible UI and a maintainable component structure.' },
      { icon: 'dns', title: 'Backends & APIs', body: 'REST APIs in Laravel and Node.js, authentication, background jobs and integrations such as payments and Telegram.' },
      { icon: 'database', title: 'Data & databases', body: 'PostgreSQL and MySQL schema design, Supabase with row-level security, and reporting for finance-style data.' }
    ]
  },
  skills: {
    title: 'Tools and technologies',
    lead: 'The stack I use day to day, grouped by where it fits in a product.',
    groups: [
      {
        title: 'Mobile', icon: 'smartphone', items: [
          { name: 'Flutter', icon: 'devicon:flutter', note: 'Primary' },
          { name: 'Dart', icon: 'logos:dart', note: '' },
          { name: 'BLoC & Riverpod', icon: 'mdi:state-machine', note: '' },
          { name: 'Firebase', icon: 'logos:firebase-icon', note: 'Auth, FCM' }
        ]
      },
      {
        title: 'Frontend', icon: 'web', items: [
          { name: 'Nuxt', icon: 'logos:nuxt-icon', note: 'Primary' },
          { name: 'Vue 3', icon: 'logos:vue', note: '' },
          { name: 'TypeScript', icon: 'logos:typescript-icon', note: '' },
          { name: 'Tailwind CSS', icon: 'logos:tailwindcss-icon', note: '' }
        ]
      },
      {
        title: 'Backend', icon: 'dns', items: [
          { name: 'Laravel', icon: 'logos:laravel', note: 'REST APIs' },
          { name: 'Node.js & Express', icon: 'logos:nodejs-icon', note: '' },
          { name: 'Supabase', icon: 'logos:supabase-icon', note: 'Auth, RLS' },
          { name: 'Telegram Bot API', icon: 'logos:telegram', note: '' }
        ]
      },
      {
        title: 'Data', icon: 'database', items: [
          { name: 'PostgreSQL', icon: 'logos:postgresql', note: '' },
          { name: 'MySQL', icon: 'logos:mysql-icon', note: '' },
          { name: 'Redis', icon: 'logos:redis', note: '' }
        ]
      },
      {
        title: 'Tooling', icon: 'build', items: [
          { name: 'Git & GitHub Actions', icon: 'logos:git-icon', note: 'CI/CD' },
          { name: 'Docker', icon: 'logos:docker-icon', note: '' },
          { name: 'Figma', icon: 'logos:figma', note: 'Design to code' }
        ]
      }
    ],
    practices: [
      'Clean architecture with clear separation between UI, state and data layers',
      'Strict typing in TypeScript and Dart to catch errors before release',
      'Database-level security with row-level policies',
      'Responsive, accessible interfaces that work on every screen size'
    ]
  },
  contact: {
    title: "Let's work together",
    lead: "Have a mobile app, web platform or backend project in mind? Send me a message and I'll get back to you within one or two working days."
  },
  education: {
    title: 'Education',
    lead: 'Academic background behind my engineering work.',
    items: [
      {
        degree: 'Master of Information Technology Engineering (ITE)',
        school: 'Graduate School of Science, Royal University of Phnom Penh (RUPP)',
        logo: '/image/education/ite.png',
        period: '',
        location: 'Phnom Penh, Cambodia',
        description: ''
      },
      {
        degree: 'Bachelor Degree of Information Technology (IT)',
        school: 'Graduate School of Science, Royal University of Phnom Penh (RUPP)',
        logo: '/image/education/rupp.png',
        period: '',
        location: 'Phnom Penh, Cambodia',
        description: ''
      }
    ]
  },
  footer: {
    tagline: 'Building scalable mobile and web applications with Flutter, Nuxt, Supabase and modern technologies.',
    services: [
      { name: 'Mobile App Development', icon: 'mdi:cellphone' },
      { name: 'Web Development', icon: 'mdi:web' },
      { name: 'Backend & REST APIs', icon: 'mdi:code-tags' },
      { name: 'Supabase Solutions', icon: 'mdi:cloud-outline' },
      { name: 'Flutter Consulting', icon: 'mdi:lightning-bolt' }
    ],
    tech: [
      { name: 'Flutter', icon: 'devicon:flutter' },
      { name: 'Supabase', icon: 'devicon:supabase' },
      { name: 'Firebase', icon: 'devicon:firebase' }
    ]
  },
  chatbot: {
    title: 'Ask about Panha',
    greeting: "Hi! I'm Panha's assistant. Ask me about his experience, projects, skills or how to work with him.",
    suggestions: [
      { label: 'Skills', question: 'What are your main skills?' },
      { label: 'Projects', question: 'What projects have you built?' },
      { label: 'Experience', question: 'What is your work experience?' },
      { label: 'Availability', question: 'Are you available for new work?' }
    ],
    instructions: '',
    ai_enabled: true
  }
}

export const DEFAULT_EXPERIENCES: Experience[] = [
  {
    period: '2025 — Present', role: 'Senior Flutter & Supabase Developer', company: 'Cross-Platform Mobile Ecosystems',
    location: 'Phnom Penh / Remote', type: 'Full-time', sort_order: 1,
    summary: 'Building high-performance Flutter mobile applications with real-time Supabase PostgreSQL synchronisation, biometric security, BLoC state isolation and offline caching.',
    highlights: [
      'Engineered a FinTech mobile wallet handling real-time WebSocket transaction feeds.',
      'Designed row-level security (RLS) policies for Supabase PostgreSQL schemas.',
      'Optimised local Hive/Isar caching, reducing initial launch time by 38%.'
    ],
    tech_stack: ['Flutter', 'Dart', 'Supabase', 'PostgreSQL', 'Firebase', 'BLoC']
  },
  {
    period: '2024 — 2025', role: 'Full-Stack Nuxt & Vue Engineer', company: 'Enterprise SaaS Solutions',
    location: 'Phnom Penh', type: 'Full-time', sort_order: 2,
    summary: 'Developed modular server-rendered web applications in Nuxt 3 and Vue 3, with a custom design system and payment gateway integrations.',
    highlights: [
      'Built responsive web portals serving over 50,000 monthly sessions with sub-second page loads.',
      'Integrated Pinia state management with persisted storage for reliable session retention.',
      'Created reusable design tokens and a dark/light theme system.'
    ],
    tech_stack: ['Nuxt 3', 'Vue 3', 'TypeScript', 'Tailwind CSS', 'Pinia', 'REST API']
  },
  {
    period: '2023 — 2024', role: 'Backend & Database Developer', company: 'Cloud Infrastructure & API Services',
    location: 'Phnom Penh', type: 'Full-time', sort_order: 3,
    summary: 'Built REST APIs in Laravel and Node.js with database indexing, background queue jobs and automated Telegram alerting.',
    highlights: [
      'Built financial accounting API endpoints processing daily transactions within atomic database transactions.',
      'Optimised SQL queries and compound indexes, cutting database response latency by 40%.',
      'Integrated Telegram bot alerts for immediate production error reporting.'
    ],
    tech_stack: ['Laravel', 'Node.js', 'MySQL', 'PostgreSQL', 'Redis', 'Telegram API']
  },
  {
    period: '2022 — 2023', role: 'Junior Mobile & Web Developer', company: 'Digital Product Innovation Lab',
    location: 'Phnom Penh', type: 'Full-time', sort_order: 4,
    summary: 'Created cross-platform UI components from high-fidelity Figma designs and set up continuous integration with GitHub Actions.',
    highlights: [
      'Built 15+ reusable Flutter UI widget packages following a shared design system.',
      'Automated multi-platform builds using GitHub Actions CI/CD pipelines.'
    ],
    tech_stack: ['Flutter', 'JavaScript', 'HTML/CSS', 'Git', 'GitHub Actions', 'Figma']
  }
]


export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))

/** Saved values win; anything missing falls back to the default for that field. */
export const mergeSection = <K extends SiteSection>(key: K, saved: unknown): SiteContent[K] => {
  const base = clone(DEFAULT_CONTENT[key]) as Record<string, any>
  if (!saved || typeof saved !== 'object') return base as SiteContent[K]
  for (const [k, v] of Object.entries(saved as Record<string, any>)) {
    if (k in base && v !== null && v !== undefined) base[k] = v
  }
  return base as SiteContent[K]
}

/* ---------------------------------------------------------------------------
 * Khmer (ខ្មែរ) translations
 * Stored in Supabase as site_content rows with keys like "about:km".
 * Only text is translated; links, emails, icons and logos are shared with English.
 * ------------------------------------------------------------------------- */

/** Fields that can differ per language (everything else is shared). */
export const TRANSLATABLE_FIELDS: { [K in SiteSection]: (keyof SiteContent[K])[] } = {
  profile: ['role', 'availability', 'location'],
  hero: ['intro', 'facts'],
  about: ['title', 'paragraphs', 'services'],
  skills: ['title', 'lead', 'groups', 'practices'],
  education: ['title', 'lead', 'items'],
  contact: ['title', 'lead'],
  footer: ['tagline', 'services'],
  chatbot: ['title', 'greeting', 'suggestions']
}

export const kmKey = (section: SiteSection) => `${section}:km`

/** Keep only the translatable fields of a section. */
export const pickTranslatable = <K extends SiteSection>(key: K, value: Partial<SiteContent[K]> | undefined) => {
  const out: Record<string, unknown> = {}
  if (!value) return out
  for (const f of TRANSLATABLE_FIELDS[key] as string[]) {
    if ((value as any)[f] !== undefined) out[f] = (value as any)[f]
  }
  return out as Partial<SiteContent[K]>
}

/** Keys inside translated lists that are never translated (shared with English). */
const SHARED_KEYS = new Set(['icon', 'logo', 'url', 'href', 'link', 'image'])

/**
 * Lay Khmer text over an English value.
 * English decides the structure: which list items exist, their order, logos, icons and links.
 * Khmer only replaces text, matched by position; empty or missing Khmer text falls back to English.
 * So an item added in English shows on the Khmer site straight away (in English until translated).
 */
export const overlayText = <T>(en: T, km: unknown): T => {
  if (km === undefined || km === null) return en
  if (typeof en === 'string') return (typeof km === 'string' && km.trim() ? km : en) as T
  if (Array.isArray(en)) {
    if (!Array.isArray(km)) return en
    return en.map((item, i) => overlayText(item, km[i])) as T
  }
  if (en && typeof en === 'object') {
    if (typeof km !== 'object' || Array.isArray(km)) return en
    const out: Record<string, unknown> = { ...(en as Record<string, unknown>) }
    for (const k of Object.keys(out)) {
      if (!SHARED_KEYS.has(k)) out[k] = overlayText(out[k], (km as Record<string, unknown>)[k])
    }
    return out as T
  }
  return en
}

/**
 * The reverse, for saving: Khmer text that is just the English text again is stored as ''
 * so later English edits keep showing until that text is actually translated.
 */
export const stripUntranslated = <T>(en: unknown, km: T): T => {
  if (typeof km === 'string') return (km === en ? '' : km) as T
  if (Array.isArray(km)) return km.map((item, i) => stripUntranslated(Array.isArray(en) ? en[i] : undefined, item)) as T
  if (km && typeof km === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(km)) out[k] = stripUntranslated((en as any)?.[k], v)
    return out as T
  }
  return km
}

/** A whole section in Khmer: the English section with the Khmer text fields laid over it. */
export const localizeSection = <K extends SiteSection>(key: K, en: SiteContent[K], km: Partial<SiteContent[K]> | undefined): SiteContent[K] => {
  const out = { ...en } as Record<string, unknown>
  const picked = pickTranslatable(key, km) as Record<string, unknown>
  for (const f of Object.keys(picked)) out[f] = overlayText(out[f], picked[f])
  return out as SiteContent[K]
}

export const DEFAULT_CONTENT_KM:{ [K in SiteSection]?: Partial<SiteContent[K]> } = {
  profile: {
    role: 'អ្នកអភិវឌ្ឍន៍ Flutter និង Full-Stack',
    availability: 'អាចទទួលការងារ Freelance និងការងារពេញម៉ោង',
    location: 'ភ្នំពេញ, កម្ពុជា'
  },
  hero: {
    intro:
      'ខ្ញុំបង្កើតកម្មវិធីទូរស័ព្ទឆ្លងវេទិកា និងប្រព័ន្ធគេហទំព័រពីដើមដល់ចប់ ចាប់ពីមូលដ្ឋានទិន្នន័យ និង API រហូតដល់ចំណុចប្រទាក់ដ៏ស្រស់ស្អាត។ ខ្ញុំធ្វើការជាចម្បងជាមួយ Flutter, Nuxt, Laravel និង Supabase ហើយយកបទពិសោធន៍ផ្នែកគណនេយ្យមកប្រើក្នុងផលិតផលដែលភាពត្រឹមត្រូវនៃទិន្នន័យមានសារៈសំខាន់។',
    facts: [
      { label: 'ផ្តោតលើ', value: 'ទូរស័ព្ទ និងគេហទំព័រ' },
      { label: 'ចាប់ផ្តើមតាំងពី', value: '2022' },
      { label: 'បច្ចេកវិទ្យាស្នូល', value: 'Flutter · Nuxt' }
    ]
  },
  about: {
    title: 'អ្នកអភិវឌ្ឍន៍ដែលយកចិត្តទុកដាក់លើព័ត៌មានលម្អិត និងទិន្នន័យ',
    paragraphs: [
      'ខ្ញុំជាអ្នកអភិវឌ្ឍន៍ Full-Stack នៅភ្នំពេញ ដែលមានជំនាញលើកម្មវិធីទូរស័ព្ទឆ្លងវេទិកាដោយប្រើ Flutter និងកម្មវិធីគេហទំព័រទំនើបដោយប្រើ Nuxt និង Vue។',
      'មុនពេលចូលវិស័យកម្មវិធី ខ្ញុំបានសិក្សាផ្នែកគណនេយ្យ។ វាជួយឱ្យខ្ញុំរចនាទិន្នន័យដោយប្រុងប្រយ័ត្ន គ្រប់គ្រងស្ថានភាពឱ្យមានស្ថិរភាព និងបង្កើតចំណុចប្រទាក់ដែលធ្វើឱ្យព័ត៌មានស្មុគស្មាញងាយយល់។',
      'ខ្ញុំយកចិត្តទុកដាក់លើស្ថាបត្យកម្មស្អាត ការកំណត់ប្រភេទទិន្នន័យតឹងរ៉ឹង និងការចេញផលិតផលដែលដំណើរការបានល្អក្នុងការប្រើប្រាស់ពិត ហើយខ្ញុំចូលចិត្តទទួលខុសត្រូវលើមុខងារនីមួយៗ ចាប់ពីគ្រោងមូលដ្ឋានទិន្នន័យរហូតដល់ចំណុចប្រទាក់ចុងក្រោយ។'
    ],
    services: [
      { icon: 'smartphone', title: 'កម្មវិធីទូរស័ព្ទ', body: 'កម្មវិធី Flutter ឆ្លងវេទិកាសម្រាប់ iOS និង Android ជាមួយការគ្រប់គ្រងស្ថានភាពស្អាត (BLoC, Riverpod) និងអាចប្រើបានពេលគ្មានអ៊ីនធឺណិត។' },
      { icon: 'web', title: 'កម្មវិធីគេហទំព័រ', body: 'កម្មវិធី Nuxt និង Vue ដែលលឿន ឆ្លើយតបគ្រប់អេក្រង់ ប្រើ TypeScript ងាយស្រួលប្រើ និងមានរចនាសម្ព័ន្ធងាយថែទាំ។' },
      { icon: 'dns', title: 'Backend និង API', body: 'REST API ដោយ Laravel និង Node.js ការផ្ទៀងផ្ទាត់អ្នកប្រើ ការងារផ្ទៃខាងក្រោយ និងការភ្ជាប់សេវាដូចជាការទូទាត់ និង Telegram។' },
      { icon: 'database', title: 'ទិន្នន័យ និងមូលដ្ឋានទិន្នន័យ', body: 'ការរចនាគ្រោង PostgreSQL និង MySQL, Supabase ជាមួយសុវត្ថិភាពកម្រិតជួរ (RLS) និងរបាយការណ៍សម្រាប់ទិន្នន័យហិរញ្ញវត្ថុ។' }
    ]
  },
  skills: {
    title: 'ឧបករណ៍ និងបច្ចេកវិទ្យា',
    lead: 'បច្ចេកវិទ្យាដែលខ្ញុំប្រើប្រចាំថ្ងៃ ដោយចាត់ជាក្រុមតាមតួនាទីក្នុងផលិតផល។',
    practices: [
      'ស្ថាបត្យកម្មស្អាត ដែលបែងចែកច្បាស់រវាង UI ស្ថានភាព និងស្រទាប់ទិន្នន័យ',
      'ការកំណត់ប្រភេទទិន្នន័យតឹងរ៉ឹងក្នុង TypeScript និង Dart ដើម្បីរកកំហុសមុនពេលចេញផ្សាយ',
      'សុវត្ថិភាពកម្រិតមូលដ្ឋានទិន្នន័យ ជាមួយគោលការណ៍កម្រិតជួរ',
      'ចំណុចប្រទាក់ដែលឆ្លើយតប និងងាយស្រួលប្រើលើគ្រប់ទំហំអេក្រង់'
    ]
  },
  education: {
    title: 'ការអប់រំ',
    lead: 'ប្រវត្តិការសិក្សាដែលជាមូលដ្ឋាននៃការងារវិស្វកម្មរបស់ខ្ញុំ។',
    items: [
      {
        degree: 'អនុបណ្ឌិតវិស្វកម្មបច្ចេកវិទ្យាព័ត៌មាន (ITE)',
        school: 'សាលាក្រោយឧត្តមសិក្សាវិទ្យាសាស្ត្រ សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ (RUPP)',
        logo: '/image/education/ite.png',
        period: '',
        location: 'ភ្នំពេញ, កម្ពុជា',
        description: ''
      },
      {
        degree: 'បរិញ្ញាបត្របច្ចេកវិទ្យាព័ត៌មាន (IT)',
        school: 'សាលាក្រោយឧត្តមសិក្សាវិទ្យាសាស្ត្រ សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ (RUPP)',
        logo: '/image/education/rupp.png',
        period: '',
        location: 'ភ្នំពេញ, កម្ពុជា',
        description: ''
      }
    ]
  },
  contact: {
    title: 'តោះធ្វើការជាមួយគ្នា',
    lead: 'មានគម្រោងកម្មវិធីទូរស័ព្ទ គេហទំព័រ ឬ backend មែនទេ? ផ្ញើសារមកខ្ញុំ ហើយខ្ញុំនឹងឆ្លើយតបក្នុងរយៈពេលមួយ ទៅពីរថ្ងៃធ្វើការ។'
  },
  footer: {
    tagline: 'បង្កើតកម្មវិធីទូរស័ព្ទ និងគេហទំព័រដែលអាចពង្រីកបាន ដោយប្រើ Flutter, Nuxt, Supabase និងបច្ចេកវិទ្យាទំនើប។',
    services: [
      { name: 'អភិវឌ្ឍកម្មវិធីទូរស័ព្ទ', icon: 'mdi:cellphone' },
      { name: 'អភិវឌ្ឍគេហទំព័រ', icon: 'mdi:web' },
      { name: 'Backend និង REST API', icon: 'mdi:code-tags' },
      { name: 'ដំណោះស្រាយ Supabase', icon: 'mdi:cloud-outline' },
      { name: 'ប្រឹក្សាយោបល់ Flutter', icon: 'mdi:lightning-bolt' }
    ]
  },
  chatbot: {
    title: 'ជំនួយការ AI របស់ Panha',
    greeting: 'សួស្តី! ខ្ញុំជាជំនួយការ AI របស់ Panha។ តើខ្ញុំអាចជួយអ្វីបានខ្លះថ្ងៃនេះ?',
    suggestions: [
      { label: 'ជំនាញ', question: 'តើជំនាញសំខាន់ៗរបស់ Panha មានអ្វីខ្លះ?' },
      { label: 'គម្រោង', question: 'តើ Panha បានបង្កើតគម្រោងអ្វីខ្លះ?' },
      { label: 'បទពិសោធន៍', question: 'តើ Panha មានបទពិសោធន៍ការងារអ្វីខ្លះ?' },
      { label: 'ទទួលការងារ', question: 'តើ Panha អាចទទួលការងារថ្មីបានទេ?' }
    ]
  }
}
