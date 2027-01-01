# Architecture

Dependencies point inwards. Inner layers know nothing about files, HTTP or frameworks, and
`npm run lint` fails if one of them imports an outer layer.

```mermaid
flowchart TD
  main[main.ts and composition.ts: wiring] --> http & infra
  http[http: routes, schemas, request protection] --> app
  infra[infrastructure: files, saved progress] --> app
  app[application: use cases and ports] --> domain
  domain[domain: rules and scoring] --> engines[iam-engine, policy-engine, controls]
```

| Layer       | In `apps/api/src`                                 | Holds                                            |
| ----------- | ------------------------------------------------- | ------------------------------------------------ |
| Engines     | `packages/*`                                      | Azure access and policy logic, as pure functions |
| Domain      | `domain/`                                         | Sandbox rules, scoring, errors                   |
| Application | `application/`                                    | One method per use case, and the ports they need |
| Adapters    | `http/`, `infrastructure/`, `packages/arm-client` | HTTP, files, emulator                            |
| Wiring      | `composition.ts`, `main.ts`, `config.ts`          | Builds everything once                           |

The portal follows the same idea: `features/*` hold screens, `gateway/` is the only code that uses
the network, and `shared/` holds common components.

Each folder keeps its shared types in `interfaces.ts` and its fixed values in `constants.ts`.
Settings that differ between machines are environment variables, read once in `config.ts`.

**Changes are atomic.** `SandboxRepository.update` runs a change on a copy. If a rule is broken,
nothing is saved.

## Decisions

**The tenant is a story plus a generated background.** `scenarios/` holds the planted problems.
`domain/tenant.ts` surrounds them with other teams' workloads from a seed. The background never
grants the right to assign roles and gives nothing to the scenario's identities, and tests check
that the reference solution still passes at every size.

**Access is calculated, not looked up.** Emulators store role assignments but do not enforce them.
`iam-engine` evaluates the real role definitions: wildcards, `notActions`, inheritance, nested
groups and the data plane. It also follows takeovers, where control of a VM or cluster gives control
of its managed identity.

**Scoring checks outcomes.** Any set of assignments passes if risky actions are gone and required
actions still work. Deleting everything fails, and so does adding a new role administrator.

**The local evaluator fails loudly.** `policy-engine` throws on any operator or function it does not
support, so an unsupported rule can never look compliant.

**Rollout follows real policy behaviour.** Some built-ins have a fixed `deny`. Their audit stage uses
`enforcementMode: DoNotEnforce`, as it would in Azure.

**The framework inventory is built at sync time.** `npm run sync:azure` joins the control lists with
Microsoft's initiatives and stops if a mapped control is missing. Status in the sandbox is worked out
on each request from the current rollout.

**Control links are joined, not written.** Azure initiative → NIST 800-53 or PCI DSS control → SCF
control. Where there is no published route, the portal says so. Custom policies use the mapping of a
related Microsoft policy, named in `metadata.controlsFrom`.
