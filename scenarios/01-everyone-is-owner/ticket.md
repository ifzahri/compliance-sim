# SEC-101: Everyone is Owner

**From:** Head of Security, Nusantara Pay
**Priority:** High

We finished the cloud migration in a hurry, and access was handed out to keep people moving. The
auditors will ask who can change production. Today I could not answer them.

Please:

1. Review every role assignment and record the ones that are a problem. Give each a severity and
   the SCF control it affects.
2. Fix them. Replace broad roles with narrower ones where people still have work to do.
3. Do not break anything. Payments must keep settling and developers must keep shipping to dev.

Things to know:

- `bg-admin` is our emergency account. It is approved.
- Ayu can activate Owner on production for four hours through PIM, with approval.
- Rudi's contract has ended and nobody claims `sp-legacy-reporting`.
- Look beyond direct assignments. Groups, inheritance and managed identities all count.
