# DSP Organization & Workspace Master Assessment

**Mode:** Read-only architecture consultation
**Date:** 2026-08-20
**Implementation status:** No source code, database, migrations, authentication, tenant security, middleware, API, UI, Flutter, Electron/Tauri, dashboard, department, section, role, permission, or production-data changes were made.

## 1. Executive Summary

DSP can support the requested business model without a DSP rewrite. The repository already contains most of the product ingredients:

- Tenant and institution onboarding concepts.
- Signed authentication and a Phase 1 verified tenant-security boundary.
- A standard-department vocabulary and multiple dashboard/module routes.
- `app_scope` launch and route-scoping behavior.
- Tenant activation-shaped data in `enabled_departments`, `TenantDepartmentLink`, and the activated-departments catalog consumer.
- Standard department/section definitions.
- Manager, section-head, supervisor, employee, and mobile access-request flows.
- Existing dashboard shells and operational modules.
- Electron/PWA/Tauri-related single-platform delivery paths.
- Flutter and Next.js mobile experiences with employee task workflows.

The requested model is therefore technically practical as an **activation and workspace-composition alignment**. The principal gap is not missing dashboards or missing modules. It is the absence of one authoritative decision that connects:

```text
verified tenant
+ active platform module
+ assigned department/section
+ effective role
+ permissions/data scope
-> workspace
```

### Final decision

**OPTION B — Recommended incremental architecture.**

A minimal adaptation would work for a limited pilot, but it would preserve the current ambiguity. A major redesign is not supported by repository evidence and would create unnecessary risk to Phase 1, PIC, GIS, assets, work orders, HR, Finance, MINERVA, mobile, and existing dashboards.

The most important future correction is selective provisioning: onboarding must persist the institution's selected modules, and approval must provision access only for those active modules. Global DSP modules and standard templates must remain present and must never be deleted for tenants that did not select them.

## 2. What DSP Already Has

### Platform and security

- Next.js App Router application under `app/`.
- API route families under `app/api/`.
- Shared authorization through `lib/authorize.ts`.
- Role and route registry in `lib/rbac.ts`.
- Permission provider seam and hardcoded active permission map in `lib/permissions.ts`.
- Signed token utilities in `lib/auth-tokens.ts`.
- Middleware verification and derived `x-verified-*` request context.
- Phase 1 documented tenant isolation tests and limitations.

### Tenant and onboarding

- Local tenant record and request types in `lib/tenant-store.ts`.
- Tenant IDs, tenant codes, organization names, status, contact email, and enabled departments.
- Tenant request and owner approval concepts.
- Activation-code generation in `lib/tenant-activation.ts`.
- Database-oriented onboarding routes using `auth_tenant_requests` and `auth_tenants`.

### Departments, modules, and activation

- Standard scopes in `lib/appScope.ts`: corrosion, maintenance, admin-affairs, finance, materials, services, remote-sensing, and all.
- Department codes and dashboard mappings in `lib/rbac.ts`.
- Hardcoded standard department/section templates in approval and organization UI paths.
- `store/activatedDepartments.ts` consuming `/api/v1/catalog/tenant/{tenant_id}/activated-departments`.
- `ActivatedDept` fields for catalog ID, department code, display data, status, manager reference, route, and order.
- Local activation/link concepts with `pending`, `active`, and `blocked` states.

### Users and organizational roles

- `SovereignUser` with tenant, department, section, role, job title, employee-related credentials, and status.
- HR employee/position concepts and employee numbers.
- Explicit role values for founder, admin, department manager, section manager, supervisor, employee, and member.
- `org-roles.json` assignment path and organization APIs.
- Department-manager database synchronization attempt through `workspace.departments.manager_id`.

### Existing experiences

- Admin gateway, GM office, command center, department hubs, GIS engineering workspace, asset intelligence, PIC, work orders, HR, Finance, corrosion, satellite, MINERVA, and other dashboards.
- Mobile request, approval, login, attendance, tasks, work orders, checklists, reports, notifications, messages, and field-team flows.
- Electron shell that loads the same remote `/entry` platform route.
- PWA entry/install behavior.
- Tauri scripts/configuration, with exact production usage **CANNOT CONFIRM**.

## 3. What the Target Business Model Requires

The target does not require tenant-specific software products or arbitrary tenant-defined departments.

It requires:

```text
DSP global module catalog
  -> tenant selects modules during onboarding
  -> tenant activation records
  -> standard department templates and standard sections
  -> assignments for managers, section heads, and employees
  -> server-resolved role, permissions, and data scope
  -> one workspace in web/Desktop or mobile
```

### Required distinctions

| Concept | Meaning |
|---|---|
| Platform module | A capability that exists in DSP globally |
| Tenant activation | Whether a tenant may use a module |
| Department assignment | Which active department a user belongs to |
| Section assignment | Which standard section scopes the user |
| Role | What type of authority the user has |
| Permission/capability | What operation the user may perform |
| Workspace | The configured experience composed from authorized context |
| Dashboard | A rendered view inside a workspace |
| Access code | A provisioning/login aid, never the authorization authority |

Non-selected modules remain in the DSP platform. They are inactive for that tenant, do not receive usable access bundles, and must be rejected server-side when requested.

## 4. Current Tenant Architecture

### 4.1 Tenant creation paths

The repository contains more than one tenant creation path:

1. `app/api/onboarding/tenant-request/route.ts` inserts a public request into `auth_tenant_requests`.
2. `app/api/onboarding/tenant-requests/[id]/approve/route.ts` uses owner authentication, creates an `auth_tenants` record, creates users, and updates the request.
3. `lib/tenant-store.ts` contains JSON-based `submitTenantRequest()`, `approveTenantRequest()`, and tenant lookup functions.
4. Other auth routes use tenant lookup and user storage paths that are not fully identical to the local JSON path.

### 4.2 Current tenant identifiers

The system uses:

- Internal tenant `id`.
- Human-facing tenant `code`.
- Organization name.
- Generated activation code.
- Additional database tenant models documented in the existing organization audit.

The internal `id` should remain the stable relationship and authorization identifier. The tenant `code` can serve as the institution code/number for human login if its uniqueness, format, and lifecycle are confirmed. The activation code should not be treated as a substitute for verified identity or tenant authorization.

### 4.3 Current onboarding conflict

The live public request route validates organization/contact fields but currently writes `requested_departments` as an empty array. This means the repository has a request type capable of carrying selected departments, while the active route does not reliably persist the selection.

### 4.4 Current approval conflict

The live owner approval route contains `DEPT_STRUCTURE` for all standard scopes and creates manager and section-head credentials for every entry. It does not currently implement “selected modules only.” It also creates credential metadata for sections even where canonical tenant-section persistence is not confirmed.

### 4.5 Tenant classification

| Element | Classification | Evidence/decision |
|---|---|---|
| Internal tenant ID | KEEP | Existing identity boundary and relationships |
| Tenant code | KEEP / ADAPT | Suitable institution code candidate |
| Organization name/contact fields | KEEP | Existing onboarding data |
| `enabled_departments` | ADAPT | Existing activation projection, not yet unified |
| Tenant activation code | ADAPT | Provisioning aid; not an authorization source |
| JSON tenant store | ADAPT / LEGACY | Preserve behind compatibility until source of truth is confirmed |
| `auth_tenants` | KEEP for transition | Existing live approval/auth path |
| Duplicate tenant database models | REFACTOR later | Do not physically converge in this consultation |

## 5. Current Department Architecture

### 5.1 Departments/modules represented

The repository represents or routes through at least these domains:

- Finance: `FIN`, `finance`.
- Procurement/materials/assets: `PROC`, `ASSET`, `materials`.
- Administrative affairs/HR: `HR`, `admin-affairs`.
- Maintenance/engineering/technical support: `MAINT`, `ENG`, `maintenance`.
- Operations/control center: `OPS`, `CTRL`.
- Projects/planning: `PROJ` and project-control routes.
- GIS/remote sensing: `GIS`, `remote-sensing`.
- Corrosion: `CORR`, `corrosion`.
- Services/intelligence/analytics: `IT`, `INTEL`, `services`.
- Fleet, contracts, communications, documentation, legal, and other route-level domains.

The exact commercial catalog, including the final name, description, common/specialized classification, and one canonical ID per module, is **CANNOT CONFIRM**. The codebase contains multiple route and code vocabularies rather than one definitive catalog file.

### 5.2 Current department definition sources

- `lib/appScope.ts`: install scopes, route prefixes, and keyword visibility logic.
- `lib/rbac.ts`: department codes, route rules, and `DEPT_DASHBOARD`.
- Approval route `DEPT_STRUCTURE`.
- Organization UI `DEFAULT_DEPARTMENTS`.
- Activated department catalog response and `ActivatedDept` type.
- Database concepts documented as `platform_department_catalog` and tenant activation tables.
- Local tenant `enabled_departments` and `TenantDepartmentLink`.
- Static dashboard quick-action/navigation lists.

### 5.3 Current activation architecture

There are three activation-shaped layers:

1. `TenantRecord.enabled_departments`.
2. `TenantDepartmentLink` keyed by tenant and normalized `app_scope`, with trust state.
3. `ActivatedDept` from the tenant catalog API, containing catalog identity, status, manager reference, display metadata, and route.

`store/activatedDepartments.ts` is the closest existing fit to the target because it already distinguishes global catalog metadata from tenant-specific activated status. However, its authoritative backend source and exact relation to the local link store and documented database activation table are **CANNOT CONFIRM**.

### 5.4 Department classification

| Element | Classification | Decision |
|---|---|---|
| Existing module implementations | KEEP | Reuse dashboards and APIs |
| Existing app scopes | KEEP / ADAPT | Use as compatibility launch scopes |
| Activated-department consumer | KEEP / ADAPT | Best activation integration point |
| Static department catalog fragments | REFACTOR | Consolidate into one logical catalog contract |
| `DEPT_DASHBOARD` | KEEP as fallback | Default route map, not activation authority |
| Department deletion for inactive tenants | REPLACE by policy | Never delete global modules |
| Custom tenant department creation | DO NOT ADD | Outside current target phase |

## 6. Current Section Architecture

### 6.1 Section sources

Sections currently appear in:

- `admin_core.sections` database queries.
- Legacy child rows in `workspace.departments` using `parent_id`.
- `.data/org-sections.json`.
- `DEPT_STRUCTURE` standard section arrays.
- `DEFAULT_SECTIONS` in the organization UI.
- User `section_id` and organization-role assignments.
- Section-level desktop launch metadata.

### 6.2 Relationships

The intended relation is:

```text
Tenant -> active standard department -> standard section -> assignment -> section head/employee
```

The actual relation is distributed among database IDs, section codes, generated JSON IDs such as `sect-*`, and hardcoded IDs such as `FIN-SEC-01`. Multiple sources can therefore represent the same logical section.

The current database contents and whether every standard section is persisted for every tenant are **CANNOT CONFIRM** from repository source alone. Existing audit evidence indicates incomplete/empty section data in at least one inspected state.

### 6.3 Target decision on sections

Use existing standard sections only for this phase. Treat them as platform templates. Do not introduce arbitrary tenant-defined sections. Future custom sections should be a separate controlled phase.

### 6.4 Section classification

| Element | Classification | Decision |
|---|---|---|
| Standard section definitions | KEEP / REFACTOR | Preserve as templates and reconcile duplicate definitions |
| `section_id` compatibility field | KEEP / ADAPT | Project from assignment context |
| JSON-created sections | ADAPT / LEGACY | Compatibility read fallback only |
| Section-head role | KEEP / ADAPT | Reuse explicit role and assignment path |
| New section types | MISSING by design | Not required for this phase |

## 7. Current User / Employee Architecture

### 7.1 User record

`lib/user-store.ts` defines `SovereignUser` with:

- user ID, email, name, status;
- tenant ID, tenant code, organization name;
- role and founder/admin flags;
- `department_code` and `section_id`;
- `job_title`;
- username/password and activation fields.

This is a useful compatibility projection but not a full assignment model.

### 7.2 Employee record

HR employee records and employee numbers are used by mobile login, manager lookup, and organization assignment flows. Mobile usernames are generated from tenant code and employee number. HR position assignments may also be consulted to infer manager status.

The complete, universal relation between every auth user, HR employee, and mobile credential user is **CANNOT CONFIRM**. The repository clearly contains a practical bridge, but also multiple user/employee stores.

### 7.3 Current relation

```text
Tenant
  -> auth user / employee-linked user
      -> tenant_id / tenant_code
      -> department_code
      -> section_id
      -> role
      -> employee_no
      -> job_title / HR position
```

The target can use this relation initially if the fields are treated as server-resolved projections of an assignment rather than as client-selected values.

### 7.4 User classification

| Element | Classification | Decision |
|---|---|---|
| Signed identity | KEEP | Phase 1 stable foundation |
| Employee number | KEEP | Required mobile lookup key |
| Tenant code login | KEEP | Existing mobile model matches target |
| User department/section fields | ADAPT | Compatibility projection |
| User role field | ADAPT | Effective role projection |
| HR employee/position records | KEEP | Reuse as employee source and fallback bridge |
| General assignment context | MISSING | Add as a logical resolver contract first |

## 8. Current Role / Permission Architecture

### 8.1 Active role model

`lib/rbac.ts` defines the role hierarchy:

```text
founder > admin > dept_manager > section_manager > supervisor > employee > member
```

`lib/permissions.ts` maps roles to permissions and applies department-domain gates for areas such as corrosion, GIS, satellite, and extraction.

### 8.2 Other role sources

- Signed role claims.
- Derived user role cookies used by route middleware.
- `org-roles.json` assignments.
- HR position-title inference in mobile login.
- Endpoint-specific mobile reviewer/manager role arrays.
- Relational roles/permissions/user_roles documented in the existing audit but not confirmed as the active reviewed authorization provider.

### 8.3 Target compatibility

The requested department manager, section head, and employee model is compatible with current role labels. The conflict is source consistency: a job title, JSON assignment, user field, HR lookup, and token can potentially disagree.

Recommended future rule:

```text
verified account assignment
  -> effective department/section role
  -> permission/capability evaluation
  -> data scope
```

HR position text should not be the primary authorization source; it can remain a migration fallback.

### 8.4 Role/permission classification

| Element | Classification | Decision |
|---|---|---|
| Existing role names | KEEP | Directly match target actors |
| Hardcoded permission provider | KEEP / ADAPT | Preserve compatibility first |
| `PermissionProvider` interface | KEEP | Natural future provider seam |
| Department-domain permission gates | KEEP / ADAPT | Preserve until capability parity exists |
| Mobile role arrays | ADAPT | Gradually consume effective permissions |
| Relational RBAC model | CANNOT CONFIRM / REFACTOR later | Confirm live usage before choosing it |
| Job-title authorization inference | REFACTOR | Fallback only |

## 9. Current Dashboard Architecture

### 9.1 Current selection signals

Dashboard experience currently depends on:

1. `getHomeRoute()`.
2. `DEPT_DASHBOARD`.
3. role.
4. department code.
5. section-related values in some paths.
6. `app_scope` and `launch_app`.
7. `ROUTE_RULES`.
8. `canAccessPathForScope()`.
9. activated department `frontend_route`.
10. pathname prefixes and static dashboard/navigation lists.

### 9.2 Reusability

Existing dashboards can remain intact. A resolver can select the current route/shell after verified context is available:

```text
verified tenant
+ active tenant module
+ assigned department/section
+ effective role
+ permissions
+ authorized launch intent
-> existing dashboard route
```

`getHomeRoute()` and `DEPT_DASHBOARD` should become compatibility/default mappings rather than the complete workspace model.

### 9.3 Conflict

The current route tree encodes department semantics globally. `app_scope` is a launch/navigation filter, and some visibility uses keyword matching against names/codes/routes. This is not sufficient as a canonical activation or authorization model, but it is sufficient as a compatibility layer.

### 9.4 Dashboard classification

| Element | Classification | Decision |
|---|---|---|
| Existing dashboard pages | KEEP | No rebuild required |
| `getHomeRoute()` | ADAPT | Consume resolved workspace context |
| `DEPT_DASHBOARD` | KEEP as fallback | Default route templates |
| `ROUTE_RULES` | KEEP / ADAPT | Existing route protection compatibility |
| `appScope.ts` | KEEP / ADAPT | Launch intent and navigation constraint only |
| Generic workspace resolver | MISSING | Needed as composition layer |

## 10. Current Mobile Architecture

### 10.1 Existing flow

The current mobile API supports:

```text
Tenant code + employee number + secret
  -> tenant lookup
  -> tenant-scoped username/account
  -> password verification
  -> signed token
  -> tenant + department + role context
  -> mobile tabs and APIs
```

`request-access` creates a tenant-scoped request and can notify manager/admin roles. `access-requests` lists and reviews requests with tenant checks. Approval can create/update a credential user. Mobile login returns tenant, department, role, and tab hints.

### 10.2 Existing mobile functions

- Tasks/work orders.
- Attendance and team status.
- Checklists/forms.
- Fault reports.
- Monitoring readings.
- Parts requests.
- Completion reports and approvals.
- Work-order chat.
- Circulars/notifications.
- Corrosion and control-center team flows.

These align closely with the employee mobile target.

### 10.3 Mobile gaps

- Access request accepts an optional `department_code` supplied by the requester. The target requires assignment resolution rather than free department selection.
- Reviewer eligibility is spread across role arrays and does not fully express a canonical HR-manager/authorized-manager policy.
- Feature visibility is distributed across endpoint-specific role checks and team logic.
- Flutter `ScopedHomeScreen` is a webview wrapper injecting session context and loading a web route. Whether every production mobile mode follows this path is **CANNOT CONFIRM**.
- Complete employee-to-HR matching across all data sources is **CANNOT CONFIRM**.

### 10.4 Mobile classification

| Element | Classification | Decision |
|---|---|---|
| Tenant code | KEEP | Matches target |
| Employee number | KEEP | Matches target |
| Access request/approval | KEEP / ADAPT | Existing flow is reusable |
| Signed mobile session | KEEP | Do not redesign |
| Existing mobile APIs | KEEP | Preserve domain investment |
| Requester-selected department | ADAPT | Treat as proposal/verification input |
| Role arrays | ADAPT | Add effective capability projection |
| Native organization/workspace model | MISSING | Consume future context without Flutter rewrite |

## 11. Current Desktop Architecture

### 11.1 Technology and packaging

- Electron runtime in `electron/main.js`.
- Electron Builder configuration in `package.json`.
- `scripts/build-desktop-app.mjs` defines department and section launch profiles.
- PWA entry/install behavior exists.
- Tauri scripts/configuration exist; exact active production use is **CANNOT CONFIRM**.

### 11.2 Current behavior

Department-specific and section-specific builds all load the same remote `/entry` route with `app`, `scope`, and `redirect` metadata. This is one platform with multiple scoped/branded launchers, not separate backends or databases.

### 11.3 Target compatibility

One `DSP.exe` is technically practical without a desktop rewrite:

```text
DSP.exe
  -> /entry
  -> authenticated session
  -> verified tenant/user context
  -> workspace resolver
  -> existing dashboard
```

The launch scope should be treated as optional intent. It must not override server-resolved tenant activation, assignment, role, or permission.

### 11.4 Desktop classification

| Element | Classification | Decision |
|---|---|---|
| Electron shell | KEEP | Suitable single runtime |
| PWA | KEEP | Suitable deployment option |
| Tauri | KEEP / CANNOT CONFIRM | Preserve until production path is confirmed |
| Launch profiles | ADAPT | Optional shortcut metadata |
| Many department executables as product model | REFACTOR | One primary DSP Desktop distribution |
| Desktop rewrite | REPLACE: no | Not justified |

## 12. Current Onboarding / Registration Architecture

### 12.1 Current public request

`app/api/onboarding/tenant-request/route.ts` validates organization name, contact name, email, and phone, then inserts into `auth_tenant_requests`.

The route currently inserts an empty `requested_departments` JSON value. This is the most direct conflict with the target catalog-selection onboarding experience.

### 12.2 Current owner approval

`app/api/onboarding/tenant-requests/[id]/approve/route.ts`:

- verifies platform-owner authentication;
- retrieves a pending request;
- generates tenant ID/code/activation code;
- inserts the tenant into `auth_tenants`;
- creates the first admin user;
- iterates through `DEPT_STRUCTURE`;
- creates every department manager and section-head credential bundle;
- updates request status and returns provisioning data.

The route currently behaves like “provision the complete platform department set,” not “activate only selected modules.”

### 12.3 Local tenant-store path

`lib/tenant-store.ts` has a closer conceptual model:

- request includes `requested_departments`;
- approval accepts `enabled_departments`;
- tenant stores `enabled_departments`;
- activation code is generated;
- tenant-module links can be pending/active/blocked.

But the relation between this local path and the live database approval path is not confirmed as one active source of truth.

### 12.4 Classification

| Element | Classification | Decision |
|---|---|---|
| Existing request fields/contact flow | KEEP | Reuse |
| Department selection data type | ADAPT | Persist selected catalog references |
| Owner approval | ADAPT / REFACTOR | Selective provisioning only |
| Platform owner role | KEEP | Remains ultimate platform admin |
| All-department credential generation | REFACTOR | Generate only for activated modules |
| Existing activation code | ADAPT | Provisioning aid, never authorization authority |

## 13. Current Database Relationships

Database schemas and migrations are not fully tracked in this repository. The following is based on direct route usage and the existing read-only identity/organization audit.

```text
Tenant
├── auth_users / JSON user records
├── auth_tenants / JSON tenant records
├── public.users / public.tenants relational model [active usage not confirmed]
├── workspace.departments
│   └── parent-child legacy section representation
├── admin_core.departments
│   └── admin_core.sections
├── hr_core.employees
│   └── hr_core.positions / position assignments
├── role/permission/user-role relational tables [active usage not confirmed]
├── tenant activation/catalog concepts
└── operational records: projects, sites, assets, work orders, teams, reports
```

### 13.1 Relationship assessment

| Concept | Current evidence | Relationship assessment |
|---|---|---|
| Tenant | `auth_tenants`, JSON, separate relational concepts | Duplicate tenant identity models |
| User | `auth_users`, JSON, relational users | Multiple user sources |
| Employee | HR employee number and mobile-linked user | Practical bridge, not universal canonical relation |
| Department | workspace/admin_core/JSON/defaults/catalog | Multiple department sources |
| Section | admin_core/workspace child/JSON/hardcoded templates | Multiple IDs and persistence paths |
| Role | token/user/org JSON/HR inference/relational tables | Multiple authority candidates |
| Permission | hardcoded map plus relational design | Hardcoded provider active in reviewed path |
| Activation | enabled list/tenant links/catalog API/database concept | No confirmed single authority |
| Workspace | dashboard routes/app scopes/GIS workspace/catalog route | No generic workspace entity/manifest confirmed |
| Assignment | user fields/org JSON/manager ID/HR position | No confirmed universal assignment contract |

### 13.2 Database impact conclusion

No physical database redesign is required for the first safe adapter stage. A later persistence phase may need a canonical catalog, tenant-module activation records, standard template references, assignment records, and audit records. Do not create tables, migrate data, or alter schema in this consultation.

## 14. Current Frontend Relationships

| Signal | Current use | Classification |
|---|---|---|
| Verified tenant headers | Server authorization context in reviewed Phase 1 paths | SAFE / KEEP |
| Signed role/department claims | Context for authorization and route selection | SAFE when verified / ADAPT as projection |
| `tenant_id` localStorage | Client compatibility/session plumbing | LEGACY / NON-AUTHORITATIVE |
| `X-Tenant-ID` client header | Client request plumbing in some paths | NON-AUTHORITATIVE; Phase 1 boundary must control |
| `app_scope` cookie/localStorage | Launch and navigation filtering | DYNAMIC intent, not authorization |
| `user_role` / `user_dept` cookies | Middleware/client route compatibility | Derived compatibility values |
| `department_code` | User/token/route/mobile context | Dynamic value with hardcoded semantics |
| `section_id` | User/org assignment/token context | Partial dynamic context |
| `DEPT_DASHBOARD` | Role/department route map | HARDCODED fallback |
| pathname prefixes | Route access and workspace identity | HARDCODED |
| `frontend_route` | Activated catalog route | Dynamic candidate |
| keyword scope matching | Department visibility | LEGACY / HEURISTIC |
| static quick actions | Dashboard navigation | HARDCODED |

### Current login-to-experience chain

```text
credentials
  -> tenant/user lookup
  -> signed token/session
  -> verified middleware context
  -> role/department/app_scope route gates
  -> hardcoded or catalog route
  -> dashboard/mobile APIs
```

The missing logical stage is a server-side workspace/assignment resolver between verified identity and experience selection.

## 15. Current API Relationships

### Tenant/onboarding APIs

- `/api/onboarding/tenant-request` submits an institution request.
- `/api/onboarding/tenant-requests` and approval routes serve platform-owner review/provisioning.
- Auth tenant/user routes create or look up identity records.

### Organization APIs

- `/api/org/departments` reads departments/sections from tenant-filtered database and local sources and can create departments.
- `/api/org/section-heads` reads/writes organization roles, synchronizes manager data, updates mobile role projections, and can create JSON sections.
- `/api/org/employees` provides employee candidates for organization assignment.

### Catalog/activation API

- `/api/v1/catalog/tenant/{tenant_id}/activated-departments` is consumed by `store/activatedDepartments.ts`.
- Exact server/backend source, activation table, and authoritative semantics are **CANNOT CONFIRM**.

### Mobile APIs

- `/api/auth/mobile/request-access` creates tenant-scoped employee access requests.
- `/api/auth/mobile/access-requests` reviews requests.
- `/api/auth/mobile/login` authenticates tenant code + employee number + secret.
- Manager, attendance, checklist, fault, monitoring, parts, approval, team, and chat routes consume the resulting tenant/role/department context.

### Authorization relationship

Reviewed protected API paths use the Phase 1 verified context and `authorize()`. Any future activation check must be layered after verified tenant resolution and before module data/action access.

## 16. Conflicts

Each conflict is stated in the requested format.

### Conflict A — Duplicate tenant sources

**CURRENT SYSTEM:** JSON tenant storage, `auth_tenants`, and separate relational tenant concepts.
**TARGET CONCEPT:** One institution/tenant boundary across the platform.
**CONFLICT:** A tenant ID/code may not join consistently across every module.
**SEVERITY:** High.
**REUSE POSSIBILITY:** High; preserve the current verified tenant boundary and IDs during transition.
**REQUIRED CHANGE:** Define a logical tenant-context adapter and source precedence.
**RISK:** Incorrect mapping can cause missing records or scope mistakes.
**RECOMMENDED MIGRATION APPROACH:** Read-only reconciliation first; defer physical convergence.

### Conflict B — Duplicate department/module sources

**CURRENT SYSTEM:** `appScope`, `DEPT_DASHBOARD`, `DEPT_STRUCTURE`, UI defaults, catalog API, tenant lists, and database concepts.
**TARGET CONCEPT:** One standard DSP department catalog with tenant activation.
**CONFLICT:** No confirmed canonical catalog.
**SEVERITY:** High.
**REUSE POSSIBILITY:** High; existing scope/code/template data is valuable.
**REQUIRED CHANGE:** Define one logical catalog contract and map legacy identifiers.
**RISK:** Different names/codes can activate or route different features.
**RECOMMENDED MIGRATION APPROACH:** Inventory and parity projection before choosing physical authority.

### Conflict C — Onboarding selection is not persisted by the live request route

**CURRENT SYSTEM:** Request route writes `requested_departments` as an empty array.
**TARGET CONCEPT:** Institution selects catalog departments before registration completes.
**CONFLICT:** Selection cannot reliably reach approval.
**SEVERITY:** High.
**REUSE POSSIBILITY:** High; existing request field/type can carry the data.
**REQUIRED CHANGE:** Pass validated catalog IDs/scopes into the current request record.
**RISK:** Approval may fall back to all modules or no modules.
**RECOMMENDED MIGRATION APPROACH:** Add request/read parity checks before selective provisioning.

### Conflict D — Approval provisions every module

**CURRENT SYSTEM:** Approval loops over all hardcoded `DEPT_STRUCTURE` entries.
**TARGET CONCEPT:** Only selected modules receive active access bundles.
**CONFLICT:** Unselected modules receive manager/section-head credentials.
**SEVERITY:** Critical business-model conflict; high access risk.
**REUSE POSSIBILITY:** High; use the existing structure as standard templates.
**REQUIRED CHANGE:** Filter provisioning by approved active module selection.
**RISK:** Existing assumptions may expect all manager accounts to exist.
**RECOMMENDED MIGRATION APPROACH:** Create a dry-run provisioning projection and test selected/unselected cases.

### Conflict E — Activation has multiple state stores

**CURRENT SYSTEM:** `enabled_departments`, tenant links, activated catalog response, and documented database activation concepts.
**TARGET CONCEPT:** One server decision for module availability.
**CONFLICT:** Sources can disagree.
**SEVERITY:** High.
**REUSE POSSIBILITY:** High; existing `ActivatedDept` is a strong response model.
**REQUIRED CHANGE:** One `isModuleActive` logical contract.
**RISK:** UI may hide a module while API still permits it, or vice versa.
**RECOMMENDED MIGRATION APPROACH:** Compare all sources read-only and select precedence before writes.

### Conflict F — Standard sections have duplicate IDs and storage paths

**CURRENT SYSTEM:** Database sections, workspace child departments, JSON sections, and hardcoded IDs.
**TARGET CONCEPT:** Use existing standard sections consistently.
**CONFLICT:** One logical section can have multiple representations.
**SEVERITY:** High.
**REUSE POSSIBILITY:** High; retain standard names/codes/templates.
**REQUIRED CHANGE:** Standard-template mapping and compatibility ID resolution.
**RISK:** Section-head data scope may not match dashboard/employee records.
**RECOMMENDED MIGRATION APPROACH:** Produce a section-code/ID reconciliation report before adoption.

### Conflict G — User department/section fields are direct and singular

**CURRENT SYSTEM:** `SovereignUser.department_code` and `section_id` are direct fields.
**TARGET CONCEPT:** Server resolves assignment from identity and organizational assignment.
**CONFLICT:** Multiple assignments/history are not represented and other stores can disagree.
**SEVERITY:** Medium/High.
**REUSE POSSIBILITY:** High as compatibility projections.
**REQUIRED CHANGE:** Logical assignment resolver, not immediate schema replacement.
**RISK:** Changing source precedence can move users to a different workspace.
**RECOMMENDED MIGRATION APPROACH:** Read-only resolver and parity logs first.

### Conflict H — Manager role has multiple inference paths

**CURRENT SYSTEM:** explicit role, org JSON, manager ID, HR position text, and mobile role arrays.
**TARGET CONCEPT:** Authorized assignment determines manager/section-head workspace.
**CONFLICT:** Role decisions can differ by client/path.
**SEVERITY:** High.
**REUSE POSSIBILITY:** High; explicit roles and assignments already exist.
**REQUIRED CHANGE:** Precedence contract; HR title only fallback.
**RISK:** Incorrect approvals or over-broad dashboards.
**RECOMMENDED MIGRATION APPROACH:** Compare role sources for real users without changing assignments.

### Conflict I — Dashboard routes encode product identity

**CURRENT SYSTEM:** `DEPT_DASHBOARD`, pathname rules, static quick actions, app scopes.
**TARGET CONCEPT:** One DSP application resolves a workspace dynamically.
**CONFLICT:** A route can be mistaken for activation or authorization.
**SEVERITY:** Medium.
**REUSE POSSIBILITY:** Very high; existing routes are usable as implementations.
**REQUIRED CHANGE:** Workspace resolver above existing route map.
**RISK:** Route aliases and redirect loops during transition.
**RECOMMENDED MIGRATION APPROACH:** Preserve route outputs and introduce resolver behind `home_route`.

### Conflict J — `app_scope` overlaps with module identity

**CURRENT SYSTEM:** Scope controls launch and route visibility.
**TARGET CONCEPT:** Module activation and server permissions control availability.
**CONFLICT:** Scope may look like a department access key.
**SEVERITY:** High security/design boundary.
**REUSE POSSIBILITY:** High as launch intent.
**REQUIRED CHANGE:** Explicitly separate scope intent from activation/authorization.
**RISK:** Client-supplied scope bypass assumptions.
**RECOMMENDED MIGRATION APPROACH:** Keep Phase 1 verified context authoritative and reject inactive module access server-side.

### Conflict K — Mobile requester can propose department

**CURRENT SYSTEM:** Mobile access request accepts optional `department_code`.
**TARGET CONCEPT:** System resolves employee department/section from account/approval/HR context.
**CONFLICT:** User input can be mistaken for assignment.
**SEVERITY:** Medium/High.
**REUSE POSSIBILITY:** High; preserve field as proposal or remove later in a scoped phase.
**REQUIRED CHANGE:** Verify proposal against assignment/HR or authorized manager approval.
**RISK:** Employee lands in the wrong mobile scope.
**RECOMMENDED MIGRATION APPROACH:** Store proposal separately in the request decision and derive login fields from approved data.

### Conflict L — Desktop has many scoped build profiles

**CURRENT SYSTEM:** Department/section artifacts have separate package metadata.
**TARGET CONCEPT:** One DSP Desktop/PWA application.
**CONFLICT:** Distribution model implies separate products.
**SEVERITY:** Medium.
**REUSE POSSIBILITY:** Very high; same remote application is already loaded.
**REQUIRED CHANGE:** Make one primary runtime and optional shortcut profiles.
**RISK:** Existing users may depend on named shortcuts.
**RECOMMENDED MIGRATION APPROACH:** Keep compatibility profiles while publishing one unified installer.

### Conflict M — Workspace is not a confirmed generic entity

**CURRENT SYSTEM:** GIS workspace state, dashboard shells, app scopes, and catalog routes use the word/workspace differently.
**TARGET CONCEPT:** Workspace determines dashboard, navigation, widgets, capabilities, data scope, and actions.
**CONFLICT:** No confirmed reusable workspace manifest/resolver.
**SEVERITY:** Medium.
**REUSE POSSIBILITY:** High; existing shells become workspace implementations.
**REQUIRED CHANGE:** Define a logical workspace contract without replacing existing pages.
**RISK:** Configuration could be confused with authorization.
**RECOMMENDED MIGRATION APPROACH:** Resolve workspace only after verified identity, activation, assignment, role, and permissions.

### Conflict N — Relational RBAC may be dormant beside code RBAC

**CURRENT SYSTEM:** Hardcoded permissions are active in reviewed authorization; relational role tables are documented but live usage is not confirmed.
**TARGET CONCEPT:** One permission model drives all clients.
**CONFLICT:** Potential drift.
**SEVERITY:** High.
**REUSE POSSIBILITY:** CANNOT CONFIRM until live usage is verified.
**REQUIRED CHANGE:** Establish one effective provider later, with parity tests.
**RISK:** Permission changes can diverge by route/client.
**RECOMMENDED MIGRATION APPROACH:** Do not switch providers in the organization phase; inventory and compare first.

## 17. Reusable Components

### KEEP unchanged initially

- Phase 1 tenant isolation and verified authentication/session boundary.
- `middleware.ts`, `lib/auth-tokens.ts`, and `lib/authorize.ts` behavior covered by Phase 1.
- Existing API contracts and tenant-scoped operational routes.
- Existing dashboard pages and shells.
- GIS, PIC, Asset 360, work orders, HR, Finance, corrosion, satellite, intelligence, and MINERVA.
- Flutter/mobile APIs and current mobile domain functions.
- Electron/PWA/Tauri investment.
- Existing role names and permission definitions as compatibility behavior.

### KEEP behind adapters

- `lib/tenant-store.ts` tenant/request types.
- `enabled_departments`.
- `TenantDepartmentLink`.
- `store/activatedDepartments.ts` and `ActivatedDept` response shape.
- `DEPT_DASHBOARD` and `getHomeRoute()`.
- `ROUTE_RULES` and `appScope`.
- Standard department/section templates.
- `org-roles.json` during transitional read compatibility.
- Mobile access-request and approval stores.

## 18. Missing Components

1. One logical platform module catalog contract.
2. One logical tenant-module activation decision.
3. Catalog metadata for description, common/specialized classification, normal users, and standard sections, if not present in the external catalog.
4. Onboarding selection persistence in the live request path.
5. Selective provisioning contract.
6. Standard department/section template-to-tenant mapping.
7. Explicit tenant-scoped user assignment resolver.
8. Effective role/permission/data-scope context shared by web, desktop, and mobile.
9. Workspace manifest/resolver above existing routes.
10. A defined approval policy for employee onboarding: HR manager, department manager, section head, or configured combination.
11. One primary DSP Desktop distribution profile.
12. Reconciliation evidence for database/catalog sources.

No new physical organization tables should be created until the source-of-truth inventory is approved.

## 19. Recommended Target Architecture

```text
DSP Platform Catalog
  -> standard module definitions
  -> standard department templates
  -> standard section templates

Verified Tenant Context
  -> active module decision
  -> tenant assignment lookup
  -> department / section
  -> effective role
  -> permissions and data scope
  -> workspace resolver

Workspace Resolver
  -> existing desktop/web dashboard route
  -> existing mobile capabilities and task surface
  -> navigation/widget/action configuration
```

### Recommended semantic model

- **Tenant:** institution/security boundary.
- **Platform module:** globally available DSP capability.
- **Tenant activation:** tenant subscription/availability state.
- **Department:** platform-standard module organizational context.
- **Section:** standard child context where the module defines one.
- **Assignment:** server-side relation between user/employee and active department/section/role.
- **Role:** authority class.
- **Permission/capability:** allowed operation.
- **Data scope:** tenant, department, section, team, assigned asset/project, or record scope.
- **Workspace:** composed experience, not an authorization replacement.
- **Dashboard:** rendered view inside a workspace.

This is better than treating department names, routes, or app scopes as identity.

## 20. Recommended Onboarding Flow

```text
1. Load DSP standard module catalog
2. Show name, description, common/specialized status, normal users, sections, dashboard summary
3. Institution selects modules
4. Persist validated module IDs/scopes in existing onboarding request
5. Collect institution/contact data
6. Platform owner reviews request and selected modules
7. Create tenant and institution code using existing tenant identity path
8. Activate only selected modules
9. Attach standard department/section templates only for active modules
10. Generate manager/section-head provisioning bundle only for active modules
11. Email institution contact the tenant code and relevant access information
12. Leave unselected global modules intact but inactive/unavailable
```

The access information should identify intended context, but the server must still resolve verified identity, tenant, assignment, role, permissions, and activation before access.

## 21. Recommended Manager Login Flow

```text
DSP Desktop/PWA
  -> account or approved access credential
  -> signed authentication/session
  -> Phase 1 verified tenant/identity context
  -> active assignment lookup
  -> active tenant-module check
  -> department + section + role + permissions
  -> workspace resolver
  -> existing department dashboard
```

A manager must not manually choose Finance, Maintenance, HR, GIS, or Corrosion after login. A launch profile may request a scope, but the server must reject it if it is not compatible with the verified assignment and active tenant module.

### Manager workspace behavior

- Department manager: department data scope and manager capabilities.
- Section head: section data scope plus permitted inherited capabilities.
- Employee using desktop, if allowed: limited workspace or redirect to mobile-oriented experience.
- Platform owner: platform administration context, not a tenant department shortcut.

## 22. Recommended Employee Mobile Flow

```text
Tenant/institution code
  -> employee number
  -> credential or activation request
  -> tenant-scoped employee lookup
  -> HR/approved assignment verification
  -> request sent to configured authorized reviewer
  -> approval/rejection
  -> signed mobile login
  -> tenant + department + section + role + assignment + permissions
  -> employee mobile capabilities
```

The current mobile request can accept a proposed department, but the proposed value must not become authoritative merely because it came from the device. Approved assignment/HR/manager context must determine the final department and section.

The mobile surface should expose existing functions according to effective capabilities:

- tasks;
- work orders;
- notifications;
- forms/checklists;
- attendance;
- fault/field reports;
- assigned assets/projects;
- approvals when authorized;
- messages and team functions.

Flutter should consume the future context/capability response; it should not be redesigned in this phase.

## 23. Recommended Desktop Strategy

### Recommendation

Use **one DSP Desktop product** backed by the same DSP platform, with PWA as an alternative and optional launch profiles for managed shortcuts.

### Why

- Electron already loads the same remote `/entry` application.
- Current department-specific builds are launch profiles over one platform, not independent products.
- One runtime reduces release/version drift.
- Managers still receive focused department experiences through server-resolved workspaces.
- PWA is appropriate where installation control is not required.

### Required boundary

A desktop launch parameter is an intent signal only. It is never proof of tenant activation, role, or permission.

## 24. Recommended Workspace Strategy

A workspace should be resolved, not trusted from the browser:

```text
verified identity
+ verified tenant
+ active module
+ assignment
+ role
+ permissions
+ data scope
-> workspace manifest
```

A workspace manifest may contain:

- existing dashboard route/shell;
- allowed navigation items;
- widget composition;
- allowed module capabilities;
- data scope labels;
- permitted actions;
- mobile capability subset;
- desktop launch metadata.

It must not replace `authorize()`, route authorization, or tenant-scoped data queries.

Existing dashboards should be treated as workspace implementations. `DEPT_DASHBOARD` and `getHomeRoute()` remain fallback mappings until a resolver has parity.

## 25. Security Model

### Stable Phase 1 boundary

Phase 1 Tenant Context / Tenant Isolation is stable and must not be redesigned in this work.

Future organization/workspace context must be derived from:

```text
verified authenticated identity
+ verified tenant context
+ server-side assignment
+ server-side module activation
+ role/permission evaluation
+ data-scope enforcement
```

### Never authoritative

- localStorage `tenant_id`;
- client `X-Tenant-ID`;
- query-string `tenant_id`;
- request-body `tenant_id`;
- arbitrary tenant cookie;
- client role;
- client department;
- client section;
- desktop launch scope;
- activation code alone.

### Authorization layering

```text
Authentication
  -> verified tenant context
  -> tenant-module activation
  -> assignment and role
  -> permission/capability
  -> data scope
  -> workspace/navigation
```

Workspace visibility is a consequence of authorization. It must not be used as authorization itself.

## 26. Migration Strategy

### Stage 0 — Freeze and verify

- Use `DSP_PHASE1_FINAL_STATUS.md` as a security release gate.
- Confirm live catalog and activation source read-only.
- Confirm module codes, scope aliases, section codes, dashboard routes, and tenant ID formats.
- Confirm external catalog/Python backend contract.

### Stage 1 — Read-only activation projection

- Compare `enabled_departments`, tenant links, catalog response, and database activation concepts.
- Produce discrepancies without writes.
- Produce module and section code/ID reconciliation.

### Stage 2 — Onboarding alignment

- Persist selected module catalog references in the existing onboarding request.
- Keep contact/owner approval flow.
- Do not change authentication or tenant isolation.

### Stage 3 — Selective provisioning

- Treat existing department structures as standard templates.
- Provision only selected modules and their standard sections.
- Generate manager/section-head bundles only for active modules.
- Verify inactive modules produce no usable access bundle.

### Stage 4 — Workspace resolver

- Introduce a read/resolution adapter.
- Preserve existing `home_route`, department, section, role, and scope outputs.
- Route manager/section-head users to existing dashboards.
- Deny inactive module access server-side.

### Stage 5 — Mobile assignment/capability adoption

- Keep current request/approval/login APIs.
- Validate proposed department against approved assignment/HR data.
- Resolve employee mobile capabilities from effective context.
- Test employee, supervisor, section head, department manager, and HR reviewer cases.

### Stage 6 — One desktop runtime

- Publish one primary DSP Desktop/PWA entry.
- Keep old scoped profiles temporarily for compatibility.
- Verify launch intent cannot bypass activation or permissions.

### Stage 7 — Legacy reconciliation

- Decide whether to retire duplicate JSON/catalog/activation sources only after parity evidence.
- Do not delete tables/files or migrate data in this consultation.

## 27. What Must NOT Be Changed

- Phase 1 tenant isolation.
- Signed authentication/session contract.
- Middleware verification and verified tenant headers.
- `authorize()` security boundary.
- Existing tenant-scoped API contracts during initial adoption.
- Existing dashboards and dashboard implementations.
- Existing departments and standard sections as source material.
- Existing roles and permissions during the first adapter stage.
- Flutter/mobile architecture and existing mobile domain APIs.
- Electron/Tauri/PWA foundations.
- Database records, tables, schemas, and migrations.
- GIS, PIC, Asset 360, work orders, HR, Finance, MINERVA, corrosion, satellite, and intelligence functionality.
- Existing production data.

## 28. Risks

### High

- Current approval provisioning creates all department manager/section-head bundles instead of selected modules only.
- Current onboarding request route does not reliably persist selected modules.
- Activation authority is duplicated and may disagree.
- Duplicate tenant/user/department sources can cause wrong context resolution.
- Incorrect module gating could expose inactive tenant functionality.
- External backend/catalog enforcement is not inspectable from this repository.

### Medium

- Standard section IDs/codes may diverge between templates, JSON, and database.
- Manager role can be inferred from multiple sources.
- Global department-code semantics constrain future catalog evolution.
- Mobile department proposal may be confused with approved assignment.
- Multiple desktop profiles may remain operationally necessary during rollout.
- Relational RBAC usage and parity are not confirmed.

### Low

- Existing dashboard route aliases may be needed.
- Clients may receive context at slightly different rollout times.
- Existing local JSON compatibility may complicate multi-instance deployment.

## 29. Complexity Estimate

| Workstream | Estimate | Reason |
|---|---:|---|
| Read-only catalog/activation reconciliation | Low/Medium | Existing concepts are identifiable |
| Onboarding selection alignment | Low/Medium | Existing request field/type exists; live route needs alignment |
| Selective provisioning | Medium/High | Approval currently provisions all bundles |
| Standard section reconciliation | Medium | Multiple IDs/sources |
| Assignment/context adapter | Medium/High | Crosses auth, HR, roles, and organization records |
| Workspace resolver over existing dashboards | Medium | Existing route maps are reusable |
| Mobile capability adoption | Medium | Existing APIs can remain |
| One desktop runtime/profile strategy | Low/Medium | Same remote platform already exists |
| Physical database convergence | High | Duplicate schemas/types/external consumers |
| Full DSP rewrite | Not justified | No evidence requires it |

## 30. Recommended Implementation Order

1. Freeze Phase 1 tenant-security and authentication behavior as release gates.
2. Perform read-only inventory of live module catalog and activation authority.
3. Reconcile standard department/section codes and IDs.
4. Define one logical catalog/activation contract without creating tables.
5. Align onboarding request persistence with selected catalog modules.
6. Change the future approval design to selective provisioning only.
7. Add read-only assignment/context resolution and compare it with current user/token fields.
8. Add workspace resolution over existing dashboard routes.
9. Adopt workspace context in web/desktop bootstrap while preserving legacy outputs.
10. Adopt approved assignment and capability resolution in mobile APIs/Flutter consumption.
11. Consolidate desktop distribution toward one primary DSP runtime.
12. Reassess legacy stores and physical schema only after parity and production evidence.

## 31. Explicit CANNOT CONFIRM Items

- Exact live source of truth for the module catalog.
- Exact live source of truth for tenant activation.
- Whether the activated-departments endpoint reads the documented activation table or an external backend store.
- Complete current database row contents and all tenant/module/section relationships at this exact date.
- Complete relationship between `auth_tenants`, `public.tenants`, and all downstream tenant IDs.
- Whether every standard section is canonically persisted for every tenant.
- Complete universal relation between auth users, HR employees, and mobile credential users.
- Complete approval policy for HR manager versus department/section manager in every tenant.
- Complete external Python backend enforcement of forwarded activation, role, and actor context.
- Exact active production Tauri path and whether it is used alongside Electron.
- Whether every Flutter production mode uses the reviewed webview/scoped-home path.
- Whether relational RBAC tables are active in any unreviewed route family.
- Full repository-wide authenticated behavior for every legacy route and client.
- Whether the business requires a separate immutable institution number distinct from tenant code.

## Final Recommendation

**OPTION B — Recommended incremental architecture.**

The target is practical over the current DSP platform because the platform already has the required modules, standard sections, tenant context, role vocabulary, dashboards, mobile workflows, and single-platform desktop shell. The safe path is to add a compatibility/composition layer and align onboarding/approval with selective activation.

Do not rewrite DSP. Do not create per-department applications or databases. Do not redesign Phase 1 security. Do not create custom tenant department hierarchies in this phase.

```text
KEEP existing platform and security
ADAPT onboarding and activation
SELECTIVELY provision active modules
REUSE standard sections
RESOLVE assignments server-side
REUSE existing dashboards
USE one DSP Desktop/PWA
ADAPT mobile capabilities
REFACTOR only the composition layer
```

**STOP CONDITION:** This is a discovery and architecture consultation artifact only. No implementation has been started.
