# DSP Organization & Workspace Architecture Plan

**Feature:** `tenant-activation-and-workspace`
**Mode:** Architectural validation and implementation planning only
**Date:** 2026-08-21
**Status:** Plan only; no implementation has been performed.

> This plan validates the current repository against `specs/tenant-activation-and-workspace/spec.md`.
> It does not authorize code changes, database changes, migrations, security changes, or cleanup.
> `/speckit-implement`, `/speckit.plan`, and `/speckit.tasks` were not run.

## 1. Executive Summary

The approved specification is technically practical over the current DSP platform. DSP already has
most of the required product surfaces: tenant onboarding concepts, standard module/department
vocabulary, activation-shaped data, standard sections, manager and section-head roles, existing
workspaces/dashboards, mobile employee flows, and a shared Electron/PWA platform.

The implementation risk is concentrated in the **composition boundary**, not in the existing domain
modules. Current activation, organization, assignment, role, and workspace decisions are spread
across JSON stores, database routes, hardcoded maps, app scopes, HR inference, and external catalog
responses.

### Decision

**OPTION B — Recommended incremental architecture.**

Use a compatibility layer above the Phase 1 verified tenant context:

```text
Phase 1 Verified Session
  -> Verified Tenant
  -> Tenant Module Activation
  -> Assignment Resolution
  -> Effective Role / Permissions / Data Scope
  -> Workspace Resolution
  -> Existing Dashboard or Mobile Capability Surface
```

No evidence requires rewriting DSP, Next.js, Flutter, Electron/Tauri, existing dashboards, or the
current tenant-security foundation.

### Primary conflicts

1. The live tenant request route currently writes an empty `requested_departments` value.
2. The live owner approval route provisions all hardcoded department/section bundles rather than
   only selected modules.
3. Activation exists in multiple candidate stores without a confirmed single authority.
4. Departments and sections have duplicate definitions and identifiers.
5. Manager/section-head context can be derived from explicit roles, JSON assignments, HR positions,
   manager IDs, or mobile role arrays.
6. Dashboard identity is coupled to department codes, paths, `DEPT_DASHBOARD`, and `app_scope`.
7. Desktop has many scoped build profiles even though they load one remote DSP platform.
8. Mobile approval and leave workflows contain role/stage rules that are not yet a generic
   assignment/capability model.

## 2. Current Architecture

### 2.1 Platform

- Next.js App Router pages under `app/`.
- API routes under `app/api/`.
- Shared authorization utilities in `lib/authorize.ts`.
- Role and route rules in `lib/rbac.ts`.
- Hardcoded permission provider and domain gates in `lib/permissions.ts`.
- Signed token/session utilities in `lib/auth-tokens.ts`.
- Middleware-derived verified context in `middleware.ts`.
- PostgreSQL route families and local JSON stores coexist.
- External Python backend/proxy relationships exist; complete external behavior is **CANNOT CONFIRM**.
- Flutter mobile, Next.js mobile, Electron, PWA, and Tauri-related paths exist.

### 2.2 Security foundation

Phase 1 documents a closed tenant-context boundary for reviewed routes. It verifies signed session
context before deriving tenant and identity headers and rejects client-supplied tenant authority in
the reviewed scope.

This plan treats Phase 1 as immutable. The organization/workspace layer must consume verified
context and must not create a parallel tenant or authentication authority.

### 2.3 Current data/source pattern

```text
JSON tenant/user/org stores
        +
PostgreSQL auth/workspace/HR concepts
        +
Hardcoded department/section/route definitions
        +
External activated-department/catalog response
        +
Client scope/navigation stores
```

The current system is a working platform assembled over time rather than a single canonical
organization model.

## 3. Specification Summary

The approved specification requires:

- One DSP platform and one global module catalog.
- Tenant-specific activation without deleting global modules.
- Existing standard departments and sections only for the initial phase.
- Department manager and section-head assignments.
- Employee mobile onboarding and approval through existing supported flows.
- One web/Desktop/PWA product with resolved workspaces.
- Existing dashboard reuse.
- Server-side authorization based on verified tenant, assignment, role, permission, activation,
  and data scope.
- Access codes as provisioning aids only.
- Fail-closed behavior for inactive tenants/modules, disabled users, invalid assignments, and
  unauthorized workspaces.
- No authentication, tenant-isolation, database, Flutter, desktop, dashboard, or API rewrite.

## 4. Requirement-to-Code Matrix

| Spec requirement | Existing implementation | Status | Reusable? | Conflict? | Proposed action |
|---|---|---|---|---|---|
| One DSP platform | Next.js app, shared backend/proxies, Electron remote `/entry`, PWA | EXISTS | Yes | No | Preserve platform boundary |
| Global module catalog | `appScope.ts`, `DEPT_STRUCTURE`, UI defaults, catalog response, route maps | PARTIAL | Yes | Yes | Define logical catalog contract over existing sources |
| Tenant selects modules | Request type supports `requested_departments`; live request writes `[]` | CONFLICT | Yes | Yes | Align request payload/persistence with selected catalog references |
| Non-selected modules remain globally | Modules/routes remain in repository | PARTIAL | Yes | Access gating incomplete | Keep catalog/modules; gate tenant access |
| Tenant activation | `enabled_departments`, `TenantDepartmentLink`, `ActivatedDept`, database concepts | PARTIAL | Yes | Multiple sources | Define one activation read decision |
| Only selected modules provisioned | Approval route loops through all `DEPT_STRUCTURE` | CONFLICT | Yes | Critical | Filter future provisioning by approved activation |
| Tenant identifier/code | Tenant `id`, `code`, generated activation code | EXISTS/PARTIAL | Yes | Human code semantics unclear | Keep ID as internal key; clarify display code policy |
| Standard departments | `DEPT_STRUCTURE`, `DEFAULT_DEPARTMENTS`, `DEPT_DASHBOARD` | EXISTS/PARTIAL | Yes | Duplicate sources | Treat as standard templates and reconcile identifiers |
| Standard sections | Approval arrays, `DEFAULT_SECTIONS`, DB/JSON section paths | PARTIAL | Yes | Duplicate IDs/storage | Use existing templates; no custom section creation |
| Manager assignment | Explicit roles, `org-roles.json`, manager ID sync, generated credentials | PARTIAL | Yes | Multiple authorities | Add assignment resolution precedence |
| Section-head assignment | `section_manager`, section IDs, org-role JSON, credentials | PARTIAL | Yes | Multiple IDs | Resolve through approved assignment adapter |
| Employee identity | Employee number, `SovereignUser`, HR employee records, mobile username | EXISTS/PARTIAL | Yes | Multiple records | Preserve employee number and add identity correlation boundary |
| Role hierarchy | `ROLE_LEVEL` and role values in `rbac.ts`/user store | EXISTS | Yes | Mobile/HR variants | Preserve roles; normalize effective role later |
| Permissions | `lib/permissions.ts` hardcoded provider and domain gates | EXISTS | Yes | Not assignment-driven | Keep initially; add context before provider changes |
| Server authorization | `authorize()`, middleware verified headers, route checks | EXISTS | Yes | Must preserve | Layer activation/assignment checks after verified context |
| Manager dashboard resolution | `getHomeRoute`, `DEPT_DASHBOARD`, route rules | EXISTS/PARTIAL | Yes | Hardcoded route identity | Keep as fallback behind workspace resolver |
| Section restricted workspace | Role/section fields and route patterns | PARTIAL | Yes | Universal section scope unconfirmed | Adopt where current module supports it; fail closed otherwise |
| One DSP Desktop/PWA | Electron/PWA and shared remote entry | EXISTS | Yes | Many scoped artifacts | Make scope launch intent; retain compatibility profiles |
| Employee mobile access request | `request-access`, `access-requests`, `approval`, mobile login | EXISTS/PARTIAL | Yes | Department input/reviewer rules | Preserve flow; assignment/capability adapter |
| Mobile task/work-order functions | Mobile APIs and `mobile-field-store.ts` | EXISTS | Yes | Feature checks distributed | Keep endpoints; progressively consume effective capabilities |
| Mobile approval | Access request approval and leave approval routes | EXISTS/PARTIAL | Yes | Role/stage rules are route-specific | Preserve current behavior; map to approved policy later |
| HR relationship | HR employees, positions, position assignments | PARTIAL | Yes | Used for role inference | Use as identity/validation source, not sole authority |
| Workspace manifest | No confirmed generic manifest | MISSING | N/A | Yes | Introduce logical contract before persistence redesign |
| Assignment model | Direct user fields plus JSON/HR/manager links | MISSING/PARTIAL | Partly | Yes | Introduce read-only resolver first |
| Activation denial for direct API/URL | Phase 1 tenant controls exist; module activation gate not universal | PARTIAL | Yes | Yes | Add module check at server boundaries |
| Email delivery | Contact/email fields and existing services, exact delivery path unclear | CANNOT CONFIRM | CANNOT CONFIRM | Unknown | Specify outcome only; verify provider separately |

## 5. Reusable Components

### A. KEEP EXACTLY AS-IS

These are stable foundations or existing domain investments:

- Phase 1 tenant isolation and verified identity boundary.
- Signed authentication/session contract.
- Middleware verification behavior.
- `lib/authorize.ts` as the server authorization boundary.
- Existing dashboard pages and shells.
- Existing APIs and operational contracts during initial adoption.
- GIS, PIC, Asset 360, work orders, HR, Finance, corrosion, satellite, intelligence, and MINERVA.
- Flutter mobile client architecture.
- Electron/PWA/Tauri foundations.
- Existing employee number and tenant-code mobile concept.
- Existing mobile field functions and data stores.

### B. REUSE THROUGH ADAPTER

- `TenantRecord` and onboarding request types in `lib/tenant-store.ts`.
- `enabled_departments` as a compatibility activation projection.
- `TenantDepartmentLink` as a compatibility state source.
- `ActivatedDept` and `store/activatedDepartments.ts` as the candidate activation read shape.
- `DEPT_DASHBOARD` and `getHomeRoute()` as fallback/default route mapping.
- `ROUTE_RULES` and `appScope.ts` as compatibility route/launch constraints.
- `SovereignUser.department_code`, `section_id`, and `role` as projections.
- `org-roles.json` as transitional assignment evidence.
- HR employee/position records as identity and fallback validation evidence.
- Existing mobile access request/approval/login contracts.
- Existing desktop launch metadata as optional intent.

### C. EXTEND

- Onboarding request selection persistence.
- Owner approval selective provisioning.
- Catalog metadata and activation decision.
- Assignment/context resolution.
- Workspace route/capability resolution.
- Mobile capability derivation.
- Desktop post-login workspace selection.
- Module-specific server activation checks.
- Test fixtures and parity/rollback instrumentation.

### D. EVENTUALLY RETIRE OR DE-EMPHASIZE

Retirement must occur only after proven parity and an approved cleanup phase:

- Hardcoded full-set provisioning behavior.
- Duplicate catalog definitions as independent authorities.
- Keyword-based department-to-scope detection as the primary selector.
- Organization JSON as the primary assignment authority.
- HR job-title text as the primary authorization signal.
- Multiple department/section desktop artifacts as the primary product model.

No Phase 1 security foundation belongs in this list.

## 6. Missing Components

1. Logical platform module catalog contract.
2. Logical tenant-module activation decision.
3. Selected-module request representation in the live onboarding path.
4. Selective provisioning decision contract.
5. Standard department/section template mapping with stable compatibility IDs.
6. Server-side assignment resolver.
7. Effective role/permission/data-scope context.
8. Workspace resolver that returns existing route/shell and client capability data.
9. Explicit inactive-module server gate across relevant module APIs.
10. Confirmed employee approval policy for the existing reviewer roles.
11. Unified desktop/PWA launch profile policy.
12. Catalog, activation, assignment, and workspace parity evidence.

## 7. Conflict Matrix

A detailed matrix is provided separately in [DSP_ORGANIZATION_WORKSPACE_CONFLICT_MATRIX.md](DSP_ORGANIZATION_WORKSPACE_CONFLICT_MATRIX.md).

High-level conflicts:

- onboarding selection is not persisted by the active route;
- approval provisions all standard bundles;
- activation sources are duplicated;
- section identifiers are duplicated;
- assignment and role authority is distributed;
- routes and scopes are mistaken for product identity;
- mobile reviewer and leave workflow rules are route-specific;
- desktop has multiple scoped artifacts over one platform.

## 8. Target Architecture

```text
DSP Platform
|
+-- Platform Module Catalog
|     +-- module identity/code
|     +-- description/category
|     +-- standard department template
|     +-- standard section templates
|     +-- default workspace/dashboard mapping
|
+-- Tenant / Institution
|     +-- verified tenant identity
|     +-- Tenant Module Activations
|     +-- institution code
|
+-- Organization Context
|     +-- active standard departments
|     +-- standard sections
|     +-- user assignments
|     +-- manager / section-head / employee context
|
+-- Effective Authorization
|     +-- role
|     +-- permissions/capabilities
|     +-- data scope
|
+-- Workspace Resolver
|     +-- dashboard route/shell
|     +-- navigation
|     +-- widgets/actions where existing support exists
|     +-- mobile capability subset
|
+-- Clients
      +-- Web / PWA
      +-- One DSP Desktop
      +-- Employee Mobile
```

### Concept boundaries

- **Platform module:** exists globally and is not deleted for any tenant.
- **Tenant activation:** determines whether that module is available to one tenant.
- **Department:** standard organizational context for an activated module.
- **Section:** standard child context where defined by DSP.
- **Assignment:** server-side user-to-tenant/department/section/role relation.
- **Role:** authority class, not a department.
- **Permission:** capability, not a route or code.
- **Data scope:** boundary for records/actions.
- **Workspace:** composed experience after authorization.
- **Dashboard:** rendered workspace surface.
- **Access code:** context/provisioning aid, never final authority.

## 9. Workspace Resolution Model

Conceptually:

```text
resolveWorkspace(
  verifiedUser,
  verifiedTenant,
  tenantActivations,
  assignment,
  effectiveRole,
  permissions,
  dataScope,
  launchIntent
)
```

Resolution order:

1. Verify identity and tenant through the unchanged Phase 1 boundary.
2. Confirm the tenant is active.
3. Confirm the target module is active for the tenant.
4. Resolve a server-side assignment.
5. Resolve department and section, if applicable.
6. Resolve effective role and permissions.
7. Resolve data scope.
8. Resolve an existing dashboard route/shell or mobile capability set.
9. Treat `app_scope`/launch metadata only as a narrowing intent.
10. Fail closed for ambiguity or unauthorized context.

### Required outcomes

| Condition | Required behavior |
|---|---|
| No department assignment | No invented department; limited/default access only if already authorized, otherwise deny department workspace |
| Multiple assignments | Use an explicitly authorized active assignment; ambiguous client choice is insufficient |
| Inactive module | No active workspace, capability, direct URL/API access, or usable tenant bundle |
| Invalid assignment | Deny; do not infer from code/path/title |
| Inactive section | Deny section scope unless a verified broader fallback policy exists |
| Unauthorized requested workspace | Ignore or deny launch intent and resolve authorized default |
| Inactive tenant | Fail closed |
| Invalid access code | Code alone does not authenticate or authorize |
| Disabled user | Fail closed |

## 10. Onboarding Model

### Current

- Public request route accepts institution/contact data.
- Request schema/type has selected-department support, but the active database insert currently
  writes an empty selection.
- Owner approval creates an `auth_tenants` record and first admin, then provisions all hardcoded
  department/section bundles.
- Local tenant store has a closer `requested_departments`/`enabled_departments` model.

### Target

```text
Catalog display
  -> module selection
  -> institution/contact data
  -> pending request
  -> platform owner review
  -> tenant creation
  -> selected activations only
  -> standard templates for selected modules
  -> selected manager/section-head provisioning
  -> tenant code and activation information
```

### Plan boundary

The plan does not prescribe an email provider or exact delivery API. Delivery behavior is
**CANNOT CONFIRM** until the existing production notification path is verified.

## 11. Module Activation Model

The logical activation decision must answer:

```text
isModuleActive(verifiedTenantId, platformModuleId) -> active | inactive | unknown
```

`unknown` must fail closed for access. The decision must not be derived from:

- client localStorage;
- client tenant/module headers;
- query/body values;
- desktop scope alone;
- hidden navigation alone.

A module may be globally present while inactive for a tenant. Inactive does not mean deleted,
uninstalled from DSP, or removed from the platform catalog.

## 12. Manager / Section Head Model

### Current

Manager and section-head behavior is represented by explicit role values, organization-role JSON,
manager ID synchronization, HR position inference, mobile role arrays, and approval-generated
credentials.

### Target

```text
verified account
  -> approved assignment
  -> active standard department/section
  -> effective manager/section-head role
  -> permission/data scope
  -> workspace
```

The manager's access code identifies intended context but cannot replace authorization. Section heads
receive section scope where the existing domain supports section filtering.

## 13. Employee Mobile Model

### Current

- Mobile request uses tenant code, employee number, credential, optional department, phone, and
  device data.
- Requests are tenant-scoped and reviewed through existing mobile access routes.
- Mobile login resolves tenant and employee credentials and returns signed tenant/department/role
  context.
- Mobile domain functions include tasks, work orders, forms/checklists, attendance, reports,
  notifications, messages, teams, and approvals.
- Leave request and leave approval routes implement a file-backed, staged workflow with fixed role
  and department rules.

### Target

Keep the existing mobile flow and resolve final department/section/role/capabilities from approved
assignment and current server context. A requester-supplied department remains proposal data until
approved. Do not redesign Flutter in the first adoption stages.

The exact universal HR employee matching and final reviewer policy are **CANNOT CONFIRM**.

## 14. Desktop / PWA Model

### Current

Electron and PWA load the same DSP entry/platform. Desktop build metadata has department and
section profiles that pass scope/redirect intent.

### Target

```text
One DSP Desktop/PWA
  -> login
  -> verified context
  -> workspace resolver
  -> existing dashboard
```

Retain scoped launch profiles during transition for compatibility, but do not treat them as separate
products or authorization. The main distribution should become one DSP product when release policy
is approved.

## 15. Authorization Integration

Authorization remains layered:

```text
Phase 1 verified session
  -> verified tenant context
  -> module activation
  -> assignment
  -> role and permissions
  -> data scope
  -> workspace/navigation
```

Existing `authorize()`, RBAC, permissions, route rules, and department gates remain compatible as
transitional mechanisms. Activation and assignment checks must be added above existing dashboard
selection and before module data/actions are allowed.

No change to Phase 1 middleware, signed tokens, tenant headers, or isolation behavior is part of
this plan.

## 16. Implementation Phases

### Phase 0 — Architecture contracts only

**Objective:** Agree on vocabulary and precedence before changing behavior.

**Components affected:** Documentation/specification and review artifacts only.

**Reused:** Existing spec, Phase 1 security boundary, current catalog/activation/role vocabulary.

**Extended:** None in runtime.

**Risks:** Ambiguous terms such as code, module, department, workspace, and dashboard remain.

**Tests:** Document contract examples and invalid/ambiguous context cases; no runtime claims.

**Rollback:** No runtime change; discard/revise the contract artifact.

**Dependencies:** Approved `spec.md`; owner decisions on open questions.

### Phase 1 — Read-only Organization Context Resolver

**Objective:** Resolve and report current tenant/module/department/section/role context without
changing authorization behavior.

**Components affected:** A new logical resolver boundary plus existing tenant/user/org/catalog
readers; exact file placement to be selected during implementation.

**Reused:** `lib/tenant-store.ts`, `lib/user-store.ts`, `lib/rbac.ts`, `lib/permissions.ts`,
`store/activatedDepartments.ts`, organization APIs, HR lookups.

**Extended:** Read-only source adapters, precedence diagnostics, parity logging.

**Risks:** Source disagreement; no confirmed canonical catalog/activation source.

**Tests:** Fixture matrix for tenant, inactive module, manager, section head, employee, invalid
assignment, multiple assignments, stale scope, and cross-tenant values.

**Rollback:** Remove resolver consumption; leave existing sources and runtime behavior unchanged.

**Dependencies:** Phase 1 security regression suite; read-only source inventory.

### Phase 2 — Tenant onboarding and module activation

**Objective:** Align registration selection and approval semantics with selected-module activation.

**Components affected:** Public onboarding request and owner approval paths; activation adapter.

**Reused:** Existing request fields, tenant creation path, `enabled_departments`, activation code,
standard module definitions, owner approval.

**Extended:** Validated selected catalog references; selective activation/provisioning decision.

**Risks:** Existing consumers may expect all manager bundles; request storage/source mismatch.

**Tests:** Select subset, select all, select none policy, specialized-only selection, rejected
request, repeat approval, inactive direct route/API, global catalog preservation.

**Rollback:** Feature flag/approval fallback to current behavior only for controlled compatibility
while preserving audit; no destructive rollback or data deletion. Exact rollback mechanism is
**CANNOT CONFIRM** until implementation design is approved.

**Dependencies:** Phase 1 resolver parity; catalog/activation source decision; owner policy.

### Phase 3 — Manager and section-head assignment

**Objective:** Make approved department/section assignment the authoritative context for manager
and section-head workspace resolution.

**Components affected:** Organization assignment route/UI, user projection, manager credential
bundle handling, HR correlation.

**Reused:** Explicit role values, org-role records, standard section templates, employee records,
existing credentials.

**Extended:** Assignment precedence and compatibility projections.

**Risks:** Existing users have conflicting JSON, HR, manager ID, and user-field values.

**Tests:** Department manager, section head, wrong section, inactive module, changed manager, changed
section, disabled user, cross-tenant assignment, direct URL/API.

**Rollback:** Keep existing projections and disable resolver consumption for affected cohort; do not
remove assignments or records.

**Dependencies:** Phase 1 context resolver and Phase 2 activation decision.

### Phase 4 — Workspace resolution

**Objective:** Resolve existing dashboard/workspace routes from verified context without rewriting
pages.

**Components affected:** Login `/me` response, dashboard bootstrap, home route selection, catalog
route integration.

**Reused:** `getHomeRoute()`, `DEPT_DASHBOARD`, `ROUTE_RULES`, `appScope.ts`, existing shells.

**Extended:** Workspace resolver and authorized launch-intent narrowing.

**Risks:** Redirect loops, route aliases, stale client scope, ambiguous assignments.

**Tests:** Two managers/one app, section head restriction, inactive module, scope spoofing, direct
URL, legacy route compatibility.

**Rollback:** Return to existing `home_route`/`DEPT_DASHBOARD` path while retaining read-only resolver.

**Dependencies:** Phase 2 activation and Phase 3 assignment parity.

### Phase 5 — Dashboard integration

**Objective:** Adopt resolved workspace context in navigation and existing dashboard entry points.

**Components affected:** Dashboard bootstrap, activated department store consumers, navigation and
static quick-action boundaries.

**Reused:** Existing dashboard pages, `ActivatedDept`, static routes, sidebar/shell components.

**Extended:** Authorized navigation filtering and workspace metadata.

**Risks:** UI hides/opens a module inconsistently with API authorization; hardcoded route assumptions.

**Tests:** Authorized same-tenant dashboard access, inactive module nav/URL/API, role/section data
scope, legacy dashboard reachability.

**Rollback:** Disable dynamic navigation and return to compatibility maps; preserve resolver logs.

**Dependencies:** Phase 4 resolver parity and module gates.

### Phase 6 — Employee mobile onboarding and approval

**Objective:** Align existing mobile request/approval/login and mobile capability presentation with
approved assignments.

**Components affected:** Mobile request/approval/login routes, mobile capability responses, Flutter
consumer only after server contract parity.

**Reused:** Tenant code, employee number, request store, approval routes, signed mobile token,
mobile-field APIs, leave/task/work-order flows.

**Extended:** Assignment validation and capability projection.

**Risks:** Existing leave/approval stages are fixed and route-specific; HR correlation incomplete;
mobile sessions may hold stale projections.

**Tests:** Employee request, approval/rejection, employee capability set, manager capability denial,
assignment transfer, disabled employee, tenant suspension, stale session, cross-tenant request.

**Rollback:** Keep existing mobile response shape and disable new capability projection; no Flutter
rewrite or credential deletion.

**Dependencies:** Phase 3 assignment context and Phase 4 authorization contract.

### Phase 7 — Unified Desktop/PWA launcher

**Objective:** Make one DSP product the preferred desktop/web entry while preserving compatibility
profiles.

**Components affected:** Electron launch metadata/build distribution, PWA entry behavior, optional
Tauri path after confirmation.

**Reused:** Existing shell, `/entry`, remote platform, scope/redirect intent.

**Extended:** Post-login workspace resolution and launcher policy.

**Risks:** Existing shortcuts, offline/install expectations, unclear Tauri production role.

**Tests:** Same DSP application for multiple managers, unauthorized launch scope, inactive module,
re-login after assignment change, PWA and Electron parity.

**Rollback:** Continue distributing existing scoped profiles while unified launcher is disabled.

**Dependencies:** Phase 4 workspace resolver; Tauri production usage confirmation.

### Phase 8 — Progressive module adoption

**Objective:** Adopt resolved context and activation checks across operational domains incrementally.

**Components affected:** Navigation first, then work orders, mobile tasks, assets/PIC, GIS, HR,
Finance, reports, corrosion, satellite, intelligence, and MINERVA integration boundaries.

**Reused:** All existing module APIs and dashboards.

**Extended:** Module-specific activation/data-scope checks where verified.

**Risks:** External backend contracts, module-specific scope behavior, regressions in working
features.

**Tests:** Per-module selected/unselected, same-tenant role scope, cross-tenant, direct URL/API,
existing regression suites.

**Rollback:** Roll back module adoption one domain at a time to compatibility adapter; do not roll
back Phase 1 security.

**Dependencies:** Stable context, activation, assignment, and workspace contracts.

### Phase 9 — Legacy cleanup after proven parity

**Objective:** Retire duplicate authorities only after evidence and explicit approval.

**Components affected:** JSON organization/activation sources, duplicate maps, old desktop profiles,
possibly physical database representations.

**Reused:** Reconciled canonical source and compatibility reports.

**Extended:** Migration/reconciliation tooling in a separately approved phase.

**Risks:** Data loss, external consumers, rollback complexity.

**Tests:** Full parity, backup/restore, route/API compatibility, audit and tenant isolation matrix.

**Rollback:** Restore retired authority from verified backup or re-enable adapter; exact mechanism is
**CANNOT CONFIRM** until storage ownership is decided.

**Dependencies:** Production parity, owner approval, database/source-of-truth decision.

## 17. Testing Strategy

### Contract and resolver tests

- Verified tenant + active selected module resolves expected context.
- Verified tenant + inactive module fails closed.
- Manager resolves department workspace.
- Section head resolves section scope.
- Employee resolves mobile capability subset.
- Missing/invalid/ambiguous assignment fails closed.
- Launch intent narrows only an already-authorized context.

### Security tests

- Cross-tenant user/module/workspace/record access.
- Client tenant header, query/body tenant, localStorage, cookie, role, department, section, and
  launch-scope manipulation.
- Direct URL/API to inactive module.
- Invalid access code without matching verified identity/assignment.
- Disabled user and suspended tenant.
- Assignment transfer and stale session.
- No global module deletion when tenant activation changes.

### Business workflow tests

- Registration selects one module, multiple modules, all modules, specialized-only modules, and no
  modules according to approved policy.
- Rejected request grants no activation.
- Approved request provisions only selected department/section bundles.
- Two managers use the same desktop/web product and receive different workspaces.
- Employee request approval creates only approved mobile capabilities.
- Section head cannot use another section's scope.

### Compatibility tests

- Existing dashboard routes remain reachable for authorized users.
- PIC, GIS, assets, work orders, HR, Finance, corrosion, satellite, MINERVA, and mobile flows are
  not broken by context adoption.
- Existing scoped desktop profiles continue to function during transition.
- Existing API response contracts remain compatible unless separately approved.

No test is claimed to have passed in this plan.

## 18. Rollback Strategy

Rollback is layered:

1. Disable new workspace consumption while retaining read-only context diagnostics.
2. Revert dashboard bootstrap to existing `home_route`/`DEPT_DASHBOARD` compatibility behavior.
3. Disable per-module activation adoption one module at a time.
4. Preserve existing credentials, records, routes, and legacy stores during transition.
5. Do not roll back or bypass Phase 1 tenant isolation.
6. Do not delete data as a rollback mechanism.
7. Before any persistence change, require backups, reconciliation counts, and a tested restore path.

The exact deployment feature-flag and database restore mechanism is **CANNOT CONFIRM** because no
implementation/deployment conventions were found to establish one.

## 19. Database Strategy

### Current state

- Tenant, user, department, section, HR, role, activation, and workspace concepts are distributed.
- Database schema/migrations are not fully tracked in this repository.
- Existing audits document multiple tenant/user/department/RBAC sources.

### Adapter-first strategy

- Use logical adapters over current sources.
- Resolve activation and assignment without changing physical schema first.
- Compare source outputs and record discrepancies.
- Keep existing IDs/codes as compatibility values.
- Do not create organization tables or migrations in the first implementation stage.

### Future migration

Only after parity:

- choose authoritative tenant/catalog/activation/assignment stores;
- reconcile IDs and types;
- backfill missing relationships if approved;
- retire duplicate sources one at a time;
- validate all domain modules after each change.

No physical database change is part of this plan.

## 20. Files That Would Eventually Need Modification

This is a prospective inventory, not authorization to edit.

### Likely first implementation surfaces

- `app/api/onboarding/tenant-request/route.ts` — selected module persistence.
- `app/api/onboarding/tenant-requests/[id]/approve/route.ts` — selective provisioning.
- `lib/tenant-store.ts` — activation/request compatibility adapter if needed.
- `lib/tenant-activation.ts` — only if code semantics require alignment.
- `store/activatedDepartments.ts` — consume authoritative activation decision.
- `lib/rbac.ts` — workspace fallback integration only; preserve existing rules.
- `lib/appScope.ts` — explicit launch-intent separation only.
- `app/api/auth/me/route.ts` — workspace context output, if approved.
- `app/dashboard/page.tsx` and `app/entry/page.tsx` — bootstrap/launch intent adoption.
- `app/api/org/departments/route.ts` and `app/api/org/section-heads/route.ts` — assignment/template
  compatibility.
- `app/api/auth/mobile/request-access/route.ts` — proposed department validation.
- `app/api/auth/mobile/access-requests/route.ts` and approval-related routes — effective assignment
  and capability adoption.
- `app/api/auth/mobile/login/route.ts` — resolved context/capability output.
- `app/api/auth/mobile/leave-request/route.ts` and `leave-approval/route.ts` — only when a separate
  approved mobile workflow alignment includes leave routing.
- `scripts/build-desktop-app.mjs`, `electron/main.js`, and PWA entry paths — unified launcher policy.

### Likely later module adoption surfaces

- Existing module API route families for work orders, assets/PIC, GIS, HR, Finance, corrosion,
  satellite, intelligence, and MINERVA.
- Existing dashboard navigation/shell consumers.
- Flutter context consumer only after server contract is stable.

Exact file list is **CANNOT CONFIRM** until implementation boundaries and external backend contracts
are approved.

## 21. Files That MUST NOT Be Modified in First Implementation Phase

The first runtime phase is read-only resolver validation. It must not modify:

- `middleware.ts`.
- `lib/auth-tokens.ts`.
- `lib/authorize.ts`.
- Phase 1 security routes and regression artifacts.
- Tenant-isolation implementation.
- Database schema, migrations, or production data.
- Existing dashboard implementations.
- `flutter_dsf/` source.
- `electron/main.js` and `src-tauri/` runtime/configuration.
- Existing module API behavior.
- Existing role/permission behavior in `lib/rbac.ts` and `lib/permissions.ts`.
- Existing organization data or legacy stores.

The exact resolver file may be added in a future approved phase, but it must remain observational in
Phase 1.

## 22. Risks

### High

- Selective provisioning conflict can expose inactive module access bundles.
- Activation authority disagreement can produce inconsistent web/mobile/desktop behavior.
- Duplicate tenant/user/section identifiers can resolve wrong scope.
- Module activation checks may be missing in external backend routes.
- Assignment precedence changes can move existing users to another workspace.

### Medium

- Existing mobile leave and approval workflows use fixed role/stage rules.
- HR position inference may disagree with explicit assignment.
- Desktop compatibility profiles may be operationally required.
- Dashboard route aliases and static navigation may cause regressions.
- Local JSON stores may not support multi-instance transactional behavior.

### Low

- PWA/Electron/Flutter context refresh timing differences.
- Display wording and delivery-channel decisions.

## 23. CANNOT CONFIRM

- Authoritative live module catalog source.
- Authoritative live tenant activation source.
- Whether the activated-department endpoint reads a database activation table or an external store.
- Complete live database contents and all current tenant/module/section relationships.
- Complete relationship among `auth_tenants`, other tenant models, HR employees, and external IDs.
- Complete canonical persistence of standard sections for every tenant.
- Universal employee-to-HR/auth/mobile record matching.
- Final employee approval authority policy for all tenant configurations.
- Complete external Python backend enforcement of activation, role, actor, and data scope.
- Exact production use of Tauri alongside Electron.
- Exact Flutter production modes and whether all use the reviewed scoped webview path.
- Active use of relational RBAC tables in every route family.
- Exact email provider/API/delivery behavior.
- Exact institution-number policy separate from tenant code.
- Exact deployment feature-flag and database restore conventions.
- Complete repository-wide behavior of every legacy route/client.

## 24. Final Recommendation

Choose **OPTION B — Recommended incremental architecture**.

The implementation should proceed only after approval of the specification and this plan, starting
with a read-only resolver and parity evidence. The safest sequence is:

```text
contracts
  -> read-only context resolver
  -> onboarding selection persistence
  -> selective activation/provisioning
  -> manager/section assignment
  -> workspace resolution
  -> existing dashboard adoption
  -> mobile capability adoption
  -> unified desktop launcher
  -> progressive module adoption
  -> cleanup only after parity
```

This preserves the existing DSP investment and keeps Phase 1 Tenant Isolation, authentication,
working dashboards, mobile, desktop, and operational modules outside the redesign surface.

**STOP CONDITION:** This document is an architecture validation and implementation plan only. No
implementation has been started.
