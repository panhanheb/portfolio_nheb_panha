---
name: portfolio-development
description: Build or improve a developer portfolio website that gets read - clear positioning, project case studies with outcomes, fast pages, SEO and social previews, multilingual URLs, accessibility, a contact flow and an admin for content, deployed on Cloudflare Workers or similar. Use when creating a personal or freelancer portfolio, rewriting its content, adding sections (projects, experience, blog, skills), or auditing one for SEO, speed and accessibility.
license: MIT
metadata:
  version: "1.0.0"
  author: Nheb Panha
  category: Web Development
  tags: portfolio, seo, accessibility, i18n, nuxt, content
---

# Portfolio development

A portfolio has one job: make the right visitor contact you. Every section should answer
"what can this person do for me, and can I trust it?" in under a minute.

## When to use

- Building a new portfolio or personal site, or redesigning one.
- Writing or editing portfolio content (hero, about, projects, experience).
- Adding features: blog, multilingual pages, contact form, admin, skills registry.
- Auditing a portfolio for SEO, performance, accessibility or clarity.

## Workflow

1. **Positioning first.** Write one sentence: role + specialty + who you help + where.
   ("Flutter & full-stack developer in Phnom Penh building mobile apps and web platforms.")
2. **Pick 3-6 projects** that prove that sentence. For each: problem, your role, stack,
   outcome (numbers if you have them), screenshots, links (store, demo, code).
3. **Structure the page:** hero -> selected work -> experience -> skills -> writing -> contact.
   Keep the call to action visible (header button and end of page).
4. **Build** with the site's design system: one accent color, generous whitespace,
   readable line length (60-75 characters), light and dark themes.
5. **Ship the basics:** SEO tags, social image, sitemap, robots, analytics without cookies,
   a working contact form with spam protection.
6. **Audit** with Lighthouse and a screen reader; fix anything below 90.

## Content rules

- Lead with outcomes, not technologies. "Cut checkout time by 30%" beats "used BLoC".
- Every project card: title, one-line description, role, 3-5 tech tags, one link.
- Experience: reverse chronological, 2-4 bullet achievements per role.
- Write in plain language; avoid buzzwords ("passionate", "rockstar", "synergy").
- Be honest about status: "In production", "Beta", "Case study (NDA)".
- Keep dates and contact details current; a stale portfolio reads as an inactive developer.

## SEO and sharing

- Unique `<title>` (<= 60 chars) and meta description (<= 155 chars) per page.
- Open Graph and Twitter tags with a 1200 x 630 image; canonical URL on every page.
- `sitemap.xml` and `robots.txt`; structured data (`Person`, `WebSite`) as JSON-LD.
- For a client-rendered SPA, write titles and meta into the HTML shell on the server so
  crawlers and link previews see them without running JavaScript.
- Multilingual: one URL per language (subdomain or path), `hreflang` alternates including
  `x-default`, translated titles and descriptions; never switch language only by cookie.

## Performance

- Hero image under 200 KB (AVIF/WebP, sized for the viewport, `fetchpriority="high"`).
- Self-host or preconnect fonts; metric-matched fallback to avoid layout shift.
- Lazy-load below-the-fold images; no autoplaying video on mobile.
- Animate only `opacity` and `transform`; respect `prefers-reduced-motion`.
- Target: LCP < 2.5 s, CLS < 0.1, INP < 200 ms on a mid-range phone.

## Accessibility

- Skip link, semantic landmarks (`header`, `nav`, `main`, `footer`), one `h1` per page.
- Color contrast >= 4.5:1 for text in both themes; visible focus rings.
- Icon-only buttons have `aria-label`; images have meaningful `alt` (or `alt=""` if decorative).
- Forms: labels, error messages tied with `aria-describedby`, success announced.

## Contact and admin

- Contact form posts to a server route that validates input, rate-limits by IP, and stores the
  message (database) and/or notifies you. Never expose email API keys to the browser.
- An admin area (behind real auth, authorization enforced by the database or server) lets you
  edit projects, posts and content without redeploying.

## Done when

- A stranger can say what you do and how to contact you after 10 seconds on the page.
- Lighthouse performance, accessibility, best practices and SEO are all >= 90.
- Social previews render correctly (check with a link preview debugger) in every language.
