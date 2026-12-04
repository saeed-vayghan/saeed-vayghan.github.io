// This file is YAML. The first and last lines wrap it so the page can load it
// with a <script> tag, which also works when the page is opened as a local file.
// Edit the YAML between them as usual. Do not use backticks or ${ inside it.
(window.PICKER_CONFIG = window.PICKER_CONFIG || {}).flow = String.raw`
# =============================================================================
# flow.yaml.js  -  HOW the visitor moves through the picker (the state machine)
# -----------------------------------------------------------------------------
# The picker shows one screen at a time. This file says which screens exist,
# in which order, and when a screen is shown or skipped.
#
#   intro  ->  path (questions and notices, one by one)  ->  review  ->  results
#     |                                                        ^
#     +-> examples (load a ready-made case) -------------------+--> results
#
# SCREENS (fixed screens, defined under 'screens')
#   intro      welcome screen
#   examples   list of ready-made cases from knowledge.yaml.js
#   review     all answers on one page, each can be changed
#   results    the top 2 architectures
#
# PATH (the walk between intro and review, defined under 'path')
#   Every item is a question or a notice.
#     type: question   asks one question from knowledge.yaml.js ('question: <id>')
#     type: notice     an information screen. It appears only when its 'when'
#                      rule is true, right after the answer that triggered it.
#
#   when        a rule. The item is shown only if the rule is true.
#               No 'when' means always shown.
#   otherwise   (questions only) the answer to fill in automatically when the
#               question is skipped. It can trigger hard limits, warnings and
#               later 'when' rules, but it adds no points. Without it, a
#               skipped question has no answer.
#
# RULES (used by 'when')
#   { q: job, is: answer }              the answer to 'job' is 'answer'
#   { q: job, in: [act, investigate] }  the answer is one of the list
#   { all: [rule, rule] }               every rule is true
#   { any: [rule, rule] }               at least one rule is true
#   { not: rule }                       the rule is false
#   A rule about a question with no answer yet is false.
#
# EVENTS (what the buttons do, handled by picker.js)
#   START      intro    -> first item of the path
#   EXAMPLES   intro    -> examples
#   LOAD       examples -> results   (answers are filled in from the example)
#   ANSWER     question -> next shown item, or review after the last one
#   UNSURE     question -> same as ANSWER, with a "not sure" answer (no score)
#   CONTINUE   notice   -> next shown item
#   BACK       any path item -> previous shown item (or intro)
#   EDIT       review   -> that question; after answering, back to review
#                          (if the new answer reveals unanswered questions,
#                          those are asked first)
#   CONFIRM    review   -> results
#   CHANGE     results  -> review
#   RESTART    anywhere -> intro, all answers cleared
# =============================================================================

settings:
  auto_advance_ms: 380     # pause after picking an answer before the next screen
  unsure_label: "I'm not sure"

  # Tooltips for the special buttons, shown on hover and keyboard focus.
  # The key matches data-tip="<key>" on the button in picker.js.
  tips:
    unsure: "Skips this question without guessing. It gives no points to any option, so it will not push your result either way. You can still answer it later on the review page."
    start: "Begins with the first question. It takes about three minutes, and you can go back at any time."
    examples: "Shows real cases. Pick one to jump straight to its result, then change any answer to match your own case."
    back: "Goes to the previous screen. Your answers are kept."
    back_intro: "Goes back to the welcome screen."
    back_review: "Returns to the review page without changing this answer."
    next: "Keeps the answer you already picked and goes to the next screen."
    continue: "Goes on to the next question. This note does not change your answers."
    edit: "Opens this question again. After you answer it, you come straight back to this page."
    confirm: "Works out the two approaches that fit your answers best."
    restart: "Clears all your answers and goes back to the start."
    copy: "Copies a link to this result. Anyone who opens it sees the same answers and the same top 2."
    change: "Opens the review page, where you can change any answer. Your result updates when you come back."

# The timeline at the top of the tool. Every path item belongs to one phase.
phases:
  - { id: task,    label: "The task" }
  - { id: limits,  label: "The limits" }
  - { id: future,  label: "Over time" }
  - { id: results, label: "Your top 2" }

screens:
  intro:
    eyebrow: "3 minutes, no AI knowledge needed"
    title: "Do you need an AI agent, or something simpler?"
    text: "Many problems that look like a job for an AI agent are solved faster, cheaper and more safely by something simpler. Answer a few plain questions about your problem, one at a time. At the end you get the two approaches that fit best, and why."
    points:
      - "About a dozen short questions. Questions that do not apply to you are skipped."
      - "Not sure about one? Choose \"I'm not sure\" and move on."
      - "You can go back and change any answer."
    start_label: "Start"
    examples_label: "Show me an example first"
    options_title: "What are the possible answers?"

  examples:
    eyebrow: "Examples"
    title: "Pick a case to see how it turns out"
    text: "Each example fills in the answers for a real kind of project and takes you straight to its result. You can then change any answer to match your own case."
    key: "The coloured bar shows what each case is built from. The wider a part, the bigger its role."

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
    not_enough_title: "We need a little more to go on"
    not_enough_text: "Too few questions have a clear answer to make a fair recommendation. Some are \"not sure\" or not answered yet. Go back and answer a few more."
    nothing_left_title: "Your limits rule out every option"
    # The list between these two lines is built from the hard limits that apply.
    nothing_left_lead: "These limits cannot all be met at once:"
    nothing_left_after: "Change one of them on the review page."
    weak_title: "No option fits well"
    weak_text: "Your answers pull in different directions, so even the top option has more against it than for it. Look at the answers marked \"works against it\" on the cards; one of them may not match your case."
    weak_limited_text: "Your limits rule out most options, so the ones left score low. That is expected: the low score comes from your limits, not from a bad fit. Read the notes on the cards."
    weak_second_text: "This option fits poorly (zero points or less). It is shown only for comparison, not as a second recommendation."
    close_call_text: "This is a close call. Try both on about 20 real cases before you choose."
    as_of_text: "Tools and prices as of {date}."
    # "In plain words" summary at the end of the "Your case" box.
    # Each sentence is a list of templates; the first one whose {questions}
    # all have real answers is used. {id} is replaced by that answer's 'says'
    # phrase from knowledge.yaml.js. A sentence with no usable template is left out.
    case_sentences:
      - ["The system should {job}."]
      - ["Its input {input}, and it involves {language}.", "Its input {input}.", "It involves {language}."]
      - ["Beyond the input, it needs {knowledge}."]
      - ["The work {steps}, and {branches}.", "The work {steps}.", "{branches}."]
      - ["It must respond {latency}, and the data {data}.", "It must respond {latency}.", "The data {data}."]
      - ["Each decision {audit}, and a mistake {risk}.", "Each decision {audit}.", "A mistake {risk}."]
      - ["It handles {volume}."]
      - ["The rules change {change}, and it {learning}.", "The rules change {change}.", "It {learning}."]
      - ["It will be built by {team}."]

path:
  # ---------------------------------------------------------------- The task
  - id: q_job
    type: question
    question: job
    phase: task

  - id: q_input
    type: question
    question: input
    phase: task

  - id: q_language
    type: question
    question: language
    phase: task
    # Answering questions always means writing text.
    when: { not: { q: job, is: answer } }
    otherwise: write

  - id: n_simple_case
    type: notice
    phase: task
    tone: hint
    when: { all: [ { q: job, is: transform }, { q: input, is: fixed }, { q: language, in: [none, template] } ] }
    title: "This already sounds like a job for plain code"
    text: "Fixed input, clear rules and no free text to read or write rarely need AI. A few more questions will confirm it, or show what would change the picture."

  - id: q_branches
    type: question
    question: branches
    phase: task
    # For a question-answering tool there is no flowchart to draw.
    when: { not: { q: job, is: answer } }
    otherwise: some

  - id: q_knowledge
    type: question
    question: knowledge
    phase: task
    # Fixed data and clear rules: everything needed is already in the input.
    when: { not: { all: [ { q: job, is: transform }, { q: input, is: fixed } ] } }
    otherwise: none

  - id: q_steps
    type: question
    question: steps
    phase: task
    # Answering a question is always one step.
    when: { not: { q: job, is: answer } }
    otherwise: single

  # -------------------------------------------------------------- The limits
  - id: q_latency
    type: question
    question: latency
    phase: limits

  - id: n_speed_limit
    type: notice
    phase: limits
    tone: limit
    when: { all: [ { q: latency, is: realtime }, { not: { q: language, is: write } } ] }
    hard_limit: speed_limit          # shows the options removed by this limit
    title: "That speed rules out AI models"
    text: "One call to an AI language model takes longer than a tenth of a second, so those options are out. Workflow tools also add delay, so plain code that runs inside your own system is the natural fit. We will skip the questions that only matter for AI."

  - id: n_speed_read
    type: notice
    phase: limits
    tone: guard
    when: { all: [ { q: latency, is: realtime }, { q: language, is: read } ] }
    title: "Reading this fast needs a small trained model"
    text: "Rules cannot really read language, and AI language models are too slow here. What works is a small trained model inside your own code, such as a spam or topic classifier. It counts as plain code in this tool. Test how often it is right on real examples."

  - id: n_speed_conflict
    type: notice
    phase: limits
    tone: limit
    # Writing text needs an AI language model, and those cannot respond instantly.
    # (For 'answer', 'write' is filled in automatically: see n_speed_answer.)
    when: { all: [ { q: latency, is: realtime }, { q: language, is: write }, { not: { q: job, is: answer } } ] }
    title: "These two answers cannot both be met"
    text: "Writing new text needs an AI language model, and no AI language model can respond in under a tenth of a second. Go back and change one of the two: either allow a moment to respond, or choose fill-in-the-blank text if that is enough."

  - id: n_speed_answer
    type: notice
    phase: limits
    tone: limit
    when: { all: [ { q: latency, is: realtime }, { q: job, is: answer } ] }
    hard_limit: speed_limit
    title: "Instant answers mean a fixed list or a search box"
    text: "An answer in under a tenth of a second comes from a ready-made list of answers or a plain search box, which is plain code. An AI answer takes at least a second, but showing it word by word makes it feel quick. If a short wait is fine, go back and choose \"A moment\"."

  - id: q_data
    type: question
    question: data
    phase: limits
    when: { not: { q: latency, is: realtime } }

  - id: q_audit
    type: question
    question: audit
    phase: limits

  - id: n_certification
    type: notice
    phase: limits
    tone: limit
    when: { q: audit, is: certified }
    hard_limit: certification
    title: "Certification rules out agents"
    text: "A certified system must give the same result every time and prove why. An agent decides as it goes, so it cannot make certified decisions. AI can still help a person or a fixed rule, for example by reading documents or writing drafts."

  - id: q_risk
    type: question
    question: risk
    phase: limits

  - id: n_risk
    type: notice
    phase: limits
    tone: guard
    when: { q: risk, is: irreversible }
    title: "We will add an approval step"
    text: "When a mistake cannot be undone, nothing should act without a check. Whatever comes out on top, the result will include a safeguard: a person or a strict check approves every action that changes something."

  - id: q_volume
    type: question
    question: volume
    phase: limits

  - id: n_volume
    type: notice
    phase: limits
    tone: guard
    when: { all: [ { q: volume, is: massive }, { not: { q: latency, is: realtime } } ] }
    title: "At this volume, cost decides"
    text: "AI is paid for on every run. At a million items a day, even a tenth of a cent each is $1,000 a day. Options that call a model for every item lose points here. A common fix is to let plain code handle most items and use AI only for the hard ones."

  # --------------------------------------------------------------- Over time
  - id: q_change
    type: question
    question: change
    phase: future

  - id: q_learning
    type: question
    question: learning
    phase: future
    # Only asked when an AI option is still possible.
    when: { not: { q: latency, is: realtime } }

  - id: q_team
    type: question
    question: team
    phase: future
    when: { not: { q: latency, is: realtime } }
`;
