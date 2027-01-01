# Limitations

- **16 of 24 guardrails pass on the floci-az 0.20.0 emulator** (`npm run test:policies`). The
  emulator does not resolve the VM size and OS disk aliases, asks SQL servers for an
  `administratorLogin` even with Entra-only sign-in, and reports the compliant sample of two AKS
  audit policies as non-compliant (cause not confirmed).
- **Alias paths are partly hand-written.** Most aliases follow a naming pattern; the exceptions are
  exported from Azure to `packages/policy-engine/src/alias-exceptions.json`.
- **Role assignment conditions, deny assignments and custom roles** are not modelled.
- **Takeover paths** cover managed identities on virtual machines and AKS clusters only.
- **`modify`, `auditIfNotExists` and `deployIfNotExists`** policies can be read in the library but
  not run.
- **`Indexed` and `All` modes** are treated the same.
- **Sign-in activity, PIM eligibility and group membership** are simulated.
- **Framework links are partial evidence.** A policy linked to a control rarely covers all of it, so
  the Frameworks page never says a control is met.
- **CIS lists only what Microsoft maps**, from version 3.0.0. The benchmark has more recommendations
  and newer versions. Our CIS labels have not been checked against the official document.
- **ISO Annex A** uses Microsoft's ISO 27002 initiative, because the control numbers are the same.
- **SCF links are transitive** and need human review. They are not an SCF assessment.
- **The secure score is a sandbox estimate**, not Microsoft Defender's. It uses Defender's control
  points, but it checks only this project's guardrails, and which control each belongs to is our
  choice. Resource settings cannot be changed here, so only access and permissions moves.
- **Generated workloads are for realism only.** They add review and compliance noise but no
  scored problems, and use a few resource types.
- **Alias exceptions** come from `npm run export:aliases`. Aliases shared by several resource types,
  such as `Microsoft.Compute/imagePublisher`, are still not evaluated.
