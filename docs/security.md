# Security

A single-user tool that runs on your own computer. It has no sign-in, holds no real cloud data and
never uses Azure credentials.

## Threats and controls

| Threat                                                 | Control                                                           | Where                         |
| ------------------------------------------------------ | ----------------------------------------------------------------- | ----------------------------- |
| A website you visit sends changes to the local API     | Origin allowlist                                                  | `http/security.ts`            |
| DNS rebinding reads the API                            | Host allowlist, loopback binding                                  | `http/security.ts`, `main.ts` |
| A crafted policy rule freezes the API                  | No regex from user input, work and depth limits                   | `policy-engine`               |
| Property names such as `constructor` bypass checks     | Own-property and `Map` lookups only                               | `policy-engine`               |
| Oversized or malformed requests                        | Schemas with length limits, 128 KB body limit                     | `http/schemas.ts`             |
| Storage grows without limit                            | Item and log caps                                                 | `domain/sandbox.ts`           |
| Markup injected into the evidence report               | Markdown and HTML escaping                                        | `application/report.ts`       |
| Script injection in the portal                         | React escaping, content security policy                           | `vite.config.ts`              |
| The emulator client reaches real Azure or another host | Loopback allowlist, no redirects                                  | `arm-client`                  |
| A damaged or edited save file                          | Schema check; the file is set aside, not deleted                  | `infrastructure`              |
| Internal details in errors                             | Generic message, details in the terminal                          | `http/server.ts`              |
| Tampered dependencies or data                          | Lockfile, `npm audit`, pinned commits, checksums and image digest | CI, `scripts`, `compose.yaml` |

## Accepted risks

- **Other programs on the same computer** can call the API, because there is no sign-in.
- **The dev server** has no content security policy, since hot reload needs inline scripts.
  `npm start` serves the production build, which has one.
- **Inline styles** are allowed for Monaco and React Flow.
- **The emulator accepts any credentials.** Keep it bound to `127.0.0.1`.

## Reporting a problem

Use GitHub's private vulnerability reporting on this repository rather than a public issue.
