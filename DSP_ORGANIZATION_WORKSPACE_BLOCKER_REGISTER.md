# DSP Organization & Workspace Blocker Register

## Purpose

This register records the unresolved blockers that prevent safe implementation of the organization and workspace authority model. The repo currently confirms a secure authenticated boundary, but it does not yet confirm a canonical source for tenant activation, assignment, role precedence, or workspace resolution.

## Blocker list

### C-01 — Selected tenant modules are not reliably persisted

- Evidence:
  - `app/api/onboarding/tenant-request/route.ts` inserts `JSON.stringify([])` into `auth_tenant_requests.requested_departments`.
  - `lib/tenant-store.ts` models `TenantOnboardingRequest.requested_departments` as the selection field, but the live request handler does not store it.
  - `lib/tenant-store.ts` `approveTenantRequest()` defaults to `request.requested_departments`, which is empty when the public request is submitted.
- Why it blocks implementation:
  - The product rule requires a tenant to activate only selected modules, but the request route never records the selected set.
- Security impact:
  - Approvals can be made without a valid activation choice.
  - Unselected or inactive modules remain indistinguishable from selected ones.
- Business impact:
  - Tenant onboarding cannot accurately reflect purchased/approved scopes.
- Decision required:
  - Confirm the authoritative storage field and format for requested module selection.
- Evidence still missing:
  - A proven server-side contract between request payload, approval route, and activation table.
- Can it be resolved without schema change?
  - Yes, if the existing request and approval fields are aligned with the intended model.
- STOP condition:
  - If the selected modules are not persisted in a durable server-side field before approval occurs.

### C-02 — Approval route provisions all standard departments regardless of approved selection

- Evidence:
  - `app/api/onboarding/tenant-requests/[id]/approve/route.ts` loops over the entire `DEPT_STRUCTURE` list and creates a dept manager and section manager for every department.
  - The tenant row is inserted with `enabled_departments: JSON.stringify([])` while the provisioning loop still creates all department bundles.
  - There is no filtering based on `request.requested_departments` or any tenant activation list.
- Why it blocks implementation:
  - The repository currently provisions all departments by default, which contradicts the product rule that only selected modules can become active.
- Security impact:
  - Inactive modules become visible or active by default.
  - Unauthorized access can be introduced by default provisioning.
- Business impact:
  - Overscope and mis-provisioning of departments/sections for tenants.
- Decision required:
  - Define the exact activation filter applied during approval.
- Evidence still missing:
  - A canonical approved-module list, precedence rule, and fail-closed behavior for empty or invalid selection.
- Can it be resolved without schema change?
  - Yes, but only after the activation decision becomes explicitly defined.
- STOP condition:
  - If the approval path creates departments not selected by the tenant.

### C-03 — Tenant activation authority is distributed across multiple representations

- Evidence:
  - `lib/tenant-store.ts`: `TenantRecord.enabled_departments`, `TenantOnboardingRequest.requested_departments`, `TenantDepartmentLink`, `TenantJoinRequest`.
  - `app/api/onboarding/tenant-requests/[id]/approve/route.ts`: writes `enabled_departments` into `auth_tenants` and provisions default bundles.
  - `store/activatedDepartments.ts`: client-side activated department list fetched from a catalog API.
  - `lib/tenantDepartmentAccess.ts`: treats empty enabled-departments as allow-by-default.
- Why it blocks implementation:
  - There is no single authoritative activation source or read precedence.
- Security impact:
  - A tenant can be granted or denied access based on whichever activation state is read first.
- Business impact:
  - The same tenant can appear to have different active departments depending on the surface.
- Decision required:
  - Identify the single canonical activation authority and the precedence order among all activation-shaped stores.
- Evidence still missing:
  - A confirmed resolver that merges or chooses among all activation stores.
- Can it be resolved without schema change?
  - Potentially yes, through a compatibility resolver and explicit precedence contract.
- STOP condition:
  - If there is no single server-side activation authority defined before implementation.

### C-08 — Manager and section-head assignment authority is distributed

- Evidence:
  - `app/api/onboarding/tenant-requests/[id]/approve/route.ts` creates default `dept_manager` and `section_manager` users for every unit in `DEPT_STRUCTURE`.
  - `app/api/org/section-heads/route.ts` writes `org-roles.json` and optionally updates `workspace.departments.manager_id` in DB.
  - `lib/user-store.ts` stores `department_code`, `section_id`, and `role` on the user records.
  - `app/api/org/departments/route.ts` reads `org-roles.json` to enrich department/section response data.
- Why it blocks implementation:
  - The repo currently mixes generated defaults, manual JSON assignments, DB manager sync, and user role fields without one precedence rule.
- Security impact:
  - Assignment authority can drift across stores; a stale or default assignment can grant access.
- Business impact:
  - Managers and section heads may appear assigned to the wrong unit or be inconsistent across interfaces.
- Decision required:
  - Define the authoritative assignment path for manager and section-head roles.
- Evidence still missing:
  - A server-side resolver that decides who is manager/section head when multiple stores disagree.
- Can it be resolved without schema change?
  - Yes, with a compatibility resolver and a clear precedence contract.
- STOP condition:
  - If client or inferred data can grant manager authority without server-side approval.

### C-09 — HR and job-title inference may conflict with authorization authority

- Evidence:
  - `lib/user-store.ts` includes `job_title?` on the user model.
  - `app/api/org/section-heads/route.ts` uses `employee_no` and `full_name` to assign roles, not job title.
  - Several route and UI files reference employee titles and org-role data, but the reviewed code does not show a direct server-side permission grant from `job_title`.
- Why it blocks implementation:
  - The repository contains HR-style fields and role-like classification data, but the code does not definitively prove that job-title inference is non-authoritative.
- Security impact:
  - If a future implementation trusts text-derived position or job title as access authority, authorization can be spoofed.
- Business impact:
  - HR metadata can incorrectly drive permissions if treated as control data.
- Decision required:
  - Confirm whether `job_title`, `position`, and related HR fields are display-only or authoritative assignment metadata.
- Evidence still missing:
  - Proof that no route or middleware trusts HR/job-placement values for auth or assignment.
- Can it be resolved without schema change?
  - Yes, by declaring HR metadata non-authoritative and preventing it from being used for access decisions.
- STOP condition:
  - If job-title or HR position data is used to grant effective authorization.

### C-15 — Relational RBAC / organization tables cannot be confirmed as active authority

- Evidence:
  - `lib/auth-store-backend.ts` checks for the presence of `auth_users`, `auth_tenants`, and `auth_tenant_department_links` and can switch between JSON and PG stores.
  - `app/api/org/departments/route.ts` and `app/api/org/section-heads/route.ts` read from both DB and JSON sources and merge them.
  - The code does not prove that all relational RBAC tables are active or authoritative in the current deployment.
- Why it blocks implementation:
  - The repo contains evidence of relational tables and JSON stores in parallel, but not a confirmed active authority model.
- Security impact:
  - There may be hidden or stale authority paths outside the reviewed JSON flow.
- Business impact:
  - Cross-store drift can cause inconsistent permissions and organization state.
- Decision required:
  - Confirm which relational tables are active, which are dormant/legacy, and which source wins.
- Evidence still missing:
  - Deployment-level proof of actual active database tables and their read/write usage.
- Can it be resolved without schema change?
  - Yes, by confirming the active source and removing ambiguity.
- STOP condition:
  - If the relational RBAC path is not confirmed active before the implementation relies on it.

### C-20 — External backend enforcement cannot be confirmed from repository evidence

- Evidence:
  - The repo contains references to a catalog API and a separate backend ecosystem, but direct enforcement proof is absent from the reviewed code.
  - The repository does not contain a definitive server-side contract proving that the external backend enforces tenant activation, role propagation, or module permissions.
- Why it blocks implementation:
  - The architecture cannot safely rely on an external backend unless the enforcement path is proven.
- Security impact:
  - A backend outside the repo may be bypassed or may enforce different rules than the app assumes.
- Business impact:
  - Cross-system trust and approval flows can diverge from the app’s displayed authorization model.
- Decision required:
  - Confirm whether the external backend is authoritative for activation, role, or module enforcement.
- Evidence still missing:
  - An actual integration contract, enforcement path, and fail-closed proof.
- Can it be resolved without schema change?
  - Yes, by documenting the external contract and validating it through integration tests.
- STOP condition:
  - If the repository cannot prove the external backend enforces the same tenant isolation and activation rules.

## Newly identified blockers

### C-21 — Workspace route selection is not an authorization source

- Evidence:
  - `lib/rbac.ts` defines route rules and `getHomeRoute()` chooses a dashboard route based on `role` and `deptCode`.
  - `lib/appScope.ts` resolves launch scope and route availability.
  - `middleware.ts` enforces authentication and basic route gating, but route selection is still UI-derived.
- Why it blocks implementation:
  - The repository conflates route selection and authorization if the routing layer is treated as the source of truth.
- Security impact:
  - A user may be routed to a dashboard that looks authorized without a confirmed server-side assignment.
- Business impact:
  - UI navigation can look correct while actual tenant permissions are mismatched.
- Decision required:
  - Confirm that route choice is presentation-only and never a grant of access.
- Evidence still missing:
  - An explicit server-side resolver applied before route generation.
- Can it be resolved without schema change?
  - Yes, with a clear distinction between routing and authorization.
- STOP condition:
  - If route selection is used as a grant source instead of a display decision.

### C-22 — Data-scope authority is not explicitly defined

- Evidence:
  - `lib/authorize.ts` supports optional `requiredDepts` but not an explicit canonical data-scope model.
  - `lib/permissions.ts` has department-domain gating but no explicit object-level scope object.
  - `lib/appScope.ts` treats scope as a launch/navigation hint.
- Why it blocks implementation:
  - The repository distinguishes role and permission from data scope only implicitly.
- Security impact:
  - Data visibility rules can be over-broadened or inconsistent across routes.
- Business impact:
  - Cross-department data access or scope leakage becomes difficult to reason about.
- Decision required:
  - Define a canonical data-scope model and the server-side enforcement path.
- Evidence still missing:
  - A first-class data-scope field and enforcement rule.
- Can it be resolved without schema change?
  - It may be possible as a resolver-layer change, but not without policy clarity.
- STOP condition:
  - If access decisions are based on role alone without an explicit scope check.

## Cross-cutting conclusion

The blocker set is larger than a single bug: the repo has a verified authentication boundary, but it does not yet establish a verified organization/workspace authority model. Until one is defined and enforced, implementation remains unsafe.

## Decision gate

Implementation should not proceed while the following remain ambiguous:

1. Which source is authoritative for tenant module activation?
2. Which source is authoritative for department and section assignment?
3. Which source is authoritative for manager and section-head permissions?
4. Whether job-title or HR metadata can affect authorization.
5. Whether any external backend or relational table is authoritative for activation or permission enforcement.
6. Whether route selection or app scope can be treated as an authorization source.

## Status

Current status: NOT READY.
