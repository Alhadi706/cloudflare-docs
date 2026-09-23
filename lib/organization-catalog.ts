export interface OfficialSectionTemplate {
  id: string;
  code: string;
  name_ar: string;
  name_en: string;
  department_code: string;
}

export interface OfficialDepartmentTemplate {
  catalog_id: number;
  code: string;
  name_ar: string;
  name_en: string;
  category: string;
  app_scope: string | null;
  ui_icon: string;
  ui_color: string;
  frontend_route: string;
  display_order: number;
  sections: OfficialSectionTemplate[];
}

function section(departmentCode: string, index: number, nameAr: string, nameEn: string): OfficialSectionTemplate {
  const serial = String(index).padStart(2, '0');
  return {
    id: `${departmentCode}-SEC-${serial}`,
    code: `${departmentCode}-SEC-${serial}`,
    name_ar: nameAr,
    name_en: nameEn,
    department_code: departmentCode,
  };
}

export const PLATFORM_DEPARTMENT_CATALOG: OfficialDepartmentTemplate[] = [
  {
    catalog_id: 1,
    code: 'ADMIN',
    name_ar: 'الإدارة العامة',
    name_en: 'General Administration',
    category: 'administration',
    app_scope: 'admin-affairs',
    ui_icon: 'Building2',
    ui_color: '#475569',
    frontend_route: '/dashboard/admin-control',
    display_order: 10,
    sections: [
      section('ADMIN', 1, 'قسم الشؤون الإدارية', 'Administrative Affairs'),
      section('ADMIN', 2, 'قسم الخدمات العامة', 'General Services'),
      section('ADMIN', 3, 'قسم الأرشفة والوثائق', 'Records and Archives'),
    ],
  },
  {
    catalog_id: 2,
    code: 'HR',
    name_ar: 'إدارة الموارد البشرية',
    name_en: 'Human Resources',
    category: 'administration',
    app_scope: 'admin-affairs',
    ui_icon: 'Users',
    ui_color: '#0891b2',
    frontend_route: '/dashboard/hr-center',
    display_order: 20,
    sections: [
      section('HR', 1, 'قسم شؤون المستخدمين', 'Personnel Affairs'),
      section('HR', 2, 'قسم التدريب والتطوير', 'Training and Development'),
      section('HR', 3, 'قسم البيانات والإحصاء', 'HR Data and Statistics'),
      section('HR', 4, 'قسم النظم والملاكات', 'Organization and Staffing'),
    ],
  },
  {
    catalog_id: 3,
    code: 'FIN',
    name_ar: 'إدارة المالية',
    name_en: 'Finance',
    category: 'finance',
    app_scope: 'finance',
    ui_icon: 'DollarSign',
    ui_color: '#0f766e',
    frontend_route: '/dashboard/finance-hub',
    display_order: 30,
    sections: [
      section('FIN', 1, 'قسم الميزانيات', 'Budgets'),
      section('FIN', 2, 'قسم النفقات والتخصيصات', 'Expenditure and Allocations'),
      section('FIN', 3, 'قسم المحاسبة', 'Accounting'),
      section('FIN', 4, 'قسم التقارير المالية', 'Financial Reporting'),
    ],
  },
  {
    catalog_id: 4,
    code: 'PROC',
    name_ar: 'إدارة المشتريات',
    name_en: 'Procurement',
    category: 'materials',
    app_scope: 'materials',
    ui_icon: 'ShoppingCart',
    ui_color: '#ca8a04',
    frontend_route: '/dashboard/procurement',
    display_order: 40,
    sections: [
      section('PROC', 1, 'قسم طلبات الشراء', 'Purchase Requests'),
      section('PROC', 2, 'قسم الموردين والعقود', 'Suppliers and Contracts'),
      section('PROC', 3, 'قسم المتابعة والتوريد', 'Procurement Follow-up'),
    ],
  },
  {
    catalog_id: 5,
    code: 'MAINT',
    name_ar: 'إدارة الصيانة',
    name_en: 'Maintenance',
    category: 'operations',
    app_scope: 'maintenance',
    ui_icon: 'Wrench',
    ui_color: '#dc2626',
    frontend_route: '/dashboard/maintenance',
    display_order: 50,
    sections: [
      section('MAINT', 1, 'قسم تخطيط الصيانة', 'Maintenance Planning'),
      section('MAINT', 2, 'قسم مراقبة الآبار', 'Well Monitoring'),
      section('MAINT', 3, 'قسم الدعم الفني', 'Technical Support'),
      section('MAINT', 4, 'قسم مراقبة التشغيل', 'Operations Monitoring'),
    ],
  },
  {
    catalog_id: 6,
    code: 'PROJ',
    name_ar: 'إدارة المشاريع',
    name_en: 'Projects Control',
    category: 'operations',
    app_scope: 'maintenance',
    ui_icon: 'FolderKanban',
    ui_color: '#7c3aed',
    frontend_route: '/dashboard/projects-control',
    display_order: 60,
    sections: [
      section('PROJ', 1, 'قسم إدارة المشاريع', 'Project Management'),
      section('PROJ', 2, 'قسم متابعة المقاولين', 'Contractor Follow-up'),
      section('PROJ', 3, 'قسم التخطيط والإنجاز', 'Planning and Delivery'),
    ],
  },
  {
    catalog_id: 7,
    code: 'ASSET',
    name_ar: 'إدارة الأصول',
    name_en: 'Asset Management',
    category: 'materials',
    app_scope: 'materials',
    ui_icon: 'Package',
    ui_color: '#ea580c',
    frontend_route: '/dashboard/admin-gateway/assets/registry',
    display_order: 70,
    sections: [
      section('ASSET', 1, 'قسم سجل الأصول', 'Asset Registry'),
      section('ASSET', 2, 'قسم المخزون', 'Inventory'),
      section('ASSET', 3, 'قسم الأسطول والمركبات', 'Fleet and Vehicles'),
      section('ASSET', 4, 'قسم المشتريات', 'Purchasing'),
    ],
  },
  {
    catalog_id: 8,
    code: 'GIS',
    name_ar: 'مركز الاستشعار عن بعد',
    name_en: 'GIS and Remote Sensing',
    category: 'spatial',
    app_scope: 'remote-sensing',
    ui_icon: 'Globe',
    ui_color: '#2563eb',
    frontend_route: '/dashboard/gis-sovereignty',
    display_order: 80,
    sections: [
      section('GIS', 1, 'قسم التحليل المكاني', 'Spatial Analysis'),
      section('GIS', 2, 'قسم الاستخبارات الفضائية', 'Satellite Intelligence'),
      section('GIS', 3, 'قسم مساحة العمل الهندسية', 'Engineering Workspace'),
      section('GIS', 4, 'قسم التحقق الحقلي', 'Field Verification'),
    ],
  },
  {
    catalog_id: 9,
    code: 'IT',
    name_ar: 'إدارة تقنية المعلومات',
    name_en: 'Information Technology',
    category: 'technology',
    app_scope: 'services',
    ui_icon: 'Shield',
    ui_color: '#4f46e5',
    frontend_route: '/dashboard/system-explorer',
    display_order: 90,
    sections: [
      section('IT', 1, 'قسم دعم الأنظمة', 'Systems Support'),
      section('IT', 2, 'قسم أمن المعلومات', 'Information Security'),
      section('IT', 3, 'قسم البنية التحتية', 'Infrastructure'),
    ],
  },
  {
    catalog_id: 10,
    code: 'OPS',
    name_ar: 'إدارة العمليات',
    name_en: 'Operations',
    category: 'operations',
    app_scope: 'maintenance',
    ui_icon: 'Activity',
    ui_color: '#16a34a',
    frontend_route: '/dashboard/operations-maintenance',
    display_order: 100,
    sections: [
      section('OPS', 1, 'قسم مراقبة التشغيل', 'Operations Monitoring'),
      section('OPS', 2, 'قسم تنسيق الأعمال', 'Work Coordination'),
      section('OPS', 3, 'قسم تقارير الأداء', 'Performance Reporting'),
    ],
  },
  {
    catalog_id: 11,
    code: 'CORR',
    name_ar: 'إدارة التآكل',
    name_en: 'Corrosion Management',
    category: 'operations',
    app_scope: 'corrosion',
    ui_icon: 'AlertCircle',
    ui_color: '#b91c1c',
    frontend_route: '/dashboard/corrosion',
    display_order: 110,
    sections: [
      section('CORR', 1, 'قسم المراقبة الدورية والصيانة', 'Routine Monitoring and Maintenance'),
      section('CORR', 2, 'قسم الدعم الفني', 'Technical Support'),
      section('CORR', 3, 'قسم المكونات الهندسية والطلاء', 'Engineering Components and Coating'),
    ],
  },
  {
    catalog_id: 12,
    code: 'FLEET',
    name_ar: 'إدارة الأسطول',
    name_en: 'Fleet',
    category: 'materials',
    app_scope: 'materials',
    ui_icon: 'Truck',
    ui_color: '#d97706',
    frontend_route: '/dashboard/fleet',
    display_order: 120,
    sections: [
      section('FLEET', 1, 'قسم تشغيل الأسطول', 'Fleet Operations'),
      section('FLEET', 2, 'قسم الصيانة الدورية', 'Scheduled Maintenance'),
      section('FLEET', 3, 'قسم الوقود والحركة', 'Fuel and Dispatch'),
    ],
  },
  {
    catalog_id: 13,
    code: 'LEGAL',
    name_ar: 'الإدارة القانونية',
    name_en: 'Legal Affairs',
    category: 'administration',
    app_scope: 'admin-affairs',
    ui_icon: 'FileText',
    ui_color: '#64748b',
    frontend_route: '/dashboard/admin-control',
    display_order: 130,
    sections: [
      section('LEGAL', 1, 'قسم العقود', 'Contracts'),
      section('LEGAL', 2, 'قسم الشؤون القانونية', 'Legal Affairs'),
      section('LEGAL', 3, 'قسم الامتثال', 'Compliance'),
    ],
  },
  {
    catalog_id: 14,
    code: 'ENG',
    name_ar: 'إدارة الهندسة والدعم الفني',
    name_en: 'Engineering and Technical Support',
    category: 'engineering',
    app_scope: 'remote-sensing',
    ui_icon: 'Pencil',
    ui_color: '#0284c7',
    frontend_route: '/dashboard/map-shell?pack=engineering',
    display_order: 140,
    sections: [
      section('ENG', 1, 'قسم الهندسة المدنية', 'Civil Engineering'),
      section('ENG', 2, 'قسم الدعم الفني', 'Technical Support'),
      section('ENG', 3, 'قسم التصميم والمراجعة', 'Design and Review'),
    ],
  },
  {
    catalog_id: 15,
    code: 'CTRL',
    name_ar: 'إدارة التحكم',
    name_en: 'Control Center',
    category: 'operations',
    app_scope: 'maintenance',
    ui_icon: 'Activity',
    ui_color: '#059669',
    frontend_route: '/dashboard/control-center',
    display_order: 150,
    sections: [
      section('CTRL', 1, 'قسم رصد الضغوط', 'Pressure Monitoring'),
      section('CTRL', 2, 'قسم إدارة المحطات', 'Station Management'),
      section('CTRL', 3, 'قسم التحكم والسيطرة', 'SCADA Control'),
    ],
  },
  {
    catalog_id: 16,
    code: 'INTEL',
    name_ar: 'إدارة الذكاء والتحليلات',
    name_en: 'Intelligence and Analytics',
    category: 'technology',
    app_scope: 'services',
    ui_icon: 'BarChart3',
    ui_color: '#9333ea',
    frontend_route: '/dashboard/intelligence',
    display_order: 160,
    sections: [
      section('INTEL', 1, 'قسم مركز الاستخبارات', 'Intelligence Center'),
      section('INTEL', 2, 'قسم التحليلات والتقارير', 'Analytics and Reporting'),
      section('INTEL', 3, 'قسم النماذج الذكية', 'Intelligent Models'),
    ],
  },
  {
    catalog_id: 17,
    code: 'CONT',
    name_ar: 'إدارة العقود',
    name_en: 'Contracts',
    category: 'administration',
    app_scope: 'admin-affairs',
    ui_icon: 'FileText',
    ui_color: '#334155',
    frontend_route: '/dashboard/contracts',
    display_order: 170,
    sections: [
      section('CONT', 1, 'قسم إعداد العقود', 'Contract Preparation'),
      section('CONT', 2, 'قسم متابعة العقود', 'Contract Follow-up'),
      section('CONT', 3, 'قسم المطالبات', 'Claims'),
    ],
  },
  {
    catalog_id: 18,
    code: 'COMM',
    name_ar: 'إدارة المراسلات',
    name_en: 'Correspondence',
    category: 'administration',
    app_scope: 'admin-affairs',
    ui_icon: 'Mail',
    ui_color: '#0e7490',
    frontend_route: '/dashboard/communications',
    display_order: 180,
    sections: [
      section('COMM', 1, 'قسم الوارد والصادر', 'Inbound and Outbound'),
      section('COMM', 2, 'قسم سير العمل', 'Workflow'),
      section('COMM', 3, 'قسم المتابعة', 'Follow-up'),
    ],
  },
  {
    catalog_id: 19,
    code: 'DOC',
    name_ar: 'إدارة الوثائق والمعلومات',
    name_en: 'Documentation and Information',
    category: 'administration',
    app_scope: 'admin-affairs',
    ui_icon: 'BookOpen',
    ui_color: '#475569',
    frontend_route: '/dashboard/documentation-hub',
    display_order: 190,
    sections: [
      section('DOC', 1, 'قسم إدارة الوثائق', 'Document Management'),
      section('DOC', 2, 'قسم الأرشفة الرقمية', 'Digital Archiving'),
      section('DOC', 3, 'قسم جودة المعلومات', 'Information Quality'),
    ],
  },
];

export const OFFICIAL_DEPARTMENT_CODES = PLATFORM_DEPARTMENT_CATALOG.map((department) => department.code);

const DEPARTMENT_BY_CODE = new Map(PLATFORM_DEPARTMENT_CATALOG.map((department) => [department.code, department]));

export function normalizeDepartmentCode(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return code && DEPARTMENT_BY_CODE.has(code) ? code : null;
}

export function getOfficialDepartment(code: string | null | undefined): OfficialDepartmentTemplate | undefined {
  const normalized = normalizeDepartmentCode(code);
  return normalized ? DEPARTMENT_BY_CODE.get(normalized) : undefined;
}

export function getOfficialDepartments(codes?: Array<string | null | undefined>): OfficialDepartmentTemplate[] {
  if (!codes) return [...PLATFORM_DEPARTMENT_CATALOG];
  const wanted = new Set(codes.map(normalizeDepartmentCode).filter((code): code is string => Boolean(code)));
  return PLATFORM_DEPARTMENT_CATALOG.filter((department) => wanted.has(department.code));
}

export function getOfficialSections(departmentCodes?: Array<string | null | undefined>): OfficialSectionTemplate[] {
  return getOfficialDepartments(departmentCodes).flatMap((department) => department.sections);
}

export function getDepartmentCodesForAppScope(scope: string | null | undefined): string[] {
  const normalized = String(scope ?? '').trim().toLowerCase();
  if (!normalized || normalized === 'all' || normalized === 'platform') return [...OFFICIAL_DEPARTMENT_CODES];
  const scopeKey = normalized === 'gis' ? 'remote-sensing' : normalized;
  return PLATFORM_DEPARTMENT_CATALOG
    .filter((department) => department.app_scope === scopeKey)
    .map((department) => department.code);
}

export function getDepartmentCodesForAppScopes(scopes: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const scope of scopes) {
    for (const code of getDepartmentCodesForAppScope(scope)) {
      if (!seen.has(code)) {
        seen.add(code);
        result.push(code);
      }
    }
  }

  return result;
}