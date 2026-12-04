// This file is YAML. The first and last lines wrap it so the page can load it
// with a <script> tag, which also works when the page is opened as a local file.
// Edit the YAML between them as usual. Do not use backticks or ${ inside it.
(window.PICKER_CONFIG = window.PICKER_CONFIG || {}).knowledge = String.raw`
# =============================================================================
# knowledge.yaml.js  -  WHAT the agent framework picker knows
# -----------------------------------------------------------------------------
# Goal: help someone choose HOW to build an AI agent - which framework (or no
# framework), when, why, and under which limits.
#
# Sections
#   meta            date of the facts, disclaimer
#   settings        numbers that tune the ranking
#   status_labels   badge text for api_maturity and maintenance
#   ratings         the 1-5 scales on result cards (each tied to a principle)
#   principles      15 design principles and why each one changes the choice
#   options         16 candidates: no framework, 14 frameworks, low-code builders
#   layers          things that sit UNDER or BESIDE the chosen option (durable
#                   engines, DSPy, document tools, protocols). Never a result.
#   retired         names people still search for, and what to use instead
#   gate            the "you may not need a framework" check
#   questions       every question, its choices, and how each choice scores
#   hard_limits     answers that remove an option completely
#   warnings        answers that add a "watch out" note to options
#   layer_rules     answers that add a layer to options
#   combos          advice when the top 2 work well together
#   examples        ready-made cases (also the self-test)
#
# How the ranking works (picker.js)
#   1. Scores. Each choice gives options a score from -3 to +3. An option the
#      choice does not list gets 0: a blank means "not relevant", so write
#      negatives out. "Not sure" adds nothing. Scores are plain sums.
#   2. Hard limits remove options. A hard limit may only rest on a well-
#      confirmed fact; an unconfirmed gap is a penalty plus a warning instead.
#   3. The gate. If the case is small (one step or a short loop, no long runs,
#      no human approvals, one agent, built by developers), "no framework" (or
#      the vendor harness named by headline_rules) is number 1, and the best
#      framework is shown as "when you outgrow it".
#   4. Otherwise the highest score wins. If the winner's 'simpler' option is
#      within settings.tie_break_pct of its score and is not worse on the
#      guard questions, the simpler one wins. Equal scores go to the option
#      with the higher simplicity rating.
#   5. Confidence and caveats change what is SHOWN, never the score.
#
# Each choice has 'says': a short plain-English phrase used by the
# "In plain words" summary on the results page (see case_sentences in
# flow.yaml.js).
#
# Check your edits: open the page with ?selftest at the end of the address.
# It lists broken ids, runs every example and reports how robust each one is.
#
# Facts are as of meta.as_of. This field moves fast; re-check every quarter.
# =============================================================================

meta:
  as_of: "2026-12-04"
  stale_after_days: 90
  source_report: "temp/project-04/reports/Agentic frameworks landscape 2026.md"

settings:
  min_real_answers: 5
  tie_break_pct: 5                 # simpler option wins if within 5% of the top score
  guard_questions: [scope, run_length, human]   # simpler option must not score lower on these
  combo_pct: 20                    # show combo advice when the gap is within 20% of the top score
  min_example_lead: 3              # self-test: each example must win by at least 3 points
  max_layers_shown: 3
  advice_trial: "Before you commit, build the same small task with both of your top 2 and compare the traces: cost, speed, and how each one fails."
  combo_fallback: "These two take different approaches. Try the same small task in both and compare cost, speed and failures."

status_labels:
  api_maturity:
    stable: "Stable API"
    fast_moving: "Fast-moving: breaking releases happen"
    "0.x": "Version 0.x: API still changing"
    breaking_soon: "Breaking 1.0 on the way"
  maintenance:
    active: ""
    slowing: "Slowing down"
    archived: "Archived"

# How each value in an option's 'languages' list is shown, and which answer
# to the 'language' question it serves.
language_labels:
  python: { label: "Python", serves: python }
  typescript: { label: "TypeScript / JavaScript", serves: typescript }
  dotnet: { label: "C# / .NET", serves: dotnet }
  java: { label: "Java", serves: java_go }
  go: { label: "Go", serves: java_go }
  any: { label: "any language", serves: any }
  none: { label: "no code", serves: none }

# -----------------------------------------------------------------------------
# Ratings: 1-5 dots on each result card. Each scale belongs to a principle.
# -----------------------------------------------------------------------------
ratings:
  - { id: simplicity, label: "Simple to read and change", principle: simplicity }
  - { id: resilience, label: "Survives crashes and long waits", principle: resilience }
  - { id: structure,  label: "Structure for many steps or agents", principle: modularity }
  - { id: visibility, label: "Tracing and testing built in", principle: observability }
  - { id: safety,     label: "Limits, permissions and guardrails", principle: bounded_autonomy }
  - { id: future,     label: "Easy to leave, open and portable", principle: future_proofing }
  - { id: ease,       label: "Easy to learn", principle: governance }

# -----------------------------------------------------------------------------
# Principles for building good agent systems.
#   origin: "notes" = one of the original five; "added" = found in research.
#   why_it_matters: why this principle changes WHICH framework you pick.
#   asked_by: the questions that check it (shown on the result page).
#   strong_fits: options or layers that serve it well (a judgement, not a benchmark).
# -----------------------------------------------------------------------------
principles:
  - id: simplicity
    name: "Start simple"
    origin: added
    summary: "Use the least complex setup that does the job well. Add parts only when a real need appears."
    why_it_matters: "A heavy framework tempts you to build more than you need, and it hides the prompts the model actually sees. Many good agents are a short loop around a model call. Ask first whether you need a framework at all."
    look_for: ["Thin layers you can read", "Prompts you can see and change", "An easy way back to calling the model directly"]
    asked_by: [scope, run_length, human]
    strong_fits: [raw_api, openai_agents, vercel_ai, pydantic_ai, smolagents]

  - id: modularity
    name: "Small, separate parts"
    origin: notes
    summary: "Build from small agents and tools, each with one clear job, that you can test and swap on their own."
    why_it_matters: "If the framework cannot split work into parts (sub-agents, sub-graphs, agents used as tools), every change touches one giant prompt. Good splitting also keeps each model call short and focused."
    look_for: ["Sub-agents or sub-graphs", "Agents that can be called as tools", "Reusable tool definitions"]
    asked_by: [scope, topology]
    strong_fits: [langgraph, ms_agent, google_adk, mastra]

  - id: scalability
    name: "Grows without cost exploding"
    origin: notes
    summary: "With agents, growth is mostly about money and waiting time, not servers. One request can trigger many model calls."
    why_it_matters: "Cost and delay multiply with every loop and every extra agent. You need a framework that lets you choose a cheaper model per step, run steps in parallel and keep users' sessions apart, plus a place to run it at scale."
    look_for: ["A different model per agent or step", "Parallel steps", "Separate sessions per user", "A managed runtime if you want one"]
    asked_by: [cloud, managed, cost]
    strong_fits: [google_adk, strands, ms_agent, langgraph]

  - id: resilience
    name: "Recovers from failure"
    origin: notes
    summary: "A half-finished run should continue after a crash or a deploy, without doing the same action twice."
    why_it_matters: "Models are unpredictable and tools fail. If your runs last minutes or days, or wait for a person, the framework (or an engine under it) must save progress and resume. Otherwise you lose work or repeat payments, emails and other actions."
    look_for: ["Save and resume (checkpoints)", "Retries and timeouts", "Steps that are safe to repeat", "Checks between steps"]
    asked_by: [run_length, human, existing_engine]
    strong_fits: [langgraph, ms_agent, mastra, temporal]

  - id: continuous_improvement
    name: "Gets better over time"
    origin: notes
    summary: "In practice this rarely means the model retrains itself. It means you test the agent on real cases, fix what fails, and keep useful memory under control."
    why_it_matters: "Without a way to collect failures and re-test, quality stops rising. Long-term memory can help personalise answers, but it can also store bad or poisoned data, so it needs rules."
    look_for: ["Test sets built from real runs", "Replay of past runs", "Memory you can inspect and clear", "Automatic prompt tuning when you have data"]
    asked_by: [quality_tools, tuning]
    strong_fits: [langgraph, pydantic_ai, google_adk, strands, mastra, dspy]

  - id: future_proofing
    name: "Easy to leave"
    origin: notes
    summary: "Assume the model, the vendor or the framework may change. Keep your prompts, context and control flow in your own code."
    why_it_matters: "In 2026 several well-known agent products were shut down or archived within about a year of launch. A framework that works with many models, uses open standards and has an open licence gives you a cheap way out. Lock-in now mostly lives in managed runtimes, not in the library."
    look_for: ["Works with many model providers", "Open standards (MCP, A2A)", "Open-source licence", "Runs on your own servers"]
    asked_by: [model, managed, license, stability]
    strong_fits: [pydantic_ai, langgraph, ms_agent, agno, strands]

  - id: context_engineering
    name: "Careful with context"
    origin: added
    summary: "What goes into the model's input matters more than anything else. More is not better: long inputs make the model miss things."
    why_it_matters: "Frameworks differ a lot in how much control you get over the input: trimming old messages, giving sub-agents a clean start, fetching facts only when needed. Poor control here makes long tasks fail quietly."
    look_for: ["You decide what goes into each call", "Automatic trimming or summarising", "Sub-agents with a fresh, small input"]
    asked_by: [work, doc_kind, run_length]
    strong_fits: [claude_agent, mastra, langgraph, openai_agents, llamaindex]

  - id: tool_design
    name: "Clear tools"
    origin: added
    summary: "The agent is only as good as its tools. Each tool should have one clear purpose, a clear name and checked inputs."
    why_it_matters: "Agents pick the wrong tool when tools overlap. A framework with typed, checked tool inputs and good MCP support makes clear tools easy and messy tools rare."
    look_for: ["Typed and checked tool inputs", "MCP support", "A way to mark risky tools"]
    asked_by: [typing, work]
    strong_fits: [pydantic_ai, openai_agents, vercel_ai, mastra]

  - id: eval_driven
    name: "Test before you trust"
    origin: added
    summary: "Write test cases from real failures and run them on every change. Measure how often the agent succeeds every time, not just once."
    why_it_matters: "Teams often get stuck at 70-80% quality because they cannot measure progress. A framework with built-in tests, or easy fake models for repeatable tests, saves weeks."
    look_for: ["Built-in or plug-in test runs", "Grading of whole runs, not only answers", "Fake models for repeatable tests"]
    asked_by: [quality_tools, tuning]
    strong_fits: [pydantic_ai, langgraph, google_adk, strands, haystack]

  - id: observability
    name: "See every step"
    origin: added
    summary: "You must be able to replay any run: what the model saw, what it decided, which tools it called and what came back."
    why_it_matters: "When an agent does something odd in production, logs of the final answer are not enough. Native tracing (OpenTelemetry) and audit logs decide whether you can debug and pass an audit."
    look_for: ["OpenTelemetry tracing", "Step-by-step traces", "Audit logs"]
    asked_by: [quality_tools, compliance, stage]
    strong_fits: [vercel_ai, pydantic_ai, ms_agent, langgraph, agno]

  - id: security
    name: "Secure by design"
    origin: added
    summary: "Agents can be tricked by text they read. Be most careful when one agent has private data, reads untrusted content and can send data out."
    why_it_matters: "The framework decides how easily you can give each tool only the access it needs, run generated code in a sandbox, and give the agent its own identity. Adding this later is hard."
    look_for: ["Permissions per tool", "Sandboxed code and shell", "Agent identity and policy", "Careful handling of packages and MCP servers"]
    asked_by: [work, compliance]
    strong_fits: [strands, google_adk, claude_agent, openai_agents]

  - id: bounded_autonomy
    name: "Clear limits"
    origin: added
    summary: "Every agent needs a clear scope and a stop condition: how many steps, how many tokens, which actions."
    why_it_matters: "Without built-in limits, a stuck agent can loop and burn money. Frameworks with guardrails, step limits and budgets make limits a setting instead of extra code."
    look_for: ["Input and output checks", "Step and token limits", "Risk levels for tools"]
    asked_by: [cost, human]
    strong_fits: [openai_agents, pydantic_ai, strands, claude_agent]

  - id: human_oversight
    name: "Humans where risk is high"
    origin: added
    summary: "Ask a person to approve actions that are costly or hard to undo. Do not ask for everything, or people stop reading."
    why_it_matters: "Approvals mean the agent must pause, maybe for days, and then continue exactly where it stopped. Only some frameworks can pause, let a person edit the plan, and resume."
    look_for: ["Pause and resume", "Approval steps", "Edit tool inputs before running", "Long waits that survive restarts"]
    asked_by: [human, run_length]
    strong_fits: [langgraph, ms_agent, vercel_ai, google_adk]

  - id: cost_latency
    name: "Cost and speed are design choices"
    origin: added
    summary: "Not every step needs the strongest model. A group of agents that discuss can cost twenty or more calls for one task."
    why_it_matters: "If volume is high or budgets are tight, you need budgets per run, model routing and cost per run in your reports. Some frameworks have none of this built in."
    look_for: ["Budgets per run", "Cheaper model per step", "Cost reported per run"]
    asked_by: [cost, scope]
    strong_fits: [pydantic_ai, claude_agent, openai_agents, strands]

  - id: governance
    name: "Your team can own it"
    origin: added
    summary: "The system should not depend on the one person who built it. Others must be able to read, run and update it."
    why_it_matters: "A framework your team finds hard to read, or that breaks its API every few months, becomes a long-term cost. Long-term support, readable flow, roles and version control matter for anything that will live for years."
    look_for: ["Readable control flow", "Long-term support promise", "Roles and access control", "Versioning of agents and prompts"]
    asked_by: [builders, team_skill, stability, stage]
    strong_fits: [ms_agent, strands, agno, crewai]

principles_takeaway: "Three principles narrow the choice the most. Start simple asks whether you need a framework at all. Recovers from failure asks whether a run can continue after a crash without repeating actions. Easy to leave asks what happens if the vendor renames, archives or shuts it down."

# -----------------------------------------------------------------------------
# Options. Listed from simplest to most structured inside each group.
#   rank         adoption rank among the top 15 frameworks of the research
#                (DSPy, rank 13, is a layer here because it is not a runtime)
#   simpler      one step down for the tie-break (only where it is a true
#                lighter version of the same job)
#   api_maturity stable | fast_moving | 0.x | breaking_soon  (drives the
#                'stability' question scores)
#   maintenance  active | slowing | archived
#   confidence   high | medium | low  - shown as a badge, never scored
#   language_names  name of the version for a given 'language' answer,
#                shown on the result card (for example LangGraph.js)
#   caveats      shown on the result card
#   check_internal  to-do list for the author, never shown
# -----------------------------------------------------------------------------
options:
  - id: raw_api
    name: "No framework: call the model API directly"
    short: "No framework"
    kind: baseline
    rank: null
    maintainer: "You"
    languages: [any]
    license: "Your own code"
    status: "Always available"
    api_maturity: stable
    maintenance: active
    idea: "A short loop in your own code: send the conversation to the model, run the tool it asks for, send back the result, repeat."
    when: "One model call or a straight loop with two or three tools. Your loop fits in about 100 lines."
    why: "Nothing is hidden, nothing extra to learn or upgrade, and you can move to any framework later."
    how: "Use the provider's SDK or its tool runner. Add a step limit, a token limit and logging from day one."
    strengths: ["You see every prompt", "No upgrades to chase", "Works in any language"]
    tradeoffs: ["You build saving, resuming, approvals and tracing yourself", "Multi-agent setups become a lot of custom code"]
    best_for: "Simple agents, first versions, teams that want full control."
    avoid_when: "Runs must pause for people, survive restarts, or several agents must work together."
    ratings: { simplicity: 5, resilience: 1, structure: 1, visibility: 2, safety: 2, future: 5, ease: 4 }
    confidence: high

  - id: smolagents
    name: "smolagents"
    short: "smolagents"
    kind: framework
    rank: 14
    simpler: null
    maintainer: "Hugging Face"
    languages: [python]
    license: "Apache-2.0"
    status: "No release since May 29, 2026."
    api_maturity: stable
    maintenance: slowing
    idea: "The agent writes its actions as small Python programs instead of one tool call at a time, which often needs fewer steps."
    when: "Research, teaching and prototypes, especially with open models you run yourself."
    why: "Very small and easy to learn, and code-writing agents can finish tasks in fewer steps."
    how: "Run the generated code in a sandbox, keep it for prototypes, plan a move for production."
    strengths: ["Tiny and readable", "Good with open models", "Fewer steps per task"]
    tradeoffs: ["Generated code must be sandboxed", "No save-and-resume", "The release gap is a maintenance warning"]
    best_for: "Research, teaching, open-model code agents."
    avoid_when: "Production systems that need approvals or long runs."
    protocols: { mcp: "client", a2a: "none", ag_ui: "none" }
    ratings: { simplicity: 5, resilience: 1, structure: 2, visibility: 2, safety: 1, future: 2, ease: 5 }
    confidence: medium
    caveats: ["Some features were not re-checked for 2026."]

  - id: vercel_ai
    name: "Vercel AI SDK"
    short: "AI SDK"
    kind: framework
    rank: 2
    simpler: raw_api
    maintainer: "Vercel"
    languages: [typescript]
    license: "Apache-2.0 (reported)"
    status: "Version 7 released mid-2026. Three major versions in about 18 months."
    api_maturity: fast_moving
    maintenance: active
    idea: "A thin TypeScript layer over many model providers, with a tool loop and the best streaming into web interfaces."
    when: "An assistant inside a TypeScript web product that must stream answers to the screen."
    why: "The standard model layer for TypeScript. Version 7 added runs that survive restarts, signed tool approvals and stable tracing."
    how: "Use it directly for simple agents, or put Mastra on top when you need memory, workflows and tests."
    strengths: ["Best streaming and UI hooks", "Works with almost every provider", "Small and readable"]
    tradeoffs: ["No built-in memory", "No built-in multi-agent setup", "Frequent major versions"]
    best_for: "TypeScript apps with a chat or streaming interface."
    avoid_when: "You want memory, tests and multi-agent ready to use."
    protocols: { mcp: "native", a2a: "not stated", ag_ui: "not stated" }
    ratings: { simplicity: 4, resilience: 3, structure: 2, visibility: 4, safety: 3, future: 4, ease: 4 }
    confidence: medium
    caveats: ["The exact licence is not tagged on GitHub."]
    check_internal: ["Confirm licence", "Do durable runs depend on Vercel hosting?"]

  - id: openai_agents
    name: "OpenAI Agents SDK"
    language_names: { typescript: "OpenAI Agents SDK for TypeScript" }
    short: "OpenAI Agents"
    kind: framework
    rank: 3
    simpler: raw_api
    maintainer: "OpenAI"
    languages: [python, typescript]
    license: "MIT"
    status: "Stable 0.x; version 1.0 is in alpha with breaking renames."
    api_maturity: breaking_soon
    maintenance: active
    idea: "A few small building blocks: agents, tools, handoffs from one agent to another, and guardrails."
    when: "You want a working agent fast, mostly on OpenAI models, with triage that hands work to specialists."
    why: "The quickest start, built-in guardrails and voice, and the best support from durable engines (Temporal, DBOS, Restate)."
    how: "Start with one agent and tools. Add handoffs for triage. Put it on Temporal if runs are long. Pin the version before 1.0 lands."
    strengths: ["Very fast start", "Guardrails and budgets built in", "Strong durable-engine support"]
    tradeoffs: ["Best with OpenAI; hosted tools are OpenAI-only", "1.0 will break code", "OpenAI's hosted test tool was shut down", "Handoffs get messy beyond about 10 agent types"]
    best_for: "Fast starts, triage-and-handoff designs, OpenAI-centred teams."
    avoid_when: "You need API stability right now, or more than about 10 agent types."
    protocols: { mcp: "client", a2a: "in 1.0 alpha", ag_ui: "not stated" }
    ratings: { simplicity: 5, resilience: 3, structure: 3, visibility: 3, safety: 4, future: 3, ease: 5 }
    confidence: high

  - id: strands
    name: "Strands Agents (AWS)"
    language_names: { typescript: "Strands Agents for TypeScript" }
    short: "Strands"
    kind: framework
    rank: 10
    simpler: raw_api
    maintainer: "AWS"
    languages: [python, typescript]
    license: "Apache-2.0"
    status: "Moved into a new repo in 2026; a Rust version is in preview."
    api_maturity: fast_moving
    maintenance: active
    idea: "Let the model drive: a small loop with tools, limits and budgets, paired with AWS Bedrock AgentCore for running it."
    when: "AWS teams that want managed identity, policy, tests and secure hosting."
    why: "AgentCore is the most complete managed governance stack: identity, policies, a registry, evaluations, GovCloud."
    how: "Write a small agent, deploy to AgentCore Runtime, use AgentCore Policy and Evaluations."
    strengths: ["Very little code", "Strong AWS governance", "Budgets and turn limits"]
    tradeoffs: ["Much less value off AWS", "Package layout still moving", "Few independent reviews"]
    best_for: "AWS teams that need governance."
    avoid_when: "You are not on AWS, or you need a stable package layout."
    protocols: { mcp: "yes", a2a: "yes", ag_ui: "not stated" }
    ratings: { simplicity: 4, resilience: 3, structure: 3, visibility: 4, safety: 5, future: 3, ease: 4 }
    confidence: medium
    caveats: ["Human approval steps are not documented in the main README.", "Download numbers are inflated by automated installs; do not read them as users."]

  - id: claude_agent
    name: "Claude Agent SDK"
    language_names: { typescript: "Claude Agent SDK for TypeScript" }
    short: "Claude Agent SDK"
    kind: framework
    rank: 4
    simpler: null
    maintainer: "Anthropic"
    languages: [python, typescript]
    license: "Anthropic Commercial Terms (not fully open source)"
    status: "Still 0.x with very frequent releases. Renamed from Claude Code SDK."
    api_maturity: "0.x"
    maintenance: active
    idea: "The Claude Code agent as a library: it already has shell, file editing, search, web, sub-agents, hooks and permission checks."
    when: "The agent needs a computer: writing code, running commands, working through files and data."
    why: "You get a strong, tested agent loop with tools on day one, plus budgets and automatic context trimming."
    how: "Run it in a container, design permissions carefully, save sessions outside the container, and set a budget per run."
    strengths: ["Ready-made computer tools", "Sub-agents with clean context", "Permissions, hooks and budgets"]
    tradeoffs: ["Claude models only", "Not a fully open licence", "No A2A"]
    best_for: "Coding, ops and file-heavy automation."
    avoid_when: "You need several model vendors, A2A, a fully open licence, or you cannot sandbox shell access."
    protocols: { mcp: "native", a2a: "none", ag_ui: "not stated" }
    ratings: { simplicity: 3, resilience: 2, structure: 3, visibility: 2, safety: 4, future: 2, ease: 4 }
    confidence: medium
    caveats: ["The hosted Managed Agents beta is not HIPAA or zero-data-retention eligible; self-hosting the SDK is.", "Reports of 1,000 parallel sub-agents come from a secondary source."]

  - id: pydantic_ai
    name: "PydanticAI"
    short: "PydanticAI"
    kind: framework
    rank: 9
    simpler: raw_api
    maintainer: "Pydantic"
    languages: [python]
    license: "MIT"
    status: "Version 2 since June 2026, frequent releases."
    api_maturity: fast_moving
    maintenance: active
    idea: "A typed agent: tool inputs are checked before your code runs, and outputs always match the shape you defined."
    when: "Python teams that want strict, checked inputs and outputs, budgets per run, and to bring their own durable engine."
    why: "Best typing, usage limits for tokens, tool calls and cost, built-in tests, and support for about ten durable engines."
    how: "Define outputs as Pydantic models, set usage limits, add Temporal or DBOS when runs get long."
    strengths: ["Strict typing", "Budgets built in", "Works with many durable engines", "Model-agnostic with fallbacks"]
    tradeoffs: ["Saves no progress by default: bring an engine", "No role or handoff building blocks", "No built-in user roles or access control"]
    best_for: "Typed, budget-capped Python agents, teams already on Temporal or DBOS."
    avoid_when: "Role-based crews or handoff designs, or you expect built-in access control."
    protocols: { mcp: "yes", a2a: "via fasta2a", ag_ui: "yes" }
    ratings: { simplicity: 4, resilience: 3, structure: 3, visibility: 5, safety: 5, future: 5, ease: 4 }
    confidence: high

  - id: crewai
    name: "CrewAI"
    short: "CrewAI"
    kind: framework
    rank: 5
    simpler: null
    maintainer: "CrewAI Inc."
    languages: [python]
    license: "MIT"
    status: "Almost daily releases."
    api_maturity: fast_moving
    maintenance: active
    idea: "A crew of agents, each with a role, a goal and a backstory, working on tasks. Flows add event-driven steps."
    when: "A multi-agent prototype where the work maps to job roles: researcher, writer, reviewer."
    why: "The fastest way from idea to a working team of agents, and easy for business teams to read. A paid platform adds a control plane."
    how: "Prototype the crew, set iteration limits, and move the critical production path to a more controlled framework if needed."
    strengths: ["Easiest start for multi-agent", "Role model is easy to explain", "Large community"]
    tradeoffs: ["No built-in token budget", "Manager-worker delegation is unreliable", "Agents chat a lot, which costs tokens", "Hard to debug"]
    best_for: "Role-based multi-agent prototypes and business automation."
    avoid_when: "Cost-sensitive or tightly controlled production paths."
    protocols: { mcp: "core", a2a: "pinned older version", ag_ui: "yes" }
    ratings: { simplicity: 3, resilience: 2, structure: 4, visibility: 3, safety: 2, future: 3, ease: 5 }
    confidence: medium
    check_internal: ["Download figures conflict between sources", "Named production users not verified"]

  - id: agno
    name: "Agno"
    short: "Agno"
    kind: framework
    rank: 12
    simpler: null
    maintainer: "Agno Inc."
    languages: [python]
    license: "Apache-2.0 (telemetry on by default)"
    status: "Version 3 since August 2026. Positioned as a self-hosted agent platform."
    api_maturity: fast_moving
    maintenance: active
    idea: "Agents, teams and workflows served by AgentOS, a ready web service with login, roles, audit logs, scheduling and approvals."
    when: "You want an all-in-one agent platform that runs on your own servers and keeps data in your control."
    why: "You get the platform parts (roles, audit, schedules, approvals) without building them."
    how: "Run AgentOS in Docker on your cloud, store sessions in Postgres, turn telemetry off if needed."
    strengths: ["Self-hosted platform included", "Roles and audit logs", "MCP, A2A and AG-UI"]
    tradeoffs: ["Telemetry on by default", "Breaking major versions", "Very few independent reviews"]
    best_for: "Self-hosted all-in-one agent platform with access control."
    avoid_when: "Regulated buyers wary of default telemetry or frequent breaking changes."
    protocols: { mcp: "yes", a2a: "yes", ag_ui: "yes" }
    ratings: { simplicity: 3, resilience: 4, structure: 4, visibility: 4, safety: 4, future: 3, ease: 4 }
    confidence: low
    caveats: ["Few independent reviews exist, so these facts lean on the vendor's own material."]

  - id: llamaindex
    name: "LlamaIndex Workflows / LlamaAgents"
    language_names: { typescript: "LlamaIndex.TS" }
    short: "LlamaIndex"
    kind: framework
    rank: 11
    simpler: null
    maintainer: "LlamaIndex Inc."
    languages: [python, typescript]   # TypeScript version is smaller (see the -2 under language)
    license: "MIT"
    status: "Agent work moved to the separate workflows and llama-agents packages."
    api_maturity: fast_moving
    maintenance: active
    idea: "Event-driven async workflows built for document work: reading, OCR, extraction, sorting, checking and human review."
    when: "Agents that work through documents, forms and files, often inside a company network."
    why: "Strongest tools for turning messy documents into clean data, with human review steps."
    how: "Build a workflow per document type, persist state to a database, add LlamaParse or your own parser."
    strengths: ["Best document tools", "Handoff and planner patterns", "Can run behind a firewall"]
    tradeoffs: ["Weaker for general multi-agent networks", "No A2A package found", "Pull toward paid LlamaCloud"]
    best_for: "Document, OCR and extraction agents."
    avoid_when: "General agent networks that need A2A."
    protocols: { mcp: "yes", a2a: "none found", ag_ui: "not stated" }
    ratings: { simplicity: 3, resilience: 3, structure: 3, visibility: 3, safety: 3, future: 4, ease: 3 }
    confidence: medium
    caveats: ["A TypeScript version of the agent packages could not be confirmed."]

  - id: haystack
    name: "Haystack"
    short: "Haystack"
    kind: framework
    rank: 15
    simpler: null
    maintainer: "deepset"
    languages: [python]
    license: "Apache-2.0"
    status: "Version 3.0 in July 2026 put agents first and broke some older code."
    api_maturity: fast_moving
    maintenance: active
    idea: "Pipelines made of components, plus an agent component, with a strong focus on search over documents and testing."
    when: "Enterprise agents that lean on search and retrieval and must be well tested."
    why: "Mature retrieval parts and test helpers like fake model components."
    how: "Build retrieval as a pipeline, add the agent component on top, test with fake models."
    strengths: ["Mature retrieval", "Good testing helpers", "Runs on your own servers"]
    tradeoffs: ["Python only", "Not for free-form multi-agent", "Version 3 upgrade cost"]
    best_for: "Retrieval-heavy enterprise agents with strong testing."
    avoid_when: "TypeScript teams or free-form multi-agent systems."
    protocols: { mcp: "unverified", a2a: "none", ag_ui: "none" }
    ratings: { simplicity: 3, resilience: 2, structure: 3, visibility: 4, safety: 3, future: 4, ease: 3 }
    confidence: medium
    caveats: ["Some agent features come from secondary sources."]

  - id: mastra
    name: "Mastra"
    short: "Mastra"
    kind: framework
    rank: 8
    simpler: vercel_ai
    maintainer: "Mastra"
    languages: [typescript]
    license: "Apache-2.0 core; some enterprise features need a paid licence in production"
    status: "1.0 in January 2026, very frequent releases, fastest growing framework."
    api_maturity: fast_moving
    maintenance: active
    idea: "A full TypeScript toolkit on top of the AI SDK: agents, workflows that can pause, rich memory, tests and a local studio."
    when: "A production TypeScript or Next.js product that needs memory, workflows and tests in one place."
    why: "Batteries included, so you do not rebuild memory, pausing or tests around the AI SDK."
    how: "Use workflows for fixed steps, agents inside them, lock dependency versions and check package sources."
    strengths: ["Richest memory in TypeScript", "Workflows that pause and resume", "Built-in tests and studio"]
    tradeoffs: ["TypeScript only", "Some features under a paid licence", "Very fast release pace"]
    best_for: "Production TypeScript agents with memory and workflows."
    avoid_when: "Python teams, or the plain AI SDK already covers your needs."
    protocols: { mcp: "server authoring", a2a: "unverified", ag_ui: "not stated" }
    ratings: { simplicity: 3, resilience: 4, structure: 4, visibility: 4, safety: 3, future: 3, ease: 4 }
    confidence: medium
    caveats: ["Fake @mastra packages on npm were reported in June 2026 (one source): use a lockfile and check package origin."]

  - id: google_adk
    name: "Google Agent Development Kit (ADK)"
    language_names: { typescript: "Google ADK for TypeScript", java_go: "Google ADK for Java or Go" }
    short: "Google ADK"
    kind: framework
    rank: 7
    simpler: null
    maintainer: "Google"
    languages: [python, typescript, java, go]
    license: "Apache-2.0"
    status: "Version 2.0 released across languages in 2026."
    api_maturity: fast_moving
    maintenance: active
    idea: "A graph engine where agents, tools and plain functions are all steps. Strong focus on A2A between agents."
    when: "Google Cloud and Gemini users, companies with several languages, or networks of agents from different vendors."
    why: "Widest language support, built-in testing with simulated users, native A2A, and Google Cloud security controls."
    how: "Build with the graph workflows, test with the eval suite, deploy to Agent Runtime or Cloud Run, watch costs closely."
    strengths: ["Python, TypeScript, Java and Go", "Native A2A", "Good built-in tests"]
    tradeoffs: ["Moderate to steep learning curve", "Best on Gemini and Google Cloud", "2.0 changed behaviour in quiet ways", "Loops can run up costs if unwatched"]
    best_for: "Google Cloud, multi-language teams, A2A agent networks."
    avoid_when: "Quick prototypes outside Google Cloud, or no budget monitoring."
    protocols: { mcp: "yes", a2a: "native", ag_ui: "yes" }
    ratings: { simplicity: 2, resilience: 4, structure: 5, visibility: 5, safety: 4, future: 3, ease: 2 }
    confidence: medium
    caveats: ["The 7-day limit for long-running operations comes from a search summary only."]

  - id: ms_agent
    name: "Microsoft Agent Framework"
    language_names: { dotnet: "Microsoft Agent Framework for .NET" }
    short: "MS Agent Framework"
    kind: framework
    rank: 6
    simpler: null
    maintainer: "Microsoft"
    languages: [python, dotnet]
    license: "MIT"
    status: "1.0 released April 2026 with a long-term support promise. Replaces AutoGen and Semantic Kernel."
    api_maturity: stable
    maintenance: active
    idea: "Agents plus typed graph workflows, with the widest set of ready team patterns: in order, in parallel, handoff, group chat, Magentic-One."
    when: ".NET or Azure teams, or anyone moving off AutoGen or Semantic Kernel."
    why: "The only first-class .NET option, stable APIs with long-term support, and the broadest protocol support."
    how: "Use workflows for fixed processes and agents inside them. Host on Azure Foundry or your own servers."
    strengths: ["Only real .NET choice", "Long-term support", "Most team patterns", "MCP, A2A and AG-UI"]
    tradeoffs: ["Azure-first examples", "Python self-hosting packages still in preview", "Moving from AutoGen needs a rewrite"]
    best_for: ".NET and Azure teams, AutoGen and Semantic Kernel users."
    avoid_when: "TypeScript teams, or Python teams that need to self-host in production today."
    protocols: { mcp: "yes", a2a: "yes", ag_ui: "yes" }
    ratings: { simplicity: 2, resilience: 5, structure: 5, visibility: 4, safety: 4, future: 4, ease: 3 }
    confidence: medium
    caveats: ["Adoption numbers are unclear: public GitHub and NuGet figures could not be confirmed.", "A Go version exists in a separate repo; its maturity is unknown."]

  - id: langgraph
    name: "LangGraph"
    language_names: { typescript: "LangGraph.js" }
    short: "LangGraph"
    kind: framework
    rank: 1
    simpler: null
    maintainer: "LangChain Inc."
    languages: [python, typescript]
    license: "MIT"
    status: "Version 1.x, stable since late 2025. The hosted platform is now called LangSmith Deployment."
    api_maturity: stable
    maintenance: active
    idea: "You draw the agent as a graph: steps are nodes, arrows decide what runs next, loops are allowed. The state is saved after each step."
    when: "Long, stateful processes with branches, loops and human review at any point."
    why: "The most mature save-and-resume in the field: a run can stop, wait for a person, and continue exactly where it left off. Any team shape is possible."
    how: "Model the process as a graph, keep state in Postgres or Redis, add LangSmith for traces and tests if you want a hosted tool."
    strengths: ["Best save, resume and rewind", "Any multi-agent shape", "Large community and many production users"]
    tradeoffs: ["Hard to learn and wordy", "Deep stack traces", "Needs a database on serverless", "A2A only through the paid LangSmith server"]
    best_for: "Stateful, long-running Python or JS workflows with human review."
    avoid_when: "A simple 2-3 tool agent, role-play crews, or serverless with no database."
    protocols: { mcp: "via adapters", a2a: "only via LangSmith Agent Server", ag_ui: "partner" }
    ratings: { simplicity: 2, resilience: 5, structure: 5, visibility: 5, safety: 3, future: 4, ease: 2 }
    confidence: high

  - id: low_code
    name: "Low-code builder (n8n, Dify or Langflow)"
    short: "Low-code builder"
    kind: low_code
    rank: null
    simpler: null
    maintainer: "n8n GmbH, LangGenius (Dify), Langflow"
    languages: [none]
    license: "n8n: fair-code, not open source. Dify: Apache-2.0 with extra conditions. Langflow: MIT."
    status: "All three are active with very large communities. Flowise was archived and OpenAI Agent Builder shut down in 2026."
    api_maturity: fast_moving
    maintenance: active
    idea: "Build the agent by connecting boxes on a canvas, with hundreds of ready connectors to other apps."
    when: "Operations or business teams connecting SaaS apps, quick RAG or chat apps, or a trigger layer that calls a coded agent."
    why: "Fastest path for people who do not write much code, and the best library of app connectors."
    how: "n8n for app glue and approvals, Dify for RAG and chat apps, Langflow for the most open licence. Call a coded agent over HTTP or MCP when logic gets complex."
    strengths: ["No or little code", "Huge connector libraries", "Quick to show results"]
    tradeoffs: ["Complex logic gets messy and hard to test", "Licence limits for n8n and Dify", "Hosted builders can disappear"]
    best_for: "Ops teams gluing apps, fast RAG or chat apps."
    avoid_when: "Complex, unit-tested logic, or embedding in a commercial product without a licence review."
    ratings: { simplicity: 4, resilience: 2, structure: 2, visibility: 2, safety: 2, future: 2, ease: 5 }
    confidence: medium
    caveats: ["n8n has SOC 2 but not HIPAA.", "Dify's extra licence conditions for resale were not confirmed."]

# -----------------------------------------------------------------------------
# Layers: never a result on their own; layer_rules add them to a result card.
# -----------------------------------------------------------------------------
layers:
  - id: temporal
    name: "Temporal"
    group: "Durable engine"
    what: "Saves every step of a run so it can continue after any crash, even days later."
    when: "The highest-stakes, multi-day, high-volume agents."
    cost: "A cluster or the paid cloud; model calls must go in separate 'activity' steps."
    license: "MIT server, plus a paid cloud"

  - id: dbos
    name: "DBOS"
    group: "Durable engine"
    what: "Durable steps stored in Postgres; no extra server."
    when: "You already run Postgres and want the lightest option."
    cost: "Only Postgres."
    license: "MIT"

  - id: restate
    name: "Restate or Inngest"
    group: "Durable engine"
    what: "Durable steps for TypeScript and serverless. Restate is a single fast binary; Inngest is event-driven and can wait for an approval event."
    when: "Long runs in TypeScript or serverless setups."
    cost: "A new service to run; check licences (Inngest server is SSPL, Restate server licence unverified)."
    license: "Mixed"

  - id: dspy
    name: "DSPy"
    group: "Quality optimiser"
    what: "Writes and tunes your prompts automatically from labelled examples and a score. It does not run agents; your runtime does."
    when: "You have example data and a way to score results, and quality must rise by measurement."
    cost: "Hard concepts at first; re-test after DSPy upgrades (3.5 changed defaults)."
    license: "MIT"

  - id: doc_tools
    name: "Document tools"
    group: "Document layer"
    what: "Use a document specialist for reading and extraction (LlamaParse or LlamaIndex readers, or Haystack retrieval) under your main framework."
    when: "Messy PDFs, scans and forms feed the agent."
    cost: "One more library; LlamaParse is a paid service."
    license: "Mixed"

  - id: a2a
    name: "A2A (Agent2Agent)"
    group: "Protocol"
    what: "A standard for agents from different vendors to talk to each other, now under the Linux Foundation."
    when: "Agents built by different teams or vendors must work together."
    cost: "Low; check which version each side supports."
    license: "Open standard"

  - id: ag_ui
    name: "AG-UI"
    group: "Protocol"
    what: "A standard for streaming an agent's progress into a user interface."
    when: "Users watch and steer the agent live in an app."
    cost: "Low."
    license: "Open standard"

  - id: mcp
    name: "MCP (Model Context Protocol)"
    group: "Protocol"
    what: "The common standard for connecting agents to tools and data, now under the Linux Foundation."
    when: "Always. Every serious framework supports it; prefer tools that speak MCP."
    cost: "Low; review third-party MCP servers like any other dependency."
    license: "Open standard"

layers_note: "Durable engines save progress but do not handle prompts, memory or search. 'Exactly once' means each step is recorded once; actions in other systems still need a unique key so a retry does not repeat them."

retired:
  - { name: "AutoGen", status: "Archived by Microsoft in 2026; no more fixes.", use_instead: ms_agent }
  - { name: "Semantic Kernel", status: "Folded into Microsoft Agent Framework.", use_instead: ms_agent }
  - { name: "Flowise", status: "Archived in August 2026.", use_instead: low_code }
  - { name: "OpenAI Agent Builder", status: "Shut down on November 30, 2026.", use_instead: openai_agents }
  - { name: "OpenAI Assistants API", status: "Shut down in August 2026.", use_instead: openai_agents }
  - { name: "Letta", status: "Moved from a server to a coding harness; many server APIs deprecated.", use_instead: null }
  - { name: "MetaGPT, CAMEL, BeeAI", status: "Dormant or niche.", use_instead: null }

nearly_made_it: "Cloudflare Agents SDK is the strongest number 16: popular, but tied to Cloudflare Durable Objects. Pick it if you already build on Cloudflare."

# -----------------------------------------------------------------------------
# The gate: "you may not need a framework". Uses only positive rules, so an
# unanswered or "not sure" question never opens the gate.
# -----------------------------------------------------------------------------
gate:
  when: { all: [ { q: scope, in: [single, small_loop] }, { q: run_length, in: [seconds, minutes] }, { q: human, is: none }, { q: builders, in: [developers, mixed] }, { not: { q: work, is: research_team } } ] }
  headline: raw_api
  headline_rules:
    - when: { all: [ { q: work, is: computer }, { q: model, is: anthropic } ] }
      use: claude_agent
      why: "The agent needs a computer and you use Claude, so the vendor's harness gives you tested shell and file tools for free."
  title: "You may not need a framework"
  text: "Your case is small: a short loop, no long waits, no approvals, one agent. A few dozen lines of your own code are easier to read, test and change. Number 2 is the framework to move to when you outgrow that."

# =============================================================================
# Questions. Choices with 'scores: {}' (or no scores) only steer the flow,
# warnings and layers.
# =============================================================================
questions:
  - id: scope
    label: "Size"
    title: "How big is the agent you have in mind?"
    why: "Many agents need no framework. A short loop around a model call is easier to read and change. Frameworks pay off when there are many steps, pauses or several agents."
    principle: simplicity
    choices:
      - value: single
        label: "One step"
        says: "a single-step AI feature"
        example: "One model call, maybe one tool. Summarise a ticket, classify an email."
        scores: { raw_api: 3, vercel_ai: 2, openai_agents: 1, pydantic_ai: 1, strands: 1, low_code: 1, langgraph: -2, crewai: -2, ms_agent: -2, google_adk: -2, mastra: -1, llamaindex: -1, agno: -1, haystack: -1 }
      - value: small_loop
        label: "A small loop"
        says: "a small agent with two or three tools"
        example: "Two or three tools in a straight line. Look up an order, then answer."
        scores: { raw_api: 3, openai_agents: 2, vercel_ai: 2, pydantic_ai: 2, strands: 2, claude_agent: 1, smolagents: 1, mastra: 1, agno: 1, low_code: 1, langgraph: -1, crewai: -1, ms_agent: -1 }
      - value: complex
        label: "Many steps and branches"
        says: "an agent with many steps and branches"
        example: "Many tools, decisions, loops, retries. A claims process or an ops runbook."
        scores: { langgraph: 3, ms_agent: 2, google_adk: 2, mastra: 2, pydantic_ai: 1, openai_agents: 1, claude_agent: 1, strands: 1, llamaindex: 1, agno: 1, haystack: 1, raw_api: -2, smolagents: -1, low_code: -1 }
      - value: multi
        label: "Several agents"
        says: "a team of several agents"
        example: "Different agents with their own jobs work together."
        scores: { langgraph: 3, crewai: 3, ms_agent: 3, google_adk: 2, agno: 2, openai_agents: 1, mastra: 1, strands: 1, claude_agent: 1, raw_api: -3, vercel_ai: -1, haystack: -1 }

  - id: stage
    label: "Stage"
    title: "Is this a trial or something people will rely on?"
    why: "This does not change the ranking. It changes the advice: a trial gets a reminder to plan the path to production, and production adds warnings to options that save little progress or show little of what happened."
    principle: governance
    choices:
      - value: prototype
        label: "A trial or learning project"
        says: "a trial or learning project"
        example: "A demo, a research spike or a way to learn how agents work."
        scores: {}
      - value: production
        label: "Production"
        says: "meant for production"
        example: "Real users or real money depend on it."
        scores: {}

  - id: builders
    label: "Builders"
    title: "Who will build and look after it?"
    why: "Visual builders let non-developers ship fast, but complex logic gets hard to test on a canvas. Code frameworks need developers."
    principle: governance
    choices:
      - value: developers
        label: "Developers"
        says: "developers"
        example: "People who write and review code every day."
        scores: { low_code: -2 }
      - value: mixed
        label: "A mix"
        says: "a mix of developers and business people"
        example: "Some developers, some ops or business people who build flows."
        scores: { low_code: 2, crewai: 1 }
      - value: no_code
        label: "Mostly non-developers"
        says: "mostly non-developers"
        example: "Ops, support or business teams with little coding time."
        scores: { low_code: 3, crewai: -1, raw_api: -3, openai_agents: -3, langgraph: -3, vercel_ai: -3, claude_agent: -3, ms_agent: -3, google_adk: -3, mastra: -3, pydantic_ai: -3, strands: -3, llamaindex: -3, agno: -3, smolagents: -3, haystack: -3 }

  - id: language
    label: "Language"
    title: "Which programming language will the team use?"
    why: "This is the strongest filter. Several top frameworks exist in only one language, so the answer removes options rather than adding points."
    principle: governance
    choices:
      - value: python
        label: "Python"
        says: "Python"
        example: "Data, ML and most backend AI work."
        scores: {}
      - value: typescript
        label: "TypeScript / JavaScript"
        says: "TypeScript"
        example: "Web products, Next.js, Node services."
        scores: { llamaindex: -2 }
      - value: dotnet
        label: "C# / .NET"
        says: "C# / .NET"
        example: "Microsoft stacks and enterprise backends."
        scores: {}
      - value: java_go
        label: "Java or Go"
        says: "Java or Go"
        example: "JVM services or Go backends."
        scores: { ms_agent: -2 }

  - id: model
    label: "Model"
    title: "Which AI models will you use?"
    why: "Some frameworks are built around one vendor's models. If you may switch or mix models, pick one that works with many."
    principle: future_proofing
    choices:
      - value: openai
        label: "Mostly OpenAI"
        says: "mostly OpenAI models"
        example: "GPT models, maybe OpenAI's hosted tools."
        scores: { openai_agents: 3, vercel_ai: 1, google_adk: -1 }
      - value: anthropic
        label: "Mostly Claude"
        says: "mostly Claude models"
        example: "Claude models, directly or through AWS, Google Cloud or Azure."
        scores: { claude_agent: 3, strands: 1, openai_agents: -1, google_adk: -1 }
      - value: google
        label: "Mostly Gemini"
        says: "mostly Gemini models"
        example: "Gemini models on Google Cloud."
        scores: { google_adk: 3, openai_agents: -1 }
      - value: mixed
        label: "Several, or may switch"
        says: "several models (and may switch)"
        example: "Use different models per step, or keep the option to change."
        scores: { langgraph: 2, pydantic_ai: 2, mastra: 2, vercel_ai: 2, crewai: 1, strands: 1, agno: 1, haystack: 1, llamaindex: 1, ms_agent: 1, smolagents: 1, raw_api: -1 }
      - value: local
        label: "Open models we run ourselves"
        says: "open models you run yourself"
        example: "Llama, Qwen, Mistral and similar, on our own machines."
        scores: { smolagents: 2, pydantic_ai: 2, haystack: 2, langgraph: 1, llamaindex: 1, agno: 1, vercel_ai: 1, mastra: 1, crewai: 1, openai_agents: -1, google_adk: -1 }

  - id: cloud
    label: "Cloud"
    title: "Where will it run?"
    why: "Each big cloud has a favourite framework plus a managed runtime for it. On the matching cloud you get hosting, identity and tests for free. Off it, much of the advantage goes away."
    principle: scalability
    choices:
      - value: aws
        label: "AWS"
        says: "on AWS"
        example: "Bedrock, Lambda, ECS."
        scores: { strands: 3, claude_agent: 1, google_adk: -1, ms_agent: -1 }
      - value: azure
        label: "Azure"
        says: "on Azure"
        example: "Azure AI Foundry, App Service, AKS."
        scores: { ms_agent: 3, google_adk: -1, strands: -1 }
      - value: gcp
        label: "Google Cloud"
        says: "on Google Cloud"
        example: "Vertex AI, Cloud Run, GKE."
        scores: { google_adk: 3, strands: -1, ms_agent: -1 }
      - value: edge
        label: "Vercel or similar serverless"
        says: "on Vercel-style serverless"
        example: "Serverless functions next to a web front end."
        scores: { vercel_ai: 3, mastra: 2, langgraph: -1, ms_agent: -1 }
      - value: own
        label: "Our own servers"
        says: "on your own servers"
        example: "Kubernetes, VMs or a private data centre."
        scores: { agno: 2, langgraph: 1, pydantic_ai: 1, haystack: 1, llamaindex: 1, low_code: 1, strands: -1, google_adk: -1 }
      - value: undecided
        label: "Not decided yet"
        says: "on a cloud not chosen yet"
        example: "Any of the above could work."
        scores: {}

  - id: managed
    label: "Runtime"
    title: "Do you want your cloud to run the agents for you?"
    why: "Managed agent runtimes (AWS AgentCore, Google Agent Runtime, Azure Foundry, LangSmith Deployment) give you hosting, identity and tests. They are also where lock-in now lives: leaving them costs more than switching libraries."
    principle: future_proofing
    choices:
      - value: managed
        label: "Yes, a managed runtime"
        says: "a managed runtime from your cloud"
        example: "We want hosting, identity and monitoring handled for us."
        scores: { strands: 1, ms_agent: 1, google_adk: 1, langgraph: 1, crewai: 1, raw_api: -1 }
      - value: library
        label: "No, we run it ourselves"
        says: "a setup you deploy and run yourself"
        example: "Containers or functions we deploy and monitor."
        scores: { raw_api: 1, pydantic_ai: 1, langgraph: 1, openai_agents: 1, vercel_ai: 1 }

  - id: run_length
    label: "Run time"
    title: "How long does one task run?"
    why: "A request that finishes in seconds can simply be retried. A task that runs for hours, or waits for a person, must save its progress and continue after a crash."
    principle: resilience
    choices:
      - value: seconds
        label: "Seconds"
        says: "seconds"
        example: "One request, one answer."
        scores: { raw_api: 2, vercel_ai: 1, openai_agents: 1, pydantic_ai: 1, smolagents: 1, langgraph: -1, ms_agent: -1 }
      - value: minutes
        label: "Minutes"
        says: "minutes"
        example: "A research task or a code change."
        scores: { claude_agent: 1, langgraph: 1, mastra: 1 }
      - value: long
        label: "Hours or days"
        says: "hours or days"
        example: "It waits for replies or approvals and must survive restarts."
        scores: { langgraph: 3, ms_agent: 3, mastra: 2, pydantic_ai: 2, google_adk: 2, agno: 2, openai_agents: 1, vercel_ai: 1, llamaindex: 1, strands: 1, low_code: 1, crewai: -1, haystack: -2, raw_api: -2 }

  - id: human
    label: "People"
    title: "Do people need to approve or correct the agent?"
    why: "Approval means the agent must stop, wait, maybe let a person change its plan, and continue. Only some frameworks do this well."
    principle: human_oversight
    choices:
      - value: none
        label: "No"
        says: "no one needs to approve its actions"
        example: "It runs on its own; people only see the result."
        scores: { raw_api: 1 }
      - value: approvals
        label: "Approve risky actions"
        says: "a person approves risky actions"
        example: "A person says yes before refunds, emails or deletes."
        scores: { langgraph: 2, ms_agent: 2, vercel_ai: 2, mastra: 2, agno: 2, llamaindex: 2, openai_agents: 1, pydantic_ai: 1, claude_agent: 1, google_adk: 1, low_code: 1, strands: -1, haystack: -1, raw_api: -1, smolagents: -2 }
      - value: deep
        label: "Review and edit at many points"
        says: "people review and correct it at many points"
        example: "People check, correct and restart from earlier steps."
        scores: { langgraph: 3, ms_agent: 3, google_adk: 1, mastra: 1, agno: 1, crewai: -1, claude_agent: -1, strands: -1, haystack: -2, raw_api: -2, smolagents: -3 }

  - id: existing_engine
    label: "Engine"
    title: "Do you already run a workflow engine?"
    why: "Some frameworks plug into engines like Temporal or DBOS that save every step. If you already run one, those frameworks fit right in."
    principle: resilience
    choices:
      - value: temporal_like
        label: "Yes: Temporal, DBOS, Restate or Inngest"
        says: "you already run a workflow engine"
        example: "We already use one for other services."
        scores: { pydantic_ai: 3, openai_agents: 3, vercel_ai: 1, llamaindex: 1, google_adk: 1 }
      - value: postgres
        label: "Just a database (Postgres)"
        says: "you have Postgres but no workflow engine"
        example: "No engine, but Postgres is there."
        scores: { agno: 2, pydantic_ai: 1, langgraph: 1 }
      - value: none
        label: "No"
        says: "you have no workflow engine yet"
        example: "Nothing like that yet."
        scores: {}

  - id: compliance
    label: "Rules"
    title: "What rules does your data have to follow?"
    why: "Strict rules either push you to frameworks you run fully yourself, or to cloud platforms that come with certified controls."
    principle: security
    choices:
      - value: light
        label: "Normal company rules"
        says: "follows normal company rules"
        example: "No special certifications needed."
        scores: {}
      - value: certified_cloud
        label: "Certified cloud is fine"
        says: "needs a certified cloud (SOC 2, HIPAA or data residency)"
        example: "We need SOC 2, HIPAA or data residency, and a big cloud can provide it."
        scores: { strands: 2, google_adk: 2, ms_agent: 2, langgraph: 1, crewai: 1 }
      - value: private
        label: "Must run in our own network"
        says: "must stay in your own network"
        example: "Our servers or private cloud; approved model APIs only."
        scores: { pydantic_ai: 2, langgraph: 2, haystack: 2, agno: 2, llamaindex: 2, smolagents: 1, low_code: 1, raw_api: 1, openai_agents: -1, ms_agent: -1, claude_agent: -1, google_adk: -2, strands: -2 }
      - value: air_gapped
        label: "No internet at all"
        says: "must stay offline, with no internet at all"
        example: "Local models only, nothing leaves the building."
        scores: { pydantic_ai: 2, haystack: 2, smolagents: 2, langgraph: 2, llamaindex: 1, agno: 1, raw_api: 1, openai_agents: -2, google_adk: -2, strands: -2 }

  - id: license
    label: "Licence"
    title: "Any licence requirements?"
    why: "If the vendor changes or shuts down, an open-source licence lets you keep going. Embedding in a product you sell needs a licence that allows it."
    principle: future_proofing
    choices:
      - value: any
        label: "No special needs"
        says: "any licence is fine"
        example: "Internal use, any licence is fine."
        scores: {}
      - value: open_source
        label: "Must be open source"
        says: "it must be open source"
        example: "Company policy requires an OSI-approved licence."
        scores: { mastra: -1, low_code: -1 }
      - value: embed
        label: "We embed it in a product we sell"
        says: "it will ship inside a product you sell"
        example: "It ships inside our commercial software."
        scores: { mastra: -1, low_code: -2, claude_agent: -1 }

  - id: work
    label: "Work"
    title: "What kind of work will the agent mostly do?"
    why: "Frameworks have clear specialties: streaming chat in apps, documents, using a computer, business processes, or teams of roles."
    principle: context_engineering
    choices:
      - value: product_chat
        label: "An assistant inside our app"
        says: "work as an assistant inside your app"
        example: "Users chat with it and watch answers stream in."
        scores: { vercel_ai: 3, mastra: 3, openai_agents: 2, langgraph: 1, pydantic_ai: 1, raw_api: 1, low_code: 1, google_adk: 1, ms_agent: 1, strands: 1, agno: 1, crewai: -2, smolagents: -1 }
      - value: documents
        label: "Work through documents"
        says: "work through documents"
        example: "Read, extract, sort and check contracts, invoices or reports."
        scores: { llamaindex: 3, haystack: 3, low_code: 1, smolagents: -1 }
      - value: computer
        label: "Use a computer"
        says: "use a computer: code, commands and files"
        example: "Write code, run commands, edit files, work with data."
        scores: { claude_agent: 3, openai_agents: 1, smolagents: 1, strands: 1, crewai: -1, llamaindex: -1, haystack: -2, low_code: -2 }
      - value: process
        label: "Run a business process"
        says: "run a business process across systems"
        example: "Steps across systems with checks and approvals."
        scores: { langgraph: 3, ms_agent: 3, google_adk: 2, mastra: 2, low_code: 2, crewai: 1, pydantic_ai: 1, openai_agents: 1, agno: 1, strands: 1, raw_api: -1, claude_agent: -1, smolagents: -2 }
      - value: research_team
        label: "A team with roles"
        says: "share work between roles such as researcher, writer and reviewer"
        example: "Researcher, writer and reviewer working together."
        scores: { crewai: 3, langgraph: 2, ms_agent: 2, agno: 2, google_adk: 1, openai_agents: 1, claude_agent: 1, smolagents: 1, strands: 1, pydantic_ai: -1, vercel_ai: -1, haystack: -1, raw_api: -2 }

  - id: doc_kind
    label: "Documents"
    title: "What do you mostly need from the documents?"
    why: "Document work splits in two. Pulling clean fields out of scans, forms and tables needs strong parsing. Finding answers across many documents needs strong search. Each has a specialist."
    principle: context_engineering
    choices:
      - value: extract
        label: "Pull out fields and data"
        says: "pull fields and data out of them"
        example: "Invoices, forms, contracts, scanned tables."
        scores: { llamaindex: 3, haystack: 1 }
      - value: search
        label: "Find answers across many documents"
        says: "find answers across many of them"
        example: "Policies, manuals, research archives."
        scores: { haystack: 3, llamaindex: 1, low_code: 1 }
      - value: both
        label: "Both"
        says: "pull out data and then search it"
        example: "Extract first, then search what was extracted."
        scores: { llamaindex: 2, haystack: 2 }

  - id: topology
    label: "Team shape"
    title: "How should the agents work together?"
    why: "Each framework is built around one team shape. Picking the one that matches yours saves a lot of custom code."
    principle: modularity
    choices:
      - value: roles
        label: "Roles, like a small company"
        says: "with job roles, like a small company"
        example: "Each agent has a job title and a goal."
        scores: { crewai: 3, agno: 2, ms_agent: 1, langgraph: 1, openai_agents: -1, pydantic_ai: -2 }
      - value: handoffs
        label: "Triage, then hand off"
        says: "with a front agent that hands cases to specialists"
        example: "A front agent passes the case to the right specialist."
        scores: { openai_agents: 3, ms_agent: 2, langgraph: 2, llamaindex: 2, google_adk: 1, strands: 1, pydantic_ai: -2 }
      - value: lead_workers
        label: "One lead, many helpers"
        says: "with one lead agent and many helpers"
        example: "A lead agent splits the work and sends parts to helpers."
        scores: { claude_agent: 2, langgraph: 2, google_adk: 2, ms_agent: 2, openai_agents: 2, strands: 2, agno: 2, mastra: 1 }
      - value: graph
        label: "A custom flow"
        says: "in a custom flow with loops and branches"
        example: "Our own shape with loops and branches."
        scores: { langgraph: 3, ms_agent: 2, google_adk: 2, mastra: 1, pydantic_ai: 1, strands: 1, crewai: -1, openai_agents: -1 }
      - value: mesh
        label: "Agents from other teams or vendors"
        says: "with agents from other teams or vendors"
        example: "Our agent must talk to agents we did not build (A2A)."
        scores: { google_adk: 3, ms_agent: 3, agno: 2, strands: 2, pydantic_ai: 1, langgraph: -1, crewai: -1, openai_agents: -1, llamaindex: -1, vercel_ai: -1 }

  - id: typing
    label: "Typing"
    title: "How strict must inputs and outputs be?"
    why: "Checked, typed data catches model mistakes before they reach your systems. Some frameworks do this for you; others leave it to you."
    principle: tool_design
    choices:
      - value: strict
        label: "Strict"
        says: "outputs must match a strict schema"
        example: "Every output must match a schema; bad data must never pass."
        scores: { pydantic_ai: 3, ms_agent: 1, langgraph: 1, mastra: 1, vercel_ai: 1, crewai: -2, smolagents: -1 }
      - value: nice
        label: "Nice to have"
        says: "important outputs are checked"
        example: "We validate the important parts."
        scores: { pydantic_ai: 1 }
      - value: loose
        label: "Free text is fine"
        says: "free text is fine"
        example: "Mostly text for people to read."
        scores: {}

  - id: tuning
    label: "Tuning"
    title: "Do you have graded examples and a way to score results?"
    why: "With a few hundred examples and a score, a tool like DSPy can write and tune your prompts for you. It does not change which framework runs the agent; it is added beside it."
    principle: continuous_improvement
    choices:
      - value: "yes"
        label: "Yes"
        says: "you have graded examples to tune with"
        example: "We have examples with good answers, or a way to grade outputs."
        scores: {}
      - value: "no"
        label: "Not yet"
        says: "there is no graded data yet"
        example: "We will tune prompts by hand for now."
        scores: {}

  - id: team_skill
    label: "Experience"
    title: "How much experience does the team have with AI agents?"
    why: "Powerful frameworks are harder to learn. A new team moves faster with a simple one and can grow later."
    principle: governance
    choices:
      - value: new
        label: "New to this"
        says: "new to agents"
        example: "First agent project."
        scores: { crewai: 2, openai_agents: 2, smolagents: 2, vercel_ai: 2, low_code: 2, raw_api: 1, pydantic_ai: 1, strands: 1, mastra: 1, agno: 1, langgraph: -2, google_adk: -1, ms_agent: -1 }
      - value: general
        label: "Some experience"
        says: "somewhat experienced with AI"
        example: "Built a few AI features."
        scores: {}
      - value: expert
        label: "Experienced"
        says: "experienced with agents and distributed systems"
        example: "Comfortable with distributed systems and debugging agents."
        scores: { langgraph: 2, raw_api: 1, ms_agent: 1, google_adk: 1, crewai: -1, low_code: -1 }

  - id: cost
    label: "Cost"
    title: "How tight is the budget per task?"
    why: "Agents can make many model calls per task. With high volume or tight budgets you need limits and cheaper models per step built in."
    principle: cost_latency
    choices:
      - value: tight
        label: "Tight, high volume"
        says: "tight, with high volume"
        example: "Thousands of runs a day; every call counts."
        scores: { pydantic_ai: 2, raw_api: 2, claude_agent: 1, openai_agents: 1, strands: 1, haystack: 1, vercel_ai: 1, smolagents: 1, crewai: -2, low_code: -1 }
      - value: moderate
        label: "Normal"
        says: "normal"
        example: "Costs matter but are not the main worry."
        scores: {}
      - value: loose
        label: "Quality first"
        says: "secondary to quality"
        example: "Few, valuable tasks; cost is secondary."
        scores: { crewai: 1 }

  # Scores come from each option's api_maturity (score_by), so they always
  # match the facts. 'overrides' are exceptions, each with a written reason.
  - id: stability
    label: "Stability"
    title: "How often can you afford to upgrade?"
    why: "Many frameworks release almost daily and break their API once a year or more. A small team running this for years needs stability."
    principle: future_proofing
    choices:
      - value: stable
        label: "Rarely: we need stability"
        says: "you need a stable API and rare upgrades"
        example: "Small team, long life, few upgrades."
        score_by: { api_maturity: { stable: 2, fast_moving: -1, "0.x": -2, breaking_soon: -2 } }
        overrides:
          ms_agent: { score: 3, reason: "1.0 came with a public long-term support promise." }
          smolagents: { score: -2, reason: "The API is stable but releases stopped in May 2026." }
      - value: fast_ok
        label: "Often: we keep up"
        says: "you can keep up with frequent upgrades"
        example: "We pin versions and upgrade on purpose."
        score_by: { api_maturity: { stable: 0, fast_moving: 0, "0.x": 1, breaking_soon: 1 } }

  - id: quality_tools
    label: "Testing"
    title: "How do you want to test and trace the agent?"
    why: "You cannot improve what you cannot measure. Some frameworks ship tests and tracing; others expect you to plug in your own."
    principle: eval_driven
    choices:
      - value: built_in
        label: "Built in, please"
        says: "you want tests and tracing built in"
        example: "Tests and traces should come with the framework or its platform."
        scores: { langgraph: 2, google_adk: 2, pydantic_ai: 2, mastra: 2, strands: 2, ms_agent: 1, crewai: 1, haystack: 1, agno: 1, openai_agents: -1, claude_agent: -1, vercel_ai: -1, smolagents: -1, raw_api: -2 }
      - value: bring_own
        label: "We bring our own"
        says: "you bring your own test and tracing tools"
        example: "We use Langfuse, Braintrust, Datadog or similar."
        scores: { vercel_ai: 1 }
      - value: later
        label: "We will decide later"
        says: "testing will be decided later"
        example: "Not a priority yet."
        scores: {}

# =============================================================================
# Hard limits: only well-confirmed facts.
# =============================================================================
hard_limits:
  - id: ts_only
    when: { q: language, is: python }
    rule_out: [vercel_ai, mastra]
    reason: "These two exist only for TypeScript."

  - id: python_only
    when: { q: language, is: typescript }
    rule_out: [crewai, pydantic_ai, agno, smolagents, haystack, ms_agent]
    reason: "These are built for Python (Microsoft's also for .NET), not TypeScript."

  - id: dotnet_only_maf
    when: { q: language, is: dotnet }
    rule_out: [langgraph, vercel_ai, openai_agents, claude_agent, crewai, google_adk, mastra, pydantic_ai, strands, llamaindex, agno, smolagents, haystack]
    reason: "Microsoft Agent Framework is the only full agent framework for .NET."

  - id: java_go
    when: { q: language, is: java_go }
    rule_out: [langgraph, vercel_ai, openai_agents, claude_agent, crewai, mastra, pydantic_ai, strands, llamaindex, agno, smolagents, haystack, ms_agent]
    reason: "None of these has a Java or Go version. Google ADK is the main framework that does."

  - id: claude_only
    when: { q: model, in: [openai, google, mixed, local] }
    rule_out: [claude_agent]
    reason: "The Claude Agent SDK runs Claude models only."

  - id: no_a2a
    when: { q: topology, is: mesh }
    rule_out: [claude_agent]
    reason: "The Claude Agent SDK does not support A2A, the standard for agents from different vendors to talk."

  - id: air_gap_claude
    when: { q: compliance, is: air_gapped }
    rule_out: [claude_agent]
    reason: "With no internet you need local models, and this SDK needs Claude models from a cloud."

  - id: oss_licence
    when: { q: license, is: open_source }
    rule_out: [claude_agent]
    reason: "The Claude Agent SDK is used under Anthropic's commercial terms, not an open-source licence."

  - id: no_resume
    when: { any: [ { q: run_length, is: long }, { q: human, is: deep } ] }
    rule_out: [smolagents]
    reason: "It cannot save progress and continue later, which long runs and deep human review need."

  - id: no_developers
    when: { q: builders, is: no_code }
    rule_out: [raw_api, smolagents, vercel_ai, openai_agents, strands, claude_agent, pydantic_ai, crewai, agno, llamaindex, haystack, mastra, google_adk, ms_agent, langgraph]
    reason: "Without developers, a code framework cannot be built or looked after. If the logic outgrows a visual builder, bring in developers and run the picker again."

  - id: needs_framework
    when: { any: [ { q: run_length, is: long }, { q: human, is: deep }, { all: [ { q: human, is: approvals }, { q: run_length, in: [minutes, long] } ] }, { q: scope, is: multi } ] }
    rule_out: [raw_api]
    reason: "Your case needs saved progress, approval pauses or several agents. Your own loop would have to rebuild all of that. If you still want no framework, run your loop on a durable engine such as Temporal or DBOS."

# =============================================================================
# Warnings. add_to: a list of option ids, or 'all'.
# if_rating_at_most: only options whose rating is at or below the number
# (any of the listed ratings).
# =============================================================================
warnings:
  # Answers that do not fit together. Notices catch these on the way through
  # the questions; shared links and examples skip notices, so say it here too.
  - when: { all: [ { q: compliance, is: air_gapped }, { q: model, in: [openai, anthropic, google] } ] }
    add_to: all
    text: "Your answers conflict: the system must run with no internet, but the chosen model only runs in the vendor's cloud. Pick a model you run yourself, or allow a private cloud connection."

  - when: { all: [ { q: compliance, is: air_gapped }, { q: cloud, is: edge } ] }
    add_to: all
    text: "Your answers conflict: the system must run with no internet, but edge or serverless hosting runs on a vendor's network. Plan to host it yourself."

  - when: { q: stage, is: prototype }
    add_to: all
    text: "This is a trial. Before real users depend on it, run the picker again with Production and plan the move."

  - when: { q: stage, is: production }
    add_to: all
    if_rating_at_most: { resilience: 2 }
    text: "For production: this saves little progress on its own. Add a durable engine or keep runs short and safe to retry."

  - when: { q: stage, is: production }
    add_to: all
    if_rating_at_most: { visibility: 2 }
    text: "For production: add tracing (OpenTelemetry) and a test set before launch; little comes built in."

  - when: { q: stage, is: prototype }
    add_to: [crewai]
    text: "A common path: prototype the crew here, then move the critical production flow to a more controlled framework."

  - when: { q: language, is: typescript }
    add_to: [llamaindex]
    text: "A TypeScript version of the agent packages could not be confirmed. Check before you plan on it."

  - when: { q: language, is: java_go }
    add_to: [ms_agent]
    text: "The Go version lives in a separate repo and its maturity is unknown. There is no Java version."

  - when: { q: language, is: python }
    add_to: [ms_agent]
    text: "Python self-hosting packages are still in preview. Check before going live."

  - when: { q: human, in: [approvals, deep] }
    add_to: [strands]
    text: "Human approval steps are not documented in the main README. Confirm how AgentCore handles them first."

  - when: { q: license, in: [open_source, embed] }
    add_to: [mastra]
    text: "Some Mastra features sit under a paid enterprise licence. Check which ones you use."

  - when: { q: license, in: [open_source, embed] }
    add_to: [low_code]
    text: "n8n is not open source and Dify has extra conditions. Langflow (MIT) is the safest choice here."

  - when: { q: compliance, in: [certified_cloud, private, air_gapped] }
    add_to: [agno]
    text: "Agno sends usage data by default. Turn telemetry off before handling sensitive data."

  - when: { q: compliance, is: certified_cloud }
    add_to: [claude_agent]
    text: "Use the SDK in your own container or through Bedrock, Vertex or Foundry; the hosted Managed Agents beta is not HIPAA or zero-data-retention eligible."

  - when: { q: compliance, is: certified_cloud }
    add_to: [low_code]
    text: "n8n has SOC 2 but not HIPAA."

  - when: { q: stability, is: stable }
    add_to: [openai_agents]
    text: "Version 1.0 renames key parts and does not move old saved conversations. Pin the version and plan the upgrade."

  - when: { q: stability, is: stable }
    add_to: [low_code]
    text: "Two well-known visual builders closed in 2026. Keep your logic exportable."

  - when: { q: cost, is: tight }
    add_to: [crewai]
    text: "CrewAI has no built-in token budget. Set max_iter and similar limits on every agent."

  - when: { all: [ { q: cost, is: tight }, { q: scope, is: multi } ] }
    add_to: [crewai, langgraph, ms_agent, google_adk, agno]
    text: "Agents that discuss with each other multiply calls: four agents over five rounds is at least twenty calls per task."

  - when: { q: quality_tools, in: [built_in, later] }
    add_to: [openai_agents]
    text: "OpenAI's hosted evals were shut down on November 30, 2026. Plan for a third-party test tool."

  - when: { q: work, is: computer }
    add_to: [claude_agent, smolagents, openai_agents]
    text: "Give the agent a sandbox and the smallest permissions that work. Never run with all checks off on real repos or credentials."

  - when: { q: cloud, is: edge }
    add_to: [langgraph]
    text: "Serverless needs an external database (Postgres or Redis) to save progress."

  - when: { q: team_skill, is: new }
    add_to: [langgraph, google_adk]
    text: "Expect a steep start. Build one small flow first before modelling the whole process."

  - when: { q: topology, is: lead_workers }
    add_to: [crewai]
    text: "Manager-and-workers delegation in CrewAI is reported as unreliable. Prefer a fixed order or Flows."

  - when: { q: topology, is: mesh }
    add_to: [langgraph]
    text: "A2A works only through the paid LangSmith Agent Server, not the open-source library."

  - when: { q: topology, is: mesh }
    add_to: [crewai, openai_agents]
    text: "A2A support is early (an older pinned version, or still in alpha). Test it against your partners first."

  - when: { q: managed, is: managed }
    add_to: [strands, ms_agent, google_adk, langgraph, crewai]
    text: "With a managed runtime, lock-in moves from the library to the platform. Keep prompts and control flow in your own code so you can leave."

# =============================================================================
# Layer rules: add a layer to options' cards. add_to: ids or 'all';
# 'except' removes ids from 'all'.
# =============================================================================
layer_rules:
  - when: { all: [ { q: tuning, is: "yes" }, { q: language, is: python } ] }
    add_to: all
    except: [low_code]
    layer: dspy
    text: "Use DSPy to tune the prompts of your key steps against your examples, then run them in this framework."

  # DSPy is Python only: other languages use it as a separate offline step.
  - when: { all: [ { q: tuning, is: "yes" }, { q: language, in: [typescript, dotnet, java_go] } ] }
    add_to: all
    except: [low_code]
    layer: dspy
    text: "DSPy is Python only. Run it as a small separate script to tune your prompts against your examples, then copy the tuned prompts into your app."

  # Language not given: say both ways.
  - when: { all: [ { q: tuning, is: "yes" }, { not: { q: language, in: [python, typescript, dotnet, java_go] } } ] }
    add_to: all
    except: [low_code]
    layer: dspy
    text: "Use DSPy to tune your prompts against your examples. It is Python only: in Python, run it in your app; in other languages, run it as a separate script and copy the tuned prompts in."

  - when: { q: work, is: documents }
    add_to: all
    except: [llamaindex, haystack, low_code]
    layer: doc_tools
    text: "Let a document specialist read and extract, and this framework run the agent."

  - when: { all: [ { q: run_length, is: long }, { q: existing_engine, is: temporal_like } ] }
    add_to: [pydantic_ai, openai_agents]
    layer: temporal
    text: "Run it on the engine you already have so long tasks survive crashes."

  - when: { all: [ { q: run_length, is: long }, { q: existing_engine, is: postgres } ] }
    add_to: [pydantic_ai, openai_agents, llamaindex]
    layer: dbos
    text: "DBOS adds durable steps using only Postgres."

  - when: { all: [ { q: run_length, is: long }, { q: existing_engine, in: [none] } ] }
    add_to: [pydantic_ai, openai_agents]
    layer: temporal
    text: "This framework does not save progress on its own. Add a durable engine; Temporal is the most proven."

  - when: { all: [ { q: run_length, is: long }, { q: language, is: typescript } ] }
    add_to: [vercel_ai]
    layer: restate
    text: "For long runs off Vercel, Restate or Inngest add durable steps."

  - when: { q: topology, is: mesh }
    add_to: [google_adk, ms_agent, agno, strands, pydantic_ai]
    layer: a2a
    text: "Expose and call other agents through A2A."

  - when: { q: work, is: product_chat }
    add_to: [langgraph, mastra, ms_agent, google_adk, agno, pydantic_ai, crewai]
    layer: ag_ui
    text: "Use AG-UI to stream progress into your app."

# =============================================================================
# Combos: advice when two options are the top 2 and close.
# =============================================================================
combos:
  - pair: [vercel_ai, mastra]
    text: "Mastra is built on the AI SDK. Start with the AI SDK; add Mastra when you need memory, workflows and tests."
  - pair: [crewai, langgraph]
    text: "A common path: prototype the crew in CrewAI, then move the critical production flow to LangGraph."
  - pair: [raw_api, openai_agents]
    text: "Start with your own loop; switch to the SDK when you need handoffs or guardrails."
  - pair: [raw_api, pydantic_ai]
    text: "Start with your own loop; switch when you want typed outputs and budgets without writing them."
  - pair: [raw_api, vercel_ai]
    text: "The AI SDK is barely more than your own loop, with streaming and provider switching done for you."
  - pair: [low_code, langgraph]
    text: "Let the visual builder handle triggers and app connectors, and call a coded agent over HTTP or MCP for complex logic."
  - pair: [llamaindex, haystack]
    text: "Both are document specialists. LlamaIndex is stronger at extraction; Haystack at search pipelines and testing."
  - pair: [llamaindex, langgraph]
    text: "Use LlamaIndex for reading and extraction, and LangGraph for the long process around it."
  - pair: [strands, claude_agent]
    text: "Both run well on AWS Bedrock. Strands for general agents with AgentCore, the Claude Agent SDK when the agent needs a computer."
  - pair: [langgraph, ms_agent]
    text: "Both are strong at long, stateful processes. Language and cloud usually decide: Python and any cloud for LangGraph, .NET or Azure for Microsoft's."

# =============================================================================
# Examples: ready-made cases. 'expect' is the hoped-for number 1.
# 'expect_layer' (optional) must appear on number 1's card.
# Unlisted answers count as "not answered".
# =============================================================================
examples:
  - id: email_summary
    title: "Email summary"
    story: "Summarise each incoming email and tag it. One model call, Python, Claude."
    answers: { scope: single, stage: production, builders: developers, language: python, model: anthropic, cloud: aws, run_length: seconds, human: none, work: product_chat, team_skill: general, cost: tight }
    expect: raw_api

  - id: repo_helper
    title: "Repo helper"
    story: "A small agent that reads a repo, runs the tests and explains failures. Claude models."
    answers: { scope: small_loop, stage: prototype, builders: developers, language: typescript, model: anthropic, run_length: minutes, human: none, work: computer, team_skill: general }
    expect: claude_agent

  - id: judge_tuning
    title: "Tune a quality judge"
    story: "We have 2,000 graded examples and want a cheaper model to grade search results as well as the big one."
    answers: { scope: single, stage: production, builders: developers, language: python, model: mixed, run_length: seconds, human: none, work: product_chat, tuning: "yes", team_skill: expert, cost: tight }
    expect: raw_api
    expect_layer: dspy

  - id: support_triage
    title: "Support triage"
    story: "A support bot reads tickets and hands them to billing, tech or returns specialists. OpenAI models, Python."
    answers: { scope: multi, stage: production, builders: developers, language: python, model: openai, cloud: aws, managed: library, run_length: seconds, human: none, work: product_chat, topology: handoffs, team_skill: general, cost: tight }
    expect: openai_agents

  - id: insurance_claims
    title: "Insurance claims"
    story: "Claims move through checks, document reading and adjuster approval over several days. Must survive restarts."
    answers: { scope: complex, stage: production, builders: developers, language: python, model: mixed, cloud: own, run_length: long, human: deep, existing_engine: postgres, compliance: private, work: process, typing: strict, team_skill: expert, stability: stable }
    expect: langgraph

  - id: saas_copilot
    title: "In-app copilot"
    story: "A Next.js product adds an assistant that streams answers, remembers users and asks before changing data."
    answers: { scope: complex, stage: production, builders: developers, language: typescript, model: mixed, cloud: edge, run_length: seconds, human: approvals, work: product_chat, typing: nice, team_skill: general, quality_tools: built_in }
    expect: mastra

  - id: dev_bot
    title: "Code maintenance bot"
    story: "An agent that fixes failing tests, runs commands and opens pull requests for review. Claude models on AWS, with a budget per run."
    answers: { scope: complex, stage: production, builders: developers, language: typescript, model: anthropic, cloud: aws, managed: library, run_length: minutes, human: approvals, work: computer, team_skill: expert, stability: fast_ok, cost: tight }
    expect: claude_agent

  - id: dotnet_bank
    title: "Bank back office"
    story: "A .NET bank automates account reviews on Azure with human approvals."
    answers: { scope: complex, stage: production, builders: developers, language: dotnet, model: mixed, cloud: azure, managed: managed, run_length: long, human: approvals, compliance: certified_cloud, work: process, stability: stable }
    expect: ms_agent

  - id: invoice_extract
    title: "Invoice extraction"
    story: "Read scanned invoices, extract fields, check them and send unclear ones to a person. Runs inside the company network."
    answers: { scope: small_loop, stage: production, builders: developers, language: python, model: mixed, cloud: own, run_length: minutes, human: approvals, compliance: private, work: documents, doc_kind: extract }
    expect: llamaindex

  - id: content_crew
    title: "Marketing content crew"
    story: "A researcher, a writer and an editor agent produce weekly blog drafts. Quality first, new team."
    answers: { scope: multi, stage: prototype, builders: developers, language: python, model: mixed, run_length: minutes, human: approvals, work: research_team, topology: roles, team_skill: new, cost: loose }
    expect: crewai

  - id: ops_glue
    title: "Ops automation"
    story: "The ops team wants new leads enriched by AI and posted to Slack and the CRM, with a manager approval."
    answers: { scope: small_loop, stage: production, builders: no_code, model: mixed, run_length: minutes, human: approvals, work: process, team_skill: new }
    expect: low_code

  - id: aws_governed
    title: "Governed agent on AWS"
    story: "A Python agent on AWS answers staff questions with tools; identity, policy and tests must be managed, and some actions need approval."
    answers: { scope: small_loop, stage: production, builders: developers, language: python, model: anthropic, cloud: aws, managed: managed, run_length: seconds, human: approvals, compliance: certified_cloud, work: product_chat, quality_tools: built_in, cost: tight }
    expect: strands

  - id: gcp_mesh
    title: "Agent network on Google Cloud"
    story: "A Java team on Google Cloud connects its agent to partner agents over A2A."
    answers: { scope: multi, stage: production, builders: developers, language: java_go, model: google, cloud: gcp, managed: managed, run_length: minutes, work: process, topology: mesh }
    expect: google_adk
    expect_layer: a2a

  - id: typed_finance
    title: "Typed finance agent"
    story: "A Python agent fills financial forms. Outputs must match a schema, budgets are tight, and Temporal already runs here."
    answers: { scope: small_loop, stage: production, builders: developers, language: python, model: mixed, cloud: own, run_length: long, human: approvals, existing_engine: temporal_like, work: process, typing: strict, cost: tight }
    expect: pydantic_ai
    expect_layer: temporal

  - id: offline_lab
    title: "Offline research lab"
    story: "A university lab builds a small agent on open models running on its own GPUs, offline, with a supervisor approving runs. A slowing project like smolagents is tempting here, but a maintained typed framework wins."
    answers: { scope: small_loop, stage: prototype, builders: developers, language: python, model: local, cloud: own, run_length: minutes, human: approvals, compliance: air_gapped, work: computer, team_skill: new, cost: tight }
    expect: pydantic_ai

# =============================================================================
# Reach checks: proof that every option can come out on top.
# The self-test fails if an option is not number 1 in at least one example
# or one reach check. Reach checks are never shown to visitors. Each must win
# by at least min_example_lead points, like an example.
# =============================================================================
reach_checks:
  - expect: smolagents
    why: "An offline research trial on a local model, by a team new to agents."
    answers: { builders: developers, language: python, stage: prototype, model: local, scope: single, team_skill: new, compliance: air_gapped, work: research_team, topology: handoffs }

  - expect: haystack
    why: "Production document search on a tight budget, behind an air gap."
    answers: { builders: developers, language: python, stage: production, work: documents, doc_kind: search, cost: tight, compliance: air_gapped }

  - expect: agno
    why: "A private team of agents on your own servers, talking over a network of agents."
    answers: { builders: developers, language: python, stage: production, compliance: private, work: research_team, topology: mesh, cloud: own }

  - expect: vercel_ai
    why: "One streaming assistant call inside a TypeScript web app at the edge."
    answers: { builders: developers, language: typescript, work: product_chat, scope: single, cloud: edge }
`;
