# SEC-102: Stop it happening again

**From:** Head of Security, Nusantara Pay
**Priority:** High

Once access is under control, the platform itself needs guardrails, so that an unsafe
resource cannot reach production in the first place.

Please:

1. Choose guardrails for storage, Key Vault, network, compute, SQL and AKS.
2. Roll each one out as **audit** first. Check who it affects, then move it to **deny**.
3. Prove it: unsafe deployments to production are blocked and safe ones still work.

There is also an open incident. An old policy that bans public IPs everywhere is blocking the bank
partner's SFTP gateway in `rg-edge`. That release is approved. Let it through for no more than 30
days without weakening production.
