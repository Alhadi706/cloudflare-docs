BEGIN;

DO $phase3$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'digital_app') THEN
    CREATE ROLE digital_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD NULL;
  END IF;
END
$phase3$;

GRANT CONNECT ON DATABASE digital_employees TO digital_app;
GRANT USAGE ON SCHEMA hr_core, workspace, admin_core TO digital_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  hr_core.employees,
  workspace.departments,
  admin_core.sections
TO digital_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA hr_core, workspace, admin_core TO digital_app;

ALTER TABLE hr_core.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_core.sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS phase3_tenant_isolation ON hr_core.employees;
CREATE POLICY phase3_tenant_isolation ON hr_core.employees
  FOR ALL TO digital_app
  USING (tenant_id = current_setting('app.tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true));

DROP POLICY IF EXISTS phase3_tenant_isolation ON workspace.departments;
CREATE POLICY phase3_tenant_isolation ON workspace.departments
  FOR ALL TO digital_app
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

DROP POLICY IF EXISTS phase3_tenant_isolation ON admin_core.sections;
CREATE POLICY phase3_tenant_isolation ON admin_core.sections
  FOR ALL TO digital_app
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

COMMIT;

-- Before switching DB_USER to digital_app, assign a password out-of-band and
-- run SET LOCAL app.tenant_id = '<verified tenant UUID>' in every transaction.
-- After all consumers are migrated, enforce owner isolation with:
-- ALTER TABLE hr_core.employees FORCE ROW LEVEL SECURITY;
-- ALTER TABLE workspace.departments FORCE ROW LEVEL SECURITY;
-- ALTER TABLE admin_core.sections FORCE ROW LEVEL SECURITY;