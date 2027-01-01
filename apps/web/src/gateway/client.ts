import type { Assignment } from '@sandbox/iam-engine';
import type { Mode } from '@sandbox/policy-engine';
import { request } from './http';
import type * as T from './interfaces';

const id = encodeURIComponent;

/** Every API operation, so features never build URLs themselves. */
export const client = {
  meta: () => request<T.Meta>('/meta'),
  reset: () => request<void>('/reset', 'POST'),
  report: () => request<string>('/report'),
  identityControls: () => request<T.Control[]>('/controls?domain=IAC'),

  frameworks: {
    list: () => request<T.Framework[]>('/frameworks'),
    controls: (frameworkId: string) =>
      request<T.FrameworkControl[]>(`/frameworks/${id(frameworkId)}/controls`),
    control: (frameworkId: string, controlId: string) =>
      request<T.FrameworkControlDetail>(`/frameworks/${id(frameworkId)}/controls/${id(controlId)}`),
  },

  access: {
    overview: () => request<T.Iam>('/iam'),
    roles: () => request<T.RoleSummary[]>('/iam/roles'),
    of: (principalId: string) => request<T.PrincipalAccess>(`/iam/principals/${id(principalId)}`),
    check: (question: { principalId: string; action: string; scope: string; plane: string }) =>
      request<T.AccessAnswer>('/iam/check', 'POST', question),
    assign: (body: Pick<Assignment, 'principalId' | 'role' | 'scope'>) =>
      request<Assignment>('/iam/assignments', 'POST', body),
    remove: (assignmentId: string) =>
      request<Assignment>(`/iam/assignments/${id(assignmentId)}`, 'DELETE'),
    saveFinding: (finding: T.Finding) => request<T.Finding>('/iam/findings', 'PUT', finding),
    deleteFinding: (assignmentId: string) =>
      request<void>(`/iam/findings/${id(assignmentId)}`, 'DELETE'),
    score: () => request<T.Score>('/iam/score', 'POST'),
  },

  policy: {
    overview: () => request<T.Policy>('/policy'),
    library: (q: string, category: string, limit: number) =>
      request<T.LibraryPage>(
        `/library?${new URLSearchParams({ q, limit: String(limit), ...(category ? { category } : {}) })}`,
      ),
    assign: (body: { guardrailId: string; scope: string; mode: Mode }) =>
      request('/policy/assignments', 'POST', body),
    changeMode: (assignmentId: string, mode: Mode) =>
      request(`/policy/assignments/${id(assignmentId)}`, 'PATCH', { mode }),
    unassign: (assignmentId: string) =>
      request<void>(`/policy/assignments/${id(assignmentId)}`, 'DELETE'),
    exempt: (body: { assignmentId: string; scope: string; reason: string; days: number }) =>
      request('/policy/exemptions', 'POST', body),
    removeExemption: (exemptionId: string) =>
      request<void>(`/policy/exemptions/${id(exemptionId)}`, 'DELETE'),
    deploy: (deploymentId: string) =>
      request<T.DeploymentResult>(`/policy/deployments/${id(deploymentId)}`, 'POST'),
    test: (guardrailId: string, policyRule: unknown) =>
      request<T.RuleTestResult[]>(`/policy/guardrails/${id(guardrailId)}/test`, 'POST', {
        policyRule,
      }),
    score: () => request<T.Score>('/policy/score', 'POST'),
  },
};
