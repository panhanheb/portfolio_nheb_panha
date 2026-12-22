/*
 * The portfolio's projects, blog posts and contact messages as the site and /admin use them,
 * and the built-in projects and posts shown until the database has some (server/api/projects.get.ts,
 * server/api/posts.get.ts). The chatbot uses the same fallbacks (server/utils/portfolio.ts).
 */

export interface ProjectItem {
  id?: string
  title: string
  category: string
  description: string
  icon: string
  logo?: string
  link: string
  github_url?: string
  demo_url?: string
  app_store_url?: string
  status?: 'Released' | 'Production' | 'Featured' | 'Beta'
  metrics?: string
  featured?: boolean
  tags: { name: string; icon: string }[]
}

export interface BlogPost {
  id?: string
  title: string
  slug: string
  category: string
  summary: string
  content: string
  read_time: string
  published_at: string
  author: string
  tags: string[]
  icon: string
  cover_image?: string
}

export interface ContactSubmission {
  id?: string
  name: string
  email: string
  message: string
  type: string
  status?: string
  created_at?: string
}

// TODO: add store / demo / GitHub links (demo_url, github_url) when available.
export const FALLBACK_PROJECTS: ProjectItem[] = [
  {
    id: "p1",
    title: "RED ANT Express",
    category: "E-Commerce",
    description: "Customer shopping app for the RED ANT Express e-commerce platform: browse products, add them to the cart, check out and track orders through to delivery.",
    icon: "devicon:flutter",
    logo: "/image/projects/red-ant-express.png",
    link: "#",
    featured: true,
    tags: [
      { name: "Flutter", icon: "devicon:flutter" },
      { name: "Dart", icon: "logos:dart" }
    ]
  },
  {
    id: "p2",
    title: "RED ANT Merchant",
    category: "Merchant App",
    description: "Seller app for RED ANT Express that lets merchants manage their products and incoming orders, and prepare each order for delivery.",
    icon: "devicon:flutter",
    logo: "/image/projects/red-ant-merchant.png",
    link: "#",
    featured: true,
    tags: [
      { name: "Flutter", icon: "devicon:flutter" },
      { name: "Dart", icon: "logos:dart" }
    ]
  },
  {
    id: "p3",
    title: "RED ANT Driver",
    category: "Delivery App",
    description: "Driver app for RED ANT Express for accepting delivery jobs, picking up orders from merchants and updating each order through to drop-off.",
    icon: "devicon:flutter",
    logo: "/image/projects/red-ant-driver.png",
    link: "#",
    featured: true,
    tags: [
      { name: "Flutter", icon: "devicon:flutter" },
      { name: "Dart", icon: "logos:dart" }
    ]
  },
  {
    id: "p4",
    title: "E-Shop Native",
    category: "E-Commerce",
    description: "Native mobile shopping app for Android and iOS covering product browsing, cart and checkout.",
    icon: "logos:kotlin-icon",
    logo: "/image/projects/e-shop-native.png",
    link: "#",
    featured: true,
    tags: [
      { name: "Kotlin", icon: "logos:kotlin-icon" },
      { name: "Swift", icon: "logos:swift" }
    ]
  }
]

export const FALLBACK_BLOG_POSTS: BlogPost[] = [
  {
    id: "b1",
    title: "Building Real-Time Mobile Apps with Flutter & Supabase",
    slug: "flutter-supabase-realtime",
    category: "Mobile Architecture",
    summary: "A practical guide to implementing BLoC state isolation, Supabase Row-Level Security (RLS), and offline-first Hive caching in Flutter production apps.",
    content: `Building real-time mobile applications requires a decoupled architecture that balances UI responsiveness, local data caching, and secure cloud synchronization.

### 1. State Management with BLoC Pattern
Using the Business Logic Component (BLoC) pattern separates presentation logic from data streaming. This ensures predictable state transitions when receiving real-time WebSocket events from Supabase.

### 2. Row Level Security (RLS) Policies
Supabase PostgreSQL database policies allow row-level authorization directly at the database layer. By enforcing RLS, client mobile apps interact securely with data without complex intermediary API proxies.

### 3. Offline-First Hive & Isar Caching
To maintain sub-100ms UI interactions, local key-value stores like Hive cache remote payloads locally. When network connectivity drops, operations queue locally and sync atomically once reconnected.`,
    read_time: "5 min read",
    published_at: "Jul 2025",
    author: "Nheb Panha",
    tags: ["Flutter", "Supabase", "BLoC", "PostgreSQL"],
    icon: "devicon:flutter"
  },
  {
    id: "b2",
    title: "Optimizing Nuxt 3 SSR & Glassmorphism Design Tokens",
    slug: "nuxt3-ssr-glassmorphism",
    category: "Frontend Engineering",
    summary: "How to craft ultra-fast Vue 3 applications using Nuxt 3 server-side rendering, dynamic dark mode themes, and performance-first CSS glass utilities.",
    content: `Modern web interfaces must deliver immediate visual impact without sacrificing Lighthouse web vitals or page transition speeds.

### 1. Server-Side Rendering (SSR) Optimization
Nuxt 3 leverages Vite and Nitro server engines to render HTML payloads on the server. By utilizing \`useAsyncData\` with key caching, payload payloads double in initial load speed.

### 2. Custom CSS Glass Tokens
Instead of relying on heavy third-party UI libraries, custom backdrop-filter CSS utility classes maintain high frame rates (60fps) during window scrolling and dark mode transitions.`,
    read_time: "4 min read",
    published_at: "Jun 2025",
    author: "Nheb Panha",
    tags: ["Nuxt 3", "Vue 3", "Tailwind CSS", "SSR"],
    icon: "logos:nuxt-icon"
  },
  {
    id: "b3",
    title: "Architecting High-Throughput REST APIs in Laravel & Node.js",
    slug: "laravel-nodejs-api-throughput",
    category: "Backend Systems",
    summary: "Database indexing strategies, background worker queues, and automated Telegram bot telemetry triggers for mission-critical API backends.",
    content: `When handling high daily transaction volume, API backend performance hinges on SQL indexing precision and asynchronous background queues.

### 1. Database Indexing & Query Optimization
Creating compound indexes on frequent query filter columns reduces database search time by up to 40%. Avoiding N+1 queries using Eloquent eager loading ensures tight memory bounds.

### 2. Operational Error Telemetry with Telegram
By integrating automated webhook triggers into exception handlers, engineering teams receive immediate real-time stack trace alerts in Telegram channels for instantaneous triage.`,
    read_time: "6 min read",
    published_at: "May 2025",
    author: "Nheb Panha",
    tags: ["Laravel", "Node.js", "MySQL", "Telegram API"],
    icon: "logos:laravel"
  }
]
