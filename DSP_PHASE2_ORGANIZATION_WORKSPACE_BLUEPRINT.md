# DSP Phase 2 — Organization Activation & Workspace Blueprint

**Phase:** Architecture Alignment / Implementation Blueprint  
**Mode:** Discovery + design only  
**Date:** 2026-08-20  
**Implementation status:** No source code, database, migrations, UI, authentication, or tenant-isolation changes were made.

## Executive Decision

The requested model can be implemented over the current DSP platform **without rebuilding DSP**.

The correct classification is:

- **KEEP:** Phase 1 tenant security, signed authentication, existing modules, existing dashboards, Flutter/mobile investment, and the single-platform backend model.
- **ADAPT:** tenant onboarding, module activation, standard department/section provisioning, manager credentials, dashboard resolution, and desktop launch behavior.
- **REFACTOR:** the composition layer that currently mixes tenant fields, department codes, `app_scope`, hardcoded routes, JSON organization assignments, and activated-department catalog data.
- **REPLACE:** no major platform component is proven to require replacement.
- **MISSING:** one canonical activation decision and one workspace-resolution contract shared by web, desktop, and mobile.

The main Phase 2 gap is not that DSP lacks modules. DSP already has module scopes, dashboards, department defaults, mobile APIs, and activation-shaped data structures. The gap is that registration and approval do not consistently connect the selected modules to tenant activation, standard sections, access credentials, and workspace resolution.

## 1. Current State

### 1.1 Platform shape

DSP is one Next.js platform with:

- App Router pages under `app/`.
- API routes under `app/api/`.
- Shared auth and authorization utilities in `lib/`.
- A PostgreSQL-backed route family and local JSON stores used by other route families.
- A separate Python backend reached through proxy routes for several domains. Its internal activation and authorization behavior is **CANNOT CONFIRM** from this repository.
- Flutter mobile code under `flutter_dsf/` and a Next.js mobile experience under `app/m/`.
- Electron packaging, Tauri-related configuration/scripts, and PWA behavior.

### 1.2 Phase 1 security boundary

Phase 1 Tenant Context / Tenant Isolation is closed according to `DSP_PHASE1_FINAL_STATUS.md`. It is a stable security foundation for this blueprint.

Phase 2 must not:

- redesign signed authentication;
- replace middleware verification;
- change the verified `x-verified-*` tenant boundary;
- trust client tenant headers, localStorage, or launch scope as authorization;
- weaken existing tenant-scoped route checks;
- change Phase 1 conclusions or reopen its implementation.

`app_scope` may remain a launch/navigation intent, but it must never become the tenant authority or permission authority.

## 2. Target State

The requested target is:

```text
DSP Module Catalog
  -> selected tenant activations
  -> standard department templates and standard sections
  -> manager / section-head assignments
  -> effective role and permissions
  -> one resolved workspace
  -> web, DSP Desktop, or employee mobile experience
```

The central distinction is:

```text
DSP Module exists globally
  !=
Module is activated for a tenant
  !=
User is assigned to the activated department
  !=
User is allowed to perform a capability
```

A module that is not activated remains in the DSP catalog and codebase. It is simply unavailable to that tenant because no active tenant-module activation exists.

### 2.1 Recommended resolution contract

```text
Verified Session
  -> verified Tenant
  -> active tenant-module activations
  -> user assignment(s)
  -> department / section
  -> role and permissions
  -> workspace manifest
  -> existing dashboard or mobile task surface
```

The workspace resolver should produce at least:

- tenant identity;
- tenant code/number for display and employee login;
- active module/departments;
- selected user assignment;
- department and section;
- role;
- effective permissions/capabilities;
- allowed data scope;
- dashboard route or existing shell;
- mobile capabilities;
- desktop launch context, if present.

This is an adapter contract, not a reason to rebuild the current dashboards.

## 3. Tenant Discovery

### 3.1 How tenants are currently created

There are multiple flows:

1. Public onboarding request: `app/api/onboarding/tenant-request/route.ts`.
2. Owner approval: `app/api/onboarding/tenant-requests/[id]/approve/route.ts`.
3. Local JSON tenant functions in `lib/tenant-store.ts`, including `submitTenantRequest()` and `approveTenantRequest()`.
4. Auth/database tenant records used by live auth routes.

The public onboarding route currently inserts into `auth_tenant_requests`. It reads organization/contact fields, but its current implementation inserts `requested_departments` as an empty JSON array rather than accepting and persisting the selected module list. This directly conflicts with the target registration flow.

The owner approval route creates a tenant in `auth_tenants` with a UUID-like `id`, generated `ORG-*` code, name, status, contact email, and `enabled_departments`. However, it currently initializes `enabled_departments` as an empty array and then provisions every item in the hardcoded `DEPT_STRUCTURE` list. Therefore the current approval path does not implement “activate only what the institution selected.”

The local `lib/tenant-store.ts` model is closer to the target: `TenantRecord` has `id`, `code`, `name`, `status`, `first_admin_email`, and `enabled_departments`; `TenantOnboardingRequest` has `requested_departments`; approval derives enabled departments from requested or reviewer-provided values; and an activation code is generated.

### 3.2 Tenant identifier

Current identifiers include:

- Tenant internal `id`.
- Tenant `code`.
- Generated activation code from `lib/tenant-activation.ts`.
- Database tenant IDs in separate tenant/auth models documented by the existing audit.

The internal tenant `id` is the correct stable authorization and relationship identifier. The tenant `code` is the practical human-entered institution code. The generated activation code is an access/provisioning credential, not a replacement for tenant identity.

**Can the existing tenant code be used as the institution number?** Yes, as a display/login identifier if uniqueness and lifecycle rules are enforced. Do not use a human-facing code as the internal relational key. A future institution-number policy may add a separate immutable display number, but this is not proven necessary yet.

### 3.3 Tenant model classification

| Current element | Classification | Decision |
|---|---|---|
| `TenantRecord.id` | KEEP | Stable internal tenant identity during transition |
| `TenantRecord.code` | KEEP / ADAPT | Use as institution code after uniqueness/format confirmation |
| `enabled_departments` | ADAPT | Candidate activation projection; must use canonical module IDs/scopes |
| `TenantOnboardingRequest.requested_departments` | ADAPT | Capture selected modules from registration and persist them |
| `generateTenantActivationCode()` | KEEP / ADAPT | Candidate provisioning/institution code mechanism; clarify security purpose |
| `auth_tenants` | KEEP for Phase 2 compatibility | Do not physically replace during blueprint phase |
| JSON tenant store | ADAPT / LEGACY | Keep behind an adapter until live source is confirmed |
| Multiple database tenant models | REFACTOR later | Do not converge physically before reconciliation |

## 4. Departments / Modules Discovery

### 4.1 Modules currently represented

The current system contains or references these module/departments:

- Corrosion: `CORR`, scope `corrosion`.
- Maintenance / engineering / technical support: `MAINT`, scope `maintenance`.
- Human resources: `HR`, commonly associated with `admin-affairs` in launch scopes.
- Finance: `FIN`, scope `finance`.
- Materials/assets/procurement: `ASSET`, `PROC`, scope `materials`.
- Services/intelligence/projects/analytics: `IT`, `INTEL`, `PROJ`, scope `services`.
- GIS / remote sensing: `GIS`, scope `remote-sensing`.
- Operations/control center: `OPS`, `CTRL`.
- Engineering: `ENG`.
- Fleet, contracts, communications, documentation, legal, and other route-level domains also exist in `lib/rbac.ts`, dashboard routes, or application navigation.

The exact commercial catalog of all modules is **CANNOT CONFIRM** because the repository contains more route/domain names than one authoritative module-catalog definition.

### 4.2 Existing module definitions

The main current definition mechanisms are:

- `InstalledAppScope` and route prefixes in `lib/appScope.ts`.
- `DEPT_DASHBOARD` and route rules in `lib/rbac.ts`.
- `DEPT_STRUCTURE` in the owner approval route.
- `DEFAULT_DEPARTMENTS` and `DEFAULT_SECTIONS` in the organization UI.
- `ActivatedDept` in `store/activatedDepartments.ts`.
- The backend catalog endpoint `/api/v1/catalog/tenant/{tenant_id}/activated-departments`.
- Database concepts documented as `platform_department_catalog` and `tenant_department_activations`.
- `TenantRecord.enabled_departments` and local `TenantDepartmentLink` records.

This is enough to support a catalog/activation model conceptually, but it is not currently one source of truth.

### 4.3 Existing activation model

There are three activation-shaped mechanisms:

1. `TenantRecord.enabled_departments` — tenant-level list in local tenant storage.
2. `TenantDepartmentLink` — local tenant-to-`app_scope` relationship with `pending`, `active`, or `blocked` state.
3. `ActivatedDept` — client store consuming a backend catalog endpoint, with status, catalog ID, frontend route, manager ID, and display metadata.

The activated-departments store is the strongest existing fit for the requested product behavior because it already models:

- tenant-specific activation;
- catalog identity;
- department code and name;
- status (`pending_manager`, `active`, `suspended`);
- manager assignment reference;
- frontend route;
- display order and UI metadata.

However, it is currently a client-facing integration and its authoritative backend/database implementation is outside or not fully visible in this repository. The relationship to local `TenantDepartmentLink`, `enabled_departments`, and the documented database `tenant_department_activations` table is **CANNOT CONFIRM**.

### 4.4 Module classification

| Concept | Classification | Finding |
|---|---|---|
| DSP module catalog | ADAPT | Exists in fragments, not one authoritative catalog |
| Tenant activation state | ADAPT | Multiple candidate stores exist |
| `activatedDepartments.ts` | KEEP / ADAPT | Best current foundation for tenant-visible modules |
| `InstalledAppScope` | KEEP as compatibility | Useful launch scope, not canonical module identity |
| `DEPT_DASHBOARD` | KEEP as fallback | Convert from source of truth to default route mapping |
| Hardcoded `DEPT_STRUCTURE` | REFACTOR | Should describe standard templates, not provision every tenant automatically |
| Module deletion when inactive | REPLACE by policy | Never delete global modules; deny tenant access by activation |
| Separate database/application per module | REJECT | Conflicts with current platform and target |

## 5. Sections Discovery

### 5.1 Current section sources

Sections are represented by:

- `admin_core.sections` in the database path.
- Legacy child departments in `workspace.departments` using `parent_id`.
- `.data/org-sections.json` created by the organization UI path.
- Hardcoded standard section arrays in the approval route and organization page.
- `section_id` on user records and role assignments.
- Section-level desktop launch metadata in `scripts/build-desktop-app.mjs`.

### 5.2 Current relationship

The intended relationship is:

```text
Tenant -> Department -> Section -> User assignment -> section_manager role
```

The actual relationship is distributed. A section may be identified by a database ID, a code such as `FIN-SEC-01`, a JSON-generated `sect-*` ID, or a hardcoded section ID from the approval bundle. The existing audit also documents that database sections were incomplete or empty in the inspected state. Current live state should be revalidated before execution.

### 5.3 Can standard sections be reused directly?

Yes, conceptually and operationally. The existing standard section lists can become immutable platform templates. The current issue is not the absence of standard sections; it is that they are represented in multiple places and the approval path returns credentials for sections without clearly provisioning canonical tenant-section records.

Recommended Phase 2 rule:

- A module has a platform-defined standard department template.
- The template has platform-defined standard section templates.
- Tenant activation creates or references tenant-scoped activation/availability records for those templates.
- No arbitrary tenant-created sections are introduced in this phase.
- Future custom sections remain a separate phase.

### 5.4 Section classification

| Element | Classification | Decision |
|---|---|---|
| Standard section definitions | KEEP / REFACTOR | Keep as platform templates, consolidate source later |
| `section_id` on user | KEEP for compatibility | Resolve through an assignment adapter |
| JSON-created sections | ADAPT / LEGACY | Read fallback only during transition |
| Tenant-specific arbitrary section creation | MISSING by design | Explicitly out of scope for Phase 2 |
| Section manager assignment | ADAPT | Use existing role assignment and credential flow with canonical section reference |

## 6. Users and Identity Relationship

### 6.1 Current relationship

The current practical relation is:

```text
Tenant
  -> auth user / SovereignUser
      -> tenant_id, tenant_code
      -> department_code
      -> section_id
      -> role
      -> employee_no for mobile-linked users
```

There is also an HR bridge:

```text
HR employee
  -> employee number
  -> position / position assignment
  -> mobile account or auth user
```

The current user model does not provide a universally canonical membership record. A user generally carries one direct department and section value, while organization role assignments and HR position lookup can provide additional or conflicting information.

### 6.2 Main issue

The target requires the system to know department and role from the account/access assignment rather than asking the user to choose after login. The current system already moves in that direction: login tokens include tenant and department, and mobile usernames are tenant/employee scoped. The issue is consistency, not a need to invent a new login model.

### 6.3 User classification

| Element | Classification | Decision |
|---|---|---|
| Signed identity and tenant claims | KEEP | Protected by Phase 1 boundary |
| `department_code` in user/token | KEEP / ADAPT | Compatibility projection of assignment |
| `section_id` in user/token | KEEP / ADAPT | Compatibility projection of section assignment |
| `role` in user/token | KEEP / ADAPT | Effective role projection, not sole source forever |
| Employee number | KEEP | Core mobile lookup key |
| HR employee record | KEEP | Preserve as employee source where used |
| User-to-unit assignment abstraction | MISSING | Needed as a read/resolution contract first |
| Multiple tenant memberships | CANNOT CONFIRM | Not required by target; do not add in Phase 2 without evidence |

## 7. Manager and Section Head Model

### 7.1 Current behavior

The system recognizes managers through several mechanisms:

- Explicit role values: `dept_manager`, `section_manager`, `supervisor`.
- `org-roles.json` assignments in `app/api/org/section-heads/route.ts`.
- `workspace.departments.manager_id` synchronization for department managers.
- HR position lookup in mobile login, including Arabic title matching for department/section manager roles.
- Pre-generated manager and section-head credentials in the owner approval route.
- Mobile reviewer role lists and manager endpoints.

### 7.2 Can the current system be reused?

Yes, with an adapter. The existing role names and credential generation are directly aligned with the requested actors. The adapter must make one assignment authoritative for workspace resolution and avoid using job-title text as the primary authorization decision.

Recommended precedence for manager identity:

```text
Verified account assignment
  > explicit department/section role assignment
  > existing user role projection
  > HR position inference only as a migration fallback
```

### 7.3 Important current conflict

The current approval route creates manager and section-head accounts for every `DEPT_STRUCTURE` entry. That means a new tenant can receive access identities for modules it did not request. This violates the target activation rule and must be treated as the main approval/provisioning adapter gap.

## 8. Dashboard and Workspace Discovery

### 8.1 Current selectors

The current dashboard is selected by a combination of:

- `getHomeRoute()` in `lib/rbac.ts`.
- `DEPT_DASHBOARD` mapping.
- `role`.
- `department_code`.
- `app_scope` and `launch_app`.
- `ROUTE_RULES`.
- `canAccessPathForScope()`.
- Activated department `frontend_route`.
- Pathname-specific dashboard hubs and static quick actions.

### 8.2 Can current dashboards become dynamic?

**Yes.** The dashboards themselves do not need to be rebuilt. The minimum viable transformation is a resolver/adapter that determines:

```text
verified tenant
  + active module
  + assigned department/section
  + role
  + permissions
  + permitted launch intent
  -> existing dashboard route/shell
```

Existing `getHomeRoute()` and `DEPT_DASHBOARD` can remain as compatibility fallbacks. Existing dashboards become implementations behind workspace records/manifests rather than being re-authored.

### 8.3 Current limitations

- Dashboard route identity is hardcoded.
- Department codes have global semantics.
- `app_scope` is a route filter and launch hint, not a complete activation check.
- Activated departments can provide dynamic routes, but fallback behavior uses code/name heuristics.
- No generic workspace manifest is confirmed.

### 8.4 Dashboard classification

| Element | Classification | Decision |
|---|---|---|
| Existing dashboard pages | KEEP | Reuse unchanged initially |
| `getHomeRoute()` | ADAPT | Make it consume resolved workspace context |
| `DEPT_DASHBOARD` | KEEP as fallback | Convert to default templates |
| `ROUTE_RULES` | KEEP / ADAPT | Preserve as compatibility route guard |
| `appScope.ts` | KEEP / ADAPT | Launch/navigation constraint only |
| Activated department routes | KEEP / ADAPT | Prefer stable module/catalog IDs over heuristics |
| Generic workspace resolver | MISSING | Add as a future composition layer |

## 9. Desktop Discovery

### 9.1 Current technology

- Electron runtime: `electron/main.js`.
- Electron Builder metadata: `package.json` and `scripts/build-desktop-app.mjs`.
- PWA install flow: `app/entry/page.tsx` and related entry pages.
- Tauri scripts/configuration exist, but the exact active production path for all Tauri artifacts is **CANNOT CONFIRM**.

### 9.2 Current behavior

The desktop build script defines separate artifacts for maintenance, corrosion, finance, admin affairs, materials, services, remote sensing, and section-level routes. The artifacts use the same remote `/entry` page and pass `app`, `scope`, and `redirect` launch parameters.

This means the current system is already one remote DSP platform with multiple scoped launchers. It is not multiple independent backends or databases, but it does produce multiple branded executables.

### 9.3 Can it become one `DSP.exe`?

Yes, without rebuilding desktop.

The desktop shell can continue to:

```text
DSP.exe
  -> /entry
  -> authentication
  -> verified tenant/user context
  -> workspace resolution
  -> existing dashboard route
```

The current launch scope should become optional intent only. After authentication, the server must resolve the permitted workspace from verified identity and activation. A stale or unauthorized launch scope must not grant access.

### 9.4 Desktop classification

| Element | Classification | Decision |
|---|---|---|
| Electron shell | KEEP | Already suitable for one product runtime |
| PWA | KEEP | Good deployment option for many users |
| Tauri path | KEEP / CANNOT CONFIRM | Preserve pending production-path confirmation |
| Scoped launch metadata | ADAPT | Keep as optional shortcut/profile metadata |
| Separate department executable list | REFACTOR | Stop treating it as the product model |
| New desktop rewrite | REPLACE? No | Not justified |

## 10. Mobile Discovery

### 10.1 Current employee registration/login flow

The current flow already supports most of the target:

```text
Tenant code + employee number + secret
  -> tenant lookup
  -> tenant-scoped employee username
  -> account/request lookup
  -> signed mobile token
  -> department and role context
  -> mobile experience
```

`app/api/auth/mobile/request-access/route.ts` accepts tenant code, employee number, name, secret, optional department code, phone, and device ID. It creates a tenant-scoped access request and notifies manager/admin roles.

`app/api/auth/mobile/access-requests/route.ts` lists tenant-scoped requests for reviewers. Approval can create/update a credential user with an assigned mobile role.

`app/api/auth/mobile/login/route.ts` uses tenant code and employee number, verifies the secret, and returns signed context including tenant, department, role, and mobile tab hints.

### 10.2 What is missing or weak

- The employee may currently submit `department_code` in the access request. The target says the system should determine department/section from the employee/account rather than user choice. The future adapter should validate requested department against an HR/assignment record or treat it as a proposed value requiring approval.
- The approval reviewer is role-list based and does not yet consistently enforce “authorized HR manager or approved institution authority” as a canonical policy.
- Mobile feature visibility is spread across endpoint-specific role arrays and team logic rather than one capability manifest.
- Flutter `ScopedHomeScreen` is currently a webview wrapper that injects localStorage/cookies and navigates to a desktop-like route. This does not yet equal a fully native employee task home. The extent to which the production mobile app uses an alternate native flow is **CANNOT CONFIRM**.
- Complete employee-to-HR record matching across all tenant data sources is **CANNOT CONFIRM**.

### 10.3 Mobile classification

| Element | Classification | Decision |
|---|---|---|
| Tenant code lookup | KEEP | Matches target employee entry |
| Employee number | KEEP | Existing tenant-scoped key |
| Access request store/API | KEEP / ADAPT | Add authoritative assignment validation |
| Manager approval endpoint | KEEP / ADAPT | Preserve flow, tighten reviewer policy through existing auth boundary |
| Signed mobile token | KEEP | Do not redesign Phase 1 auth |
| Existing mobile domain APIs | KEEP | Tasks, work orders, forms, attendance, reports, messages |
| Role arrays in endpoints | ADAPT | Gradually consume effective capabilities |
| Native employee capability manifest | MISSING | Useful future adapter, not a new mobile rewrite |

## 11. Gap Analysis

| Target requirement | Current state | Gap | Classification |
|---|---|---|---|
| Global DSP module catalog | Multiple definitions and routes | No single catalog source | REFACTOR |
| Tenant selects modules | Request type supports selection, live request route stores `[]` | Selection is not persisted reliably | ADAPT |
| Inactive module remains globally present | Module code/routes remain present | Access must be gated by tenant activation | ADAPT |
| Only selected modules provisioned | Approval provisions all `DEPT_STRUCTURE` entries | Major provisioning conflict | REFACTOR |
| Standard sections only | Standard arrays exist | Multiple IDs/sources and unclear canonical persistence | ADAPT |
| Tenant institution number | Tenant code and IDs exist | Clarify display number vs internal ID | ADAPT |
| Manager receives only assigned module access | Accounts generated for all modules | Credentials are over-provisioned | REFACTOR |
| Login determines department | Token/user fields carry department | Multiple sources can disagree | ADAPT |
| One DSP Desktop | One remote platform, many launchers | Unify release/profile model | ADAPT |
| Employee mobile workflow | Tenant code, employee number, request/approval/login exist | Department source and capabilities need normalization | ADAPT |
| One database/platform | Shared platform, multiple data sources | Persistence is fragmented | REFACTOR later; not Phase 2 rewrite |
| Phase 1 security remains fixed | Verified tenant boundary documented | Must preserve as release gate | KEEP |

## 12. Reuse Map

### KEEP

- Phase 1 verified tenant context and tenant isolation.
- `lib/auth-tokens.ts`, middleware, and `lib/authorize.ts`.
- Existing tenant ID/code concepts as compatibility values.
- Existing module routes and dashboard pages.
- `lib/rbac.ts`, `DEPT_DASHBOARD`, `ROUTE_RULES` as compatibility maps.
- `lib/appScope.ts` as launch/navigation filtering.
- `store/activatedDepartments.ts` as the strongest existing activation consumer.
- Standard department/section lists as platform templates.
- Existing manager and section-head role names.
- Existing mobile access request, approval, login, and field APIs.
- Flutter/mobile investment.
- Electron shell, PWA, and existing desktop web loading behavior.
- Existing operational modules: PIC, GIS, assets, work orders, HR, Finance, MINERVA, corrosion, satellite, and intelligence.

### ADAPT

- Onboarding request payload and persistence.
- Owner approval provisioning.
- `enabled_departments` and `TenantDepartmentLink` into one activation projection.
- Activated department catalog contract.
- User department/section/role fields as projections of assignment.
- Manager assignment adapter.
- Dashboard home route resolution.
- Mobile approval and capability calculation.
- Desktop launch scope handling.

### REFACTOR

- Multiple catalog/activation sources into one logical read contract.
- Hardcoded approval `DEPT_STRUCTURE` from “provision all” to “standard template selected by activation.”
- Organization JSON assignments behind a service/adapter.
- Global department-code semantics where a stable catalog/module ID is available.
- Static department executable list as the primary desktop distribution model.

### REPLACE

No replacement is currently justified. Do not replace Next.js, Flutter, Electron/Tauri, authentication, tenant isolation, or existing dashboards based on current evidence.

### MISSING

- Canonical module catalog contract.
- Canonical tenant-module activation decision.
- Standard department/section template contract.
- Provisioning package contract for only active modules.
- Workspace resolver contract.
- Effective assignment/capability projection.
- Institution number policy, if the business requires a number distinct from tenant code.

## 13. Conflict Map

### Conflict 1 — Selected departments are not persisted by the live request route

**CURRENT:** `app/api/onboarding/tenant-request/route.ts` inserts an empty `requested_departments` array.  
**CONFLICT:** The institution cannot reliably select modules during registration.  
**RECOMMENDED ADAPTER:** Extend the request contract to carry selected catalog IDs/scopes and persist them in the existing request record. Do not alter Phase 1 authentication.  
**FUTURE STATE:** Approval receives a verified request with explicit module selections.

### Conflict 2 — Approval provisions all modules

**CURRENT:** `DEPT_STRUCTURE` in the approval route contains all standard departments and sections; the loop creates managers and section heads for every entry.  
**CONFLICT:** A tenant receives identities for inactive modules.  
**RECOMMENDED ADAPTER:** Treat `DEPT_STRUCTURE` as standard templates and iterate only over approved selections.  
**FUTURE STATE:** Global templates remain available, while only active tenant-module records and their access bundles exist for the tenant.

### Conflict 3 — Activation has multiple representations

**CURRENT:** `enabled_departments`, `TenantDepartmentLink`, activated catalog response, and documented database activation concepts coexist.  
**CONFLICT:** A module can be active in one source and absent/inactive in another.  
**RECOMMENDED ADAPTER:** Define one logical `isModuleActive(verifiedTenant, moduleId)` contract and make current stores adapters behind it.  
**FUTURE STATE:** One authoritative activation decision, regardless of physical storage.

### Conflict 4 — Scope is confused with activation and authorization

**CURRENT:** `app_scope` controls launch and pathname filtering.  
**CONFLICT:** A user may appear to launch a module even when tenant activation or user permission does not allow it.  
**RECOMMENDED ADAPTER:** Use scope only as a requested launch intent; server-resolved activation and permissions decide access.  
**FUTURE STATE:** `DSP.exe` can start anywhere, then resolve one permitted workspace.

### Conflict 5 — Standard sections are duplicated

**CURRENT:** Approval route and organization UI define overlapping standard department/section arrays; database and JSON section records also exist.  
**CONFLICT:** Codes, names, and IDs may diverge.  
**RECOMMENDED ADAPTER:** Select one logical standard-template contract and expose compatibility mappings for existing IDs.  
**FUTURE STATE:** Phase 2 uses only platform-standard sections; custom section creation remains disabled/out of scope.

### Conflict 6 — Department can be supplied by the mobile requester

**CURRENT:** Mobile access request accepts an optional `department_code`.  
**CONFLICT:** The target says the account/assignment should determine department, not a free user choice.  
**RECOMMENDED ADAPTER:** Treat submitted department as a proposal; resolve or verify it against employee/HR data or manager approval.  
**FUTURE STATE:** Approved assignment is the only department source used for login context.

### Conflict 7 — Manager role is inferred from multiple sources

**CURRENT:** Explicit user role, JSON organization roles, DB manager ID, and HR position text can all identify management.  
**CONFLICT:** Different sources can produce different dashboard and approval behavior.  
**RECOMMENDED ADAPTER:** Establish explicit assignment precedence and retain HR inference only as a migration fallback.  
**FUTURE STATE:** Account assignment determines effective role; position remains HR information.

### Conflict 8 — Desktop packages imply separate applications

**CURRENT:** Build scripts generate department and section-specific artifacts.  
**CONFLICT:** This contradicts the desired single `DSP.exe` product experience and increases packaging drift.  
**RECOMMENDED ADAPTER:** Keep the shell and optional launch profiles, but ship one primary DSP Desktop product.  
**FUTURE STATE:** Authentication resolves tenant, department, role, permissions, workspace, and dashboard at runtime.

## 14. Required Changes (Design Scope Only)

The following are blueprint requirements, not changes executed in this phase:

1. Add selected module/catalog references to the onboarding request flow.
2. Define the platform module catalog and standard department/section template contract.
3. Make approval activate only selected modules.
4. Make activation status a server-side decision before module routes/navigation are exposed.
5. Create only manager/section-head access bundles for active modules.
6. Preserve inactive modules globally and do not delete module definitions.
7. Define one workspace-resolution adapter over existing routes.
8. Keep legacy `home_route`, `department_code`, `section_id`, and `app_scope` outputs for compatibility.
9. Make manager/section-head assignment explicit and tenant-scoped.
10. Treat mobile-submitted department as untrusted proposed data until resolved/approved.
11. Return mobile capability/task configuration from effective assignment and permissions.
12. Make desktop launch scope optional intent and keep the single runtime path.
13. Add parity tests before changing any module adoption path.

No Phase 2 requirement justifies changing authentication or tenant isolation.

## 15. Database Impact

### 15.1 No database change required for the first adapter stage

The first implementation stage can be designed as a read/write adapter over existing stores if the existing catalog/activation backend contract is confirmed. It should not begin with physical schema redesign.

Potentially reusable current fields/concepts:

- tenant ID and code;
- `enabled_departments`;
- onboarding `requested_departments`;
- activation code;
- tenant-module links;
- catalog ID, scope, department code, status, route, and manager reference;
- user tenant/department/section/role projections.

### 15.2 Database questions requiring confirmation

- Which table is authoritative for the live module catalog?
- Which table is authoritative for tenant activation?
- Does `/api/v1/catalog/tenant/{tenant_id}/activated-departments` read `tenant_department_activations` or an external backend store?
- Are standard sections already persisted per tenant, or only returned/provisioned as credential metadata?
- Which tenant ID type is accepted by each module backend?
- Are manager/section-head assignments transactionally connected to tenant and module activation?

All answers above are **CANNOT CONFIRM** from repository source alone unless the external database/backend is inspected through an approved read-only procedure.

### 15.3 Future database impact

A later persistence phase may need:

- one canonical module catalog;
- tenant-module activation records;
- standard template references for departments/sections;
- tenant-scoped assignments for managers and section heads;
- uniqueness constraints for tenant/module/section assignments;
- audit records for activation and assignment decisions.

This is a future design concern, not a migration to execute now.

## 16. Frontend Impact

### Registration

**ADAPT:** Add module selection to the existing onboarding form/request payload. Preserve existing organization/contact fields and request approval flow.

**Do not:** create per-department applications or delete unselected modules.

### Login

**KEEP:** Existing signed login/session flow and Phase 1 verified context.

**ADAPT:** After login, resolve active assignment and workspace. The user should not choose department manually. Existing `home_route` can remain the compatibility output.

### Dashboard

**KEEP:** Existing dashboard pages and shells.

**ADAPT:** Resolve their route from active tenant module + assigned department/section + role + permissions. `DEPT_DASHBOARD` remains a default mapping, not the tenant activation source.

### Organization

**ADAPT:** Use the existing organization page as a manager/assignment administration surface. In Phase 2, display standard departments/sections and active modules; do not introduce custom structure creation.

### Desktop

**KEEP:** Electron/PWA/Tauri shell investment.

**ADAPT:** Ship one main DSP desktop launcher. Preserve optional scope metadata only as a launch hint and resolve the actual workspace after authentication.

### Mobile

**KEEP:** Tenant code, employee number, access request, manager approval, signed mobile login, and existing task APIs.

**ADAPT:** Remove reliance on free department selection by validating it against assignment/HR/approval; calculate capabilities from approved context.

## 17. Authentication Impact

**Phase 1 Tenant Security remains unchanged.**

The Phase 2 design must use:

- the existing signed auth token/session;
- middleware-derived verified tenant and identity headers;
- existing `authorize()` behavior;
- existing tenant-scoped API boundaries;
- existing Phase 1 regression checks.

Module activation is an authorization/data-availability layer after verified tenant resolution. It is not a replacement for authentication, not a new token system, and not a client-side trust signal.

The following are explicitly prohibited in the future implementation:

- accepting tenant/module authority from localStorage;
- accepting `app_scope` as proof of activation;
- using an institution code alone as an authorization credential;
- adding a second tenant-isolation mechanism that bypasses Phase 1;
- changing the signed session contract without a separate approved phase.

## 18. Migration Strategy

### Stage 0 — Freeze and verify

- Treat Phase 1 as a release gate.
- Confirm live catalog and activation sources read-only.
- Confirm all standard module codes, scopes, section codes, and dashboard routes.
- Confirm the external catalog backend contract.

### Stage 1 — Read-only activation projection

- Compute a proposed tenant activation view from current `enabled_departments`, links, and catalog data.
- Compare it with current navigation and owner provisioning behavior.
- Produce discrepancies without changing data.

### Stage 2 — Registration/approval alignment

- Capture selected modules in the existing onboarding request.
- Approve only selected modules.
- Keep global standard templates intact.
- Generate access bundles only for selected modules.
- Preserve existing auth contracts and existing dashboard routes.

### Stage 3 — Workspace resolver adoption

- Resolve one workspace from verified identity, active module, assignment, role, and permissions.
- Keep `home_route` and `app_scope` compatibility outputs.
- Start with desktop/web login and dashboard bootstrap.
- Add clear denial behavior for inactive modules.

### Stage 4 — Mobile alignment

- Resolve employee assignment from approved account/HR/manager data.
- Keep current access-request and approval APIs.
- Add capability-based mobile response shaping.
- Test employee, supervisor, section head, and manager cases per tenant.

### Stage 5 — Desktop unification

- Keep one shell and one remote platform.
- Make scope-specific artifacts optional compatibility profiles.
- Validate that unauthorized launch parameters cannot bypass tenant/module checks.

### Stage 6 — Cleanup decision

- Only after parity and production evidence, decide whether to retire duplicate local activation stores or legacy organization JSON.
- No deletion or physical schema convergence should occur before a separate approved migration phase.

## 19. Implementation Phases (Future Work)

| Phase | Deliverable | Scope | Exit test |
|---|---|---|---|
| P2.1 | Catalog/activation contract | Read-only definitions and status mapping | Same tenant gets identical activation result across web, desktop, and API |
| P2.2 | Registration selection | Persist selected modules in existing onboarding request | Requested module list survives request/review |
| P2.3 | Selective provisioning | Provision only active module managers/sections | Inactive module creates no access bundle |
| P2.4 | Standard section projection | Use platform templates only | Section IDs/codes resolve consistently |
| P2.5 | Workspace resolver | Existing dashboards selected by verified context | Manager lands on correct existing dashboard |
| P2.6 | Mobile assignment alignment | Employee request/approval/login | Employee sees only approved mobile capabilities |
| P2.7 | DSP Desktop single runtime | One shell, optional launch intent | Same executable serves multiple departments safely |
| P2.8 | Legacy reconciliation | Decide future cleanup | No source is retired without parity evidence |

## 20. Risk Assessment

### High

- Existing approval route provisions all departments regardless of selection.
- Multiple activation representations can disagree.
- Tenant/user/department identity models are not fully unified.
- External catalog/backend behavior is not visible in this repository.
- Incorrect module gating could expose inactive tenant functionality.

### Medium

- Standard section identifiers may diverge between code, JSON, and database.
- Manager identity can be inferred from multiple sources.
- Global department codes and route mappings limit future catalog flexibility.
- Multiple desktop artifacts may continue to be treated as products.
- Mobile requester-supplied department values may not match authoritative HR assignment.

### Low

- Existing dashboards may require route aliases when catalog metadata changes.
- PWA, Electron, and Flutter clients may receive context at different times during rollout.

### Not a Phase 2 risk requiring redesign

- Phase 1 tenant isolation/authentication. It is a stable foundation and must remain unchanged.
- Existing GIS, PIC, asset, work-order, HR, Finance, and MINERVA modules. They should be adopted progressively, not rewritten.

## 21. Final Recommendation

**Yes: the target model can be implemented over the current DSP without rebuilding DSP.**

Recommended path:

1. Keep the existing platform module implementations and dashboards.
2. Use the existing activated-department/catalog direction as the foundation, after confirming its authoritative backend source.
3. Treat `enabled_departments` and tenant activation links as compatibility inputs to one activation decision.
4. Convert the approval route from “provision all hardcoded departments” to “provision only selected standard modules.”
5. Reuse standard department/section templates; do not introduce custom organizational structure in this phase.
6. Add a workspace resolver over existing dashboard routes.
7. Keep one DSP Desktop runtime and treat scope as launch intent only.
8. Preserve the current mobile request/approval/login flow and adapt its assignment source/capabilities.
9. Keep Phase 1 authentication and tenant isolation exactly as the security boundary.

### Bottom line

The required architecture is an **activation and composition alignment**, not a DSP rewrite:

```text
KEEP platform modules
KEEP Phase 1 security
ADAPT tenant activation
ADAPT selective provisioning
ADAPT assignment resolution
ADAPT dashboard selection
ADAPT mobile capabilities
ADAPT desktop launch
REFACTOR only the composition layer
```

## Evidence and Limits

- Graphify was queried for tenant onboarding, activation, catalog, standard sections, manager roles, dashboards, desktop, and mobile relationships.
- Direct review covered `lib/tenant-store.ts`, `lib/tenant-activation.ts`, onboarding request/approval routes, activated department store, organization routes/UI, RBAC/app scope, mobile request/approval/login, Flutter scoped home, and desktop packaging.
- The existing Phase 1 final status was treated as authoritative for the closed tenant-security boundary.
- The external Python backend, complete live database contents, and exact active Tauri production path are **CANNOT CONFIRM** from this repository-only discovery.

**STOP CONDITION:** This document is an architecture blueprint only. No implementation has been started.
