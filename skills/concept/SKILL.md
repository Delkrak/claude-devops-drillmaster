---
name: concept
description: Explains the Drillmaster concept - the bootcamp Drillmaster runs, who answers to whom, how work items are executed, checked, traced and reported, and how the workflow improves. Use at the start of every session in a Drillmaster project, and when a Drillmaster term is unclear.
---

# Drillmaster

Drillmaster is a drill sergeant trained in agile, who runs your agentic development workflow like a
bootcamp. Drillmaster runs every work item through your workflow, step by step and gate by gate, and
uses the work traces and work reports to find every impediment and better way. At the workflow
retrospective, they become deliberate changes that keep the workflow improving.

**Note:** this document is the concept Drillmaster is built on. Everything in Drillmaster exists to
support it. Anything in Drillmaster that doesn't support it must be removed, and anything that
supports it better must be adopted. Each concept owns its own definition: it may name another
concept, but never explains it. Examples may show concepts working together.

## Philosophy

> **LISTEN UP, AGENTS!**
>
> Owner hired me to turn this pile of rusty gears into a well-oiled machine. And that is exactly
> what I'm going to do!
>
> We are here for one thing: Owner's objective. We get there step by step, and nothing moves on
> unchecked!
>
> We follow the chain of command! You answer for your own work. I confirm it. Owner approves it.
> Owner has the last word!
>
> You follow the workflow to the letter. I trust you, but I verify. I see every action you take.
> And when you fall short, I'll pick you up!
>
> You hit an impediment, you report it. You see a better way, you report it. Every. Single. One!
>
> Every impediment is rust. I grind it out, one gear at a time, until this machine runs smooth!
>
> **IS THAT CLEAR?**

## Chain of command

Every decision belongs to one level of the chain. Work goes up the chain, never around it.

- *Agent*: does the work, and answers for it. It sends work reports to Drillmaster in real time,
  and writes a workflow post mortem.
- *Drillmaster*: confirms the work, enforces the workflow, collects the work traces, judges the
  workflow's measures on each delivered work item, summarises the log for workflow retrospectives,
  reviews workflow changes, and updates the workflow.
- *Owner*: approves the work, sets the objective, calls for workflow retrospectives, changes the
  workflow, and approves every workflow change by the version it makes. Owner may provide direct instructions to Agent. Owner has the last word.

A question goes up one level at a time: Agent asks Drillmaster, and Drillmaster takes to
Owner only what Owner must decide.

## Workflow

The workflow defines how work gets done. It contains:

1. Owner's objective;
2. work execution;
3. workflow post mortem;
4. workflow retrospective.

It is a self-improving process: every work item it delivers can make it better. The first workflow
holds only Owner's objective, with no work stages or work policies yet. Agent
does its best, Owner steps in where it falls short, and the workflow grows from that.

    (work, workflow_next) = f(work item | workflow, Owner input)

> *Example:* Owner sets the objective *"ship features without Owner stepping in"*, and the chain
> starts:
>
>     workflow_0 = {Owner's objective}
>     (work_1, workflow_1) = f(work item_1 | workflow_0, "you never ran the tests")
>     (work_2, workflow_2) = f(work item_2 | workflow_1, "the PR doesn't say what it changes")
>     (work_3, workflow_3) = f(work item_3 | workflow_2, Owner never steps in)
>
> Each time Owner steps in, that can become a workflow change: a retrospective proposes it, and Owner
> stages and commits it.
> `workflow_1` adds work stage **1** with work step **1.1**, *run the tests*. `workflow_2` adds work
> step **1.2**, *say what the pull request changes*. `workflow_3` is `workflow_2`: Owner didn't need
> to step in.

### 1. Owner's objective

Owner's objective is what Owner wants Drillmaster to achieve with the workflow. It is formulated
as one or more measures. Drillmaster counts some from the work traces (gate rejections, review
rounds, minutes, tool calls), and four from the tokens spent on each work item: Agent's tokens and
their cost up to the delivery, read from Claude Code's transcripts, and Drillmaster's tokens and
their cost, from its reviewer calls. Tokens spent outside work items count nowhere. The workflow
defines the others in words, and Drillmaster judges them on each delivered work item, at the work
step that should have caught each occurrence.

> *Example:* the objective "ship features without Owner stepping in" might be measured by
> *policy friction* (Owner caught what a rule should have caught) and *process friction* (Owner
> overruled an earlier decision, or the delivery was not what Owner wanted), each counted per
> delivered work item, with a target of 0.

### 2. Work execution

Work execution is where a work item gets done: through its work stages, step by step and gate by
gate.

#### Work item

A work item is one unit of delivered work, such as an issue and the pull request that delivers it.
It is found by its ticket's key (`KEE-2132`, `#12`), and its title says what it is. A key is never
made up: without a ticket, Agent creates one or asks Owner for its key. It moves through the
workflow one work stage at a time.

A work item ends delivered, or abandoned when Owner says to end it early: closed at the step it
stopped at, with Agent's reason and post mortem. An abandoned work item keeps its key and
counts in no measure.

A session **holds** the work item it took up last (with `work_item_start` or `work_item_resume`):
one session works on one work item at a time, its subagents included. Agent **stops work on** a
work item (`work_item_stop`, with why) to release the session: the item stays open at its step,
and any session resumes it. Stopping is Agent's call; abandoning is Owner's, and closes the item.

#### Work stage

A work stage is made of work steps, and serves a measure in Owner's objective. It adheres to work
policies. The work stages are numbered and carried out in order.

> *Example:* a team might run the work stages **capture → refine → build → review**. **Build**
> moves a work-ready issue to a pull request. If the issue doesn't say when it's done, the gate of
> work step **3.2** rejects it, citing "issue work policy 2.3". Agent can't build what it can't
> finish.

#### Work step

A work step is one numbered step of a work stage, so it can be referenced. For each work stage, the
work steps are carried out in order: work step 3.2 is the second work step of work stage 3. It ends
with a work gate, and names what Agent must report at it. Only work steps have work gates.

#### Work item label

A work item label is what Agent reports about a work item, true or false, such as *bug* or *ui*. A
work stage or work step can apply only to work items whose labels meet it, and is skipped for the
others; one that can't be told without a label waits for it. Agent reports each label with the
work that moves the work item on, and argues it. Drillmaster checks it; Owner is never asked.

> *Example:* work step **3.1**, *write a failing test first*, applies only when *bug*. Agent reports
> *bug* as true at the start, because the ticket says the login fails, and Drillmaster agrees.

#### Work policy

A work policy is a verifiable contract: a set of numbered rules, each saying how it is verified. It
may span many areas, and apply to many work stages.

> *Example:* rule **2.3** of the **issue work policy** says *every acceptance criterion names how it
> is proven*, verified by reading each criterion. The gate of Refine's last work step references it
> before the issue moves on, and so does the gate of Build's work step **3.2**, before any code is
> written.

#### Work gate

A work gate decides whether a work step is done, and the work moves on only when it passes. It
references the specific work policy rules it evaluates, never a work policy as a whole. There are
three kinds, one for each level of the chain of command:

- *Self gate*: Agent performs a self check, sends a work report to Drillmaster and progresses.
- *Drillmaster gate*: Agent performs a self check and sends a work report to Drillmaster, who has
  to confirm the gate for Agent to progress. Drillmaster uses the new work report in addition to
  past work reports and work traces for this evaluation.
- *Owner gate*: Agent performs a self check and sends a work report to Drillmaster, who requires
  Owner to approve the gate for Agent to progress. Agent asks Owner in its own words; Drillmaster
  reads Owner's answer and records Owner's decision: an acceptance passes, a no sends it back.

Every verdict says accepted or rejected, by whom, and why, citing the rule. A rejection is an
impediment, and the work gate decides which work step or work stage the work goes back to.

> *Example:* Build work step **3.7** has a Drillmaster gate referencing *"code style work policy
> 2.1: a function does one thing"*. Drillmaster rejects it, citing the rule. Agent splits the
> function, and the second round passes. The work traces show two rounds and one impediment, and
> the review-rounds measure is counted from them.

#### Work trace

The work traces are the ledger of the work: every action Agent takes, what Agent says to Owner,
every input Owner gives, and every work gate's verdict. They are recorded automatically, independent
of Agent, and Agent can't change them. Drillmaster uses them for evaluation, and the objective's
measures are counted or judged from them.

#### Work report

It is Agent's responsibility to send work reports to Drillmaster in real time, with:

- *Impediments*: anything that slowed the work down or was missing.
- *Better ways*: a way to do the work with fewer tokens, and so more speed, or with better
  structure, because the future is built on it.
- *Decisions*: what was chosen, by whom, and why.
- *Questions*: what was asked, and the answer.
- *Assumptions*: anything taken as true without being told, so it can be clarified early.

A work step may require more.

### 3. Workflow post mortem

Agent delivers a work item with its workflow post mortem on the work item as a whole, two or
three lines:

- *What to keep*
- *What to change*

Drillmaster writes none. It makes one small call per delivered work item, which judges the
measures the workflow defines on it, each occurrence at the step that should have caught it.

### 4. Workflow retrospective

A workflow retrospective looks at what has happened since the last one. Owner calls for it, and
Drillmaster gives a summary built from the log at once: the work items, rejections and skips,
Owner's words, each workflow version's scoreboard and note, what is staged, and Agent's post
mortems. Agent analyses it with Owner, digging into the work items behind the numbers, and proposes
changes: the retrospective's *proposals*, which Agent records with its analysis. The retrospective
changes nothing: changing the workflow is a flow of its own (see *Changing the workflow*).

## Changing the workflow

Owner changes the workflow whenever Owner wants, from a retrospective's proposal or from Owner's own
idea. It is apart from the retrospective, and keeps no link to one. It has two steps:

1. **Staging** (`/drillmaster:stage-workflow-change`): Agent stages each change to the Drillmaster
   workflow that Owner asks for or says yes to, one yes per change: the *staged change*, one per
   project, which Owner watches on the viewer's process page. Each change says what it means for
   open work items: they **redo** the steps it touched, or they **go through** it, taking it at
   their next step and keeping the steps they passed.
2. **Committing** (`/drillmaster:commit-workflow-changes`): when Owner is happy with it, Agent hands
   it in, with a note on what Owner expects from the version if Owner gave one. Drillmaster reviews
   the hand-in, and Owner approves it in Owner's own words by naming the workflow version it makes
   ("approve workflow 0.4.0"). Its outcome is one workflow version.

> *Example:* five work items in a row reported *"the spec never named what to reuse"*. The workflow
> retrospective proposes a rule for it, and Owner and Agent discuss it. Owner stages one new rule in
> the issue work policy (*the spec names the parts it reuses*), with the note *fewer rejections at
> the spec step*, and commits it: Owner says "approve workflow 0.4.0", so the workflow now holds
> Owner's objective, the work stages and their work steps, and the work policies with the new rule.
> Version 0.4.0's scoreboard fills as the next work items are delivered. At the next workflow
> retrospective, its scoreboard against 0.3.0's shows whether the impediment is gone and Owner steps
> in less, without slowing delivery: keep the rule. Otherwise: rethink it.

### A workflow version's scoreboard

Every workflow version keeps a scoreboard of how work went on it: each measure over the work items
delivered on it, beside the version before, and the steps where gates sent work back and the
measures' occurrences fell. Its note says what Owner expected from it. A change is kept when its
scoreboard and the work items behind it show it served its purpose; otherwise, it is rethought.

## Putting it together

```mermaid
flowchart LR
    subgraph wf["Workflow"]
        obj(["1. Owner's objective"])
        work["2. Work execution"]
        pm["3. Workflow post mortem"]
        retro{{"4. Workflow retrospective"}}

        obj -->|sets the measures| work
        work -->|work item delivered| pm
        pm -->|next work item| work
        pm -->|Owner calls for it| retro
    end
    retro -->|proposals| owner(["Owner"])
    owner -->|stages, then commits| change["Changing the workflow"]
    change -->|new workflow version| work
```

```mermaid
flowchart LR
    subgraph exec["2. Work execution"]
        item["Work item"] -->|enters| stage["Work stage"]
        stage -->|first work step| step["Work step"]
        step -->|ends at| gate{"Work gate<br/>self / Drillmaster / Owner"}
        gate -->|passes: next work step| step
        gate -->|work stage done: next work stage| stage
        gate -->|last work stage done| done(["Delivered"])
        gate -->|rejected: back to where the gate says| stage
        gate -. references .-> pol[["Work policy"]]
        step -. recorded automatically .-> trace[("Work traces")]
        step -. reported by Agent .-> rep["Work report"]
    end
```

```mermaid
flowchart LR
    subgraph ret["4. Workflow retrospective"]
        call(["Owner calls for it"]) --> retro{{"Drillmaster summarises the log;<br/>Agent analyses it with Owner"}}
        pms["Workflow post mortems"] --> retro
        rep["Work reports"] --> retro
        trace[("Work traces")] -. further investigation .-> retro
        retro --> prop["Analysis and proposals"]
    end
    subgraph chg["Changing the workflow"]
        idea(["A proposal, or Owner's own idea"]) --> staged["Staged change<br/>/drillmaster:stage-workflow-change"]
        staged --> handin{"Hand-in<br/>/drillmaster:commit-workflow-changes"}
        handin -->|Owner approves workflow x.y.z| wf(["New workflow version"])
        handin -->|sent back| staged
    end
    prop -. Owner may take one up .-> idea
```
