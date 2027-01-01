export interface Permission {
  actions: string[];
  notActions: string[];
  dataActions: string[];
  notDataActions: string[];
  condition?: string;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  permissions: Permission[];
}

export type PrincipalType = 'user' | 'guest' | 'group' | 'servicePrincipal' | 'managedIdentity';

export interface Principal {
  id: string;
  name: string;
  type: PrincipalType;
  title: string;
  enabled: boolean;
  memberOf?: string[];
  /** Simulated days since last sign-in. */
  lastSignInDays?: number;
  /** Resource a managed identity is attached to. */
  attachedTo?: string;
}

export interface Assignment {
  id: string;
  principalId: string;
  role: string;
  scope: string;
  createdBy?: string;
  note?: string;
}

export interface Subscription {
  id: string;
  name: string;
  managementGroup: string;
}

export interface Resource {
  id: string;
  type: string;
  name: string;
  purpose?: string;
}

export interface Environment {
  managementGroups: { id: string; name: string }[];
  subscriptions: Subscription[];
  resources: Resource[];
  principals: Principal[];
  assignments: Assignment[];
}

export type Plane = 'control' | 'data';

export interface Grant {
  assignment: Assignment;
  /** Group the access came through, when it is not direct. */
  viaGroup?: string;
}

export type RoleIndex = ReadonlyMap<string, Role>;

export interface Hop {
  from: string;
  to: string;
  resource: string;
  action: string;
  assignmentId: string;
}
