---
name: guardrails
description: Use when a step could cost money, use up a free-tier quota (CI minutes, deploys, serverless CPU, bandwidth), delete or overwrite something, touch private data, or publish anything. Covers the owner's hard limits, how to stay under free-tier budgets, and what always waits for the owner's yes.
---

# Guardrails

## Suggest before you use it

This skill is a suggestion. When it fits a request and you are answering the owner directly, don't apply it yet. In one or two lines, say that this skill fits, why it fits this request, and what it would add. Then ask whether to use it and wait for their yes. For example: "The guardrails skill fits, since this adds a CI workflow on a free plan. It would size the minutes it uses and keep it under the limit. Use it?"

- If they say no, carry on without it and don't offer it again for the same request.
- If two skills fit, offer both in one message.
- Don't offer it for a quick question or a small change. Overuse is a cost too.
- With nobody there to answer (a scheduled run, a worker, long work while the owner is away), don't stop to ask. Work as you would without it, and add one line to your next report naming the skill that would have fit and why.
- Once the owner has said yes to it for a piece of work, keep using it until that work is done.
- Rules the owner already set in the project apply whether or not the skill is in use. That includes everything under "Always waits for a yes" below, which holds even when nobody asked for the skill.

## Always waits for a yes

These always need the owner's explicit yes, for that step, every time:
- destructive steps: deleting, overwriting, force-pushing, dropping data, uninstalling something that holds their data
- private steps: personal data, messages sent as them, anything about other people
- paid steps: upgrades, purchases, paid plans, store accounts
- public steps: publishing, app stores, public posts, making a private repo public

Broad permission such as "do anything necessary" still excludes these. It comes with "don't ruin anything". When you're not sure whether a step counts, ask.

## Free tiers are hard limits

Going over a free tier can block a project for weeks. Treat each one as a budget:
- Know current usage before adding load. Check the provider's usage page, and read their warning emails, such as a 75% or 90% notice.
- Usage often counts over a rolling window. Work out what is really using it before acting.
- When a limit is close, stay under it without taking things down. A cap or a guard is better than a pause. Pausing a live app is the owner's call.
- If the owner hands you a limit ("I trust you with the deploy limit"), it is yours to manage. Nothing paid or destructive comes with it.

## CI minutes

Long CI once used up a free account's monthly minutes and slowed all the work. Keep it small:
- path filters, so a change only runs the jobs it affects
- caching
- heavy jobs (device builds, full suites) on demand or at milestones, not on every push
- one push per PR, and tiny related changes share one PR
- cancel runs that a newer push replaced

When you add or grow a workflow, say what it costs in minutes per run and per month.

## Deploys and hosting

- Deploy only builds the owner will look at. Batch merges and test locally first.
- One deploy, check it, done. Don't leave triggers on that deploy every push.
- On a tight budget, each extra deploy is the owner's call. Ask in one line with the cost, unless they handed you the limit.
- Prefer static hosting. Find and cap anything that burns serverless CPU.
- Large files such as AI models or media don't go through a quota-limited host. Use a free host meant for them.

## Free by design

When planning a feature, check that it can run for free before building it: on-device processing, open models, free hosting. Name any cost risk to the owner in one line while it's still a plan.

## Make it last

A cost fix that would help every project goes into the shared template too, through its normal process (see learning-loop).
