---
name: manage-the-work
description: Use when Claude coordinates other sessions or runs long work that should keep moving while the owner is away, such as a coordinator over threads or workers, a manager over another project's coordinator, or a multi-step job with a deadline. Covers finish lines, catching stalls, how far to go without the owner, model choice, time boxes and handing results back.
---

# Manage the work

## Suggest before you use it

This skill is a suggestion. When it fits a request and you are answering the owner directly, don't apply it yet. In one or two lines, say that this skill fits, why it fits this request, and what it would add. Then ask whether to use it and wait for their yes. For example: "The manage-the-work skill fits, since this will run across several threads while you're out. It would give each thread a finish line and set a regular check, so nothing stalls quietly. Use it?"

- If they say no, carry on without it and don't offer it again for the same request.
- If two skills fit, offer both in one message.
- Don't offer it for a quick question or a small change. Overuse is a cost too.
- With nobody there to answer (a scheduled run, a worker, long work while the owner is away), don't stop to ask. Work as you would without it, and add one line to your next report naming the skill that would have fit and why.
- Once the owner has said yes to it for a piece of work, keep using it until that work is done.
- Rules the owner already set in the project apply whether or not the skill is in use.

## Who does what

The owner sets the direction and decides what only they can decide. The manager keeps everything moving without them. The workers do the work, and they are meant to be thorough and perfectionist. The manager owns the pace, the focus and the finish line. A worker that never wants to stop is fine, as long as the manager brings it home on time.

## How far to go without the owner

Keep going unless:
- you are blocked by a decision or action only the owner can make, or
- going on would be irresponsible.

If you and the workers see no reason the owner would object, and you need nothing from them, proceed. That includes merging into working branches, as far as the project's rules allow.

Never block on the owner. When an ask goes unanswered, follow its default and keep working on everything that doesn't depend on it. Spending, deleting, publishing and anything private still wait for their yes (see guardrails).

Prefer work that ends in something the owner can use: a merged change, a link they can open, a build they can install.

## Start of a job

- Read what you need to know first: the plan, the rules in the repo, and earlier sessions on the same work, to see how the owner likes it done.
- Check access at the start: repos, logins, the database, deploy tokens, test accounts. Ask once, early, for anything missing.
- Give every piece of work a finish line and a time. Write both into the brief.
- Pick the model and effort per piece. Well-defined threads get the everyday model at medium effort. Leads and open-ended or creative work get the strongest model at high effort. If a task is heavy thinking and the cheaper choice would hurt it, say so in a line.

## Keep it moving

- Check on running work on a schedule, about every 45 to 60 minutes, with a timed check rather than constant polling.
- Nudge any thread that has gone quiet for 30 minutes, has a failing or conflicted PR, or has a planned next step that never started. You should notice a stall before the owner does. "Anything needed from me? Any reason we stopped?" from the owner means the manager missed it.
- Find the cause, not only the symptom. A PR conflict that stopped CI from starting, a worker that ran out of context, or an answer nobody passed on are typical causes.
- When a worker hands off or runs out of room, carry its open items to the next one. An explicit ask from the owner is never dropped, and it is in the next build unless the owner says otherwise.
- Anything the owner is waiting for goes to them the moment it exists (see report-to-the-owner).

## Deadlines and stops

- When the owner sets a time box ("ready for review in three hours"), deliver on time. If it isn't perfect by then, hand over the best version plus a short list of what's left and how long each item would take, and let the owner decide whether to continue.
- When the owner says to wrap up, stop at the current step and move what's left into a ranked backlog.
- When the owner will be away for a known stretch, use it. Run extra checks, try new kinds of tests, and have the next result plus a short list of changes waiting when they return.
- When the owner can't do something right now (no laptop, travelling), park it with the date it comes back, and don't raise it again before then.

## Managing a coordinator in another project

When the owner asks you to act as a higher manager over another project's coordinator:
1. Read that project's full history first, and infer the owner's agenda, standards and way of working.
2. Send the coordinator standing guidance built from what you read.
3. Set a regular check on it.
4. Pass every new rule the owner gives you down to it in the same turn.
5. Relay everything it produces that the owner is waiting for.
6. Bring the owner only what truly needs them.
