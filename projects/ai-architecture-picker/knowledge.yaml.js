// This file is YAML. The first and last lines wrap it so the page can load it
// with a <script> tag, which also works when the page is opened as a local file.
// Edit the YAML between them as usual. Do not use backticks or ${ inside it.
(window.PICKER_CONFIG = window.PICKER_CONFIG || {}).knowledge = String.raw`
# =============================================================================
# knowledge.yaml.js  -  WHAT the picker knows
# -----------------------------------------------------------------------------
# This file holds the content and the decision rules:
#   settings       numbers that tune the ranking
#   ratings        the five 1-5 scales shown on the result cards
#   components     the building blocks each architecture is made of
#   architectures  the six possible answers, from simplest to most autonomous
#   questions      every question, its choices, and how each choice scores
#   hard_limits    answers that remove an architecture completely
#   warnings       answers that add a "must-have" guardrail to an architecture
#   component_rules answers that add a building block to an architecture
#   combos         advice for combining two architectures that score close
#   examples       ready-made cases a visitor can load
#
# Check your edits: open the page with ?selftest at the end of the address.
# It lists broken ids and runs every example.
#
# The ORDER of the questions and which ones are shown or skipped is NOT here.
# That lives in flow.yaml.js.
#
# How scoring works
#   Each choice gives every architecture a score from -3 (bad match) to +3
#   (great match). The picker adds up the scores of the chosen answers and
#   turns the total into a 0-100% "fit". "Not sure" answers add nothing.
#   An architecture hit by a hard limit is removed, whatever its score.
#   Answers filled in automatically (see 'otherwise' in flow.yaml.js) trigger
#   hard limits and warnings, but add no points.
#   Simplicity rule: if the best architecture's 'simpler' step (one rung down)
#   is within 'simplicity_margin' points, the simpler one becomes number 1.
#
# Architecture ids (used everywhere below):
#   code, workflow, llm_workflow, rag, agent, multi_agent
# =============================================================================

settings:
  simplicity_margin: 6     # points; a simpler option this close to the best wins
  combo_margin: 15         # points; show "combine them" advice when top 2 are this close
  min_real_answers: 4      # fewer real answers than this = not enough to recommend
  # Used when the top 2 are close and no combo below matches the pair.
  combo_fallback: "Use {simpler} as the backbone, and bring in a {other} only for the cases where {simpler} keeps falling short."

ratings:
  - { id: cost,    label: "Cost per run",   low: "cheap",    high: "expensive" }
  - { id: wait,    label: "Waiting time",   low: "instant",  high: "slow" }
  - { id: upkeep,  label: "Upkeep effort",  low: "light",    high: "heavy" }
  - { id: flex,    label: "Flexibility",    low: "rigid",    high: "adapts" }
  - { id: explain, label: "Easy to explain", low: "black box", high: "clear" }

# -----------------------------------------------------------------------------
# Building blocks. Shown as a bar plus labelled tags on the result cards, the
# example cards and the list of options. Each architecture gives every block it
# uses a weight: 3 = core, 2 = main part, 1 = small part.
# The ORDER here is the order in the bar and fixes each block's colour
# (colours are set in picker.css as --c-<id>).
# -----------------------------------------------------------------------------
weight_labels: { 3: "core", 2: "main part", 1: "small part" }

components:
  - { id: rules,    label: "Fixed rules & code",    hint: "Regular code: if-then rules, regex patterns, SQL and calculations." }
  - { id: steps,    label: "Workflow engine",       hint: "Runs fixed steps in order, with retries, timers and approvals." }
  - { id: llm,      label: "AI model",              hint: "A language model that reads, sorts, summarises or writes text." }
  - { id: search,   label: "Document search (RAG)", hint: "Finds the right passages in your documents and hands them to the AI model." }
  - { id: tools,    label: "Tools & APIs",          hint: "Connections to other systems, so it can look things up or make changes." }
  - { id: planning, label: "Planning loop",         hint: "The AI decides the next step itself, again and again, until the task is done." }
  - { id: team,     label: "Multiple agents",       hint: "Several AI agents work side by side, and a lead agent combines their work." }
  - { id: human,    label: "Human check",           hint: "A person approves, reviews or handles the cases the system cannot." }

# -----------------------------------------------------------------------------
# The six architectures. Keep them ordered from simplest to most autonomous:
# the simplicity rule uses this order.
# -----------------------------------------------------------------------------
architectures:
  - id: code
    name: "Plain code"
    short: "Code"
    like: "Like a calculator: same input, same output, every time."
    what: "Normal software with fixed rules. No AI model is called while it runs. A classic trained model, such as a fraud score, also belongs here."
    best_for:
      - "The input always has the same shape."
      - "You can describe the right output for every case."
      - "It must answer instantly or pass a certification."
    examples:
      - "Turning log lines with a fixed layout into numbers on a dashboard"
      - "A control loop that reacts to sensor readings"
      - "Tax and payroll calculations"
    strengths:
      - "The fastest and cheapest option"
      - "Easy to test: you know the exact right answer"
      - "Easy to explain to anyone"
    weaknesses:
      - "Fails on any input it was not written for"
      - "Every new case means changing the code"
    guardrails:
      - "Check inputs strictly and raise an alert when something unexpected arrives."
    tools: "Python, Go, SQL, a rules engine, or a classic ML library such as scikit-learn"
    testing: "Normal automated tests with exact expected results."
    move_up_when: "You keep adding special cases for new kinds of input every week."
    ratings: { cost: 1, wait: 1, upkeep: 1, flex: 1, explain: 5 }
    components: { rules: 3 }

  - id: workflow
    name: "Step-by-step workflow"
    short: "Workflow"
    simpler: code
    like: "Like a checklist on an assembly line: fixed stations, with a person at the gates."
    what: "A fixed set of steps and branches, run by a workflow tool. It can retry failed steps, wait for a person to approve, and keep a record of everything."
    best_for:
      - "You can draw the whole process as a flowchart."
      - "You need a clear record of what happened at each step."
      - "Some steps need retries, timers or a human sign-off."
    examples:
      - "Orders that arrive as a spreadsheet, an email form or a PDF from four suppliers, each sent to its own reader, with odd ones held for a person"
      - "Expense reports that need a manager to approve"
      - "Nightly data jobs"
    strengths:
      - "A clear trail of every step"
      - "Retries and human approval are built in"
      - "Grows better than a pile of scripts"
    weaknesses:
      - "Struggles when inputs vary a lot"
      - "Every new exception is a new branch to build"
    guardrails:
      - "Watch how many items end up in manual review. A growing pile means the flowchart no longer matches real life."
    tools: "Temporal, Airflow, AWS Step Functions, Prefect, n8n"
    testing: "Test each step alone, then run every branch from start to end."
    move_up_when: "One or two steps keep failing because the content inside the input is messy."
    ratings: { cost: 2, wait: 2, upkeep: 2, flex: 2, explain: 5 }
    components: { rules: 2, steps: 3, human: 1 }

  - id: llm_workflow
    name: "Workflow with AI steps"
    short: "AI workflow"
    simpler: workflow
    like: "Like an assembly line with one smart worker at the tricky station."
    what: "Still a fixed workflow, but a few steps call an AI model to read, sort, summarise or draft. The model's output must fit a strict format, and normal code checks it."
    best_for:
      - "You know the steps, but the content is messy."
      - "You want AI only where it is needed, and full control everywhere else."
      - "You process a lot of items and need a steady cost for each."
    examples:
      - "Invoices from thousands of companies: AI pulls out the fields, code checks the totals"
      - "Sorting support tickets into a fixed list of teams"
      - "Pulling key dates and amounts out of contracts"
    strengths:
      - "Handles messy input without losing control"
      - "Each AI step can be tested on its own"
      - "The cost per item is predictable"
    weaknesses:
      - "AI output still needs checking"
      - "Prompts and model versions need care when they change"
    guardrails:
      - "Check every AI output against a strict format. Send failures to a fallback or a person."
      - "Fix the model version, and rerun your test set before you upgrade."
    tools: "Your workflow tool plus an AI model API with structured (JSON) output"
    testing: "A set of real examples with known right answers for each AI step."
    move_up_when: "The order of the steps itself starts to depend on what earlier steps found."
    ratings: { cost: 3, wait: 3, upkeep: 3, flex: 3, explain: 4 }
    components: { rules: 1, steps: 2, llm: 3 }

  - id: rag
    name: "Q&A assistant over your documents"
    short: "Q&A assistant"
    # no "simpler": it is a different kind of tool, not a step down from an agent
    like: "Like a librarian: finds the right pages and explains them, but does not do the job for you."
    what: "A chat assistant that looks up the most relevant parts of your documents and writes an answer from them. This is often called RAG. It gives information; it does not take actions."
    best_for:
      - "The main job is answering questions."
      - "The answers live in documents that are large or change often."
      - "It does not need to change anything in other systems."
    examples:
      - "An IT help desk that explains how to set up a new work laptop"
      - "Searching product manuals or company policies"
      - "An HR assistant for leave and travel rules"
    strengths:
      - "Answers stay current when documents change"
      - "It can show its sources, so people can check"
      - "Less upkeep than an agent"
    weaknesses:
      - "It cannot do follow-up work, such as opening a ticket"
      - "Answers are only as good as the search step"
    guardrails:
      - "Show the sources with every answer, and let it say \"I don't know\" when it finds little."
      - "Keep the document index fresh, and remove deleted documents from it."
    tools: "A vector search store, an embedding model, and an AI model that cites its sources"
    testing: "Check that it finds the right passages, and that answers stick to them."
    move_up_when: "People keep asking it to do things, not only to explain them."
    ratings: { cost: 3, wait: 3, upkeep: 3, flex: 3, explain: 3 }
    components: { llm: 3, search: 3 }

  - id: agent
    name: "AI agent"
    short: "Agent"
    simpler: llm_workflow      # not rag: a Q&A assistant cannot take actions
    like: "Like a capable assistant with access to your tools: give it a goal, and it works out the steps."
    what: "One AI model working in a loop. It makes a plan, uses tools, looks at the results and decides what to do next, until the task is done or it asks a person for help."
    best_for:
      - "Requests come in any form, and many are new."
      - "The next step depends on what the last step found."
      - "It must act in other systems, not only answer."
    examples:
      - "Customer emails about anything, from a broken device to a wrong bill, that it solves or hands to a person"
      - "Handling access requests: check the policy, ask follow-up questions, open the right tickets"
      - "A coding helper that fixes a failing test"
    strengths:
      - "Copes with cases nobody planned for"
      - "Can look things up, reason and act in one go"
    weaknesses:
      - "Slower and more costly per task"
      - "Harder to test, explain and control"
      - "Needs tracing, test sets and careful permissions"
    guardrails:
      - "Give it the smallest set of permissions: free to read, but able to change things only through narrow, checked tools."
      - "Set a limit on steps and spend per task, and a clear way to hand over to a person."
    tools: "Claude Agent SDK, OpenAI Agents SDK, LangGraph, MCP servers for tools, a tracing tool"
    testing: "Realistic test cases scored on the outcome, plus regular reviews of what it actually did."
    move_up_when: "One agent can no longer hold all the tools and instructions well, or parts of the work could run side by side."
    ratings: { cost: 4, wait: 4, upkeep: 4, flex: 5, explain: 2 }
    components: { llm: 2, tools: 3, planning: 3 }

  - id: multi_agent
    name: "Team of AI agents"
    short: "Agent team"
    simpler: agent
    like: "Like a project team: a lead splits the job, specialists work side by side, the lead puts it together."
    what: "A lead agent breaks a big task into parts and gives them to specialist agents that work at the same time. Then it combines their results."
    best_for:
      - "Many separate pieces of work can run at the same time."
      - "Different pieces need different tools or knowledge."
      - "Each task is valuable enough to pay for the extra computing."
    examples:
      - "Due diligence: separate agents study the finances, the legal risks and the market, then one writes the report"
      - "A research report on a company from filings, news and data"
      - "Moving a large codebase to a new framework, module by module"
    strengths:
      - "Parallel work finishes sooner"
      - "Each agent stays focused on one job"
      - "Covers very broad tasks"
    weaknesses:
      - "The most expensive option: many AI calls per task"
      - "Agents can repeat or contradict each other"
      - "The hardest to debug and explain"
    guardrails:
      - "Give every agent a precise brief and a fixed format for its answer."
      - "Set a hard budget per task, and record every hand-over between agents."
    tools: "LangGraph, CrewAI, or sub-agents in the Claude Agent SDK"
    testing: "Whole-task tests plus tests for each agent, with a full record of every hand-over."
    move_up_when: "This is the top of the ladder. If cost hurts, move the stable parts back down into a workflow."
    ratings: { cost: 5, wait: 5, upkeep: 5, flex: 5, explain: 1 }
    components: { llm: 2, tools: 2, planning: 2, team: 3 }

# -----------------------------------------------------------------------------
# Questions.
#   title    what the visitor is asked
#   why      shown under "Why we ask"; explain it to someone new to the topic
#   label    short name used on the review and result screens
#   choices  value / label / example / scores for each architecture
# -----------------------------------------------------------------------------
questions:
  - id: job
    label: "Main job"
    title: "What should the system mainly do?"
    why: "This is the biggest clue. Changing data needs no AI at all. Answering questions needs a good search. Taking action needs something that can decide and use tools."
    choices:
      - value: transform
        label: "Turn data into other data"
        example: "Convert, calculate, clean or check records using clear rules."
        scores: { code: 3, workflow: 1, llm_workflow: 1, rag: -3, agent: -2, multi_agent: -3 }
      - value: process
        label: "Move work through set steps"
        example: "Receive, check, approve, notify. Think of an order or an expense report."
        scores: { code: 0, workflow: 3, llm_workflow: 2, rag: -2, agent: 0, multi_agent: -1 }
      - value: answer
        label: "Answer people's questions"
        example: "Staff or customers ask about your documents, policies or products."
        scores: { code: -2, workflow: -2, llm_workflow: -1, rag: 3, agent: 2, multi_agent: -1 }
      - value: act
        label: "Handle requests and take action"
        example: "Read a request, decide what to do, then do it: refunds, tickets, bookings, code fixes."
        scores: { code: -2, workflow: 0, llm_workflow: 1, rag: -3, agent: 3, multi_agent: 2 }
      - value: investigate
        label: "Research and report"
        example: "Dig through many sources and write up what it found."
        scores: { code: -3, workflow: -2, llm_workflow: 0, rag: 0, agent: 1, multi_agent: 3 }

  - id: input
    label: "Incoming data"
    title: "What does the incoming data look like?"
    why: "Fixed rules can only read what they expect. The more the input varies, the more you need something that understands language. Think about your messiest inputs, not the typical ones."
    choices:
      - value: fixed
        label: "Always the same shape"
        example: "Every record looks alike: sensor readings, web forms, logs from one system."
        scores: { code: 3, workflow: 1, llm_workflow: -2, rag: -2, agent: -3, multi_agent: -3 }
      - value: known
        label: "A few known formats"
        example: "You can list them all, such as a spreadsheet, an email form and a PDF."
        scores: { code: 1, workflow: 3, llm_workflow: 1, rag: -1, agent: -2, multi_agent: -2 }
      - value: semi
        label: "The same kind of thing, in many layouts"
        example: "Receipts, CVs or invoices from thousands of different senders."
        scores: { code: -2, workflow: 0, llm_workflow: 3, rag: 1, agent: 1, multi_agent: 0 }
      - value: free
        label: "Free text, anything goes"
        example: "Emails, chat messages, photos or reports written in any style."
        scores: { code: -3, workflow: -2, llm_workflow: 1, rag: 2, agent: 3, multi_agent: 2 }

  - id: language
    label: "Language work"
    title: "Does it need to understand or write human language?"
    why: "Understanding and writing human language is the one thing AI language models do that normal code cannot. If neither is needed, you probably do not need an AI model at all."
    choices:
      - value: none
        label: "No, only numbers and fixed fields"
        example: "Totals, scores, flags, dates and records that are already structured."
        scores: { code: 3, workflow: 2, llm_workflow: -2, rag: -3, agent: -2, multi_agent: -2 }
      - value: read
        label: "Yes, it must read and understand"
        example: "Make sense of emails, documents, chats or images, then sort them, pull out details or decide something."
        scores: { code: -3, workflow: -3, llm_workflow: 3, rag: 1, agent: 2, multi_agent: 1 }
      - value: write
        label: "Yes, it must write"
        example: "Produce new text: answers, summaries, drafts, replies or translations."
        scores: { code: -3, workflow: -3, llm_workflow: 2, rag: 2, agent: 2, multi_agent: 2 }

  - id: branches
    label: "Flowchart coverage"
    title: "If you drew a flowchart of every case, how much would it cover?"
    why: "If you can draw every path, you can build it as fixed steps, which is cheaper and safer. If you cannot, the system has to use judgement."
    choices:
      - value: all
        label: "Everything"
        example: "Every case, and what to do about it, fits on the chart."
        scores: { code: 3, workflow: 2, llm_workflow: 0, rag: -1, agent: -3, multi_agent: -3 }
      - value: most
        label: "Almost everything"
        example: "A few odd cases go to a person."
        scores: { code: 0, workflow: 3, llm_workflow: 2, rag: 0, agent: -1, multi_agent: -2 }
      - value: some
        label: "Only the common cases"
        example: "There is a long list of special cases."
        scores: { code: -2, workflow: 0, llm_workflow: 2, rag: 1, agent: 2, multi_agent: 1 }
      - value: none
        label: "Very little"
        example: "Almost every case needs its own judgement."
        scores: { code: -3, workflow: -3, llm_workflow: -1, rag: 1, agent: 3, multi_agent: 3 }

  - id: knowledge
    label: "Extra knowledge"
    title: "What does it need to know beyond the input itself?"
    why: "If the answers are in a big pile of documents, the system needs a search step. If they are in live systems, it needs tools to look things up."
    choices:
      - value: none
        label: "Nothing"
        example: "Everything it needs is in the input."
        scores: { code: 1, workflow: 1, llm_workflow: 1, rag: -3, agent: 0, multi_agent: 0 }
      - value: small
        label: "A short guide"
        example: "A few pages of rules or examples that rarely change."
        scores: { code: 0, workflow: 0, llm_workflow: 2, rag: -1, agent: 1, multi_agent: 0 }
      - value: large
        label: "Lots of documents"
        example: "Manuals, wikis, contracts, old tickets. Too much to read each time."
        scores: { code: -2, workflow: -1, llm_workflow: 0, rag: 3, agent: 2, multi_agent: 1 }
      - value: live
        label: "Live data from other systems"
        example: "Stock levels, customer records, calendars: things that change all day."
        scores: { code: 0, workflow: 1, llm_workflow: 0, rag: -1, agent: 3, multi_agent: 2 }

  - id: steps
    label: "Steps"
    title: "How does the work unfold?"
    why: "If you decide the order of the steps in advance, a workflow is enough. If the system has to decide the next step while it works, that is what an agent is for."
    choices:
      - value: single
        label: "One step"
        example: "Something goes in, a result comes out."
        scores: { code: 2, workflow: -1, llm_workflow: 1, rag: 2, agent: -2, multi_agent: -3 }
      - value: fixed
        label: "The same steps every time"
        example: "Like a checklist that never changes order."
        scores: { code: 1, workflow: 3, llm_workflow: 2, rag: -1, agent: -1, multi_agent: -2 }
      - value: adaptive
        label: "It depends on what it finds"
        example: "Like a detective: each finding decides the next move."
        scores: { code: -3, workflow: -1, llm_workflow: 0, rag: -1, agent: 3, multi_agent: 2 }
      - value: parallel
        label: "Several big pieces at once"
        example: "Separate pieces that each need their own research or judgement, then get combined."
        scores: { code: -2, workflow: 1, llm_workflow: 1, rag: -2, agent: -1, multi_agent: 3 }

  - id: latency
    label: "Response time"
    title: "How long can it take to respond?"
    why: "One call to an AI language model takes from a few hundred milliseconds to several seconds, and an agent makes many calls. If you need an instant answer, AI language models are not an option."
    choices:
      - value: realtime
        label: "Instantly"
        example: "Under a tenth of a second. A machine, a payment or a web page is waiting."
        scores: { code: 3, workflow: -2, llm_workflow: -3, rag: -3, agent: -3, multi_agent: -3 }
      - value: interactive
        label: "A moment"
        example: "Under two seconds. A person is waiting on screen."
        scores: { code: 1, workflow: 1, llm_workflow: 1, rag: 1, agent: -1, multi_agent: -3 }
      - value: seconds
        label: "Up to half a minute"
        example: "The user can see it is working on something."
        scores: { code: 0, workflow: 1, llm_workflow: 1, rag: 1, agent: 2, multi_agent: 1 }
      - value: async
        label: "Minutes or hours"
        example: "It runs in the background and reports back later."
        scores: { code: 0, workflow: 2, llm_workflow: 1, rag: 0, agent: 2, multi_agent: 3 }

  - id: data
    label: "Where data may go"
    title: "Where is the data allowed to go?"
    why: "Most AI models run as cloud services, so your data is sent to another company. Some data, such as health or financial records, may have to stay inside your own systems."
    choices:
      - value: anywhere
        label: "A cloud AI service is fine"
        example: "The data is not sensitive, or sharing it is already approved."
        scores: { code: 0, workflow: 0, llm_workflow: 0, rag: 0, agent: 0, multi_agent: 0 }
      - value: contract
        label: "Only to approved providers"
        example: "Allowed under a signed data agreement, perhaps only in one region."
        scores: { code: 0, workflow: 0, llm_workflow: 0, rag: 0, agent: 0, multi_agent: 0 }
      - value: onprem
        label: "It must stay on our own servers"
        example: "No outside services at all. Any AI model must run on our own hardware."
        scores: { code: 1, workflow: 1, llm_workflow: 0, rag: 0, agent: -1, multi_agent: -2 }

  - id: audit
    label: "Explaining decisions"
    title: "How well must you be able to explain each decision?"
    why: "Fixed rules can be read and proven. An AI model's reasoning is much harder to prove, so strict rules from regulators limit where you can use one."
    choices:
      - value: certified
        label: "It must pass certification"
        example: "Medical devices, aircraft systems, regulated lending or safety decisions."
        scores: { code: 3, workflow: 2, llm_workflow: -2, rag: -2, agent: -3, multi_agent: -3 }
      - value: trail
        label: "Every decision needs a record"
        example: "Auditors may ask what happened, who approved it and why."
        scores: { code: 2, workflow: 3, llm_workflow: 1, rag: 0, agent: -1, multi_agent: -2 }
      - value: review
        label: "People check samples"
        example: "Someone reviews a share of the results, not every one."
        scores: { code: 0, workflow: 1, llm_workflow: 1, rag: 1, agent: 1, multi_agent: 1 }
      - value: low
        label: "Best effort is fine"
        example: "Low stakes. Mostly right is good enough."
        scores: { code: 0, workflow: 0, llm_workflow: 1, rag: 1, agent: 2, multi_agent: 2 }

  - id: risk
    label: "Cost of a mistake"
    title: "What happens when it gets one wrong?"
    why: "AI systems make mistakes in ways that are hard to predict. The worse the damage, the more checks and human approval you need around them."
    choices:
      - value: irreversible
        label: "Hard or impossible to undo"
        example: "It moves money, deletes data or sends messages to customers."
        scores: { code: 2, workflow: 2, llm_workflow: 0, rag: 0, agent: -1, multi_agent: -2 }
      - value: costly
        label: "Costly, but fixable"
        example: "Rework, a refund or an apology."
        scores: { code: 1, workflow: 1, llm_workflow: 1, rag: 0, agent: 0, multi_agent: -1 }
      - value: cheap
        label: "Easy to fix"
        example: "A person or a later check catches it."
        scores: { code: 0, workflow: 0, llm_workflow: 1, rag: 1, agent: 1, multi_agent: 1 }
      - value: readonly
        label: "Nothing changes: it only suggests"
        example: "It answers or drafts. A person makes the final call."
        scores: { code: 0, workflow: 0, llm_workflow: 1, rag: 2, agent: 2, multi_agent: 2 }

  - id: volume
    label: "Volume"
    title: "How many items, and what is each one worth?"
    why: "AI costs money on every run. That is fine when each run saves real work, and painful when you have millions of tiny items."
    choices:
      - value: massive
        label: "Millions a day, tiny value each"
        example: "Each item is worth a fraction of a cent."
        scores: { code: 3, workflow: 1, llm_workflow: -2, rag: -2, agent: -3, multi_agent: -3 }
      - value: high
        label: "Thousands a day"
        example: "Steady volume, where the cost per item matters."
        scores: { code: 1, workflow: 1, llm_workflow: 2, rag: 1, agent: 0, multi_agent: -1 }
      - value: moderate
        label: "Hundreds a day"
        example: "Each one saves a person a few minutes."
        scores: { code: 0, workflow: 1, llm_workflow: 1, rag: 1, agent: 2, multi_agent: 1 }
      - value: rare
        label: "A few, each very valuable"
        example: "Each one replaces hours of expert work."
        scores: { code: -1, workflow: 0, llm_workflow: 0, rag: 0, agent: 2, multi_agent: 3 }

  - id: change
    label: "Rate of change"
    title: "How often do the rules or the kinds of cases change?"
    why: "Fixed rules must be rewritten for every change. Systems that understand language cope with new wording and new cases with less rework."
    choices:
      - value: static
        label: "Almost never"
        example: "The problem stays the same for years."
        scores: { code: 2, workflow: 1, llm_workflow: 0, rag: -1, agent: -2, multi_agent: -2 }
      - value: periodic
        label: "A few times a year"
        example: "Planned changes that you can schedule."
        scores: { code: 1, workflow: 3, llm_workflow: 1, rag: 1, agent: -1, multi_agent: -1 }
      - value: frequent
        label: "About every month"
        example: "New exceptions keep showing up."
        scores: { code: -2, workflow: -1, llm_workflow: 2, rag: 2, agent: 2, multi_agent: 1 }
      - value: constant
        label: "Every week"
        example: "New kinds of cases appear all the time."
        scores: { code: -2, workflow: -2, llm_workflow: 0, rag: 1, agent: 2, multi_agent: 2 }

  - id: learning
    label: "Learning"
    title: "Should it get better on its own over time?"
    why: "Learning from feedback usually means retraining a model on new data, or collecting corrections that engineers feed back in. Classic trained models do this well. AI agents do not improve by themselves; people improve them."
    choices:
      - value: "no"
        label: "No, keep it the same"
        example: "It should change only when you change it on purpose."
        scores: { code: 2, workflow: 2, llm_workflow: 1, rag: 0, agent: -1, multi_agent: -1 }
      - value: manual
        label: "We will tune it now and then"
        example: "Engineers adjust the rules, prompts or data from time to time."
        scores: { code: 0, workflow: 1, llm_workflow: 2, rag: 1, agent: 1, multi_agent: 1 }
      - value: continuous
        label: "Yes, it should learn from feedback"
        example: "It improves from new data, ratings or corrections, with little human work."
        scores: { code: 1, workflow: -1, llm_workflow: 0, rag: 0, agent: 1, multi_agent: 1 }

  - id: team
    label: "Team"
    title: "Who will build and look after it?"
    why: "An agent is not finished when it ships. Someone has to test it, watch what it does and fix it when it drifts. Be honest about what your team can carry."
    choices:
      - value: basic
        label: "A small team, new to AI"
        example: "No tools yet for testing or watching an AI system."
        scores: { code: 3, workflow: 2, llm_workflow: 0, rag: 0, agent: -2, multi_agent: -3 }
      - value: some
        label: "A team with some AI experience"
        example: "We can write prompts and basic tests."
        scores: { code: 1, workflow: 1, llm_workflow: 2, rag: 1, agent: 1, multi_agent: -1 }
      - value: platform
        label: "A team with AI tooling in place"
        example: "We already test, trace and monitor AI systems."
        scores: { code: 0, workflow: 0, llm_workflow: 1, rag: 1, agent: 2, multi_agent: 3 }

# -----------------------------------------------------------------------------
# Hard limits: when the answer matches, the listed architectures are removed.
# -----------------------------------------------------------------------------
hard_limits:
  - id: speed_limit
    when: { q: latency, is: realtime }
    rule_out: [llm_workflow, rag, agent, multi_agent]
    reason: "It must respond in under a tenth of a second, and a single call to an AI language model takes longer than that."

  - id: certification
    when: { q: audit, is: certified }
    rule_out: [agent, multi_agent]
    reason: "Certified systems need fixed logic that gives the same result every time. An agent decides as it goes, so it cannot be certified."

  - id: writes_text
    when: { q: language, is: write }
    rule_out: [code, workflow]
    reason: "It has to write new text, and only an AI language model can do that."

  - id: needs_actions
    when: { q: job, is: act }
    rule_out: [rag]
    reason: "A Q&A assistant only gives information, and this job needs actions in other systems."

  - id: no_documents
    when: { q: knowledge, in: [none, live] }
    rule_out: [rag]
    reason: "A Q&A assistant works by searching documents, and here there are none to search. Live data from other systems needs tools instead."

# -----------------------------------------------------------------------------
# Warnings: when the answer matches, the text is added to the "must-have
# guardrails" of the listed architectures (only shown if one makes the top 2).
# -----------------------------------------------------------------------------
warnings:
  - when: { q: audit, is: certified }
    applies_to: [llm_workflow, rag]
    text: "Because this must be certified, the AI may only help: read, draft or suggest. A fixed rule or a qualified person must make each decision."

  - when: { q: audit, is: trail }
    applies_to: [llm_workflow, rag, agent, multi_agent]
    text: "Save the prompt, the sources, the tool calls and the model version with every decision, so you can explain it later."

  - when: { q: latency, is: interactive }
    applies_to: [agent, multi_agent]
    text: "Someone is waiting. Show progress while it works, and limit how many steps it may take."

  - when: { q: risk, is: irreversible }
    applies_to: [llm_workflow, agent, multi_agent]
    text: "Mistakes are hard to undo. A person, or a strict automatic check, must approve every action that changes something."

  - when: { q: risk, is: irreversible }
    applies_to: [code, workflow]
    text: "Mistakes are hard to undo. Add a confirmation step before any action that moves money, deletes data or contacts customers, and keep a log of every action."

  - when: { q: data, is: onprem }
    applies_to: [llm_workflow, rag, agent, multi_agent]
    text: "The data must stay on your own servers, so you need an open model that you run yourself. These are usually less capable than the best cloud models, so test the quality carefully and plan for the GPU servers to run them."

  - when: { q: data, is: contract }
    applies_to: [llm_workflow, rag, agent, multi_agent]
    text: "Check the AI provider's data terms: where data is stored, for how long, and that it is not used to train their models."

  - when: { q: volume, is: massive }
    applies_to: [llm_workflow, rag, agent, multi_agent]
    text: "At a million items a day, even one cent each is $10,000 a day. Let plain code handle the bulk, and use the smallest model that does the job."

  - when: { q: team, is: basic }
    applies_to: [agent, multi_agent]
    text: "Your team is new to AI. Set up tracing and a small test set before launch, or you will not notice when quality drops."

  - when: { q: change, in: [frequent, constant] }
    applies_to: [code, workflow]
    text: "Your cases change often. Plan time for a steady stream of rule changes, and track how many items fall outside the rules."

# -----------------------------------------------------------------------------
# Component rules: when the answer matches, the block is added to the listed
# architectures with at least this weight. It is marked "for your case".
# -----------------------------------------------------------------------------
component_rules:
  - when: { q: knowledge, is: large }
    add: { search: 2 }
    applies_to: [llm_workflow, agent, multi_agent]

  - when: { q: knowledge, is: live }
    add: { tools: 2 }
    applies_to: [workflow, llm_workflow]

  - when: { q: branches, is: most }
    add: { human: 1 }
    applies_to: [workflow, llm_workflow]

  - when: { q: risk, is: irreversible }
    add: { human: 2 }
    applies_to: [code, workflow, llm_workflow, agent, multi_agent]

  - when: { q: audit, is: certified }
    add: { human: 3 }
    applies_to: [llm_workflow, rag]

  - when: { q: volume, is: massive }
    add: { rules: 2 }
    applies_to: [llm_workflow]

# -----------------------------------------------------------------------------
# Combos: advice shown when the top 2 score within 'combo_margin' points.
# 'pair' lists the two ids in ladder order (simpler one first).
# -----------------------------------------------------------------------------
combos:
  - pair: [code, workflow]
    text: "Run your code as steps inside a workflow tool. You get retries, scheduling and a record of every run with very little extra work."
  - pair: [code, llm_workflow]
    text: "Let plain code handle every input it can read, and send only the leftovers to one AI step. Most items stay fast and cheap, and the odd ones stop failing."
  - pair: [code, rag]
    text: "Let plain code look up the exact facts, such as prices, balances or statuses, and let the Q&A assistant do the explaining. Never let a model calculate what code can look up."
  - pair: [code, agent]
    text: "Keep the exact work in plain code and give it to an agent as tools. The agent decides what to do, and your code does it correctly every time."
  - pair: [workflow, llm_workflow]
    text: "Keep the workflow as the backbone. Swap only the weak steps, such as reading or sorting messy content, for AI steps with checked output."
  - pair: [workflow, rag]
    text: "Add a look-up step to the workflow: fetch the right policy or document first, then let a fixed step use it."
  - pair: [llm_workflow, rag]
    text: "Put a look-up step before the AI step, so the model works from the right document and not from memory."
  - pair: [workflow, agent]
    text: "Let the workflow handle the cases you know. Send only the exceptions to an agent with a small set of tools and a human approval step."
  - pair: [llm_workflow, agent]
    text: "Run the predictable path as a workflow with AI steps, and call an agent only for the cases the workflow cannot place. You keep most of the savings and the control."
  - pair: [rag, agent]
    text: "Start with the Q&A assistant. When you see people asking it to do things, give it one or two tools, such as opening a ticket. That is the gentlest way to grow into an agent."
  - pair: [llm_workflow, multi_agent]
    text: "Run each big piece as its own workflow with AI steps, side by side, and combine the results in a final AI step. You get much of the speed of an agent team, with far more control."
  - pair: [agent, multi_agent]
    text: "Start with one agent and a good set of tools. Split it into a team only when its instructions get too crowded, or when parts of the work can really run side by side."

# -----------------------------------------------------------------------------
# Examples: each one is a full set of answers. 'expect' is the architecture
# that should come out as number 1. The self-test (?selftest) checks it, and
# also reports how many single-answer changes would change number 1.
# Answers to questions the flow skips for that case can be left out.
# -----------------------------------------------------------------------------
examples:
  - name: "Server logs to dashboard"
    blurb: "Turn log lines with a fixed layout into charts."
    expect: code
    answers: { job: transform, input: fixed, language: none, branches: all, steps: single, latency: seconds, data: anywhere, audit: low, risk: cheap, volume: massive, change: static, learning: "no", team: basic }

  - name: "Machine sensor controller"
    blurb: "React to sensor readings within milliseconds."
    expect: code
    answers: { job: transform, input: fixed, language: none, branches: all, steps: single, latency: realtime, audit: certified, risk: irreversible, volume: massive, change: static }

  - name: "Card payment fraud score"
    blurb: "Score every card payment before it is approved."
    expect: code
    answers: { job: transform, input: fixed, language: none, branches: most, steps: single, latency: realtime, audit: trail, risk: irreversible, volume: massive, change: frequent }

  - name: "Orders from four suppliers"
    blurb: "Orders arrive in three known formats and are checked by a person when they do not add up."
    expect: workflow
    answers: { job: process, input: known, language: none, branches: most, knowledge: none, steps: fixed, latency: async, data: contract, audit: trail, risk: costly, volume: high, change: periodic, learning: "no", team: some }

  - name: "Expense approvals"
    blurb: "Check each expense against policy, then ask a manager to approve."
    expect: workflow
    answers: { job: process, input: known, language: none, branches: all, knowledge: small, steps: fixed, latency: async, data: anywhere, audit: trail, risk: costly, volume: moderate, change: periodic, learning: "no", team: basic }

  - name: "Invoices from thousands of companies"
    blurb: "Every sender uses its own layout, and the fields must land in the finance system."
    expect: llm_workflow
    answers: { job: process, input: semi, language: read, branches: most, knowledge: small, steps: fixed, latency: async, data: contract, audit: trail, risk: costly, volume: high, change: frequent, learning: manual, team: some }

  - name: "Key terms from contracts"
    blurb: "Pull renewal dates, limits and notice periods out of contracts."
    expect: llm_workflow
    answers: { job: transform, input: semi, language: read, branches: most, knowledge: small, steps: fixed, latency: async, data: contract, audit: trail, risk: costly, volume: moderate, change: periodic, learning: manual, team: some }

  - name: "Support ticket sorting"
    blurb: "Send each new ticket to the right team with the right priority."
    expect: llm_workflow
    answers: { job: process, input: free, language: read, branches: most, knowledge: small, steps: single, latency: seconds, data: anywhere, audit: review, risk: cheap, volume: high, change: periodic, learning: manual, team: some }

  - name: "Meeting summaries"
    blurb: "Turn each meeting transcript into a short summary with action points."
    expect: llm_workflow
    answers: { job: transform, input: free, language: write, branches: all, knowledge: none, steps: single, latency: async, data: contract, audit: low, risk: readonly, volume: moderate, change: static, learning: "no", team: some }

  - name: "Refund requests by email"
    blurb: "Read refund emails, check them against clear rules, and pay out after approval."
    expect: llm_workflow
    answers: { job: act, input: free, language: read, branches: most, knowledge: live, steps: fixed, latency: async, data: anywhere, audit: trail, risk: irreversible, volume: high, change: periodic, learning: "no", team: some }

  - name: "IT help desk questions"
    blurb: "Staff ask how to set up devices and accounts, and get answers from the latest guides."
    expect: rag
    answers: { job: answer, input: free, knowledge: large, latency: interactive, data: anywhere, audit: review, risk: readonly, volume: moderate, change: frequent, learning: manual, team: some }

  - name: "HR policy assistant"
    blurb: "Employees ask about leave, benefits and travel rules."
    expect: rag
    answers: { job: answer, input: free, knowledge: large, latency: interactive, data: contract, audit: trail, risk: readonly, volume: moderate, change: periodic, learning: manual, team: some }

  - name: "Customer support inbox"
    blurb: "Emails about anything, from broken devices to wrong bills. Solve them or pass them to a person."
    expect: agent
    answers: { job: act, input: free, language: write, branches: none, knowledge: live, steps: adaptive, latency: seconds, data: anywhere, audit: review, risk: costly, volume: moderate, change: constant, learning: manual, team: platform }

  - name: "Access request helper"
    blurb: "Staff ask for access in their own words. It checks the policy, asks follow-up questions and opens the right requests."
    expect: agent
    answers: { job: act, input: free, language: write, branches: some, knowledge: live, steps: adaptive, latency: seconds, data: contract, audit: review, risk: costly, volume: moderate, change: frequent, learning: manual, team: some }

  - name: "Fix-the-failing-test helper"
    blurb: "Read the code, change it, run the tests, and repeat until they pass."
    expect: agent
    answers: { job: act, input: free, language: write, branches: none, knowledge: live, steps: adaptive, latency: async, data: anywhere, audit: review, risk: cheap, volume: moderate, change: constant, learning: manual, team: some }

  - name: "Company research report"
    blurb: "Study a company across filings, news and data, then write a report."
    expect: multi_agent
    answers: { job: investigate, input: free, language: write, branches: none, knowledge: large, steps: parallel, latency: async, data: anywhere, audit: review, risk: readonly, volume: rare, change: constant, learning: manual, team: platform }

  - name: "Competitor scan"
    blurb: "Check dozens of competitors' websites, prices and news at the same time, then write one comparison."
    expect: multi_agent
    answers: { job: investigate, input: free, language: write, branches: none, knowledge: live, steps: parallel, latency: async, data: anywhere, audit: low, risk: readonly, volume: rare, change: constant, learning: manual, team: platform }

  - name: "Sign-up form checks"
    blurb: "Check emails, phone numbers and postcodes on a sign-up form while the person types."
    expect: code
    answers: { job: transform, input: fixed, language: none, branches: all, steps: single, latency: realtime, audit: low, risk: cheap, volume: massive, change: static }

  - name: "New employee onboarding"
    blurb: "Create accounts, order a laptop and book training for every new hire, with a manager sign-off."
    expect: workflow
    answers: { job: process, input: known, language: none, branches: all, knowledge: small, steps: fixed, latency: async, data: anywhere, audit: trail, risk: costly, volume: moderate, change: periodic, learning: "no", team: basic }

  - name: "Monthly billing run"
    blurb: "Every month, work out each customer's bill from usage data, charge the card and send the invoice."
    expect: workflow
    answers: { job: process, input: fixed, language: none, branches: most, knowledge: live, steps: fixed, latency: async, data: contract, audit: trail, risk: irreversible, volume: high, change: periodic, learning: "no", team: some }

  - name: "Product review tagging"
    blurb: "Tag every customer review with its topic and mood, so teams can see what people complain about."
    expect: llm_workflow
    answers: { job: transform, input: free, language: read, branches: most, knowledge: small, steps: single, latency: async, data: anywhere, audit: low, risk: cheap, volume: high, change: periodic, learning: manual, team: some }

  - name: "CV screening shortlist"
    blurb: "Read each CV, pull out skills and experience, and score it against the job. A recruiter makes the decision."
    expect: llm_workflow
    answers: { job: process, input: semi, language: read, branches: most, knowledge: small, steps: fixed, latency: async, data: contract, audit: trail, risk: costly, volume: moderate, change: periodic, learning: manual, team: some }

  - name: "Product manual assistant"
    blurb: "Customers ask how to set up or fix their device, and get answers from hundreds of manuals."
    expect: rag
    answers: { job: answer, input: free, knowledge: large, latency: interactive, data: anywhere, audit: review, risk: readonly, volume: high, change: frequent, learning: manual, team: some }

  - name: "On-call incident helper"
    blurb: "When an alert fires, it checks dashboards, logs and recent changes, then suggests the likely cause to the engineer."
    expect: agent
    answers: { job: act, input: free, language: write, branches: some, knowledge: live, steps: adaptive, latency: seconds, data: contract, audit: review, risk: readonly, volume: moderate, change: frequent, learning: manual, team: platform }

  - name: "Research literature review"
    blurb: "Read dozens of research papers at the same time and write one summary of what is known."
    expect: multi_agent
    answers: { job: investigate, input: free, language: write, branches: none, knowledge: large, steps: parallel, latency: async, data: anywhere, audit: low, risk: readonly, volume: rare, change: frequent, learning: manual, team: platform }

`;
