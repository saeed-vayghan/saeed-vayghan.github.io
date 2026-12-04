// This file is YAML. The first and last lines wrap it so the page can load it
// with a <script> tag, which also works when the page is opened as a local file.
// Edit the YAML between them as usual. Do not use backticks or ${ inside it.
(window.PICKER_CONFIG = window.PICKER_CONFIG || {}).flow = String.raw`
# =============================================================================
# flow.yaml.js  -  HOW the visitor moves through the picker (the state machine)
# -----------------------------------------------------------------------------
#   intro  ->  path (questions and notices, one by one)  ->  review  ->  results
#     |                                                        ^
#     +-> examples (load a ready-made case) -------------------+--> results
#
# The engine for moving between screens is shared with the AI Architecture
# Picker: see projects/utils/wizard-kit.js. The same rules and events apply:
#
# PATH items
#   type: question   asks one question from knowledge.yaml.js
#   type: notice     an information screen, shown right after the answer that
#                    triggered its 'when' rule
#   hard_limit: id   (notices) also shows which options that limit removes
#   when             a rule; the item is shown only if it is true
#   otherwise        (questions) answer filled in when the question is skipped;
#                    it triggers limits and rules but adds no points
#
# RULES   { q, is } { q, in: [...] } { all: [...] } { any: [...] } { not: rule }
#         A rule about a question with no answer yet is false.
#
# EVENTS  START, EXAMPLES, LOAD, ANSWER, UNSURE, CONTINUE, BACK, EDIT,
#         CONFIRM (review -> results), CHANGE (results -> review), RESTART
#
# The question order follows how architects narrow the field: first whether
# a framework is needed at all, then hard limits (language, model, cloud),
# then how it must run, then the work itself, then the team.
# =============================================================================

settings:
  auto_advance_ms: 380
  unsure_label: "I'm not sure"

  tips:
    unsure: "Skips this question without guessing. It gives no points to any option and opens no rule, so it will not push your result either way. You can answer it later on the review page."
    start: "Begins with the first question. It takes about four minutes, and you can go back at any time."
    examples: "Shows real cases. Pick one to jump straight to its result, then change any answer to match your own case."
    back: "Goes to the previous screen. Your answers are kept."
    back_intro: "Goes back to the welcome screen."
    back_review: "Returns to the review page without changing this answer."
    next: "Keeps the answer you already picked and goes to the next screen."
    continue: "Goes on to the next question. This note does not change your answers."
    edit: "Opens this question again. After you answer it, you come straight back to this page."
    confirm: "Works out the two options that fit your answers best, plus what to add beside them."
    restart: "Clears all your answers and goes back to the start."
    copy: "Copies a link to this result. Anyone who opens it sees the same answers and the same top 2."
    change: "Opens the review page, where you can change any answer. Your result updates when you come back."

phases:
  - { id: need,    label: "Do you need one?" }
  - { id: stack,   label: "Your stack" }
  - { id: running, label: "Running it" }
  - { id: work,    label: "The work" }
  - { id: team,    label: "Your team" }
  - { id: results, label: "Your top 2" }

screens:
  intro:
    eyebrow: "About 4 minutes"
    title: "Which agent framework should you use, if any?"
    text: "There are dozens of agent frameworks, and new ones appear every month. Most choices are decided by a few hard limits: your language, your model and cloud, how long tasks run, and who must approve what. Answer plain questions one at a time, and get the two options that fit best, what to add beside them, and what to watch out for."
    points:
      - "Up to 21 short questions. Questions that do not apply to you are skipped."
      - "Not sure about one? Choose \"I'm not sure\" and move on."
      - "The first question is whether you need a framework at all. Often you do not."
    start_label: "Start"
    examples_label: "Show me an example first"
    options_title: "Which options does it compare?"
    principles_title: "The 15 principles behind the questions"

  examples:
    eyebrow: "Examples"
    title: "Pick a case to see how it turns out"
    text: "Each example fills in the answers for a real kind of project and takes you straight to its result. You can then change any answer to match your own case."

  review:
    eyebrow: "Almost done"
    title: "Check your answers"
    text: "Change anything that does not look right. Then see your top 2."
    confirm_label: "Show my top 2"
    auto_note: "filled in for you"
    skipped_note: "not asked"

  results:
    eyebrow: "Your result"
    title: "Your top 2"
    first_label: "Best fit"
    second_label: "Runner-up"
    gate_first_label: "Start here"
    gate_second_label: "When you outgrow it"
    weak_second_text: "This option fits poorly (zero points or less). It is shown only for comparison, not as a second recommendation."
    not_enough_title: "We need a little more to go on"
    not_enough_text: "Too many answers are \"not sure\" or missing to make a fair recommendation. Go back and answer a few more questions."
    nothing_left_title: "Your limits rule out every option"
    nothing_left_text: "The limits you chose cannot all be met at once. Check your answers about language, model and licence."
    stale_text: "These facts were checked on {date}, more than {days} days ago. Agent frameworks change fast: check versions and status before you decide."
    # "In plain words" summary at the end of the "Your case" box.
    # Each sentence is a list of templates; the first one whose {questions}
    # all have real answers is used. {id} is replaced by that answer's 'says'
    # phrase from knowledge.yaml.js. A sentence with no usable template is left out.
    case_sentences:
      - ["You want {scope} that will {work}, and {doc_kind}.", "You want {scope} that will {work}.", "You want {scope}."]
      - ["The agents work together {topology}."]
      - ["It is {stage}, built by {builders}.", "It is {stage}.", "It will be built by {builders}."]
      - ["It is written in {language}, uses {model} and runs {cloud}.", "It uses {model} and runs {cloud}.", "It is written in {language} and uses {model}.", "It uses {model}.", "It runs {cloud}."]
      - ["You prefer {managed}."]
      - ["One task takes {run_length}, and {human}.", "One task takes {run_length}.", "{human}."]
      - ["Also, {existing_engine}."]
      - ["Your data {compliance}, and {license}.", "Your data {compliance}.", "For the licence, {license}."]
      - ["{typing}, and {tuning}.", "{typing}.", "{tuning}."]
      - ["The team is {team_skill}, and the budget per task is {cost}.", "The team is {team_skill}.", "The budget per task is {cost}."]
      - ["{stability}, and {quality_tools}.", "{stability}.", "{quality_tools}."]

path:
  # ------------------------------------------------------ Do you need one?
  - id: q_scope
    type: question
    question: scope
    phase: need

  - id: q_stage
    type: question
    question: stage
    phase: need

  - id: q_builders
    type: question
    question: builders
    phase: need

  - id: n_no_code
    type: notice
    phase: need
    tone: limit
    when: { q: builders, is: no_code }
    hard_limit: no_developers
    title: "A visual builder is the way in"
    text: "Without developers, a code framework cannot be built or looked after, so the answer is a low-code builder like n8n, Dify or Langflow. We will skip the language question. The rest of the questions pick out the warnings that matter for you. If the logic grows complex later, bring in developers and the builder can call a coded agent."

  # ------------------------------------------------------------ Your stack
  - id: q_language
    type: question
    question: language
    phase: stack
    when: { not: { q: builders, is: no_code } }

  - id: n_dotnet
    type: notice
    phase: stack
    tone: limit
    when: { q: language, is: dotnet }
    hard_limit: dotnet_only_maf
    title: "On .NET, one framework is left"
    text: "Microsoft Agent Framework is the only full agent framework for .NET. The remaining questions decide whether it, your own code, or a visual builder fits best, and what to watch out for."

  - id: n_java_go
    type: notice
    phase: stack
    tone: limit
    when: { q: language, is: java_go }
    hard_limit: java_go
    title: "Java or Go narrows the field"
    text: "Google ADK is the main framework with Java and Go versions. Microsoft has an early Go version too. The other options are your own code or a visual builder."

  - id: q_model
    type: question
    question: model
    phase: stack

  - id: q_cloud
    type: question
    question: cloud
    phase: stack

  - id: q_managed
    type: question
    question: managed
    phase: stack
    when: { q: cloud, in: [aws, azure, gcp] }

  # ------------------------------------------------------------ Running it
  - id: q_run_length
    type: question
    question: run_length
    phase: running

  - id: q_human
    type: question
    question: human
    phase: running

  # Same rule as 'gate.when' in knowledge.yaml.js.
  - id: n_gate
    type: notice
    phase: running
    tone: hint
    when: { all: [ { q: scope, in: [single, small_loop] }, { q: run_length, in: [seconds, minutes] }, { q: human, is: none }, { q: builders, in: [developers, mixed] }, { not: { q: work, is: research_team } } ] }
    title: "You may not need a framework"
    text: "A short loop, no long waits, no approvals, one agent: a few dozen lines of your own code are easier to read, test and change than a framework. The rest of the questions pick the framework to move to when you outgrow that."

  - id: n_needs_resume
    type: notice
    phase: running
    tone: guard
    when: { any: [ { q: run_length, is: long }, { q: human, is: deep } ] }
    hard_limit: no_resume
    title: "Saving progress is now a must"
    text: "Runs that last hours or wait for people must save their progress and continue after a crash, without repeating actions. Options that cannot do this are out, and others get a durable engine added."

  - id: q_existing_engine
    type: question
    question: existing_engine
    phase: running
    when: { any: [ { q: run_length, is: long }, { q: human, in: [approvals, deep] } ] }

  - id: q_compliance
    type: question
    question: compliance
    phase: running

  - id: n_air_gap_conflict
    type: notice
    phase: running
    tone: limit
    when: { all: [ { q: compliance, is: air_gapped }, { q: model, in: [openai, anthropic, google] } ] }
    title: "These two answers do not fit together"
    text: "With no internet at all, hosted models from OpenAI, Anthropic or Google cannot be reached. Go back and choose open models you run yourself, or relax the network rule (for example to a private network with approved model APIs)."

  - id: q_license
    type: question
    question: license
    phase: running

  # -------------------------------------------------------------- The work
  - id: q_work
    type: question
    question: work
    phase: work

  - id: q_doc_kind
    type: question
    question: doc_kind
    phase: work
    when: { q: work, is: documents }

  - id: q_topology
    type: question
    question: topology
    phase: work
    when: { any: [ { q: scope, is: multi }, { q: work, is: research_team } ] }

  - id: q_typing
    type: question
    question: typing
    phase: work

  - id: q_tuning
    type: question
    question: tuning
    phase: work
    when: { not: { q: builders, is: no_code } }   # the low-code builder gets no tuning layer

  # ------------------------------------------------------------- Your team
  - id: q_team_skill
    type: question
    question: team_skill
    phase: team

  - id: q_cost
    type: question
    question: cost
    phase: team

  - id: q_stability
    type: question
    question: stability
    phase: team

  - id: q_quality_tools
    type: question
    question: quality_tools
    phase: team
`;
