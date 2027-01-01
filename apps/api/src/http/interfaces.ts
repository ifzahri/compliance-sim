import { type AccessService } from '../application/access-service';
import { type PolicyService } from '../application/policy-service';
import { type FrameworkService } from '../application/framework-service';
import { type WorkspaceService } from '../application/workspace-service';

export interface Services {
  access: AccessService;
  policy: PolicyService;
  frameworks: FrameworkService;
  workspace: WorkspaceService;
}
