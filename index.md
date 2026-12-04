# Website Structure Map

This file acts as a directory map for the entire static website. **Whenever a new file is created or an old one is deleted, this file must be updated to reflect the new structure.**

```text
/
├── index.html                  (Home and About Me page)
├── index.md                    (This file - Website structure map)
├── README.md                   (Project documentation and guide)
├── sitemap.xml                 (XML Sitemap for search engines)
├── generate_rss.py             (Python script to generate RSS feed and Sitemap)
├── statics/                    (Global assets folder)
│   ├── rlm-teaser.png          (Teaser image for RLM blog post)
│   ├── styles.css              (Global design system: tokens, layout, components)
│   ├── theme.js                (Dark/Light mode toggling logic)
│   ├── motion.js               (Scroll reveals, sticky header, scroll-spy, count-up)
│   ├── favicon.svg             (Site favicon - mint node-graph mark)
│   ├── apple-touch-icon.png    (180x180 iOS home-screen icon)
│   ├── og-image.png            (1200x630 social share card)
│   └── fonts/                  (Self-hosted Geist woff2 subsets - no build step)
│       ├── geist-400.woff2     (Geist Sans Regular)
│       ├── geist-500.woff2     (Geist Sans Medium)
│       ├── geist-700.woff2     (Geist Sans Bold)
│       ├── geist-800.woff2     (Geist Sans ExtraBold - display/hero)
│       ├── geistmono-400.woff2 (Geist Mono Regular - metadata)
│       └── geistmono-500.woff2 (Geist Mono Medium)
├── projects/                   (Projects section)
│   ├── index.html              (Project list/index page)
│   ├── project-template.html   (Template for new project pages)
│   ├── ai-architecture-picker/ (AI Architecture Picker - step-by-step interactive tool)
│   │   ├── index.html          (Project page that hosts the picker)
│   │   ├── knowledge.yaml.js   (YAML config: approaches, questions, choices, scores, limits, examples)
│   │   ├── flow.yaml.js        (YAML config: state machine - step order, skip rules, notices)
│   │   ├── picker.js           (Engine that reads both YAML files and runs the tool)
│   │   └── picker.css          (Styles for the picker, built on the global tokens)
│   ├── file-search-rag-with-gemini.html (File Search SaaS project)
│   ├── mitra.html              (Mitra: The AI Agent Party)
│   └── sweden-salary-calc.html (Sweden Salary Calculator tool)
└── blog/                       (Blog section)
    ├── index.html              (Blog post list/index page)
    ├── post-template.html      (Template for new blog posts)
    ├── security-compliance-part-2-stride-threat-modeling.html (Security Compliance Part 2: STRIDE Threat Modeling for SOC 2 and CASA - October 25, 2026)
    ├── security-compliance-part-1-iso-soc2-gdpr-casa.html (Security Compliance Part 1: ISO 27001, SOC 2, GDPR and CASA - October 25, 2026)
    ├── flow-control-patterns.html (Debounce, Throttle, Rate Limit and Friends - October 23, 2026)
    ├── agentic-golden-paths.html (Agentic Golden Paths: From Paved Roads to AI Agents That Walk Them With You - October 20, 2026)
    ├── code-review-in-the-ai-era.html (How to Review Code When AI Writes Most of It - October 18, 2026)
    ├── opus-5-5-prompt-upgrade.html (Opus 5.5: Why Your Old Prompts Need an Upgrade - September 25, 2026)
    ├── recursive-language-models-review.html (Recursive Language Models: A Simple Review - August 23, 2026)
    ├── claude-code-context-management.html (Claude Code Context and Compact Management Guide - June 20, 2026)
    ├── git-submodule-vs-subtree.html (Git Submodule vs. Git Subtree - June 3, 2026)
    ├── skillspector.html       (Securing Your AI Agent Workflows with SkillSpector - May 27, 2026)
    ├── spec-driven-development-part-2.html (Why Spec Driven Development Part 2: The Framework - May 10, 2026)
    ├── spec-driven-development-part-1.html (Why Spec Driven Development Part 1: The Three Problems - May 10, 2026)
    ├── claude-code-best-practices.html (Claude Code Best Practices guide - April 20, 2026)
    ├── harness-engineering.html (Harness Engineering guide - April 10, 2026)
    ├── context-fix-strategies.html (Context Fix Strategies guide - March 30, 2026)
    ├── context-engineering.html (Context Engineering guide - March 20, 2026)
    ├── prompt-engineering.html (Prompt Engineering guide - March 10, 2026)
    ├── caveman-method-llm-prompting.html (Caveman method prompting framework - February 28, 2026)
    ├── recursive-language-models.html (Recursive Language Models overview - February 20, 2026)
    ├── gemini-cli-multi-agent-architecture.html (Multi-agent architecture analysis - February 10, 2026)
    ├── intercepting-llm-prompts-mitmproxy.html (Intercepting LLM prompts with mitmproxy - January 30, 2026)
    ├── agy-security-part-1.html   (Terminal Sandbox security post - January 20, 2026)
    └── 01-LLM-tools-analysis.html (Interactive LLM framework analysis - January 10, 2026)
```

## How to add a new Blog Post or Project

1. **New Project**: Copy `projects/project-template.html`, rename it, add your content, and update the list inside `projects/index.html`.
2. **New Blog Post**: Copy `blog/post-template.html`, rename it, add your content, and update the list inside `blog/index.html`.
3. **Update this map**: Add the new file to the tree structure above.
4. **Header/Footer Consistency**: If you aren't using the templates, always copy the `<header>` and `<footer>` sections from an existing page to ensure global navigation works.
