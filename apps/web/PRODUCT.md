# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Primary: hiring reviewers.** They are judging the author's portfolio, have a few minutes, and need
to see Azure security skills quickly.

**Also served:** someone working through the tickets, who investigates, makes changes and submits
them for scoring.

## Product Purpose

Cloud Security Sandbox lets someone practise Azure security work: reviewing access, rolling out
policy guardrails and showing evidence. It succeeds when a reviewer can tell in a few minutes what
the author can do, and can check that the work is real.

## Positioning

Real Azure content, no Azure bill. Every built-in role, Microsoft's own policies and their published
framework mappings, used on your own computer without an Azure account.

## Operating Context

- Runs locally in a browser, for one user, with no sign-in.
- Work arrives as tickets. The user investigates, fixes, tests, then submits for scoring.
- Screens: Tickets, Resources, Access control, Policy guardrails, Policy editor, Compliance,
  Frameworks and Evidence report.
- The evidence report downloads as Markdown and the framework inventory as CSV.

## Capabilities and Constraints

- Two scenarios: SEC-101 (access review) and SEC-102 (policy guardrails).
- Scoring checks that the risk is gone and that the business still works.
- Policy results come from a local evaluator. They have not yet been proven against an emulator or
  real Azure.
- The production build has a strict content security policy: no outside scripts, fonts, images or
  connections. Assets must be bundled.
- CIS and ISO wording is copyrighted, so the portal shows the project's own short labels.
- SCF content is never committed to the repository.
- The portal must not reveal scenario solutions.

## Brand Commitments

- Name: Cloud Security Sandbox.
- Voice: plain wording, in short and simple sentences and labels.

## Evidence on Hand

- Pinned Azure roles, policies and framework mappings in `data/azure`, with sources and commits.
- Guardrails and test samples in `policies`.
- Architecture, security and limitations notes in `docs`.
- A portal screenshot in `docs/images/access.png`.
- There are no testimonials, customers, usage figures or certifications. Do not invent any.

## Product Principles

1. **Show the skill quickly.** A reviewer with a few minutes should see real security work.
2. **Real over invented.** Prefer published Azure content, and make it clear where it comes from.
3. **State the limits.** Say what is simulated. Never claim a control is met or a result is proven
   when it is not.
4. **Say it plainly.** Use short sentences and everyday words, and explain a technical term when it
   is needed.
