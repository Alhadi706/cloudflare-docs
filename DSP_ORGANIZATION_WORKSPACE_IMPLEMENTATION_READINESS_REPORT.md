# DSP Organization & Workspace Implementation Readiness Report

## 1. Executive Decision

Decision: NOT READY

This architecture is not ready to proceed to implementation planning or Spec Kit tasking in its current form.

The repository contains a coherent target model in the specification and architecture artifacts, but the current live implementation does not preserve the required separation between platform module catalog, tenant module activation, user assignment, role, permission, data scope, workspace, and dashboard. The main blocking issue is that the currently approved tenant onboarding flow does not persist selected modules, and the owner approval route provisions all standard departments and sections instead of only the approved tenant activation set.

This is a blocking contradiction against the stated product rule that a tenant receives only selected platform modules, and it directly undermines Phase 1 tenant isolation and the required fail-closed behavior.

## 2. Evidence Reviewed

Primary documents reviewed:

- specs/tenant-activation-and-workspace/spec.md
- DSP_ORGANIZATION_WORKSPACE_CONFLICT_MATRIX.md
- DSP_CANONICAL_ORGANIZATION_CONTEXT_ARCHITECTURE.md
- DSP_ORGANIZATION_WORKSPACE_ARCHITECTURE_PLAN.md
- DSP_PHASE1_FINAL_STATUS.md
- .github/copilot-instructions.md
- No local .specify constitution was present at the repository root; the spec explicitly records that no project-local Spec Kit constitution is initialized.

Relevant implementation evidence reviewed:

- app/api/onboarding/tenant-request/route.ts
- app/api/onboarding/tenant-requests/[id]/approve/route.ts
- lib/tenant-store.ts
- lib/appScope.ts
- lib/rbac.ts
- lib/authorize.ts
- middleware.ts
- lib/user-store.ts
- app/api/org/departments/route.ts
- app/api/org/section-heads/route.ts
- app/api/auth/mobile/request-access/route.ts
- app/api/auth/mobile/leave-approval/route.ts
- store/activatedDepartments.ts
- lib/tenantDepartmentAccess.ts

## 3. Architecture Consistency

The intended architecture is internally coherent in principle:

- platform catalog exists separately from tenant activation;
- a tenant activates selected modules separately from global module existence;
- user assignments are server-resolved, not client-controlled;
- workspace selection is derived from verified tenant, assignment, role, permissions, and data scope;
- dashboard and mobile experiences should reuse a single DSP platform.

However, the repository evidence shows the current design is not yet consistent with that target model:

1. The onboarding request route writes an empty requested_departments array instead of the selected module list.
2. The approval route creates a full DEPT_STRUCTURE bundle for every department and section instead of only approved selected modules.
3. Activation state is spread across enabled_departments, TenantDepartmentLink, store/activatedDepartments.ts, and approval-time DB inserts with no single authoritative precedence.
4. Assignment authority is split across org-roles.json, user fields, department_code, section_id, mobile role arrays, HR job-title inference, and DB manager updates.
5. Workspace routing is derived from appScope and DEPT_DASHBOARD rather than a canonical server-side assignment context.

Conclusion: the desired canonical model is coherent, but the deployment reality is inconsistent with it and therefore not safe to implement without clarification and a controlled resolver layer.

## 4. Canonical Context Validation

The canonical context graph is logically valid:

Tenant
  -> Tenant Module Activation
  -> Department / Section
  -> Approved User Assignment
  -> Effective Role
  -> Permissions / Data Scope
  -> Workspace
  -> Dashboard / Mobile Capability

This is consistent with the business model and preserves the Phase 1 boundary.

Missing or unconfirmed elements:

- a single authoritative source for TenantModuleActivation;
- a single authoritative source for DepartmentTemplate and SectionTemplate reconciliation;
- a single authoritative source for user assignment precedence;
- a canonical workspace resolver contract that resolves to existing dashboard/mobile capability surfaces without replacing them.

This means the canonical model is valid as an architectural target, but it is not yet proven to be implemented over the repository’s current sources without creating ambiguity or privilege drift.

## 5. Source-of-Truth Matrix

| Concept | Current Sources | Intended Authority | Conflict | Safe First Step | DB Change Required? | Evidence |
|---|---|---|---|---|---|---|
| Tenant identity | auth_tenants, tenant-store.ts, middleware verified headers | Verified server-side tenant context | Tenant code, tenant id, activation code and human code semantics are not fully unified | Keep verified tenant as authority; add adapter layer | No, not initially | middleware.ts; lib/authorize.ts; DSP_PHASE1_FINAL_STATUS.md |
| Tenant activation | enabled_departments, TenantDepartmentLink, ActivatedDept, approval route, DB insert values | One server-side activation decision | Multiple activation authorities may disagree | Define activation adapter and precedence before provisioning | No, if adapter-first | lib/tenant-store.ts; store/activatedDepartments.ts; app/api/onboarding/tenant-requests/[id]/approve/route.ts |
| Department catalog | DEPT_STRUCTURE, appScope.ts, DB workspace.departments, JSON section metadata | Platform catalog template mapping | Duplicate department/section definitions and codes | Reconcile standard template mapping | No, initial adapter only | app/api/onboarding/tenant-requests/[id]/approve/route.ts; lib/appScope.ts |
| Section catalog | DEFAULT_SECTIONS, admin_core.sections, workspace.departments, org-sections.json | Standard section template mapping | Section id and code are fragmented across stores | Standardize alias mapping before assignment use | No, initial adapter only | app/api/org/departments/route.ts; app/api/org/section-heads/route.ts |
| User identity | auth_users, SovereignUser, mobile access records, HR employee correlation | Authenticated user identity + approved assignment | User and employee identities are distributed | Keep verified user identity as authority; resolve assignment from it | No, initial adapter only | lib/user-store.ts; app/api/auth/mobile/request-access/route.ts |
| Manager assignment | org-roles.json, workspace.departments.manager_id, auth_users.role, HR correlation | Server-resolved assignment | Multiple sources can disagree | Use one precedence model and diagnostics | No, initial adapter only | app/api/org/section-heads/route.ts |
| Section-head assignment | org-roles.json, section_id, section_manager role | Approved assignment by tenant context | section_id can be spoofed by client if not server-checked | Treat as server-side assignment only | No, initial adapter only | app/api/org/section-heads/route.ts; lib/user-store.ts |
| Employee assignment | mobile access request, employee_no, job_title, HR employee rows, users.json | Approved assignment after verification | Client-provided department_code is not authoritative | Keep approved assignment authoritative | No, initial adapter only | app/api/auth/mobile/request-access/route.ts; app/api/org/section-heads/route.ts |
| Role | auth_users.role, user-store.ts, mobile roles, org_role | Effective role based on verified assignment | Role can be inferred or duplicated | Keep generic effective-role resolver | No, initial adapter only | lib/user-store.ts; lib/rbac.ts |
| Permission | lib/permissions.ts, authorize(), user review checks | Permission provider after auth and verified context | Role not identical to permission | Do not collapse them | No, initial adapter only | lib/authorize.ts; lib/permissions.ts |
| Data scope | role + dept + section + tenant context, not explicit in code | Server-side scope after assignment | Scope is not equal to authorization | Add explicit scope resolver later | Possibly later, not initial | lib/permissions.ts; lib/rbac.ts |
| Workspace | getHomeRoute(), DEPT_DASHBOARD, appScope, route prefixes | Verified assignment + activation + permission | Route is not an authority | Keep as final presentation layer | No, initial adapter only | lib/rbac.ts; lib/appScope.ts |
| Dashboard | DEPT_DASHBOARD, appScope, route rules | Existing dashboard surface selected by verified context | Dashboard choice is not authorization | Use as UI target only | No, initial adapter only | lib/rbac.ts; app/dashboard/page.tsx |
| Launch scope | appScope, desktop launch metadata, route redirects | Launch intent only | Scope can be mistaken for authorization | Treat as untrusted input | No, initial adapter only | lib/appScope.ts; middleware.ts |

## 6. Tenant Module Activation Validation

Validated chain:

Tenant Registration
  -> Selected Platform Modules
  -> Owner Approval
  -> Tenant Module Activation
  -> Manager / Section Assignment
  -> Effective User Context
  -> Workspace
  -> Dashboard / Capabilities

The chain is conceptually sound, but the repository does not yet support it safely.

Critical contradictions:

- C-01: the onboarding request route inserts JSON.stringify([]) into requested_departments.
- C-02: the owner approval route creates a manager and section-head bundle for every department in DEPT_STRUCTURE regardless of selection.

These two issues are direct blockages because they violate the business rule that unselected modules remain globally cataloged but inactive for that tenant.

This means the current implementation does not support an activation decision distinct from the platform catalog, and it does not fail closed for inactive modules.

## 7. Security / Phase 1 Compatibility

Phase 1 security is preserved in the reviewed core boundary, as documented in DSP_PHASE1_FINAL_STATUS.md and enforced in middleware.ts and lib/authorize.ts.

The verified security boundary remains valid:

- Authentication is cryptographically verified through verifyAuthTokenEdge.
- Tenant context is derived from the verified session boundary, not client headers.
- Client-supplied tenant IDs are not authoritative.
- appScope is not authorization.
- Role is not identical to permission.
- Dashboard and route selection are not authorization.
- Fail-closed behavior remains the default for denied or missing tenant context.

However, the proposed organization/workspace architecture must not introduce a separate tenant authority or a client-controlled activation authority. The current code is only safe if activation and assignment are resolved server-side after verified auth, and if the activation decision is filtered to the approved selection set.

The repository currently fails that requirement because selection is not persisted and all departments are provisioned by default.

Security tension cases reviewed:

- Tenant spoofing: currently blocked in the reviewed Phase 1 boundary; safe.
- Role spoofing: not safe if the app accepts user-supplied role values as authorization; current repo has middleware + authorize() verification pattern, but assignment and role inference remain split. CANNOT CONFIRM in full beyond reviewed scope.
- Department spoofing: not safe if client-supplied department_code is treated as an assignment; this is explicitly a risk in mobile request flows. app/api/auth/mobile/request-access/route.ts treats department_code as input proposal, not authority, which is good, but there is no canonical assignment resolver yet.
- Scope spoofing: appScope is only launch intent, not authorization; this is acceptable if enforced server-side.
- Cross-tenant access: currently blocked in the reviewed Phase 1 scope.
- Inactive-module access: not currently enforced by a canonical activation resolver; therefore still a blocker.
- Unauthorized manager access: not yet safe as a canonical model because assignment precedence is not unified.
- Employee self-assignment: the current mobile request flow allows a proposed department and employee number, but approval must still resolve the authoritative assignment. This is conceptually acceptable if server-side approval is enforced; current repo lacks the final assignment resolver.

## 8. Workspace Resolution Pipeline

The target pipeline is conceptually correct:

1. Verify authentication
2. Resolve verified tenant
3. Resolve tenant module activation
4. Resolve user assignment
5. Resolve effective role
6. Resolve permissions
7. Resolve data scope
8. Resolve workspace
9. Resolve dashboard
10. Resolve capabilities/navigation

Current reality:

| Stage | Authority | Existing Implementation | Output | Failure Behavior | Gap |
|---|---|---|---|---|---|
| Verify authentication | Signed token + middleware | middleware.ts + verifyAuthTokenEdge + lib/authorize.ts | Verified identity and tenant headers | 401 if token invalid or missing | Mostly good and already closed in reviewed scope |
| Resolve verified tenant | x-verified-tenant-id from middleware | middleware.ts | tenantId + tenantCode | Fail closed with 401/403 | Acceptable if session is valid |
| Resolve tenant module activation | Not yet unified | enabled_departments, TenantDepartmentLink, ActivatedDept, approval route | Activation list | Fails open if stale or missing | Critical blocker |
| Resolve user assignment | Mixed sources | org-roles.json + user-store.ts + section-heads route + DB manager sync | department/section/role assignment | Wrong assignment can be returned if precedence is wrong | Critical architectural gap |
| Resolve effective role | user-store.ts + RBAC | lib/rbac.ts + role fields | role | Fails closed by permission gate | Acceptable after assignment resolution |
| Resolve permissions | lib/permissions.ts + authorize() | lib/authorize.ts | allowed actions | 403 if permission missing | Acceptable as second-order gate |
| Resolve data scope | implicit, not explicit | permissions.ts + rbac.ts + appScope.ts | data visibility context | risk of implicit over-permission | Not sufficiently defined |
| Resolve workspace | getHomeRoute + appScope + route rules | lib/rbac.ts + lib/appScope.ts | route target | wrong route if scope/role mismatch | route is UI output, not authority |
| Resolve dashboard | DEPT_DASHBOARD + route prefixes | lib/rbac.ts + app/dashboard/page.tsx | dashboard surface | route mismatch or stale UI | not authorization |
| Resolve capabilities/navigation | static route masks and UI heuristics | appScope.ts and dashboard shells | visible actions | route heuristics can drift | not canonical, needs server-side resolver |

## 9. Manager / Section Head / Employee Model

The distinction is conceptually valid, but implementation authority is not yet coherent.

Required distinctions:

- Tenant Owner / Platform Owner / Admin
- Department Manager
- Section Head
- Employee

Current implementation evidence:

- app/api/onboarding/tenant-requests/[id]/approve/route.ts creates first admin and one dept_manager + one section_manager per department/section bundle.
- app/api/org/section-heads/route.ts persists org roles in .data/org-roles.json and synchronizes manager_id in workspace.departments.
- lib/user-store.ts defines role values including founder, admin, dept_manager, section_manager, supervisor, employee, member.
- app/api/auth/mobile/request-access/route.ts accepts tenant_code + employee_no as access request input and treats the request as a proposal rather than an assignment.

Important findings:

- The architecture must not rely on job title text as an authorization authority.
- This repository currently does use HR-style fields and job title inference pathways as possible assignment signals, which is a risk if they are used for authorization.
- The correct model is approved server-side assignment + effective role + permissions.
- If this is not explicitly enforced, the architecture remains unsafe.

Conclusion: the role taxonomy is defined sufficiently to distinguish actors, but the authority boundary is not yet fully enforced by a canonical assignment resolver.

## 10. Mobile Architecture Validation

The mobile model is logically valid:

Employee
  -> tenant code
  -> employee number
  -> identity verification
  -> approval/review
  -> server-resolved assignment
  -> effective mobile capabilities

Evidence reviewed:

- app/api/auth/mobile/request-access/route.ts
- lib/mobile-access-store.ts
- app/api/auth/mobile/leave-approval/route.ts
- lib/user-store.ts

Key validation:

- Mobile-supplied tenant_code and employee_no are treated as request inputs, not final authority.
- client-provided department_code is accepted as request metadata, but the final assignment must come from server-side approved data.
- The current mobile architecture remains compatible with a server-side assignment model, but it is not yet fully unified with the organization assignment model.

The risk is not that the mobile flow is structurally wrong; it is that the final authoritative assignment and workspace capability model is not yet defined at a single server boundary.

## 11. Desktop / PWA Validation

The target concept is valid:

ONE DSP DESKTOP / PWA PRODUCT

rather than multiple department-specific products.

Evidence reviewed:

- lib/appScope.ts
- middleware.ts
- app/entry/page.tsx
- app/dashboard/page.tsx
- app/activate/page.tsx
- app/owner/page.tsx

This architecture is compatible with a single DSP product, but only if launch scope and redirect metadata are treated as untrusted input and never as authorization or activation.

Current code does partially follow that rule:

- appScope is not equal to authorization;
- route prefixes are checked with RBAC in middleware and rbac rules;
- default redirects are fallback behavior.

However, without a canonical assignment and activation resolver, desktop launch parameters can still be confused with authorization or workspace eligibility. The architecture is acceptable only if launch metadata remains a compatibility signal and not a trust origin.

## 12. Database Impact Assessment

Implementation requires an incremental approach, not a large physical schema rewrite.

Recommended initial direction: A. No schema change initially, with adapter-based compatibility around existing data

Why this is the safe path:

- The current repository already has route-level and JSON-based organization state.
- The canonical issue is authority and precedence, not a complete missing database model.
- The approval route demonstrates a live activation model using JSON values and DB inserts, but not yet a coherent authority.

Preferred first-phase approach:

- preserve current tables/records;
- define logical activation and assignment adapter;
- resolve all final workspace behavior from verified server-side context;
- defer physical schema changes until the source-of-truth model is proven.

Risks if physical schema changes begin too early:

- stale split authority between JSON and DB values;
- activation mismatches across apps and mobile flows;
- tenant isolation drift;
- rollback complexity and data migration risk.

This means: do not add new canonical tables or migrations before the activation and assignment resolver is defined and reconciled.

## 13. C-01 → C-22 Final Classification

| ID | Classification | Why | Blocking? | Safe Resolution Order |
|---|---|---|---|---|
| C-01 | BLOCKER | Selected modules are not persisted by the tenant request route | Yes | Phase A then Phase B |
| C-02 | BLOCKER | Approval route provisions all departments/sections regardless of selection | Yes | Phase B before activation |
| C-03 | BLOCKER | Activation authority is distributed across stores and no single precedence exists | Yes | Phase A then Phase B |
| C-04 | ADAPT | appScope is launch intent, not authorization, but must remain untrusted | No | Phase A / Phase E |
| C-05 | ADAPT | Department and section templates are duplicated across hardcoded and DB/JSON sources | No | Phase A |
| C-06 | ADAPT | Section sources differ by path; canonical mapping required | No | Phase A |
| C-07 | ADAPT | Singular user fields do not express full assignment history | No | Phase C |
| C-08 | BLOCKER | Manager and section-head assignment authority is split between JSON, DB, and inferred data | Yes | Phase C |
| C-09 | BLOCKER | HR job-title inference creates an authorization risk if trusted | Yes | Phase C |
| C-10 | ADAPT | Mobile department_code is a proposal input, not authority | No | Phase C / Phase H |
| C-11 | ADAPT | Mobile approval rules are route-specific and not yet a generic policy | No | Phase H |
| C-12 | ADAPT | Route selection is UI output, not source of truth | No | Phase F |
| C-13 | ADAPT | Static route heuristics are not a canonical capability model | No | Phase F |
| C-14 | ADAPT | RBAC is a valid permission gate but not the assignment source | No | Phase C |
| C-15 | CANNOT CONFIRM | Relational RBAC tables cannot be confirmed as active authority | Yes for confirmation need | Before major role migration |
| C-16 | ADAPT | Desktop profiles are launch metadata, not product identity | No | Phase G |
| C-17 | ADAPT | Mobile workspace context may be stale if not server-resolved | No | Phase H |
| C-18 | ADAPT | JSON and DB stores coexist; reconciliation required | No | Phase A / Phase J |
| C-19 | ADAPT | Tenant code vs tenant id vs activation code must remain distinct semantically | No | Phase A |
| C-20 | CANNOT CONFIRM | External backend activation enforcement cannot be confirmed from repository | Yes for confirmation need | Before production rollout |
| C-21 | CANNOT CONFIRM | Email delivery path and provider are not defined in repository evidence | No immediate blocker | Before release acceptability |
| C-22 | ADAPT | Physical DB impact is uncertain and should be deferred | No | Phase J |

## 14. Remaining Blockers

The following are blocking issues that prevent a safe implementation decision:

- The tenant request route does not preserve selected modules; requested_departments is stored as an empty array.
- The approval route provisions every department in DEPT_STRUCTURE, violating selective activation.
- The activation authority is split across multiple stores and no single fallback precedence is defined.
- Assignment authority is split between org_roles.json, DB manager sync, direct user fields, and HR role inference.
- There is no confirmed canonical server-side resolver for department, section, role, scope, and workspace.
- Inactive modules are not guaranteed to fail closed under the current approval model.

## 15. CANNOT CONFIRM Items

The following items cannot be confirmed from the current repository evidence alone:

- the full lifecycle authority of the external backend and activation enforcement;
- the exact production relational RBAC source when DB tables exist but are not clearly active;
- full HR/employee correlation and job-title authority semantics beyond this repo;
- exact production email sending path;
- complete downstream enforcement of role/tenant claims beyond reviewed Phase 1 boundary.

These items must be explicitly clarified before implementation expands beyond the compatibility layer.

## 16. Incremental Implementation Order

The architecture is not ready to begin implementation in the current state, but the recommended future order is:

PHASE A
- Objective: Read-only source reconciliation and authority mapping.
- Files likely affected: specs/tenant-activation-and-workspace/spec.md, DSP_ORGANIZATION_WORKSPACE_CONFLICT_MATRIX.md, DSP_CANONICAL_ORGANIZATION_CONTEXT_ARCHITECTURE.md, lib/tenant-store.ts, lib/appScope.ts, lib/rbac.ts.
- Existing code to reuse: Phase 1 verified middleware and authorize flow; tenant-store and activatedDepartments model.
- Tests required: source parity checks; request/approval payload validation; activation matrix tests.
- Rollback strategy: no schema or behavior change; preserve read-only documentation and compatibility capture.
- Security validation: verify tenant headers remain verified only.
- STOP condition: if a single activation authority is not defined.

PHASE B
- Objective: Tenant module activation authority.
- Files likely affected: app/api/onboarding/tenant-request/route.ts, app/api/onboarding/tenant-requests/[id]/approve/route.ts, lib/tenant-store.ts.
- Existing code to reuse: request and approval patterns, enabled_departments and tenant link structures.
- Tests required: selected-module persistence test; rejected or empty selection fail-closed test; approval only provisions active selection.
- Rollback strategy: keep approval as read-only dry-run before live enforcement.
- Security validation: confirm inactive modules cannot be accessed by tenant.
- STOP condition: if any unselected module becomes active by default.

PHASE C
- Objective: Assignment resolution.
- Files likely affected: app/api/org/section-heads/route.ts, app/api/org/departments/route.ts, lib/user-store.ts.
- Existing code to reuse: org-roles.json and department/section data sources.
- Tests required: manager and section-head assignment precedence tests; unauthorized assignment rejection tests.
- Rollback strategy: maintain JSON/DB fallback comparison logs.
- Security validation: role and department assignment must never come from client input.
- STOP condition: if job title or client-provided data can grant assignment.

PHASE D
- Objective: Canonical context resolver.
- Files likely affected: lib/authorize.ts, lib/permissions.ts, middleware.ts, lib/rbac.ts.
- Existing code to reuse: verified headers, role checks, permissions provider.
- Tests required: server-side canonical context assembly tests.
- Rollback strategy: keep old route behavior behind compatibility adapter.
- Security validation: token verification remains required; failure stays fail-closed.
- STOP condition: if context can be assembled from mutable client state.

PHASE E
- Objective: Workspace resolution.
- Files likely affected: lib/rbac.ts, lib/appScope.ts, app/dashboard/page.tsx, app/entry/page.tsx.
- Existing code to reuse: getHomeRoute and DEPT_DASHBOARD.
- Tests required: verified workspace route tests; unauthorized route redirect tests.
- Rollback strategy: keep route fallback map intact.
- Security validation: route selection cannot grant authorization.
- STOP condition: if route selection changes access without server-side assignment.

PHASE F
- Objective: Dashboard integration.
- Files likely affected: dashboard pages and route guards.
- Existing code to reuse: current DSP dashboard pages and navigation shells.
- Tests required: dashboard access by verified role/assignment.
- Rollback strategy: dashboard fallback pages and redirect logic remain.
- Security validation: route access must be checked against canonical assignment and activation.
- STOP condition: dashboard route is used as an authority source.

PHASE G
- Objective: Desktop/PWA integration.
- Files likely affected: app/entry/page.tsx, app/activate/page.tsx, launch metadata and desktop wrappers.
- Existing code to reuse: one DSP shell and profiles.
- Tests required: launch scope is untrusted and ignored for authorization.
- Rollback strategy: keep existing desktop shell as compatibility metadata only.
- Security validation: launch parameters must not bypass assigned workspace rules.
- STOP condition: desktop command-line or URL scope changes tenant or authorization.

PHASE H
- Objective: Mobile integration.
- Files likely affected: app/api/auth/mobile/*, lib/mobile-access-store.ts, Flutter mobile shell.
- Existing code to reuse: existing employee access request and login flows.
- Tests required: tenant-bound employee request, approval, and signed mobile context tests.
- Rollback strategy: preserve current mobile login flow until server-side assignment is consistent.
- Security validation: mobile department_code and role inputs remain non-authoritative.
- STOP condition: if mobile client can self-assign department or role.

PHASE I
- Objective: Legacy compatibility cleanup.
- Files likely affected: org roles, legacy section stores, route metadata.
- Existing code to reuse: compatibility adapters defined earlier.
- Tests required: parity and fallback coverage.
- Rollback strategy: repair compatibility alias map before removing old data.
- Security validation: no legacy route may bypass canonical context.
- STOP condition: any source is removed without parity proof.

PHASE J
- Objective: Final migration and cleanup.
- Files likely affected: persistence, documentation, rollout cleanup.
- Existing code to reuse: final proven adapter and resolver.
- Tests required: end-to-end cross-tenant and inactive-module access tests.
- Rollback strategy: preserve previous state and migration rollback path.
- Security validation: full tenant isolation, assignment, and role tests pass.
- STOP condition: physical table or migration changes are made before source authority is proven.

## 17. Required Tests

Required tests before any implementation approval:

- selected-module persistence test for tenant request payload;
- approval test proves only selected modules are active;
- inactive-module access denial test;
- cross-tenant access denial test;
- tenant spoofing test against malicious request headers;
- department spoofing test with client-supplied department_code;
- role spoofing test against user-provided role values;
- workspace resolution test for role + assignment + activation;
- dashboard selection test verifying route is not authorization;
- mobile approval and employee assignment tests;
- desktop/PWA launch-input safety tests.

## 18. Rollback / Safety Strategy

- Do not implement a new canonical data model before source-of-truth mapping is proven.
- Do not change authentication or tenant isolation behavior.
- Implement activation and assignment resolution behind adapter layers first.
- Keep legacy data stores active until parity is verified.
- Preserve fail-closed behavior with 401/403 responses for missing or mismatched tenant/assignment state.
- Keep a read-only audit mode for owner approval and module activation comparisons before enabling live provisioning.

## 19. Spec Kit Next Step

The architecture is not ready for implementation planning in its current state, but it is ready for clarification to resolve the blocking questions.

Recommended next Spec Kit command:

/speckit-clarify

Exact clarifying questions that must be answered before planning:

1. What is the authoritative source for tenant module activation: enabled_departments, TenantDepartmentLink, ActivatedDept, or approval-generated database state?
2. Which source is authoritative for department template and section template definitions? Hardcoded DEPT_STRUCTURE, JSON, DB, or a canonical mapped catalog?
3. What is the authoritative source for manager and section-head assignment precedence?
4. What is the authoritative source for employee assignment and role approval in mobile and HR flows?
5. Which server-side checks enforce inactive-module denial and cross-tenant denial for all protected routes?
6. Is a new database persistence model required at all, or can the first implementation operate as an adapter/resolver spanning existing stores?

## 20. Final Readiness Decision

Final decision: NOT READY

Reason: the repository includes a coherent target architecture, but the live implementation currently violates the required activation model and does not yet define a single, authoritative source-of-truth for module activation, assignment, and workspace resolution. The architecture is not safe to proceed into implementation planning until the contradictions in C-01, C-02, C-03, C-08, C-09, and the unresolved authority boundaries are clarified and resolved.
