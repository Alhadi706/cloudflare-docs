# DSP Organization & Workspace Architecture Assessment

**Phase:** Consultation / Discovery only  
**Date:** 2026-08-19  
**Scope:** Tenant, organization structure, users, roles, dashboards, mobile, desktop, database relationships, and future migration direction.  
**Change policy:** No source code, database, migrations, UI, or runtime behavior were modified during this assessment.

## 1. Executive Summary

DSP is already a multi-tenant operational platform with substantial reusable capabilities: signed session authentication, tenant-aware API boundaries, role/departement routing, GIS, assets, PIC, work orders, HR, Finance, MINERVA, mobile field workflows, and desktop/PWA packaging.

The proposed target concept is **directionally compatible**, but it is not the current canonical model. The present system contains several parallel representations:

- Tenant: `auth_tenants`/JSON auth storage and a separate relational `public.tenants` model.
- User: JSON `SovereignUser`, live `auth_users`, relational `public.users`, and HR employee records.
- Organization: `workspace.departments`, `admin_core.departments/sections`, local JSON sections, and hardcoded defaults.
- Role: JWT/session role, hardcoded RBAC/permissions, org-role JSON assignments, mobile role inference, and a dormant relational RBAC model.
- Workspace: dashboard routes, `app_scope`, activated-department catalog data, GIS workspace state, and separately packaged desktop scopes.

**Overall classification: B — needs medium modifications, with one focused redesign of the organization/authorization composition layer.** A full rewrite of Next.js, Flutter, authentication, or the database is not justified by the evidence.

The central recommendation is to preserve the current tenant/auth/module foundations and introduce a **canonical organization context contract** above them. That contract should resolve, for each signed-in user and tenant: memberships, organizational units, assignments, effective role, permissions, data scope, and workspace manifest. Existing dashboards and APIs can then be progressively adapted to consume this context.

The target should not be “one dashboard per department” as a separate application. It should be **one DSP product with tenant-configured workspaces**, optionally launched through scoped desktop shortcuts or PWA entry points.

## 2. Current Architecture

### 2.1 Runtime shape

- Next.js 14 application with App Router under `app/`.
- API routes under `app/api/`, with shared authorization in `lib/authorize.ts` and role/routing definitions in `lib/rbac.ts`.
- Signed auth token/session flow in `lib/auth-tokens.ts`, `middleware.ts`, and client session helpers.
- A Python backend is reached through proxy routes for several operational domains. Its complete internal authorization cannot be confirmed from this repository.
- Local JSON storage remains present for users, tenants, organization roles, and sections in `.data/`.
- PostgreSQL is used by several route families, but schemas and migrations are not tracked in this repository.
- Flutter mobile client exists under `flutter_dsf/`; a large mobile-oriented Next.js experience also exists under `app/m/`.
- Electron packaging is present, and Tauri configuration/scripts are present in the repository. Desktop builds can be produced for department and section scopes.

### 2.2 Current security foundation

The current Phase 1 status documents that reviewed tenant boundaries now derive tenant context from verified middleware/session context and that cross-tenant PIC checks passed. This foundation should be treated as stable. The older `DSP_IDENTITY_ORGANIZATION_AUDIT.md` contains pre-Phase-1 findings and must not be read as the current status for those specific security defects.

### 2.3 Current architectural character

The project is a working platform assembled from several generations of features. It is not a clean greenfield organization platform, but it has enough stable module surfaces to support incremental composition. The principal architectural issue is not lack of functionality; it is lack of a single canonical organizational context shared by login, API authorization, navigation, dashboards, mobile, and desktop launch.

## 3. Current Organization Model

### 3.1 Tenant / institution

The application treats the institution as the tenant concept in many operational paths. User records carry `tenant_id`, `tenant_code`, and `organization_name`. `lib/tenant-store.ts` and auth routes also expose tenant lookup and onboarding behavior.

The existing audit documents these competing database concepts:

- `public.auth_tenants` — live auth-oriented tenant records.
- `public.tenants` — relational tenant records referenced by some workspace/RBAC tables.
- JSON tenant files under `.data/`.
- Additional registry/activation concepts such as `institution_registry`, `institution_relationships`, `platform_department_catalog`, and `tenant_department_activations`.

The audit reports type and identity differences between these models and no single verified bridge. **CANNOT CONFIRM:** the complete current row-level contents of the external database in this consultation; the counts and relationships below are taken from the existing read-only audit document and should be revalidated before implementation.

### 3.2 Departments and sections

Current representations include:

1. `workspace.departments`, including legacy parent/child department rows.
2. `admin_core.departments` and `admin_core.sections`.
3. `.data/org-sections.json` for sections created by the current UI path.
4. `DEPT_STRUCTURE`/default arrays in onboarding or UI code.
5. `org-roles.json`, which assigns people to department/section codes.
6. Activated department catalog data fetched through `/api/v1/catalog/tenant/{tenant_id}/activated-departments`.

`app/api/org/departments/route.ts` currently reads tenant-filtered departments and sections from more than one source, then merges them with local JSON. This is safer than the historical unfiltered implementation, but it remains a multi-source merge rather than a canonical organization service.

`app/dashboard/admin-gateway/org-structure/page.tsx` contains predefined departments and sections and can seed them when none exist. This makes the page a provisioning mechanism as well as a management UI, and means organization shape can still be influenced by application defaults.

### 3.3 Divisions, units, branches, positions, teams

- Teams exist in mobile field and control-center flows and are operational groups, not a general organization-unit model.
- `job_title` exists on user records.
- HR position tables and position assignments are consulted by mobile login to infer manager roles when necessary.
- No confirmed canonical general-purpose `Position` entity connects tenant, organizational unit, user assignment, and permissions across all modules.
- Divisions, branches, and generic units are not confirmed as first-class, consistently used entities. **CANNOT CONFIRM** a complete repository-wide model for them.

## 4. Current User Model

### 4.1 User and employee are separate concepts

The current system mixes:

- Auth/user identity: `SovereignUser` in `lib/user-store.ts`, JSON records, and `auth_users` routes.
- HR employee identity: `hr_core.employees` and employee numbers.
- Mobile credential identity: usernames generated from tenant code and employee number.
- Relational identity: `public.users`, documented as separate from the live auth path.

The link between a mobile employee number and HR records is practical but not a universal domain relationship. The same person can therefore be represented by multiple records and identifiers.

### 4.2 Current user attributes

`SovereignUser` includes:

- `tenant_id` / `tenant_code`.
- `organization_name`.
- `role`.
- `department_code`.
- `section_id`.
- `job_title`.
- Founder/admin flags.
- Username/password and activation fields.

This is sufficient for a basic one-tenant, one-department context, but it is not a flexible membership model. There is no confirmed general N:M user-to-tenant or user-to-unit membership contract.

### 4.3 Managers and heads

- `dept_manager`, `section_manager`, and `supervisor` are role values.
- `org-roles.json` stores assignments with employee number, department code, section ID, assigner, and timestamp.
- `workspace.departments.manager_id` may be synchronized for department managers.
- Mobile login may infer manager status from HR department records and position names.

This is a useful transitional model, but role, position, appointment, and organizational membership are currently partially conflated.

## 5. Current Role / Permission Model

### 5.1 Active authorization path

The active path is primarily code-driven:

- Role hierarchy in `lib/rbac.ts`: founder, admin, dept_manager, section_manager, supervisor, employee, member.
- Permission map in `lib/permissions.ts`.
- Department-domain gates such as `CORR`, `GIS`, `ENG`, and `MAINT`.
- Route restrictions in `ROUTE_RULES`.
- Middleware route checks plus route-level `authorize()` checks.

Permissions are computed from role, with optional department gating. The `PermissionProvider` interface deliberately leaves room for a future DB/config provider.

### 5.2 Parallel or legacy authorization sources

- JWT/session role claims.
- `user_role` and `user_dept` cookies used for frontend middleware routing.
- `org-roles.json` assignments.
- HR position lookup in mobile login.
- Mobile role values and manager-role arrays.
- Relational `roles`, `permissions`, and `user_roles` tables documented in the older audit but not confirmed as the active authorization source.
- `app_scope`, which narrows navigable paths but is not itself a permission system.

### 5.3 Assessment

The current model is adequate for coarse RBAC and department gating. It is not adequate as the sole long-term model for configurable institutions because it assumes globally meaningful role names and department codes. A tenant may define a different structure or use the same role label with a different operational scope.

The future model should distinguish:

- **Position:** what the person is appointed as.
- **Role:** a reusable permission bundle.
- **Assignment/membership:** where and when the person holds that position/role.
- **Permission:** an atomic capability.
- **Data scope:** tenant, unit, section, team, asset, project, or assigned-record scope.

## 6. Current Dashboard Model

### 6.1 What determines the dashboard

Dashboard selection currently depends on several signals:

1. Login response and `home_route` computed by `getHomeRoute()`.
2. `role` and `department_code`.
3. Hardcoded `DEPT_DASHBOARD` mapping.
4. `app_scope` / `launch_app` from localStorage and cookies.
5. `ROUTE_RULES` and `canAccessPathForScope()`.
6. Pathname prefixes.
7. Activated department catalog data and optional `frontend_route`.
8. Some hardcoded dashboard hub arrays and quick actions.

This is not a single `User + Unit + Role + Permissions -> Workspace` resolver yet.

### 6.2 Reusable current components

- `getHomeRoute`, `canAccessRoute`, and `DEPT_DASHBOARD` provide a workable transition layer.
- `appScope.ts` provides launch scoping and route allowlists.
- `activatedDepartments.ts` provides a tenant-level activated department feed and route fallback.
- Existing shells such as admin gateway, GIS engineering workspace, command center, and department hubs can become workspace implementations.

### 6.3 Main limitation

The route is often the identity of the product experience. Department meaning is encoded in route names, code constants, and keyword matching. `isDepartmentVisibleForScope()` uses code/category/name/route heuristics. This is convenient for compatibility, but fragile for arbitrary tenant-configured organizations.

## 7. Current Mobile Model

### 7.1 Clients

- Flutter client contains auth session, login, scoped home, and mobile screens.
- Next.js mobile experience exists under `app/m/` with mobile API routes under `app/api/auth/mobile/`.

### 7.2 Employee experience

Mobile login requires tenant code, employee number, and secret. It resolves a tenant, finds a generated tenant-scoped username, verifies credentials, and creates a signed token containing tenant, employee, department, and role context.

The current mobile domain includes:

- Tasks and work orders.
- Attendance and team status.
- Checklists.
- Fault reports.
- Monitoring readings.
- Parts requests.
- Approval and completion reports.
- Work-order chat.
- Circulars and notifications.
- Corrosion and control-center teams.

This aligns strongly with the target employee experience.

### 7.3 How mobile decides what to show

Visibility is currently determined by a mixture of:

- Signed role and department context.
- Arrays such as `MANAGER_ROLES`, `SUPERVISOR_ROLES`, and reviewer roles.
- Team membership files/lookups.
- Presence of a corrosion team.
- Endpoint-specific checks.
- Department query parameters for manager views.

This is functional but not yet a generic workspace manifest. A future mobile home should be driven by effective permissions and assignments, with team/department as data scope rather than hardcoded feature families.

## 8. Current Desktop Model

### 8.1 Technology

- Electron runtime in `electron/main.js`.
- Electron Builder packaging in `package.json` and `scripts/build-desktop-app.mjs`.
- Tauri-related scripts/configuration are also present. The exact active production path for every Tauri artifact is **CANNOT CONFIRM**.
- PWA installation is also supported from the web entry experience.

### 8.2 Current packaging behavior

The desktop build script defines separate launch metadata for:

- Maintenance.
- Corrosion.
- Admin affairs.
- Finance.
- Materials.
- Services.
- Remote sensing.
- Multiple section-level apps.

Each package points to the same `/entry` route with `app`, `scope`, and `redirect` parameters. Electron then loads the same remote DSP web application and activates a scope. Therefore these are best understood as **multiple branded/scoped launchers over one platform**, not separate backend applications.

### 8.3 Assessment of “one program per institution”

The current implementation technically supports a single DSP web platform and multiple scoped launchers. It does not currently model a tenant-configured desktop app where every tenant can define arbitrary workspaces without code-level app metadata.

## 9. Database Relationships

The following relationship map is based on the existing read-only database audit plus current route usage. Database schema files/migrations are not tracked in this repository.

```text
Tenant
├── auth_users / users
├── workspace.departments
│   └── legacy child departments via parent_id
├── admin_core.departments
│   └── admin_core.sections
├── hr_core.employees
│   └── hr_core.position_assignments -> hr_core.positions
├── roles -> permissions / user_roles   [relational model]
├── project/site memberships
└── activated department/catalog concepts
```

### 9.1 Documented tables and status

| Concept | Documented sources | Relationship quality | Assessment |
|---|---|---:|---|
| Tenant | `auth_tenants`, `tenants`, JSON tenant store | Mixed | Duplicate identity models |
| Auth user | `auth_users`, JSON users | Weak/direct tenant field | Live path is flat and tenant-bound |
| Relational user | `public.users` | FK to relational tenants | Appears separate from live auth path |
| Department | `workspace.departments`, `admin_core.departments` | Partial tenant FK/columns | Duplicate department concepts |
| Section | `admin_core.sections`, workspace child rows, JSON | Partial | Multiple sources and IDs |
| Employee | `hr_core.employees`, mobile user records | Partial | Employee number is an important bridge |
| Position | `hr_core.positions`, assignments | Partial | Used for mobile role inference |
| Role | code map, org JSON, relational roles | Mixed | No single active source |
| Permission | code map, relational permissions | Mixed | Code map is active in reviewed path |
| Workspace | workspace schema, GIS stores, route shells | Unclear | No confirmed generic workspace entity |
| Dashboard | routes/components/catalog frontend route | Route/config based | No generic dashboard manifest confirmed |
| Team | JSON field/control-center stores, backend APIs | Operational | Not a general organization unit |

### 9.2 Missing/weak relationships

- No confirmed canonical `organization_unit` table/model spanning department, section, branch, team, and future unit types.
- No confirmed generic membership table for user-to-tenant or user-to-unit assignments.
- No confirmed effective-dated assignment model.
- No confirmed relation from a workspace manifest to unit, role, permissions, and data scope.
- Position and role are not consistently separated.
- The relational RBAC model and live code RBAC are not confirmed to be connected.

## 10. Frontend Relationships and Classification

| Signal | Locations/pattern | Classification | Meaning |
|---|---|---|---|
| Signed tenant context | `middleware.ts`, `authorize.ts`, auth token routes | SAFE / DYNAMIC | Server authorization source in reviewed Phase 1 paths |
| `tenant_id` in localStorage | client/session compatibility paths | LEGACY / NON-AUTHORITATIVE | Must not determine server authorization |
| `app_scope` cookie/localStorage | `appScope.ts`, entry, dashboard, middleware | DYNAMIC but scope-only | Launch/navigation filter, not tenant permission |
| `user_role` cookie | middleware and client session synchronization | LEGACY-COMPATIBLE / RISKY | Used for route UX; should remain derived from verified session |
| `user_dept` cookie | middleware route checks | LEGACY-COMPATIBLE / RISKY | Coarse department route gate |
| `department_code` | user model, JWT, route rules, mobile APIs | DYNAMIC value / HARDcoded semantics | Current primary organizational scope |
| `section_id` | user model, org roles, token claims | PARTIAL | Present but not universal in authorization |
| `job_title` | user model, invite UI, HR lookup | MIXED | Display/position signal; sometimes used for inference |
| `pathname` prefixes | `ROUTE_RULES`, app scopes, dashboards | HARDCODED | Strongly couples product experience to URL tree |
| `DEPT_DASHBOARD` | `lib/rbac.ts` | HARDCODED | Global department-to-route mapping |
| `frontend_route` | activated department catalog | DYNAMIC when present | Good extension point, with fallback heuristics |
| `isDepartmentVisibleForScope` | `lib/appScope.ts` | LEGACY / HEURISTIC | Keyword matching rather than stable IDs |
| `org-roles.json` | org API routes | LEGACY / PARTIAL | Assignments are persisted outside canonical DB model |
| `workspaceStore` | GIS asset state | DOMAIN-SPECIFIC | Asset/GIS workspace state, not organization workspace |
| `home_route` | auth `/me` and login flows | DYNAMIC output / hardcoded resolver | Good compatibility boundary |

### 10.1 Login-to-experience sequence

Current effective sequence:

```text
Login credentials
  -> tenant lookup + user lookup
  -> signed token/session
  -> middleware verified context
  -> role + department + app_scope route gates
  -> hardcoded or catalog route
  -> dashboard/mobile feature-specific APIs
```

The missing step is a first-class **organization context resolution** between verified identity and route selection.

## 11. Conflicts

| Conflict | Location | Why | Severity | Can reuse? | Recommended approach |
|---|---|---|---|---|---|
| Tenant has competing models | `tenant-store`, `auth_tenants`, `public.tenants`, JSON files | A tenant ID may not be universally joinable across modules | High | Yes, preserve auth boundary | Define one canonical context adapter first; postpone physical consolidation |
| Department has multiple sources | `workspace.departments`, `admin_core`, JSON sections, defaults | Duplicate codes/IDs and merge behavior | High | Yes, preserve read adapters | Establish one organization read contract and mark legacy sources |
| Department semantics are global | `DEPT_DASHBOARD`, `ROUTE_RULES`, `PERMISSION_DOMAIN_DEPTS` | Arbitrary tenant structures cannot use global codes safely | High | Yes, as compatibility defaults | Use tenant organization-unit IDs; map old codes as aliases |
| User stores department directly | `SovereignUser.department_code`, `section_id` | Does not support multiple assignments or history | High | Yes, keep fields temporarily | Add a membership/assignment abstraction before changing records |
| Role and position mix | mobile HR lookup, `job_title`, role fields | Job title can accidentally grant operational behavior | High | Partially | Make role assignment explicit; retain position for display/HR |
| Org roles stored in JSON | `org-roles.json` | Not transactional or clearly tenant-scoped | High | As transitional cache only | Move behind an organization assignment service later |
| Dashboard equals route | `DEPT_DASHBOARD`, app scopes | URL tree becomes the product model | Medium | Yes | Introduce workspace manifest while retaining route mapping |
| Workspace and dashboard overlap | GIS `workspace`, dashboard shells, app scopes | Different meanings are used for the same user experience | Medium | Yes | Define Workspace = configuration/scope; Dashboard = rendered view |
| Navigation is hardcoded | `app/dashboard/page.tsx`, static quick actions | New tenant units require code changes | Medium | Yes | Catalog actions by capability and workspace manifest |
| Scope uses keyword matching | `isDepartmentVisibleForScope` | Names/codes can vary by tenant | Medium | Yes as fallback | Prefer stable catalog IDs and explicit capability tags |
| Mobile feature access is role-array based | `app/api/auth/mobile/*` | Feature families are encoded per endpoint | Medium | Yes | Add effective permission/capability resolver, preserve endpoints |
| Desktop creates many packages | desktop scripts/package metadata | Looks like separate products and duplicates release work | Medium | Yes | One runtime/product with tenant/workspace launcher metadata |
| Activated departments external boundary | `activatedDepartments.ts` and backend proxy | Complete backend source/contract cannot be confirmed | Medium | Yes | Treat as candidate catalog source; verify contract before making canonical |
| Relational RBAC may be dormant | documented `roles`/`permissions`/`user_roles` | Two authorization systems can drift | High | Potentially | Confirm live usage before choosing it as future provider |
| Team is not unit | mobile/control-center team stores | Teams are operational assignments, not hierarchy | Low/Medium | Yes | Model teams as a unit subtype or assignment layer, not department replacement |
| Branch/division model absent | no consistent first-class evidence | Future institutions may need more than department/section | Medium | N/A | Use generic organizational unit hierarchy, with typed metadata |

## 12. Reusable Components

The following should be retained and wrapped rather than rewritten:

- Tenant isolation and verified session boundary documented in `DSP_PHASE1_FINAL_STATUS.md`.
- `lib/auth-tokens.ts`, middleware, and `lib/authorize.ts` as the current security boundary.
- `lib/rbac.ts` as a compatibility adapter for existing routes.
- `lib/permissions.ts` `PermissionProvider` interface as the future provider seam.
- `lib/user-store.ts` interfaces and employee username convention during transition.
- Existing org APIs and org-structure UI as a transitional administration surface.
- Activated department catalog integration, subject to contract verification.
- Existing dashboard shells: admin gateway, GM office, command center, GIS workspaces, department hubs.
- Existing operational modules: PIC, GIS, Asset 360, work orders, HR, Finance, corrosion, satellite, MINERVA.
- Mobile domain APIs and Flutter auth/session model.
- Electron/Tauri/PWA launch behavior, converted from hardcoded app metadata to data-driven launch metadata over time.

## 13. Missing Components

The target architecture needs these concepts, preferably introduced as contracts/services before any physical database redesign:

1. **Organization Context**: canonical resolved context for the current user and tenant.
2. **Organization Unit**: hierarchical unit with stable ID, type, parent, tenant, status, and optional capability tags.
3. **Membership / Assignment**: user-to-tenant and user-to-unit relationships, with role, position, scope, and effective dates.
4. **Position**: appointment/title distinct from permissions.
5. **Effective Role Set**: roles derived from assignments rather than one global role field only.
6. **Permission/Data Scope**: capability plus tenant/unit/section/team/record scope.
7. **Workspace Manifest**: navigation, dashboard, widgets, actions, data scopes, and mobile capabilities.
8. **Workspace Resolver**: deterministic selection based on user, unit, role, permissions, and optional launch intent.
9. **Capability Registry**: stable feature/capability identifiers independent of department names.
10. **Audit trail for organization changes**: assignment and workspace changes should be traceable.

## 14. Recommended Target Architecture

```text
Verified Session
  -> Tenant Context
  -> Organization Context Resolver
       -> memberships / assignments
       -> organization unit hierarchy
       -> positions and effective roles
       -> permissions and data scopes
       -> workspace manifest
  -> Client Experience Adapter
       -> Desktop/Web workspace
       -> Mobile task workspace
       -> Existing module APIs
```

### 14.1 Recommended semantics

- Tenant is the institution boundary.
- Organization Unit is a generic hierarchical concept. Department and Section are types, not separate applications.
- Position describes appointment; Role grants capabilities; Membership/Assignment connects a user to a unit.
- Workspace is a configuration and access composition. Dashboard is one view rendered by that workspace.
- Mobile and desktop are two clients over the same context and module APIs, not separate data silos.
- Existing department codes remain aliases during transition, not the permanent identity of a unit.

### 14.2 Dashboard selection

Use the following precedence:

1. Verified tenant and user.
2. Explicit active assignment/unit.
3. Effective roles and permissions.
4. Workspace policy for that unit/role.
5. Optional launch intent (`app_scope` or desktop shortcut), only if permitted.
6. Default workspace if no specific assignment exists.

This is better than selecting from role alone or from department name alone. Role + unit + permissions is the minimum useful rule; an explicit workspace policy makes the result configurable.

## 15. UI/UX Model

### A. System Administrator

```text
Login -> Platform administration workspace
      -> tenants / onboarding / policies / catalog / audit
```

The system administrator manages platform configuration and tenant lifecycle, not day-to-day departmental records unless explicitly granted an operational assignment.

### B. Institution Administrator

```text
Login -> Institution workspace
      -> organization structure
      -> users / assignments / roles
      -> activated capabilities
      -> tenant dashboards and reports
```

The institution administrator configures the tenant’s organization units and assigns people. The interface should not assume a fixed list of departments.

### C. Department Manager

```text
Login -> Resolved department workspace
      -> dashboard
      -> team and section view
      -> work orders / assets / projects
      -> approvals / reports
```

The manager’s workspace comes from the assigned unit and workspace policy. It may look specialized through configuration and widgets without becoming a separate product.

### D. Section Head

```text
Login -> Section workspace
      -> section tasks
      -> assigned work orders
      -> team status
      -> approvals and forms
```

The section head sees section scope by default and inherited department capabilities where permitted.

### E. Employee

```text
Login -> Mobile home
      -> tasks
      -> work orders
      -> notifications
      -> forms / checklists
      -> assigned assets/projects
      -> messages
```

Employees should not need the full desktop dashboard. The same permissions and assignment context should drive both mobile filtering and server-side authorization.

## 16. Desktop Strategy

### Recommendation: Hybrid, with one DSP product and scoped launchers

- Maintain one web/PWA DSP platform as the canonical product.
- Maintain one Electron/Tauri shell where desktop installation is genuinely required.
- Allow tenant/workspace-specific shortcuts, names, icons, and initial routes through launch metadata.
- Do not create a separate backend or codebase per department.
- Treat current department/section packages as compatibility launchers, not separate applications.

Why this fits the evidence:

- The current desktop packages already load the same `/entry` route and remote platform.
- Managers want a focused experience, which scoped launch metadata can provide.
- Multiple independent packages currently increase release and configuration drift.
- PWA is sufficient for many administrative users; desktop shell is valuable for managed environments and persistent shortcuts.

## 17. Mobile Strategy

Keep the current Flutter/mobile API investment. Introduce a server-resolved mobile capability manifest based on effective assignment and permissions.

The mobile app should receive stable capabilities such as `task.view`, `workorder.submit`, `attendance.checkin`, `approval.review`, and `asset.assigned.view`, rather than infer product identity from department names. Existing endpoint paths can remain while their authorization and response shaping progressively consume the new context.

Manager mobile views can remain available for field supervision, but the primary manager experience should remain desktop/web workspace unless operational conditions require mobile.

## 18. Migration Strategy (Future Only)

No migration was executed in this phase.

### Phase 1 — Contract and inventory

- Freeze the verified tenant/auth boundary as stable.
- Inventory active versus dormant tenant, user, organization, role, and activation stores.
- Define canonical IDs and an Organization Context response contract.
- Add observability/read-only comparison between current values and resolved context.
- Do not change existing table ownership yet.

### Phase 2 — Organization context adapter

- Implement a read adapter that resolves current tenant, user, department/section, role, and permissions.
- Keep legacy `department_code`, `section_id`, `role`, and `home_route` outputs for compatibility.
- Add workspace manifest resolution behind the adapter.
- Update login `/me`, dashboard bootstrap, and mobile bootstrap to consume the adapter.

### Phase 3 — Progressive module adoption

- Adopt context in this order: navigation, organization UI, work orders, mobile tasks, assets/PIC, GIS, HR, Finance, reports.
- Preserve existing API contracts and add context-derived filters at the boundary.
- Migrate org-role assignments behind one service while retaining a read fallback for legacy JSON.
- Convert hardcoded dashboard mappings into default templates, not immediate deletions.

### Phase 4 — Canonical persistence and cleanup decision

- Only after usage and data reconciliation are proven, choose whether to converge tenant/user/org data physically.
- Backfill organization-unit and assignment records with reconciliation reports.
- Move role/permission lookup to the selected provider only after parity testing.
- Retire duplicate sources one at a time, with rollback and audit evidence.
- Revalidate authentication, tenant isolation, PIC, GIS, assets, work orders, HR, Finance, and mobile after each module migration.

## 19. Risks

- Changing tenant identity mappings can break existing API contracts and external Python services.
- A new organization model can accidentally widen data scope if old department filters are removed before context resolution is authoritative.
- Duplicate user records may cause assignment or notification divergence.
- Moving permissions from code to data can introduce privilege drift unless parity tests exist.
- Desktop package proliferation can continue if launch metadata remains a source-controlled list of departments.
- Local JSON stores are process-local and may not provide transactional multi-user organization administration.
- External backend enforcement and actor attribution remain partly unverified from this repository.
- The absence of tracked schema/migrations makes database evolution harder to review and roll back.

## 20. Estimated Complexity

| Area | Complexity | Reason |
|---|---:|---|
| Context contract and resolver | Medium | Crosses auth, org, role, and workspace concerns |
| Dashboard compatibility adapter | Low/Medium | Existing `getHomeRoute` and app scopes are usable |
| Organization-unit abstraction | Medium/High | Must reconcile multiple current sources |
| Membership/assignment model | High | Requires identity and HR reconciliation |
| Permission provider transition | Medium | Existing provider interface helps |
| Mobile capability manifest | Medium | Existing mobile APIs can be preserved |
| Desktop launcher unification | Low/Medium | Same remote platform already exists |
| Physical database convergence | High | Type/key/schema duplicates and external consumers |

Overall: **medium program complexity with one high-risk data-model stream**. It is not evidence for a full platform rewrite.

## 21. Recommended Implementation Order

1. Preserve tenant isolation and authentication; define regression tests as release gates.
2. Confirm the live database/source-of-truth inventory and external backend contracts.
3. Define Organization Context and Workspace Manifest contracts without changing persistence.
4. Build a read-only resolver and compare its output with current login/dashboard/mobile behavior.
5. Adapt dashboard bootstrap and mobile bootstrap to the resolver.
6. Introduce generic organization-unit and assignment administration behind existing org UI.
7. Convert hardcoded dashboard/navigation mappings to default templates plus stable capability IDs.
8. Migrate work orders, assets/PIC, GIS, HR, Finance, and mobile progressively.
9. Reassess relational RBAC and tenant-table convergence only after parity is demonstrated.
10. Reduce desktop packages to one product with configurable launch profiles.

## 22. What NOT to Change

Treat these as the stable foundation unless a concrete defect blocks progress:

- Tenant isolation and the verified auth/session boundary documented in Phase 1.
- Authentication contracts and existing signed-token behavior.
- Existing working API contracts during the first organization-context phases.
- Existing database data; no destructive cleanup as part of architecture work.
- GIS and engineering workspace behavior.
- Asset 360 and canonical asset relationships.
- PIC behavior and tested tenant-scoped access.
- Work orders and operational mobile workflows.
- HR and Finance module functionality.
- MINERVA and existing spatial intelligence capabilities.
- Flutter mobile client investment.
- Next.js and current backend architecture.

## Final Conclusion

The proposed DSP concept is viable over the current platform, but only after introducing a canonical organization-context and workspace-composition layer. The current system already has the right product ingredients; it lacks one coherent model that connects them.

**Decision:** choose **Option B — Recommended**, implemented incrementally.

### Option A — Minimal Change

- Keep current user fields, department codes, role map, app scopes, and routes.
- Improve documentation and add tenant-specific configuration around existing mappings.
- Keep current desktop scoped packages.
- Complexity: low; risk: low initially, high long-term rigidity; incremental: yes.
- Reuse: maximum. Limitation: arbitrary institution structures remain difficult.

### Option B — Recommended

- Preserve tenant/auth/modules and existing routes.
- Add Organization Context, generic organization-unit semantics, assignment/membership resolution, capability IDs, and workspace manifests as compatibility layers.
- Gradually adapt dashboard, mobile, and desktop launch behavior.
- Keep legacy fields and mappings during transition.
- Complexity: medium; risk: manageable with read-only parity stages; incremental: yes.
- Reuse: high; scalability and saleability: substantially better.

### Option C — Full Redesign

- Replace tenant/user/org persistence and rebuild all authorization, dashboards, mobile contracts, and desktop packaging around a new canonical schema.
- Complexity: very high; risk: very high; incremental: difficult.
- Not justified by current evidence. Consider only after the adapter approach fails or a separate product strategy requires it.

## Evidence Boundaries

- Graphify was queried for tenant, organization, user, role, dashboard, workspace, mobile, and desktop relationships.
- Direct source review covered the current middleware/auth boundary, authorization, user model, RBAC, permissions, app scopes, organization APIs/UI, mobile login/session, activated departments, and desktop packaging.
- The existing read-only identity/organization audit was used for documented database table and relationship evidence.
- Complete external Python backend authorization, complete live database state at this exact timestamp, every repository route, and every active Tauri production path are **CANNOT CONFIRM** from this consultation alone.
