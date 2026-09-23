# Feature Specification: Tenant Activation and Organization Workspace

**Feature Branch**: `tenant-activation-and-workspace`
**Created**: 2026-08-21
**Status**: Draft - discovery and product specification only
**Input**: DSP tenant activation, organization assignment, workspace, dashboard, desktop, and employee mobile experience

> This specification was prepared using the installed Spec Kit specification template and
> repository evidence. The repository is not currently initialized with `.specify/` or a
> project-local Spec Kit constitution. No application implementation, database change,
> migration, security change, or implementation task was created.

## 1. Feature Overview

DSP provides one multi-tenant enterprise platform. DSP modules/departments exist globally as
platform capabilities. Each institution/tenant activates only the modules it needs. Activated
modules expose their existing standard department and section structure, authorized assignments,
and workspace experiences. Non-selected modules remain in the DSP platform but are unavailable to
the tenant.

The feature connects existing DSP concepts without replacing them:

```text
Platform Module Catalog
  -> Tenant Activation
  -> Standard Department / Section
  -> User Assignment
  -> Effective Role
  -> Permissions / Data Scope
  -> Workspace
  -> Existing Dashboard or Mobile Experience
```

## 2. Business Problem

The current DSP repository contains tenant onboarding, department scopes, standard department and
section definitions, role-based routing, activated-department data, mobile access requests, and
single-platform desktop launch behavior. These concepts are distributed across multiple stores and
routes.

The current live onboarding request route does not reliably persist the selected department list,
and the owner approval route currently provisions manager and section-head bundles from the full
hardcoded standard structure. As a result, the current behavior does not yet express the business
rule that only selected modules are active for a tenant.

The product needs one precise behavioral contract that preserves Phase 1 tenant security and the
existing DSP modules while defining activation, assignment, workspace resolution, and client
experiences consistently.

## 3. Goals

- Allow an institution to select available DSP modules during registration.
- Preserve every DSP module globally, including modules not selected by a tenant.
- Represent tenant activation separately from global module existence.
- Use the existing standard department and section definitions for this phase.
- Provide department and section context through authenticated assignments, not repeated manual
  user selection.
- Resolve department manager and section-head workspaces inside one DSP platform.
- Keep one DSP Desktop/web/PWA product rather than one application per department.
- Preserve the existing employee mobile request, approval, login, and field-work capabilities.
- Resolve employee capabilities from verified tenant, assignment, role, permissions, and data scope.
- Preserve the Phase 1 Tenant Context / Tenant Isolation security boundary unchanged.
- Make inactive-module behavior fail closed.
- Keep existing dashboards, APIs, authentication, Flutter, Electron/Tauri, and operational modules
  reusable.

## 4. Non-Goals

- Rebuilding Next.js, Flutter, Electron, Tauri, or the existing dashboards.
- Creating separate applications, backends, or databases for departments.
- Creating a new authentication system or changing the signed-session model.
- Redesigning or replacing Phase 1 tenant isolation.
- Introducing arbitrary tenant-defined departments or custom section types in this phase.
- Creating a new organization hierarchy unless future evidence requires it.
- Creating database migrations, new organization tables, or physical schema changes as part of this
  specification.
- Replacing existing roles or permissions during the first compatibility stage.
- Defining an email provider, email API, delivery SLA, or exact delivery implementation.
- Defining implementation tasks, sprint estimates, or a technical implementation plan.
- Claiming that any acceptance test has already passed.

## 5. Actors

### 5.1 DSP Platform Owner

The ultimate administrator of the DSP platform. The platform owner reviews institution requests,
approves or rejects tenant onboarding, controls platform-level catalog availability, and authorizes
activation/provisioning decisions. The platform owner is not equivalent to a tenant administrator.

The repository provides an owner-authentication path. The complete production hierarchy between
platform owner, `founder`, `admin`, and other administrative labels is **CANNOT CONFIRM**.

### 5.2 Institution / Tenant Administrator

An administrator responsible for the institution's active DSP modules, standard department/section
assignments, users, and institution-level approvals. This actor operates inside one verified tenant
and cannot manage another tenant through client-controlled context.

### 5.3 Department Manager

A user assigned to an activated standard DSP department with the department-manager role. The
manager receives a department-specific provisioning/access identifier, but authorization comes from
verified identity, tenant, assignment, role, permissions, and activation state.

### 5.4 Section Head

A user assigned to a standard section of an activated department with the section-manager role. The
section head receives a restricted workspace and data scope for the assigned section.

### 5.5 Employee

A tenant employee identified by institution code and employee number. The employee primarily uses
mobile capabilities such as tasks, work orders, forms, notifications, attendance, reports, and
assigned operational records.

### 5.6 System / Existing DSP Services

The existing authentication, middleware, authorization, catalog, dashboard, mobile, HR, GIS,
asset, work-order, and backend services that provide the verified context and domain operations.

## 6. User Scenarios & Testing

### User Story 1 - Institution selects DSP modules during registration (Priority: P1)

As an institution contact, I want to select the DSP departments/modules my institution needs so
that the approved tenant starts with the appropriate platform capabilities.

**Why this priority**: Module activation is the foundation of the requested commercial model. Without
it, every tenant receives the same effective product surface.

**Independent Test**: Submit a registration request selecting a known subset of catalog modules and
verify that the request contains that subset for owner review without changing global modules.

**Acceptance Scenarios**:

1. **Given** the DSP catalog contains common and specialized modules, **When** the institution opens
   registration, **Then** it can view each available module's name, description, purpose, and
   standard identifier where available.
2. **Given** the institution selects Finance, Maintenance, and GIS, **When** it submits registration,
   **Then** the selected module references are persisted with the tenant-registration request.
3. **Given** the institution selects no module, **When** it submits registration, **Then** the system
   does not silently interpret the empty selection as all modules.

### User Story 2 - Platform owner approves selective tenant activation (Priority: P1)

As the DSP Platform Owner, I want to approve selected modules for a new tenant so that only those
modules receive tenant-specific activation and provisioning.

**Why this priority**: Selective activation is the central boundary between a global DSP catalog and
a tenant's usable product surface.

**Independent Test**: Review a request containing selected and non-selected modules and verify that
only selected modules become active/provisioned for the tenant.

**Acceptance Scenarios**:

1. **Given** a pending request selects Finance but not Corrosion, **When** the platform owner approves
   it, **Then** Finance is eligible for tenant activation and Corrosion remains inactive for that
   tenant.
2. **Given** a module is not selected, **When** approval completes, **Then** the global module is
   retained and no usable tenant-specific department access bundle is issued for it.
3. **Given** a request is rejected, **When** the decision is recorded, **Then** no active tenant
   module access is granted by that request.

### User Story 3 - Manager enters one DSP workspace (Priority: P1)

As a department manager, I want one DSP application to resolve my authorized department workspace
so that I do not install or select a separate application for every department.

**Why this priority**: One platform and one desktop/web product are explicit business requirements.

**Independent Test**: Authenticate two managers from two activated departments through the same DSP
application and verify that each receives the existing dashboard appropriate to their assignment.

**Acceptance Scenarios**:

1. **Given** a verified Finance manager assigned to an active Finance module, **When** the manager
   signs in, **Then** DSP resolves a Finance workspace using the existing Finance dashboard surface.
2. **Given** a verified Maintenance manager assigned to an active Maintenance module, **When** the
   same DSP application is used, **Then** DSP resolves the Maintenance workspace without a second
   application backend.
3. **Given** a desktop launch profile requests a department scope not authorized for the user, **When**
   the user authenticates, **Then** the requested scope does not override server-side assignment,
   activation, or permission decisions.

### User Story 4 - Section head receives restricted scope (Priority: P1)

As a section head, I want to work inside my assigned standard section so that I see permitted
section data and actions without receiving the full department-manager workspace.

**Why this priority**: Section-level scope is a required organizational distinction and a key data
boundary.

**Independent Test**: Authenticate a section head with an assigned section and compare the resolved
scope with a department manager in the same activated module.

**Acceptance Scenarios**:

1. **Given** a section head has a verified active assignment, **When** the user signs in, **Then** the
   system resolves the assigned department, section, role, permissions, and restricted workspace.
2. **Given** a section head requests a different section, **When** authorization is evaluated, **Then**
   the request is denied unless the verified assignment and permissions authorize that scope.

### User Story 5 - Employee requests and receives mobile access (Priority: P1)

As an employee, I want to identify my institution and employee number, request access if needed,
and receive only my approved mobile capabilities.

**Why this priority**: Employees are expected to use mobile rather than a full manager dashboard.

**Independent Test**: Submit a tenant-scoped employee access request, review it through the existing
approval flow, then sign in and verify the resulting mobile context.

**Acceptance Scenarios**:

1. **Given** a valid institution code and employee number, **When** an employee submits an access
   request, **Then** the request is associated with that tenant and employee number.
2. **Given** an employee request is pending, **When** an authorized reviewer approves it, **Then** the
   employee can use the existing supported mobile login flow.
3. **Given** an employee has no approved assignment for a manager capability, **When** mobile
   capabilities are resolved, **Then** the employee does not receive that manager capability.
4. **Given** the employee's submitted department differs from the approved assignment, **When** the
   account context is resolved, **Then** the approved assignment is authoritative.

### User Story 6 - Institution administrator manages active assignments (Priority: P2)

As a tenant administrator, I want to see active modules, standard departments/sections, and assigned
managers or employees so that the institution's DSP access matches approved organizational use.

**Why this priority**: The institution needs operational control after platform-owner approval.

**Independent Test**: View a tenant's active module and assignment context and verify that inactive
modules and unauthorized cross-tenant records are excluded.

**Acceptance Scenarios**:

1. **Given** a tenant has active Finance and Maintenance modules, **When** an administrator views its
   active departments, **Then** those modules and their standard structures are available.
2. **Given** Corrosion is inactive for the tenant, **When** an administrator views active departments,
   **Then** Corrosion is not presented as an active tenant workspace.
3. **Given** a user is assigned to one section, **When** an administrator reviews assignments, **Then**
   the assignment includes the relevant department/section and role context where supported.

### Edge Cases

- A tenant selects no modules: the system must not silently activate all modules; the registration
  remains pending or requires a valid selection according to the approved product policy.
- A tenant selects all available modules: every selected module is evaluated for activation, while
  the global catalog remains unchanged.
- A tenant selects only specialized modules: specialized modules may be activated if approved; common
  modules are not implicitly added unless an explicit business rule is approved.
- A selected module is later suspended: its tenant workspace and capabilities become unavailable
  while the global module remains present.
- A manager changes department: the effective assignment and workspace must change only after an
  authorized server-side assignment change.
- A section head changes section: old section scope must no longer remain effective after the
  assignment is changed.
- An employee transfers departments: mobile context must follow the approved assignment, not a stale
  client value.
- An employee leaves or is disabled: authentication and capabilities must fail closed.
- A tenant is suspended: tenant-scoped access must fail closed while the tenant record remains
  available for administrative handling.
- An access code is copied or compromised: the code alone must not authorize access.
- A direct URL or API request targets an inactive module: activation and authorization must be
  evaluated server-side and deny access when not authorized.
- A stale mobile session is used after assignment change: the server must not rely on stale client
  state as final authority.
- A desktop launcher points to an unauthorized scope: the launch intent must be ignored or denied
  after verified context resolution.

## 7. Requirements

### Functional Requirements

- **FR-001**: The system MUST represent DSP departments/modules as globally available platform
  capabilities independent of tenant activation.
- **FR-002**: The system MUST present available DSP modules during institution registration with a
  name, description, purpose, and standard identifier/code where verified.
- **FR-003**: The system MUST allow an institution to select one or more catalog modules before
  submitting registration, subject to the approved empty-selection policy.
- **FR-004**: The system MUST persist the selected module references with the tenant-registration
  request.
- **FR-005**: The system MUST preserve non-selected modules globally and MUST NOT delete them from DSP.
- **FR-006**: The system MUST distinguish a platform module from its tenant activation state.
- **FR-007**: The system MUST create tenant activation only for modules approved for that tenant.
- **FR-008**: The system MUST NOT issue a usable tenant-specific department access bundle for a
  non-selected module.
- **FR-009**: The system MUST use the existing standard DSP department and section definitions for
  the initial organization model.
- **FR-010**: The system MUST NOT require institutions to create arbitrary departments or sections in
  this feature.
- **FR-011**: The system MUST associate a department access/provisioning code with the intended
  tenant and activated department where such codes are provided.
- **FR-012**: The system MUST treat an access code as a provisioning/access aid and MUST NOT treat it
  as the final authorization authority.
- **FR-013**: The system MUST resolve a manager's tenant, department assignment, section assignment
  where applicable, role, permissions, activation state, data scope, and workspace after verified
  authentication.
- **FR-014**: The system MUST resolve a section head's restricted section workspace from the
  verified assignment and effective permissions.
- **FR-015**: The system MUST support one DSP web/Desktop/PWA application serving multiple department
  workspaces without a separate department backend or database.
- **FR-016**: The system MUST treat desktop launch scope as optional intent and MUST NOT allow it to
  override server-side authorization.
- **FR-017**: The system MUST support the existing employee mobile identification concept of tenant
  code plus employee number and supported credentials.
- **FR-018**: The system MUST support an employee access-request state before account activation
  where the existing workflow requires approval.
- **FR-019**: The system MUST associate an employee access request with the verified tenant context
  resolved from the institution identifier.
- **FR-020**: A department value supplied by a mobile requester MUST be treated as untrusted proposal
  data until confirmed by the approved assignment/HR workflow.
- **FR-021**: The system MUST resolve employee mobile capabilities from approved tenant, department,
  section, role, assignment, permissions, and existing operational availability.
- **FR-022**: The system MUST distinguish Department Manager, Section Head, Institution Administrator,
  DSP Platform Owner, and Employee responsibilities.
- **FR-023**: The system MUST fail closed when the tenant is inactive, the user is disabled, the
  assignment is invalid, the module is inactive, or the requested workspace is unauthorized.
- **FR-024**: The system MUST preserve existing dashboard routes and shells as compatible workspace
  implementations during the initial adoption.
- **FR-025**: The system MUST preserve existing API contracts during the initial compatibility stage
  unless a separate approved change is made.
- **FR-026**: The system MUST preserve the Phase 1 verified tenant-security boundary and MUST derive
  organization context only after verified identity and tenant context are available.
- **FR-027**: The system MUST NOT use localStorage tenant values, client tenant headers, query/body
  tenant values, arbitrary client cookies, client role/department/section values, or launch scope
  as final authorization authority.
- **FR-028**: The system MUST keep inactive modules in the global catalog while preventing their
  tenant workspace, operational capabilities, direct URL access, and direct API use when the tenant
  has not activated them.
- **FR-029**: The system MUST preserve existing standard section definitions and MUST NOT invent new
  section types for this feature.
- **FR-030**: The system MUST provide an institution-facing post-approval representation of its tenant
  identifier/code and active module information where the existing delivery channel supports it.
- **FR-031**: The system MUST NOT claim email delivery success or prescribe an email provider unless
  the repository verifies the delivery mechanism.
- **FR-032**: The system MUST retain platform-owner control over tenant approval and platform catalog
  governance.

### Security Requirements

- **SEC-001**: Tenant isolation MUST remain governed by the Phase 1 verified session and middleware
  boundary.
- **SEC-002**: Organization assignment MUST be resolved from authenticated server-side context and
  approved records, never from a client-selected department.
- **SEC-003**: A non-selected or inactive module MUST be denied at server-side authorization/data
  access boundaries, not only hidden in navigation.
- **SEC-004**: A direct URL or API request MUST NOT activate a module or create an assignment.
- **SEC-005**: An access code MUST NOT grant access without verified identity, tenant, assignment,
  role, permissions, and activation.
- **SEC-006**: Cross-tenant assignment, module, workspace, user, and operational-record access MUST
  fail closed.
- **SEC-007**: A disabled user MUST NOT retain effective workspace or mobile capabilities.
- **SEC-008**: A suspended/inactive tenant MUST NOT retain effective tenant workspaces or module
  capabilities.
- **SEC-009**: Client-side manipulation of `tenant_id`, `X-Tenant-ID`, `app_scope`, role, department,
  or section MUST NOT change effective authorization.
- **SEC-010**: A stale session or stale assignment projection MUST NOT supersede current server-side
  activation and authorization decisions.
- **SEC-011**: The feature MUST preserve existing Phase 1 signed authentication and MUST NOT introduce
  a second authentication or tenant-isolation authority.
- **SEC-012**: Authorization failures MUST not disclose data from another tenant or inactive module.

### UI Requirements

The following describe required user-facing behavior conceptually. They do not prescribe new visual
components or implementation details.

#### Institution Registration

- Department/module selection screen.
- Module details: name, description, purpose, normal user audience, and standard code where
  available.
- Institution information screen using existing verified organization/contact fields.
- Confirmation showing the submitted request state.
- Pending/approval state without implying that activation has already occurred.

#### Institution Administration

- Institution overview and verified tenant identifier/code.
- Active department/module list.
- Standard department/section structure for activated modules.
- Manager and section-head assignment information where currently supported.
- Access/provisioning information for activated departments only.
- Employee access-request review using the existing workflow.
- Tenant activation/status information.

#### Department Manager

- One DSP login.
- Resolved department workspace.
- Existing department dashboard.
- Department data and existing supported section/team views.
- Existing tasks, work orders, approvals, assets, reports, or other capabilities allowed by role
  and permission.

#### Section Head

- One DSP login.
- Resolved section workspace.
- Existing section tasks, reports, approvals, and employee/team views where supported.
- Data restricted to the verified section scope.

#### Employee Mobile

- Institution/tenant identification.
- Employee number and existing credential flow.
- Access-request and approval state where required.
- Mobile home and existing task-oriented functions.
- Tasks, work orders, notifications, forms/checklists, attendance, reports, assigned assets, and
  communication only where existing capability and authorization permit.

Exact current screen composition for every client is **CANNOT CONFIRM**.

## 8. Key Entities and Conceptual Relationships

### Platform Module Catalog

A global DSP definition of an available capability/department. It can contain a stable catalog
identifier, code, name, description, common/specialized classification, standard department template,
standard sections, default dashboard/workspace mapping, and capability metadata where verified.

The repository contains several partial definitions but no single authoritative catalog is confirmed.

### Tenant

The institution/security boundary. Existing evidence includes internal tenant ID, tenant code,
organization name, status, contact email, and enabled-department concepts.

### Tenant Activation

The tenant-specific state that says whether a platform module is available to the tenant. It is
separate from the global module catalog and must be evaluated server-side.

### Standard Department

A platform-defined department/module structure associated with an activated module. It is not a
separate application.

### Standard Section

A platform-defined child context under a standard department where the existing DSP model provides
one. This phase does not introduce arbitrary tenant-defined sections.

### User / Employee

An authenticated person or HR-linked employee. Existing user records may include tenant ID/code,
department code, section ID, role, job title, and employee number.

### User Assignment

The effective server-side relation that identifies the user's active tenant department/section and
role. The repository has direct user fields, organization-role records, manager references, and HR
position signals, but a universal canonical assignment contract is not confirmed.

### Role

An authority class such as platform owner/admin, department manager, section manager, supervisor,
employee, or member. Role is not a department and does not alone determine tenant activation.

### Permission / Capability

An allowed operation evaluated by the existing authorization model and future effective context.
Permission is not a department code, dashboard route, or access code.

### Data Scope

The tenant, department, section, team, assigned asset/project, or record boundary within which a
permitted operation may occur. Exact scope support varies by existing module and is **CANNOT CONFIRM**
for every route.

### Workspace

The composed authorized experience containing a dashboard route/shell, navigation, widgets,
actions, capability presentation, and data-scope representation. Workspace is not authorization.

### Dashboard

A rendered view inside a workspace. Existing DSP dashboards remain reusable implementations.

### Access / Provisioning Code

A context-bearing identifier delivered for an activated tenant department or user bundle. It assists
provisioning or login but never replaces verified authentication or server authorization.

### Conceptual relationship

```text
Platform Module Catalog
  -> Tenant Activation
      -> Standard Department
          -> Standard Section
              -> User Assignment
                  -> Role
                      -> Permission / Capability
                          -> Data Scope
                              -> Workspace
                                  -> Dashboard / Navigation / Mobile Surface
```

## 9. Compatibility Assessment

| Existing DSP component | Classification | Specification decision |
|---|---|---|
| Phase 1 tenant isolation | KEEP | Stable security foundation; no redesign |
| Signed authentication/session | KEEP | Existing verified identity remains authoritative |
| Middleware-derived verified context | KEEP | Organization resolution consumes it |
| `lib/authorize.ts` boundary | KEEP | Activation checks layer after verified tenant context |
| `lib/tenant-store.ts` tenant/request types | ADAPT | Reuse fields and preserve compatibility |
| `TenantRecord.enabled_departments` | ADAPT / TRANSITION | Candidate activation projection; source authority not confirmed |
| `TenantDepartmentLink` | ADAPT / TRANSITION | Existing tenant-scope state shape; reconcile with catalog |
| `lib/tenant-activation.ts` | KEEP / ADAPT | Reuse code generation concept; code is not authorization |
| `InstalledAppScope` / `appScope.ts` | KEEP / ADAPT | Launch/navigation intent and compatibility route scope only |
| `ActivatedDept` / `activatedDepartments.ts` | KEEP / ADAPT | Strongest existing tenant-activation consumer |
| `DEPT_DASHBOARD` / `getHomeRoute()` | KEEP / ADAPT | Existing dashboard mapping becomes fallback/default |
| `ROUTE_RULES` | KEEP / ADAPT | Preserve route compatibility while activation is added |
| `DEPT_STRUCTURE` | LEGACY / TRANSITION | Reinterpret as standard templates, not all-tenant provisioning authority |
| `DEFAULT_DEPARTMENTS` / `DEFAULT_SECTIONS` | LEGACY / TRANSITION | Reuse as evidence/templates; reconcile duplicate definitions |
| Existing dashboards and shells | KEEP | No dashboard rewrite required |
| `org-roles.json` | LEGACY / TRANSITION | Preserve only behind an assignment compatibility boundary |
| HR employee/position model | KEEP / ADAPT | Reuse for employee identity and fallback evidence |
| Mobile request/approval/login APIs | KEEP / ADAPT | Preserve flow; normalize assignment/capabilities |
| `mobile-field-store.ts` domain functions | KEEP | Existing employee operational capabilities |
| Flutter mobile client | KEEP / ADAPT | Consume resolved context later; no redesign here |
| Electron shell | KEEP / ADAPT | One runtime with optional launch intent |
| Tauri path | CANNOT CONFIRM / KEEP | Preserve until active production role is verified |
| PWA | KEEP | One-platform browser installation option |
| Existing relational RBAC tables | CANNOT CONFIRM / TRANSITION | Do not select as authority without live-use evidence |
| Existing database schemas/data | KEEP | No physical changes in this specification |

## 10. Current vs Target Behavior

### Tenant activation

**CURRENT SYSTEM:** Tenant activation is represented by multiple candidate sources: enabled lists,
tenant links, catalog response data, and database concepts. The public request route currently
persists an empty selected-department value, while local tenant types support requested departments.

**TARGET CONCEPT:** A tenant selects catalog modules; approval activates only selected modules.

**COMPATIBILITY RULE:** Reuse existing tenant IDs, codes, request records, and activation-shaped
structures behind one logical activation decision. Do not physically converge sources in this phase.

### Department and sections

**CURRENT SYSTEM:** Standard definitions exist in approval code, organization UI defaults, route/code
maps, database concepts, and JSON sections. Multiple identifiers are present.

**TARGET CONCEPT:** Use DSP's existing standard departments and sections, not arbitrary tenant-created
hierarchies.

**COMPATIBILITY RULE:** Preserve standard templates and expose compatibility mappings for existing
codes/IDs. Do not create new section types in this feature.

### Manager and section head

**CURRENT SYSTEM:** Explicit roles, organization-role records, manager IDs, HR position lookup, and
pre-generated credentials can all contribute to management context.

**TARGET CONCEPT:** Verified assignment plus role and permissions determine workspace.

**COMPATIBILITY RULE:** Explicit approved assignment is authoritative; HR title inference is only a
transitional fallback if needed. The exact precedence for every current route is **CANNOT CONFIRM**.

### Workspace and dashboard

**CURRENT SYSTEM:** Existing workspace experience is selected through role, department code,
`DEPT_DASHBOARD`, `getHomeRoute()`, route rules, app scope, catalog route metadata, and pathname
prefixes.

**TARGET CONCEPT:** One DSP application resolves a workspace after verified identity, tenant
activation, assignment, role, permissions, and data scope.

**COMPATIBILITY RULE:** Existing dashboard pages are workspace implementations. The resolver is a
composition layer, not a dashboard rewrite.

### Desktop

**CURRENT SYSTEM:** Electron packaging defines department and section launch profiles that load the
same remote DSP entry route. PWA and Tauri-related paths also exist.

**TARGET CONCEPT:** One DSP Desktop/web/PWA product.

**COMPATIBILITY RULE:** Keep the shell and optional profiles as launch intent/compatibility. Do not
create per-department backends, databases, or codebases.

### Mobile

**CURRENT SYSTEM:** Tenant code + employee number + secret, access requests, reviewer approval,
signed mobile login, role arrays, department context, team flows, and field operations exist.

**TARGET CONCEPT:** Employee mobile experience is based on approved tenant/department/section/role/
assignment/permission context.

**COMPATIBILITY RULE:** Keep the existing mobile flow and APIs; treat requester department as a
proposal until approved context resolves it.

## 11. Authorization and Workspace Resolution

The conceptual resolution sequence is:

```text
Verified Identity
  -> Verified Tenant
  -> Tenant Activation State
  -> User Assignment
  -> Department / Section
  -> Effective Role
  -> Permissions / Capabilities
  -> Data Scope
  -> Workspace
  -> Dashboard / Navigation / Mobile Surface
```

### Resolution outcomes

- **No department assignment:** The system must not invent a department. It resolves only a permitted
  default/limited experience if one is already supported; otherwise access to department-scoped
  workspace is denied. Exact current fallback is **CANNOT CONFIRM**.
- **Multiple assignments:** The target does not require multiple active assignments. If current data
  contains more than one, the resolver must use an explicitly authorized active assignment or deny
  ambiguous department workspace access. Client choice alone is insufficient.
- **Department not activated:** No department workspace or operational capability is granted.
- **Invalid assignment:** Fail closed; do not infer access from a code or route.
- **Inactive section:** Section-scoped access is denied or reduced to an authorized broader context
  only where an existing policy explicitly supports it. Exact fallback is **CANNOT CONFIRM**.
- **Unauthorized requested workspace:** Ignore or deny the requested workspace and resolve only an
  authorized default.
- **Non-selected module URL/API:** Module activation and authorization are checked server-side;
  navigation hiding is insufficient.
- **Inactive tenant:** Tenant-scoped access fails closed.
- **Invalid access code:** The code does not authenticate or authorize the user by itself.
- **Disabled user:** Effective workspace and capabilities fail closed.

## 12. Security Boundary

### Protected Phase 1 foundation

This feature does not change:

- signed authentication;
- middleware verification;
- verified tenant headers/context;
- `authorize()` semantics;
- tenant-isolation behavior;
- existing Phase 1 regression expectations.

### Authority order

```text
Verified session
  -> verified tenant
  -> server-side activation
  -> server-side assignment
  -> role and permissions
  -> data scope
  -> workspace and navigation
```

The following are never final authority:

- localStorage tenant ID;
- client `X-Tenant-ID`;
- query/body tenant ID;
- arbitrary client-controlled tenant cookie;
- client role, department, or section;
- `app_scope`/desktop launch scope;
- department code alone;
- activation/access code alone;
- dashboard route or pathname.

## 13. Acceptance Criteria

### Business Acceptance Criteria

- **AC-01**: A registering institution can view the available DSP module catalog.
- **AC-02**: Each displayed module has a verified name and available description/purpose metadata;
  unavailable metadata is marked `CANNOT CONFIRM` rather than invented.
- **AC-03**: An institution can select one or more modules according to the approved registration
  policy.
- **AC-04**: The selected module references are persisted with the registration request.
- **AC-05**: A module not selected by a tenant remains globally present in DSP.
- **AC-06**: A non-selected module is inactive and has no usable tenant-specific access bundle.
- **AC-07**: Only selected and approved modules receive tenant activation/provisioning.
- **AC-08**: Existing standard department and section definitions are used for activated modules.
- **AC-09**: No custom tenant-defined section hierarchy is required by this feature.
- **AC-10**: The institution receives its verified tenant identifier/code after approval through an
  existing supported channel; exact delivery implementation is `CANNOT CONFIRM`.
- **AC-11**: An activated department's access/provisioning information identifies its intended tenant
  and department where the existing code mechanism supports it.
- **AC-12**: The access code alone cannot authorize access.
- **AC-13**: Two managers from different activated departments can use one DSP application and
  resolve different existing dashboard workspaces.
- **AC-14**: A section head receives a section-restricted workspace where section scope is supported.
- **AC-15**: An employee can use institution code and employee number with the existing supported
  mobile credential/request flow.
- **AC-16**: An employee's final department/section context comes from approved assignment/HR flow,
  not an unverified device value.
- **AC-17**: Employees receive mobile-oriented existing functions rather than an automatic full
  manager dashboard.
- **AC-18**: Existing DSP modules, dashboards, APIs, authentication, mobile, desktop, and operational
  data remain reusable.

### Security Acceptance Criteria

- **SAC-01**: Existing Phase 1 tenant isolation remains the tenant authority.
- **SAC-02**: Client-controlled tenant values cannot change the effective tenant.
- **SAC-03**: Client-controlled role, department, section, or launch scope cannot grant access.
- **SAC-04**: A non-selected module cannot be activated through navigation, direct URL, API request,
  or manipulated client state.
- **SAC-05**: A user cannot access a department or section outside the verified assignment and
  permissions.
- **SAC-06**: A stale or invalid access code cannot bypass identity, tenant, assignment, role,
  permission, or activation checks.
- **SAC-07**: Disabled users cannot retain effective workspace/capability access.
- **SAC-08**: Inactive tenants cannot retain effective tenant workspaces/capabilities.
- **SAC-09**: Cross-tenant workspace, assignment, module, and operational-record access fails closed.
- **SAC-10**: Authorization failures do not expose another tenant's data.
- **SAC-11**: Workspace selection is never used as a replacement for server-side authorization.
- **SAC-12**: No acceptance criterion requires changing Phase 1 authentication or tenant isolation.

No security criterion above claims that a test has already passed. This is a specification only.

## 14. Success Criteria

### Measurable Outcomes

- **SC-001**: 100% of approved tenant onboarding records contain an explicit selected-module result,
  including an explicit approved empty-selection outcome if that policy is chosen.
- **SC-002**: 100% of tenant-visible active module results agree across the supported web, desktop,
  and mobile context consumers for the same verified tenant.
- **SC-003**: 100% of manager workspace resolutions are derived from verified tenant and assignment
  context rather than client launch intent.
- **SC-004**: 100% of non-selected modules produce no usable tenant-specific workspace or operational
  capability.
- **SC-005**: 100% of employee mobile sessions expose only capabilities allowed by the resolved
  employee context.
- **SC-006**: Existing supported dashboards remain reachable for authorized same-tenant users after
  workspace resolution is introduced.
- **SC-007**: No approved rollout changes the Phase 1 tenant-security regression expectations.

## 15. Edge-Case Classification

### Currently supported or evidenced

- Tenant code and employee number mobile login concept.
- Mobile access request and manager/admin review flow.
- Signed mobile token containing tenant and department context.
- Explicit department-manager and section-manager roles.
- Standard department/section definitions in current code paths.
- Existing role/department-based dashboard routing.
- Electron scoped launch profiles over the same remote DSP application.
- PWA entry/install behavior.

### Future requirement described by this specification

- Persisting selected modules in the live registration request.
- Selective approval/provisioning.
- One logical activation decision.
- Assignment-first workspace resolution.
- Capability-based mobile response.
- One primary DSP Desktop runtime/profile.
- Consistent fail-closed inactive-module behavior across all module APIs.

### CANNOT CONFIRM

- Exact authoritative live module catalog source.
- Exact authoritative live tenant activation source.
- Complete live database state and all tenant/module/section relationships.
- Complete relation among `auth_tenants`, other tenant models, and external backend IDs.
- Complete canonical persistence of standard sections for every tenant.
- Complete employee-to-HR/auth/mobile record matching.
- Exact approval authority policy among HR manager, department manager, section head, and institution
  administrator for every tenant.
- Complete external Python backend enforcement.
- Exact production role of Tauri alongside Electron.
- Whether every Flutter production mode uses the reviewed scoped webview path.
- Active usage of relational RBAC tables in every route family.
- Exact email provider/API/delivery behavior.
- Exact institution-number policy if distinct from tenant code.

## 16. Open Questions Requiring Approval

These are product/policy decisions, not implementation tasks:

1. Must registration reject an institution that selects no module, or may it remain pending until the
   platform owner chooses an activation set?
2. Are common modules automatically recommended, or must every activation be explicitly selected?
3. Is the tenant code itself the customer-facing institution number, or is a separate immutable
   institution number required?
4. Should activated department access codes be displayed to the institution administrator, delivered
   only by the platform owner, or both?
5. What is the approved employee-review policy when HR manager, department manager, and section head
   are all possible reviewers? The repository does not establish one universal policy.
6. Are employees expected to have exactly one active department/section assignment in this phase?
7. When a manager has multiple authorized assignments, should the system choose a default workspace,
   show an approved assignment selector, or require administrative resolution?
8. Which existing catalog/activation backend is the authoritative source for production behavior?
9. Which existing standard section definition is canonical when code, JSON, and database records
   disagree?
10. Is one unified desktop installer required immediately, or should existing scoped launch profiles
    remain supported during transition?

## 17. Future Considerations

- A future controlled process may add new platform modules or standard sections.
- A future data-model phase may reconcile duplicate tenant, user, department, activation, and role
  stores after read-only evidence and parity are available.
- A future authorization phase may evaluate a DB-backed permission provider if the existing relational
  model is confirmed and parity is demonstrated.
- A future workspace configuration phase may expose tenant-independent dashboard templates, widgets,
  navigation, and capability manifests.
- A future mobile phase may provide a native capability manifest without rebuilding Flutter.
- A future desktop distribution phase may reduce scoped artifacts to one primary product while
  retaining shortcut compatibility.

These considerations are intentionally not implementation tasks and are not authorized by this
specification alone.

## 18. Repository Evidence Boundary

Primary evidence reviewed:

- `DSP_PHASE1_FINAL_STATUS.md` for the closed Phase 1 tenant-security boundary.
- `DSP_ORGANIZATION_WORKSPACE_MASTER_ASSESSMENT.md`.
- `DSP_PHASE2_ORGANIZATION_WORKSPACE_BLUEPRINT.md`.
- `DSP_ORGANIZATION_WORKSPACE_ARCHITECTURE_ASSESSMENT.md`.
- `lib/tenant-store.ts` and `lib/tenant-activation.ts`.
- Tenant onboarding request and owner approval routes.
- `store/activatedDepartments.ts`.
- `lib/user-store.ts`, `lib/rbac.ts`, `lib/permissions.ts`, and `lib/appScope.ts`.
- Organization routes/UI and mobile request, approval, and login routes.
- Flutter scoped home/auth session model.
- Electron packaging/runtime files and PWA entry behavior.
- Graphify queries for tenant, activation, department, section, role, dashboard, workspace, mobile,
  and desktop relationships.

The following remain **CANNOT CONFIRM** unless separately verified through approved read-only
access: external backend behavior, complete live database authority/contents, complete production
Tauri usage, complete Flutter production modes, and exact email delivery behavior.

## 19. Final Specification Decision

**OPTION B — Recommended incremental architecture.**

The feature is practical over the existing DSP platform. The specification requires alignment of
onboarding selection, tenant activation, selective provisioning, assignment resolution, and
workspace composition. It does not require rewriting DSP or replacing authentication, tenant
isolation, dashboards, mobile, desktop, or operational modules.

The specification deliberately stops before implementation. No `/speckit.plan`, `/speckit.tasks`, or
`/speckit.implement` workflow was invoked.
