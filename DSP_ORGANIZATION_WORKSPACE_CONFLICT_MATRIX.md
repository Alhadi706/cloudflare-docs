# DSP Organization & Workspace Conflict Matrix

**Mode:** Read-only architecture validation
**Date:** 2026-08-21
**Related specification:** [spec.md](specs/tenant-activation-and-workspace/spec.md)
**Related plan:** [DSP_ORGANIZATION_WORKSPACE_ARCHITECTURE_PLAN.md](DSP_ORGANIZATION_WORKSPACE_ARCHITECTURE_PLAN.md)

No conflict below was fixed in this document. The matrix is a planning artifact only.

| ID | Current system / location | Target concept | Conflict | Severity | Reuse possibility | Required change | Risk | Safe migration approach | Change timing |
|---|---|---|---|---|---|---|---|---|---|
| C-01 | `app/api/onboarding/tenant-request/route.ts` writes an empty `requested_departments` value | Institution selects catalog modules before submission | Selection does not reliably reach owner approval | High | Existing request field/type is reusable | Persist validated catalog references | Approval may use wrong module set | Read-only request payload parity, then align persistence | Before selective provisioning |
| C-02 | `app/api/onboarding/tenant-requests/[id]/approve/route.ts` loops over full `DEPT_STRUCTURE` | Only approved selected modules become active/provisioned | All modules receive manager/section-head bundles | Critical | Existing structure is reusable as standard templates | Filter approval/provisioning by approved modules | Inactive modules appear usable | Dry-run selected/unselected provisioning matrix | Before production activation |
| C-03 | `enabled_departments`, `TenantDepartmentLink`, activated catalog response, database concepts | One tenant-module activation decision | Multiple activation authorities may disagree | High | `ActivatedDept` is a strong response model | Define logical activation adapter and precedence | Web/mobile/API inconsistency | Read-only reconciliation, then one decision boundary | Before workspace resolver |
| C-04 | `lib/appScope.ts`, `launch_app`, desktop scope/redirect | Scope is only launch intent | Scope can be mistaken for activation or authorization | High | Keep scope for narrowing/compatibility | Server must re-check activation and authorization | Client scope manipulation | Treat scope as untrusted request after Phase 1 context | First resolver stage |
| C-05 | `DEPT_STRUCTURE`, `DEFAULT_DEPARTMENTS`, `DEFAULT_SECTIONS`, DB, JSON sections | Existing standard department/section templates | Duplicate definitions and IDs | High | Preserve names/codes as templates | Reconcile canonical template mapping | Wrong section assignment/data scope | Produce code/ID reconciliation report | Before assignment adoption |
| C-06 | `workspace.departments`, `admin_core.sections`, `.data/org-sections.json` | Standard sections associated with active departments | Persistence/source differs by path | High | Read adapters can remain | One logical section lookup | Section head may see wrong scope | Resolve by stable code/template mapping | Before section assignment |
| C-07 | `SovereignUser.department_code`, `section_id`, `role` | Assignment is server-resolved | Direct singular fields do not express full assignment/history | Medium/High | Keep as compatibility projections | Add logical assignment resolver | User can move workspace unexpectedly | Read-only resolver and parity logs | Before workspace adoption |
| C-08 | `org-roles.json`, manager ID synchronization, explicit user role | One authoritative manager/section-head assignment | Multiple sources can disagree | High | Explicit roles and existing assignment data reusable | Define precedence; keep JSON fallback temporarily | Wrong approval/dashboard authority | Compare sources for real users before adoption | Before manager rollout |
| C-09 | HR position-title inference in mobile login | Position is HR information; role is authorization | Job title text can grant manager behavior | High | Keep HR lookup for fallback/correlation | Use approved assignment as authority | Privilege or scope mismatch | Retain inference only as observable fallback | During assignment phase |
| C-10 | Mobile requester supplies optional `department_code` | Department comes from approved assignment | Device input may be treated as assignment | Medium/High | Keep as proposal field temporarily | Validate against HR/assignment/approval | Employee enters wrong department | Store proposal and approved result separately | Before mobile adoption |
| C-11 | Mobile reviewer arrays and `leave-approval` staged roles | Configured approved employee-review policy | Route-specific role lists are not one policy | Medium/High | Preserve current route behavior initially | Document/resolve policy without new hierarchy | Wrong person approves or sees request | Compare current behavior and approved policy | Before policy-dependent rollout |
| C-12 | `getHomeRoute()`, `DEPT_DASHBOARD`, pathname prefixes | Workspace resolves from verified context | Route is coupled to global department semantics | Medium | Existing dashboards/routes highly reusable | Resolver selects existing route | Redirect loops or wrong dashboard | Keep fallback maps and test aliases | After context parity |
| C-13 | Static quick actions and keyword matching in dashboard/app scope | Navigation reflects active capabilities | Names/codes/routes are used as heuristics | Medium | Keep static routes as fallback | Prefer stable catalog/capability identity | UI and API disagree | Dynamic visibility only after server result | Dashboard adoption |
| C-14 | Existing route RBAC and permission map | Activation, assignment, role, permission, data scope are distinct | Current RBAC is coarse and code-driven | Medium/High | Keep `rbac.ts`, `permissions.ts`, provider seam | Add context checks without replacing provider | Capability drift | Preserve provider, add parity tests | Progressive module adoption |
| C-15 | Relational RBAC tables documented but active usage unconfirmed | One effective permission model | Potential dormant parallel permission model | High | CANNOT CONFIRM | Inventory before choosing authority | Switching may grant/revoke access | Do not switch in organization phase | Later decision |
| C-16 | Electron build profiles for departments/sections | One DSP Desktop/PWA product | Distribution implies many products | Medium | Same shell/remote app reusable | Make profiles optional launch metadata | Existing shortcuts break | Publish one launcher while retaining profiles | Desktop phase |
| C-17 | `ScopedHomeScreen` injects webview storage/cookies and opens route | Mobile consumes resolved organizational context | Mobile context may be stale/client projected | Medium | Preserve Flutter shell | Consume server-resolved context/capabilities | Stale role/department display | Server remains authority; refresh context | Mobile phase |
| C-18 | Local JSON stores and PostgreSQL stores coexist | One platform/security model | Different persistence/transaction behavior | High | Adapters can bridge first | Establish logical source precedence | Multi-instance divergence/data loss | No cleanup until parity/backup | Later cleanup |
| C-19 | Tenant code, tenant ID, activation code | Tenant identifier plus access/provisioning code | Human code and authorization identity can be confused | High | Keep all as distinct compatibility values | Define semantic boundaries | Code compromise or wrong tenant mapping | Tenant ID remains internal authority | Before access code rollout |
| C-20 | External Python backend/catalog behavior not in repository | Same activation/security model across platform | Complete enforcement cannot be verified | High | CANNOT CONFIRM | Contract verification required | Backend may ignore activation context | Read-only integration review before adoption | Before module gates |
| C-21 | Exact email provider/delivery path not established | Owner sends onboarding information | Delivery behavior is unspecified | Medium | Contact fields and existing notification concepts reusable | Specify outcome, not provider | False delivery assumptions | Verify existing service separately | Before release acceptance |
| C-22 | Database schemas/migrations not fully tracked | Stable platform data and reversible rollout | Physical impact cannot be fully planned | High | Existing records remain reusable | Inventory and backup policy | Unreviewed schema dependencies | No physical changes until source ownership confirmed | Later persistence phase |

## Classification Summary

### KEEP

- Phase 1 tenant security and signed authentication.
- Existing dashboard/module implementations.
- Existing mobile APIs and operational functions.
- Electron/PWA/Tauri foundations.
- Existing role names and standard section material.

### ADAPT

- Onboarding selection persistence.
- Tenant activation decision.
- Selective approval/provisioning.
- Assignment and workspace resolution.
- Mobile capability resolution.
- Desktop launch intent.

### LEGACY / TRANSITION

- Hardcoded all-module provisioning.
- Duplicate catalog/template definitions.
- JSON organization roles as primary authority.
- HR title inference as authorization.
- Keyword-based scope matching.
- Multiple desktop profiles as the primary product model.

### CANNOT CONFIRM

- Live catalog and activation authority.
- External backend enforcement.
- Full database relationship/state.
- Complete HR/auth/mobile identity correlation.
- Exact employee approval policy.
- Exact production Tauri use.
- Exact email delivery path.
- Deployment feature-flag and restore conventions.

**No source, database, authentication, security, UI, mobile, desktop, dashboard, or organization
behavior was modified while creating this matrix.**
