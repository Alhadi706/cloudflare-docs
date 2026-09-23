# DSP Canonical Organization Context Architecture

**Mode:** Read-only architecture discovery and design  
**Date:** 2026-08-21  
**Status:** Design artifact only; no implementation was performed.

> This document validates the approved feature specification, the architecture plan, and the
> conflict matrix against current repository evidence. It defines a logical canonical context
> model. It does not create database tables, migrations, APIs, source code, or production changes.

## 1. Executive Summary

DSP already has the major runtime foundations required by the approved business model: one Next.js
platform, signed authentication, Phase 1 verified tenant context, existing department/module
routes, standard department and section definitions, tenant activation-shaped stores, role and
permission rules, mobile access workflows, and Electron/PWA delivery over the same platform.

The missing piece is a single **logical OrganizationContext** that composes those existing values
without making any one legacy representation authoritative prematurely.

The recommended architecture is:

```text
Phase 1 Verified Session
  -> Verified Tenant
  -> Tenant Module Activation
  -> Standard Department / Section
  -> Approved User Assignment
  -> Effective Role
  -> Permissions / Capabilities
  -> Data Scope
  -> Workspace Context
  -> Dashboard / Mobile Capability Context
```

### Decision

The proposed canonical model is valid, but it must be introduced as an adapter/resolver layer.
It must not initially be implemented as a physical database redesign or a replacement for
authentication, middleware, RBAC, dashboards, Flutter, Electron/Tauri, or tenant isolation.

The correct implementation direction remains **Option B: incremental architecture**.

### Most important findings

1. `lib/tenant-store.ts` has a useful logical tenant/activation model, but live onboarding/approval
   routes use PostgreSQL paths that are not proven to be the same source.
2. `app/api/onboarding/tenant-request/route.ts` currently writes an empty requested-department
   value, so the selected-module business rule is not yet represented by the live request path.
3. `app/api/onboarding/tenant-requests/[id]/approve/route.ts` provisions every hardcoded standard
   department/section bundle, conflicting with selective tenant activation.
4. `store/activatedDepartments.ts` and `ActivatedDept` are the strongest existing activation-shaped
   consumer, but its authoritative backend source is **CANNOT CONFIRM**.
5. Manager/section-head context is distributed across user fields, `org-roles.json`, manager IDs,
   HR position inference, mobile role arrays, and approval-generated credentials.
6. `getHomeRoute`, `DEPT_DASHBOARD`, pathname rules, and `app_scope` can select existing dashboards,
   but they are not a canonical organization or activation authority.
7. Mobile already supports tenant code + employee number + request/approval/login. Its final
   department and capability context still needs one server-side assignment resolver.
8. Electron/PWA already provide one platform runtime in practice; department build profiles are
   launch profiles, not separate backend products.

## 2. Current Architecture Evidence

### 2.1 Verified security and authentication

Evidence:

- `middleware.ts` verifies the signed bearer token through `verifyAuthTokenEdge()` before deriving
  verified identity headers.
- `lib/authorize.ts` consumes middleware-derived `x-verified-*` context and evaluates permissions.
- `DSP_PHASE1_FINAL_STATUS.md` records the Phase 1 tenant-isolation boundary and runtime checks.

Current authority:

- Verified session/auth context is authoritative for the reviewed Phase 1 tenant boundary.
- Client localStorage, client tenant headers, query/body tenant values, and mutable client state are
  not authoritative.

Compatibility conclusion: KEEP exactly as-is. The canonical context layer sits after this boundary.

### 2.2 Tenant and onboarding

Evidence:

- `lib/tenant-store.ts` defines `TenantRecord`, `TenantOnboardingRequest`,
  `TenantDepartmentLink`, request approval, enabled departments, and activation-code generation.
- `app/api/onboarding/tenant-request/route.ts` writes institution/contact data to
  `auth_tenant_requests` but currently inserts an empty selected-department array.
- `app/api/onboarding/tenant-requests/[id]/approve/route.ts` creates `auth_tenants`, first admin,
  and all `DEPT_STRUCTURE` manager/section-head bundles.

Current authority: split between JSON model and database-oriented routes; unified authority is
**CANNOT CONFIRM**.

Compatibility conclusion: ADAPT through a tenant and activation adapter; do not physically merge
sources yet.

### 2.3 Modules and activation

Evidence:

- `lib/appScope.ts` defines installed scopes, aliases, allowed route prefixes, defaults, and
  keyword-based department visibility.
- `lib/rbac.ts` defines department codes, route rules, and `DEPT_DASHBOARD`.
- `store/activatedDepartments.ts` consumes the tenant catalog endpoint and models `ActivatedDept`
  with catalog ID, status, manager reference, route, and display metadata.
- `lib/tenant-store.ts` models `enabled_departments` and tenant-to-scope links with trust state.
- The approval route contains standard module/section definitions.

Current authority: no single catalog/activation authority is confirmed.

Compatibility conclusion: reuse all as adapters; choose one logical activation decision before
workspace adoption.

### 2.4 Organization and assignment

Evidence:

- `app/api/org/departments/route.ts` reads tenant-filtered workspace departments, admin sections,
  legacy child departments, and local JSON sections.
- `app/api/org/section-heads/route.ts` stores organization roles in `org-roles.json`, synchronizes
  department manager IDs, updates mobile role projections, and can create JSON sections.
- `lib/user-store.ts` puts `department_code`, `section_id`, `role`, and `job_title` directly on
  `SovereignUser`.
- Mobile login may inspect HR department and position records to infer manager roles.

Current authority: distributed and potentially conflicting.

Compatibility conclusion: create a logical assignment resolver with explicit precedence and
observational diagnostics before changing consumers.

### 2.5 Dashboard and clients

Evidence:

- `getHomeRoute()` and `DEPT_DASHBOARD` select existing routes from role/department.
- `ROUTE_RULES` and `appScope.ts` constrain route access and launch scopes.
- Dashboard home and activated-department stores combine static actions with dynamic catalog data.
- Electron loads the same remote `/entry` application; build metadata supplies optional scope and
  redirect intent.
- Flutter `ScopedHomeScreen` loads a web route and injects session context; exact production modes
  are **CANNOT CONFIRM**.
- Mobile request, approval, login, team, work-order, attendance, form, report, notification, and
  leave routes exist.

Compatibility conclusion: KEEP client foundations; ADAPT their bootstrap/context consumption.

## 3. Canonical Domain Model

The following is a logical model only. It does not prescribe physical tables.

### 3.1 Tenant

**Identity:** Stable internal tenant ID; tenant code is a human-facing identifier.  
**Recommended source of truth:** The verified tenant identity established by Phase 1, with a
logical adapter over the current live tenant source.  
**Relationship:** Owns tenant activation decisions and all tenant-scoped assignments/data.  
**Lifecycle:** Requested -> approved/active -> suspended/inactive; exact current statuses vary by
source.  
**Authority:** Verified server-side tenant context.  
**Derived fields:** Tenant display code, organization name, status labels.  
**Compatibility:** Retain `id`, `code`, `organization_name`, and existing auth/session values.
Physical source consolidation is deferred because authority is **CANNOT CONFIRM**.

### 3.2 PlatformModule

**Identity:** Stable platform catalog ID; legacy scope/code aliases may map to it.  
**Recommended source of truth:** One logical catalog contract assembled from existing catalog,
scope, structure, and route metadata. Physical authority is **CANNOT CONFIRM**.  
**Relationship:** Can have one standard department template, sections, default workspace route,
and capabilities.  
**Lifecycle:** Platform-defined -> available -> deprecated later; it is never deleted merely
because a tenant does not activate it.  
**Authority:** Platform-level catalog governance.  
**Derived fields:** legacy `app_scope`, department code, default dashboard route, category.  
**Compatibility:** Preserve `InstalledAppScope`, codes, route maps, and existing module pages as
aliases/implementations.

### 3.3 TenantModuleActivation

**Identity:** Logical pair `(verifiedTenantId, platformModuleId)`; optional activation record ID.  
**Recommended source of truth:** One server-side activation decision over current
`enabled_departments`, `TenantDepartmentLink`, activated catalog data, and confirmed backend source.  
**Relationship:** Grants availability of a PlatformModule to one Tenant. It does not assign a user.  
**Lifecycle:** Requested -> pending -> active -> suspended/blocked -> reactivated/inactive.  
**Authority:** Server-side activation state, never client scope or code.  
**Derived fields:** active workspace availability, visible module list, provisioning eligibility.  
**Compatibility:** Keep current stores behind an adapter until reconciliation is complete.

### 3.4 DepartmentTemplate

**Identity:** Stable template/catalog reference and legacy department code alias.  
**Recommended source of truth:** Consolidated logical standard template built from existing
`DEPT_STRUCTURE`, `DEFAULT_DEPARTMENTS`, `DEPT_DASHBOARD`, and catalog metadata. Exact authority is
**CANNOT CONFIRM**.  
**Relationship:** Belongs to a PlatformModule and describes the standard tenant department.  
**Lifecycle:** Platform-managed; not tenant-created in this phase.  
**Authority:** Platform catalog governance.  
**Derived fields:** default route, label, scope, default capabilities.  
**Compatibility:** Preserve codes such as `FIN`, `MAINT`, `HR`, `GIS`, `CORR`, `PROJ`, `ASSET`, and
existing aliases.

### 3.5 SectionTemplate

**Identity:** Stable standard section code/template reference; legacy database/JSON IDs map to it.  
**Recommended source of truth:** Existing standard section definitions after code/ID reconciliation.
Canonical persistence is **CANNOT CONFIRM**.  
**Relationship:** Child of a DepartmentTemplate, available when its parent module/department is
active.  
**Lifecycle:** Platform-managed; custom section types are out of scope.  
**Authority:** Standard template mapping, not user input.  
**Derived fields:** compatible `section_id`, display name, default section route.  
**Compatibility:** Keep hardcoded IDs, database IDs, and JSON IDs as compatibility aliases until
parity is proven.

### 3.6 TenantDepartment

**Identity:** Logical `(tenant, department template)` plus a tenant-specific activation/reference.  
**Recommended source of truth:** Resolved active module plus standard department template.  
**Relationship:** Tenant-scoped realization of a platform standard department.  
**Lifecycle:** Created/available only when module activation is active; can be suspended with module.  
**Authority:** Tenant activation resolver.  
**Derived fields:** active status, manager assignment summary, route/workspace.  
**Compatibility:** Map `ActivatedDept`, `enabled_departments`, workspace department rows, and
legacy codes into this concept.

### 3.7 TenantSection

**Identity:** Logical `(tenantDepartment, sectionTemplate)` plus compatibility ID.  
**Recommended source of truth:** Resolved standard section mapping.  
**Relationship:** Child of active TenantDepartment.  
**Lifecycle:** Available with department; inactive if parent module/department is inactive.  
**Authority:** Server-side standard structure and assignment resolution.  
**Derived fields:** `section_id`, section code, manager display values.  
**Compatibility:** Preserve database/JSON/hardcoded IDs through an alias map.

### 3.8 User

**Identity:** Authenticated account identity from the existing signed session/user store.  
**Recommended source of truth:** Verified authenticated user record; universal cross-store identity
correlation is **CANNOT CONFIRM**.  
**Relationship:** May be linked to an HR Employee and one or more logical assignments.  
**Lifecycle:** Pending/verified/invited/suspended/disabled according to current stores.  
**Authority:** Existing auth/session plus server-side user status.  
**Derived fields:** display name, tenant, employee number, effective context.  
**Compatibility:** Retain `SovereignUser`, `auth_users`, and current token fields initially.

### 3.9 Employee

**Identity:** Employee number within verified tenant, correlated to HR employee data.  
**Recommended source of truth:** HR employee record where available, with existing mobile account
bridge. Universal correlation is **CANNOT CONFIRM**.  
**Relationship:** May hold assignments, submit mobile access requests, and receive capabilities.  
**Lifecycle:** Employed/active, transferred, disabled, departed; exact source statuses vary.  
**Authority:** Server-side approved employee/account status.  
**Derived fields:** mobile username, display role, assigned features.  
**Compatibility:** Keep employee number and tenant-scoped username generation.

### 3.10 ManagerAssignment

**Identity:** Logical assignment of a User/Employee to an active TenantDepartment with role
`dept_manager`.  
**Recommended source of truth:** Explicit approved assignment; current authoritative record is
**CANNOT CONFIRM**.  
**Relationship:** Tenant -> active department -> manager assignment -> effective role/workspace.  
**Lifecycle:** Assigned, active, replaced, revoked.  
**Authority:** Server-side assignment decision.  
**Derived fields:** manager ID, dashboard route, department scope.  
**Compatibility:** Reuse org-role data, manager IDs, user role/department fields, and generated
credential bundles as projections.

### 3.11 SectionHeadAssignment

**Identity:** Logical assignment of a User/Employee to a TenantSection with role
`section_manager`.  
**Recommended source of truth:** Explicit approved section assignment; exact current authority is
**CANNOT CONFIRM**.  
**Relationship:** TenantSection -> section head -> restricted data scope/workspace.  
**Lifecycle:** Assigned, active, replaced, revoked.  
**Authority:** Server-side assignment, not section code alone.  
**Derived fields:** department code, compatible section ID, route.  
**Compatibility:** Reuse `org-roles.json`, `section_id`, user fields, and approval-generated bundle.

### 3.12 EffectiveRole

**Identity:** Resolved role for a verified assignment.  
**Recommended source of truth:** Existing explicit role/assignment values, with defined precedence;
HR title inference is fallback only.  
**Relationship:** Assignment -> effective role -> permissions.  
**Lifecycle:** Changes when assignment/status changes; token projection may become stale.  
**Authority:** Server-side resolution and existing role policy.  
**Derived fields:** role level, reviewer/manager capability group.  
**Compatibility:** Preserve current roles and `ROLE_LEVEL`; do not add a new RBAC system here.

### 3.13 PermissionSet

**Identity:** Resolved set of existing permission identifiers/capabilities.  
**Recommended source of truth:** Current `lib/permissions.ts` provider during transition; future
provider choice is **CANNOT CONFIRM**.  
**Relationship:** EffectiveRole + department/module context -> permissions.  
**Lifecycle:** Code/provider version changes; assignment changes can narrow effective result.  
**Authority:** Server-side provider and `authorize()`.  
**Derived fields:** navigation/capability visibility.  
**Compatibility:** Preserve hardcoded provider, domain gates, and `PermissionProvider` seam.

### 3.14 DataScope

**Identity:** Resolved scope descriptor, not merely a role/code.  
**Recommended source of truth:** Module-specific server authorization and verified assignment.  
**Relationship:** Tenant + department + section + team/assigned records + permission -> scope.  
**Lifecycle:** Changes with assignment, module status, user status, or record assignment.  
**Authority:** Server-side query/action enforcement.  
**Derived fields:** mobile assigned records, manager/team views.  
**Compatibility:** Preserve existing tenant filters and module-specific scopes; exact support for all
routes is **CANNOT CONFIRM**.

### 3.15 WorkspaceContext

**Identity:** Logical resolved context key, potentially `(tenant, assignment, role, client)`.  
**Recommended source of truth:** Workspace resolver output after authorization.  
**Relationship:** Effective organization context -> workspace manifest.  
**Lifecycle:** Recomputed on session/bootstrap/assignment/module changes.  
**Authority:** Server-side resolver; not a persisted permission record.  
**Derived fields:** navigation, widgets, actions, client mode.  
**Compatibility:** Existing dashboard shells and routes become workspace implementations.

### 3.16 DashboardContext

**Identity:** Existing dashboard route/shell selected by authorized workspace.  
**Recommended source of truth:** Workspace resolver with `DEPT_DASHBOARD` fallback.  
**Relationship:** Workspace -> dashboard route/view.  
**Lifecycle:** Changes with assignment, role, activation, or authorized launch intent.  
**Authority:** Resolver output; route authorization remains separate.  
**Derived fields:** title, navigation, widget set.  
**Compatibility:** Keep all existing dashboards unchanged initially.

### 3.17 AppScope

**Identity:** Existing normalized launch scope such as `finance` or `maintenance`.  
**Recommended source of truth:** Client/launcher intent normalized by `appScope.ts`, then checked
against server-resolved context.  
**Relationship:** Optional narrowing request for workspace selection.  
**Lifecycle:** Set by launcher/entry and cleared/changed by client lifecycle.  
**Authority:** Never authorization; never activation.  
**Derived fields:** allowed route prefixes and default route.  
**Compatibility:** Preserve scope aliases and route filters while explicitly separating them from
module activation.

## 4. Activation Model

The canonical logical chain is:

```text
PlatformModule
  -> TenantModuleActivation
      -> TenantDepartment
          -> TenantSection
              -> User Assignment
                  -> EffectiveRole
                      -> PermissionSet
                          -> DataScope
                              -> WorkspaceContext
                                  -> DashboardContext
```

### Decision points

1. **Platform module existence:** platform catalog governance; global and tenant-independent.
2. **Tenant activation:** server-side tenant/module state; not client-controlled.
3. **Tenant department/section availability:** derived only from active module and standard templates.
4. **Assignment:** server-side approved user/employee assignment.
5. **Effective role:** explicit assignment/user role precedence; HR title inference is fallback only.
6. **Permission:** existing `authorize()`/permission provider plus context gates.
7. **Data scope:** module-specific server enforcement.
8. **Workspace:** consequence of authorized context; not authorization.
9. **Dashboard:** existing route/shell selected by workspace resolver.

### Inactive module rule

If a tenant does not activate Corrosion, Corrosion remains globally present but:

- no active TenantModuleActivation exists;
- no TenantDepartment/section workspace is available to that tenant;
- no manager/section-head bundle is provisioned for that tenant/module;
- no module capability is granted;
- direct URL/API requests fail at server-side activation/authorization;
- client state cannot activate it.

`unknown` activation state fails closed.

## 5. Source of Truth Matrix

| Concept | Current Sources | Recommended Authority | Confidence | Evidence / interpretation |
|---|---|---|---|---|
| Tenant ID | Phase 1 verified context, auth tenant records, JSON tenant store, other DB tenant concepts | Verified Phase 1 tenant ID plus adapter | Medium | Phase 1 status confirms reviewed boundary; complete cross-store bridge is CANNOT CONFIRM |
| Tenant activation | `enabled_departments`, `TenantDepartmentLink`, `ActivatedDept`, catalog/backend/database concepts | Logical server-side activation decision | Low/Medium | Multiple sources exist; `ActivatedDept` is strongest shape, backend authority CANNOT CONFIRM |
| Module | `appScope.ts`, `DEPT_STRUCTURE`, `DEPT_DASHBOARD`, UI defaults, catalog response | Platform catalog contract | Medium | Many real code definitions, no single catalog authority |
| Department | `workspace.departments`, `admin_core.departments`, defaults, catalog data | Standard DepartmentTemplate + tenant activation projection | Medium | Existing codes and routes are clear; source reconciliation pending |
| Section | `admin_core.sections`, workspace child rows, JSON, hardcoded templates | Standard SectionTemplate mapping | Low/Medium | Multiple IDs/storage paths; canonical persistence CANNOT CONFIRM |
| Manager | `dept_manager` role, org JSON, manager ID, generated credentials, HR inference | Explicit approved ManagerAssignment | Low/Medium | Explicit paths exist, but precedence is not universal |
| Section Head | `section_manager` role, org JSON, section ID, generated credentials | Explicit approved SectionHeadAssignment | Low/Medium | Current assignment evidence exists; authoritative store CANNOT CONFIRM |
| Employee department | `SovereignUser.department_code`, auth record, HR data, mobile request | Approved server-side assignment | Medium | Direct fields and mobile context exist; correlation varies |
| Employee section | `SovereignUser.section_id`, org JSON, section records | Approved server-side section assignment | Low/Medium | Present but not universal across routes |
| Role | Signed claims, user role, RBAC map, org JSON, HR position inference, mobile arrays | Existing explicit role policy, normalized by resolver | Medium | Existing role registry is clear; source conflicts exist |
| Permissions | `lib/permissions.ts`, `authorize()`, route rules, possible relational RBAC | Existing permission provider during transition | Medium | Hardcoded provider is active in reviewed paths; relational use CANNOT CONFIRM |
| Data scope | Tenant filters, department gates, section/team logic, module queries | Server-side module-specific scope resolver | Low/Medium | Exact support differs by domain |
| Workspace | Dashboard routes, app scopes, catalog `frontend_route`, GIS workspace state | Logical WorkspaceContext resolver | Low | No generic workspace manifest confirmed |
| Dashboard | `getHomeRoute`, `DEPT_DASHBOARD`, pathname rules, static hubs | Existing dashboards selected by resolver | High for routes | Existing routes/pages are concrete; dynamic policy is incomplete |
| appScope | `lib/appScope.ts`, entry/localStorage/cookies, desktop metadata | Launch intent only | High | Its current mechanics are visible; authorization role is explicitly limited |

### Authority interpretation

No low-confidence concept should be physically consolidated or made a new authorization authority
until read-only reconciliation confirms its current consumers and data completeness.

## 6. Canonical Resolution Pipeline

### Stage 1: Authenticated User

**Input:** Existing login/session token.  
**Output:** Verified user identity and status.  
**Authority:** Existing signed authentication.  
**Security check:** Token/session verification and user status.  
**Fail closed:** No valid identity means no organization context.  
**Legacy fallback:** Existing login/user lookup only; no client identity fallback.

### Stage 2: Verified Tenant Context

**Input:** Phase 1 middleware-derived verified tenant context.  
**Output:** Tenant ID/code and verified identity headers/context.  
**Authority:** Phase 1 boundary.  
**Security check:** Reject client tenant headers/localStorage/query/body values as authority.  
**Fail closed:** Missing or invalid tenant context denies protected access.  
**Legacy fallback:** None for authorization; client values may remain display/cache data only.

### Stage 3: Tenant Module Activation

**Input:** Verified tenant ID + requested/target platform module.  
**Output:** `active`, `inactive`, or `unknown`.  
**Authority:** Logical activation adapter over current sources.  
**Security check:** Tenant-scoped lookup and no client-controlled activation.  
**Fail closed:** `inactive` and `unknown` deny module workspace/data/actions.  
**Legacy fallback:** Existing activation sources may be read for compatibility, never merged
silently without precedence.

### Stage 4: Approved Organizational Assignment

**Input:** Verified user/employee + active tenant module + current assignment sources.  
**Output:** Department/section assignment or explicit ambiguity/invalid state.  
**Authority:** Approved server-side assignment.  
**Security check:** Assignment must belong to verified tenant and active module/section.  
**Fail closed:** Invalid, cross-tenant, inactive, or ambiguous assignment denies scoped workspace.  
**Legacy fallback:** Direct user fields/org JSON/HR data can be compared or used under an explicit
compatibility policy; client department is never fallback authority.

### Stage 5: Effective Role

**Input:** Approved assignment + user status + existing role policy.  
**Output:** Normalized role such as department manager, section manager, supervisor, or employee.  
**Authority:** Explicit role/assignment precedence.  
**Security check:** Job title and client role cannot grant authority.  
**Fail closed:** Unknown/conflicting role denies privileged actions and may allow only a safe limited
experience if explicitly supported.  
**Legacy fallback:** Existing role field and HR position inference only as observable migration
fallback.

### Stage 6: Permissions / Capabilities

**Input:** Effective role + department/module context.  
**Output:** Existing permission set and client capability subset.  
**Authority:** `lib/permissions.ts`, `authorize()`, and route/domain rules during transition.  
**Security check:** Permission is evaluated server-side for every protected operation.  
**Fail closed:** Missing permission denies action; no UI hiding alone is sufficient.  
**Legacy fallback:** Existing hardcoded permission provider remains active initially.

### Stage 7: Data Scope

**Input:** Tenant + active module + assignment + role + permission + record/team context.  
**Output:** Tenant/department/section/team/assigned-record scope.  
**Authority:** Module-specific server query/action boundaries.  
**Security check:** Scope predicates must use verified tenant and approved organizational context.  
**Fail closed:** Unknown scope denies scoped data/action.  
**Legacy fallback:** Existing tenant/department/team filters remain where proven compatible.

### Stage 8: Workspace Manifest

**Input:** Authorized context + optional launch intent.  
**Output:** Dashboard route/shell, navigation, widgets/actions where supported, mobile capability
set, and client mode.  
**Authority:** Server-side workspace resolver.  
**Security check:** Launch intent may only narrow an already authorized result.  
**Fail closed:** No authorized workspace means no dashboard route/capability.  
**Legacy fallback:** `getHomeRoute()`/`DEPT_DASHBOARD` mapping.

### Stage 9: Dashboard / Mobile Surface

**Input:** WorkspaceContext.  
**Output:** Existing dashboard page or mobile task/capability presentation.  
**Authority:** Existing route/component implementation subject to server authorization.  
**Security check:** Direct route/API access repeats activation/permission/scope checks.  
**Fail closed:** Unauthorized or inactive target is denied/redirected according to existing route
behavior; exact status/redirect is **CANNOT CONFIRM**.  
**Legacy fallback:** Existing route and mobile response shapes.

## 7. Security Boundary and Phase 1 Compatibility

The canonical context layer must preserve this order:

```text
Phase 1 verified authentication
  -> verified tenant
  -> organization activation and assignment
  -> role/permission/data scope
  -> workspace/navigation
```

### Explicit verification

- Tenant context originates from verified authentication in the reviewed Phase 1 paths.
- Client `X-Tenant-ID` cannot establish tenant authority.
- localStorage tenant values cannot establish tenant authority.
- Client-controlled cookies cannot establish tenant authority.
- `app_scope` cannot establish authorization.
- Mobile `department_code` cannot establish assignment.
- Client-supplied role cannot establish authorization.
- Access code cannot establish tenant security authority.
- Dashboard pathname cannot establish authorization.

The complete behavior of every unreviewed legacy route and external backend is **CANNOT CONFIRM**.
No uncertainty is resolved by changing security code in this design phase.

## 8. Workspace Resolution

### Exact rule

A workspace is resolved from verified organizational context, not directly from role, department
code, pathname, `appScope`, localStorage, static keyword matching, or access code.

```text
verified tenant
+ active module
+ approved assignment
+ effective role
+ permissions
+ data scope
+ permitted launch intent
-> WorkspaceContext
```

### Launch intent

`app_scope`, desktop metadata, and entry parameters may request a narrower experience. They may not:

- activate a tenant module;
- change tenant;
- change department/section assignment;
- elevate role;
- grant permissions;
- widen data scope.

Existing dashboard routes remain implementation targets. No dashboard redesign is necessary.

## 9. Dashboard Resolution

Current `getHomeRoute()` and `DEPT_DASHBOARD` are useful compatibility resolvers:

- manager/section roles and department codes can select existing dashboard routes;
- `ROUTE_RULES` preserves path-level compatibility;
- `appScope.ts` constrains a requested launch surface;
- activated catalog `frontend_route` is a dynamic candidate.

Canonical rule:

1. Resolve verified tenant and active module.
2. Resolve approved assignment and effective role.
3. Evaluate permissions/data scope.
4. Select a dashboard route from workspace metadata.
5. Fall back to `DEPT_DASHBOARD`/`getHomeRoute()` only when no dynamic route is available.
6. Re-run route/API authorization at the target boundary.

The existing dashboards are reusable. The current route maps should eventually be de-emphasized as
primary authority, not deleted before parity.

## 10. Mobile Context

### Value classification

| Mobile value | Classification | Rule |
|---|---|---|
| Tenant/institution code | Identification hint | Resolves a tenant candidate; server verifies it and binds the request |
| Employee number | Identification | Locates the employee candidate within the verified tenant |
| Credential/secret | Authentication input | Verified by the existing supported mobile login/request flow |
| Optional department proposal | Proposal | Never final assignment; validate through approved assignment/HR/reviewer flow |
| Approved department/section | Approved assignment | Server-side source for final context |
| Mobile role | Effective role projection | Derived from approved account/assignment; client value is ignored as authority |
| Mobile tabs/capabilities | Derived presentation | Must follow permissions, activation, and data scope |

### Current compatibility

The existing request-access, access-requests, approval, and mobile-login routes are reusable. Existing
mobile domain functions include work orders, tasks, attendance, checklists, reports, notifications,
chat, teams, parts, monitoring, and approvals. Leave request/approval also exists with fixed staged
role rules.

### Required canonical behavior

```text
tenant code + employee number + credential
  -> verified tenant/employee candidate
  -> approved assignment
  -> effective role and permissions
  -> mobile capabilities
```

Exact employee-to-HR correlation and universal reviewer policy are **CANNOT CONFIRM**.

## 11. Desktop/PWA Context

The current Electron runtime loads the same remote `/entry` platform. Tauri-related paths and PWA
entry behavior also exist, but the exact active Tauri production path is **CANNOT CONFIRM**.

Canonical desktop behavior:

```text
One DSP application
  -> login
  -> Phase 1 verified context
  -> workspace resolver
  -> existing dashboard
```

Existing department/section build profiles can remain compatibility launchers. They are not separate
applications or authorization boundaries. A launcher may provide `launchIntent`; it cannot override
activation, assignment, role, permission, or scope.

## 12. Legacy Compatibility Strategy

General rule: preserve first, observe second, adapt third, retire only after parity.

- Keep existing data and route contracts.
- Put current sources behind logical adapters.
- Emit source-disagreement diagnostics before selecting a winner.
- Keep legacy fields (`department_code`, `section_id`, `role`, `home_route`, `app_scope`) as
  compatibility projections.
- Never use a legacy client value as final authorization.
- Introduce module gates at server boundaries before dynamic navigation.
- Retire/de-emphasize duplicate authorities only in a separately approved cleanup phase.

## 13. C-01 -> C-22 Decision Matrix

| ID | Decision | Why | Migration dependency | Compatibility strategy | Blocks implementation? |
|---|---|---|---|---|---|
| C-01 | ADAPT | Live onboarding request does not persist selected modules | Request payload/storage confirmation | Reuse existing request field/type and contact flow | Yes, selective activation |
| C-02 | ADAPT | Approval provisions all standard bundles | Approved selected-module policy | Keep structure as templates; filter provisioning | Yes, production activation |
| C-03 | ADAPT | Multiple activation stores can disagree | Authority reconciliation | One logical activation adapter over current sources | Yes, workspace gating |
| C-04 | ADAPT | `app_scope` is useful but must not authorize | Phase 1-compatible launch semantics | Keep scope as narrowing intent only | No for read-only resolver; yes for safe workspace gate |
| C-05 | ADAPT | Department/template definitions are duplicated | Code/ID/template reconciliation | Preserve aliases and route maps | Yes, standard structure consistency |
| C-06 | ADAPT | Sections have DB, JSON, workspace, and hardcoded paths | Section source reconciliation | Compatibility lookup by stable code/template | Yes, restricted section scope |
| C-07 | ADAPT | Direct singular user fields are incomplete assignment model | Assignment parity evidence | Keep fields as projections | No for observational resolver; yes for authoritative adoption |
| C-08 | ADAPT | Manager source precedence is distributed | Real-user source comparison | Explicit assignment precedence; JSON/manager ID fallback | Yes, manager workspace/approval |
| C-09 | DEPRECATE LATER | HR title inference is useful fallback, unsafe primary authority | Explicit assignment availability | Observe/compare, then remove as authority | No initially; yes before final cleanup |
| C-10 | ADAPT | Mobile requester can propose department | Approved employee assignment policy | Store proposal separately; validate server-side | Yes, mobile context adoption |
| C-11 | ADAPT | Reviewer/leave rules are route-specific | Approved reviewer policy | Preserve current routes; map policy through context later | No for resolver; yes for policy-dependent rollout |
| C-12 | ADAPT | Existing routes are reusable but hardcoded | Workspace parity | Keep maps as fallback/default templates | No for initial resolver; yes for full dynamic routing |
| C-13 | DEPRECATE LATER | Keyword/static navigation is brittle | Dynamic capability/catalog result | Keep as fallback until parity | No for server resolver; yes for full navigation cleanup |
| C-14 | ADAPT | RBAC is coarse relative to activation/assignment/data scope | Context contract and tests | Preserve current RBAC/provider; add context gates | Yes, module-wide adoption |
| C-15 | CANNOT CONFIRM | Relational RBAC live usage is not established | Live read-only route/database inventory | Do not switch provider | Yes for choosing future permission authority |
| C-16 | ADAPT | Many launch artifacts imply separate products | Desktop release policy | Same shell; optional profiles; one primary product | No for web resolver; yes for unified distribution |
| C-17 | ADAPT | Flutter scoped webview may carry stale projections | Server context contract and refresh policy | Preserve Flutter shell; server remains authoritative | No for backend resolver; yes for mobile adoption |
| C-18 | DEPRECATE LATER | JSON/Postgres stores have different transaction behavior | Source-of-truth and backup decision | Adapters/read comparison; no cleanup yet | No for first adapter; yes for physical cleanup |
| C-19 | ADAPT | Tenant ID/code/activation code have different semantics | Identifier policy | Keep distinct; internal ID remains authority | Yes, before access-code rollout |
| C-20 | CANNOT CONFIRM | External backend/catalog enforcement is outside repo | External contract review | Require read-only integration confirmation | Yes for complete platform-wide claim |
| C-21 | CANNOT CONFIRM | Email provider/delivery is not proven | Notification-path review | Specify delivery outcome only | No for core resolver; yes for delivery acceptance |
| C-22 | CANNOT CONFIRM | Schema/migrations are not fully tracked | Database ownership/inventory | No physical change; preserve data | Yes for physical persistence cleanup |

No conflict is classified as `REPLACE`. The evidence supports adapters and staged deprecation, not
replacement of the platform foundations.

## 14. Data Flow

### Tenant onboarding

```text
Module catalog display
  -> institution selects module references
  -> existing organization/contact request
  -> pending platform-owner review
  -> approved tenant identity
  -> selected TenantModuleActivations
  -> standard department/section projections
  -> selected manager/section-head provisioning
  -> tenant code/access information
```

### Manager desktop/web

```text
DSP.exe / PWA / web
  -> existing login
  -> signed session
  -> Phase 1 verified tenant
  -> activation lookup
  -> manager assignment lookup
  -> role + permissions + data scope
  -> workspace resolver
  -> existing dashboard
```

### Employee mobile

```text
institution code + employee number + credential
  -> verified tenant/employee candidate
  -> access request if required
  -> authorized reviewer decision
  -> approved assignment
  -> signed mobile session
  -> effective capabilities
  -> existing mobile task/field surfaces
```

## 15. Failure / Fail-Closed Rules

- No authenticated identity: no context.
- No verified tenant: no protected tenant context.
- Inactive or unknown module activation: no module workspace/capability/data.
- Assignment belongs to another tenant: deny.
- Assignment points to inactive department/section: deny scoped access.
- Unknown or conflicting privileged role: deny privileged actions.
- Missing permission: deny action.
- Unknown data scope: deny scoped query/action.
- Unauthorized workspace request: ignore or deny launch intent; do not widen access.
- Invalid access code: code alone cannot authenticate or authorize.
- Disabled user: no effective workspace/capabilities.
- Suspended tenant: no effective tenant workspace/capabilities.
- Direct URL/API to inactive module: repeat activation and authorization checks and deny.
- Client manipulation of tenant/role/department/section/scope: no change to server result.
- Stale token/projection after assignment change: current server-side checks win.

Exact HTTP status or redirect behavior is **CANNOT CONFIRM** for every route and must not be
invented in this architecture document.

## 16. CANNOT CONFIRM Items

- Authoritative live module catalog source.
- Authoritative live tenant activation source.
- Whether the activated-departments endpoint reads a database activation table or external store.
- Complete live database state and all tenant/module/section relationships.
- Complete bridge among auth tenant records, relational tenant records, HR records, and external IDs.
- Canonical persistence of every standard section for every tenant.
- Universal employee-to-HR/auth/mobile identity correlation.
- Final employee approval authority policy across all tenant configurations.
- Complete external Python backend enforcement of activation, role, actor, and data scope.
- Exact production Tauri role alongside Electron.
- Whether every Flutter production mode uses the reviewed scoped webview path.
- Active use of relational RBAC tables in every route family.
- Exact email provider/API/delivery behavior.
- Whether institution number must be distinct from tenant code.
- Deployment feature-flag, backup, restore, and rollback conventions.
- Complete behavior of all legacy routes and clients not included in the reviewed scope.

## 17. Implementation Dependencies

Before runtime implementation begins, the following decisions/evidence are dependencies:

1. Approve the logical distinction between module, activation, department, section, assignment,
   role, permission, scope, workspace, dashboard, and access code.
2. Confirm the live catalog and activation source through approved read-only inspection.
3. Reconcile standard department and section codes/IDs.
4. Confirm tenant ID/code semantics and whether a separate institution number is required.
5. Confirm employee assignment and reviewer policy.
6. Confirm external backend activation/authorization contract.
7. Confirm whether a single primary desktop installer is required immediately.
8. Establish parity-test fixtures and rollback/feature-flag conventions.
9. Keep Phase 1 security regression checks as release gates.

## 18. Recommended Implementation Sequence

The expected A-J direction is validated, with one refinement: evidence and read-only parity must
precede any change to onboarding or provisioning.

### Phase A — Evidence and canonical model

- Confirm sources, codes, IDs, live consumers, and unresolved business decisions.
- Deliverable: approved logical vocabulary and source-of-truth report.
- No runtime behavior change.

### Phase B — Read-only context resolver

- Resolve and report tenant, activation, assignment, role, permissions, scope, and workspace without
  changing existing authorization or navigation.
- Compare resolver output with current user/token/dashboard/mobile values.
- Rollback: stop consuming diagnostics; no data changes.

### Phase C — Onboarding activation persistence

- Align the existing request representation with selected module references.
- Preserve existing tenant creation and owner review path.
- Test selected, all, specialized-only, empty-policy, rejected, and repeated requests.
- Dependency: catalog/activation authority decision.

### Phase D — Selective tenant provisioning

- Use existing standard structures as templates.
- Provision only approved active modules and their standard sections/access bundles.
- Keep unselected modules globally present and inactive.
- Test that no unselected manager/section-head bundle is issued.

### Phase E — Manager and section-head assignment

- Establish explicit approved assignment precedence.
- Keep legacy user fields/org JSON/manager IDs as projections/fallbacks.
- Resolve department/section roles and scopes server-side.
- Test transfer, replacement, revocation, inactive parent module, and cross-tenant cases.

### Phase F — Workspace resolver

- Resolve existing dashboard route/shell from authorized context.
- Treat desktop/app scope as narrowing intent.
- Preserve `home_route`, `DEPT_DASHBOARD`, and legacy route aliases.
- Test ambiguous assignments and unauthorized launch intent.

### Phase G — Dashboard integration

- Adopt resolver output in dashboard bootstrap and navigation.
- Preserve existing dashboard implementations.
- Add server module gates before relying on dynamic navigation.
- Test direct URL/API, inactive module, same-tenant managers, and legacy dashboards.

### Phase H — Mobile integration

- Keep existing request/approval/login APIs.
- Resolve employee department/section/role/capabilities from approved assignment.
- Preserve mobile field/task/leave/work-order flows while adopting context incrementally.
- Test employee, supervisor, section head, manager, disabled user, stale session, and transfer.

### Phase I — Desktop/PWA integration

- Make one DSP Desktop/PWA product the preferred entry.
- Retain scoped profiles as compatibility launchers.
- Validate Electron/PWA parity and unauthorized launch-scope handling.
- Confirm Tauri role before claiming full desktop parity.

### Phase J — Legacy cleanup

- Only after measured parity, backups, and owner approval, de-emphasize duplicate stores/maps and
  old launch profiles.
- Do not delete or rename data/entities as part of earlier phases.
- Physical database consolidation remains a separate approved phase.

## Final Architectural Conclusion

The canonical `OrganizationContext` concept is valid and practical for DSP, provided it is treated
as a server-side composition/resolution layer above the existing Phase 1 security boundary:

```text
Tenant
  + activatedModules
  + standard department/section context
  + approved assignments
  + effective roles
  + permissions/capabilities
  + data scope
  + workspace/dashboard context
```

The platform modules, current dashboards, mobile APIs, Flutter investment, Electron/PWA foundation,
and Phase 1 authentication/tenant isolation can be preserved. The current system needs alignment
of activation persistence, selective provisioning, assignment precedence, and workspace resolution;
it does not need a rewrite.

**STOP CONDITION:** Discovery and architecture design complete. No implementation was started.
