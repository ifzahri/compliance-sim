# Compliance Simulator

Practise Azure security work without an Azure bill. 

![Access graph showing how a developer reaches production through managed identities](docs/images/access.png)

## Scenarios

| Ticket                           | You practise                                                                             |
| -------------------------------- | ---------------------------------------------------------------------------------------- |
| SEC-101: Everyone is Owner       | Access review, least privilege, inheritance, data plane roles, managed identity takeover |
| SEC-102: Stop it happening again | Azure Policy guardrails, audit-to-deny rollout, exemptions                               |

## Quick start

Needs Node.js 22 or newer and Git.

```sh
npm install
npm run sync:scf   # optional: downloads the SCF control catalogue (38 MB)
npm start          # http://127.0.0.1:5173
```

## Settings

Copy `.env.example` to `.env` to change ports, the state file, the emulator address or the tenant.
`TENANT_SIZE` (`none`, `small`, `medium`, `large`) sets how many other teams' workloads surround
the scenarios, and `TENANT_SEED` picks which ones. Changing either starts fresh progress; the old
file is kept with a `.previous` suffix.

## What is real

- **Roles:** every Azure built-in role, with its actual permissions.
- **Policies:** Microsoft's built-in definitions for the covered services. 17 of the 24 guardrails
  are unmodified built-ins. The other 7 are custom, for gaps such as deprecated or audit-only
  policies.
- **Frameworks:** CIS Azure Foundations 3.0.0, NIST SP 800-53 Rev. 5 and ISO/IEC 27001:2022, each
  control linked to the Azure policies Microsoft maps to it. CIS and ISO titles are our own labels.
- **Controls:** the Secure Controls Framework, linked through published NIST 800-53 and PCI DSS
  mappings. The links are candidates for review.

The company, its people and its resources are invented. See [limitations](docs/limitations.md).

## Commands

| Command                             | Does                                               |
| ----------------------------------- | -------------------------------------------------- |
| `npm run dev`                       | Portal and API with hot reload                     |
| `npm test`                          | Unit, scenario and API tests                       |
| `npm run test:e2e`                  | Browser tests, using installed Chrome              |
| `npm run test:policies`             | Runs every guardrail against the floci-az emulator |
| `npm run sync:azure -- --latest`    | Updates roles and policies and prints what changed |
| `npm run export:aliases`            | Refreshes alias paths from Azure; needs `az login` |
| `npm run typecheck`, `npm run lint` | Static checks, including layer rules               |

To start the emulator: `docker compose up -d`. The portal does not need it.

## Layout

```
apps/api                 API: domain, application, http, infrastructure
apps/web                 Portal: features, gateway, shared
packages/iam-engine      Effective access and takeover paths
packages/policy-engine   Local policy rule evaluator
packages/controls        Framework to SCF mapping
packages/arm-client      Emulator client
data/azure               Pinned roles, policies and framework mappings
data/frameworks          Our labels for CIS and ISO controls
policies                 Guardrails, custom policies and samples
scenarios                Tickets, starting state and solutions (spoilers)
```

More in [architecture](docs/architecture.md) and [security](docs/security.md).

## Licences

Code is MIT. `data/azure` comes from
[Azure/azure-policy](https://github.com/Azure/azure-policy) and
[easimon/azure-builtin-roles](https://github.com/easimon/azure-builtin-roles), both MIT; their
licences are alongside the data. NIST SP 800-53 is in the public domain. CIS Benchmarks and ISO
standards are copyrighted, so only control numbers and our own labels are included. The Secure
Controls Framework is CC BY-ND 4.0 and is not included in this repository.

The portal's colours, spacing and type sizes follow the Atlassian Design System tokens (Apache-2.0).
The font is [Inter](https://rsms.me/inter/) (OFL 1.1) and the icons are
[Lucide](https://lucide.dev) (ISC).

Not affiliated with Microsoft, Atlassian, CIS, NIST, ISO or the SCF Council.
