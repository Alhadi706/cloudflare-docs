# PHASE 0 — توثيق المسارات المجمدة والفعالة

> **التاريخ:** 2026-09-02  
> **الحالة:** مرحلة التثبيت والتجميد  
> **الهدف:** تثبيت نقطة بداية نظيفة بـ `auth_tenants` و `auth_users` كمصادر رسمية وتجميد الأنظمة التجريبية

---

## مصادر البيانات الرسمية

| المصدر | الجدول | البيئة | الحالة |
|--------|--------|--------|--------|
| **Users** | `auth_users` | PostgreSQL | ✅ مصدر وحيد |
| **Tenants** | `auth_tenants` | PostgreSQL | ✅ مصدر وحيد |
| **Requests** | `auth_tenant_requests` | PostgreSQL | ✅ مصدر وحيد |

---

## مسارات الدخول الفعالة (حية)

### ✅ `/api/auth/login-credentials` — دخول موحد (username + password)
- **الدور:** دخول موحد للمدراء والموظفين
- **المصدر:** `auth_users` (PostgreSQL)
- **البيئة:** الإنتاج + التطوير
- **الحالة:** **فعّال ويعمل**
- **الملاحظات:**
  - استعلام من `auth_users` فقط (سطر 76)
  - تحقق من كلمة المرور بـ `verifyPassword()`
  - ينشئ JWT من `makeAuthToken()`
  - لا يستخدم JSON stores

### ✅ `/api/auth/dev-quick-login` — دخول تطويري سريع
- **الدور:** دخول admin للتطوير والاختبار
- **المصدر:** محلي (بدون DB، بدون كلمة مرور)
- **البيئة:** التطوير فقط
- **الحالة:** **فعّال — محمي بـ `DEV_PORTAL_ENABLED=1`**
- **الملاحظات:**
  - يتطلب `DEV_PORTAL_ENABLED !== '1'` للرد برفض
  - ينشئ token مؤقت لـ tenant `INFRA_OPS`
  - مسار `/dev.d-me.ly` يعمل بنفس المتغير
  - سيتم تعطيله قبل الإطلاق الإنتاجي

### ✅ `/api/auth/activate` — تفعيل البريد الإلكتروني
- **الدور:** تفعيل حساب بعد تلقي رابط من البريد
- **المصدر:** `auth_users` (PostgreSQL)
- **البيئة:** الإنتاج + التطوير
- **الحالة:** **فعّال**
- **الملاحظات:**
  - يقرأ من `lib/user-store.ts` لكن قد يكون مختلط مع JSON
  - **تحقق مطلوب:** هل يستعلم من PostgreSQL أم JSON؟

### ✅ `/api/auth/admin-login` — دخول مدير النظام
- **الدور:** دخول مدير النظام بـ username + password محمي
- **المصدر:** `auth_users` (PostgreSQL)
- **البيئة:** الإنتاج + التطوير
- **الحالة:** **فعّال**
- **الملاحظات:**
  - كلمة المرور محمية (معروفة للمسؤولين فقط)
  - تم إصلاح الثغرات في PHASE 0

---

## مسارات مجمدة (معطلة)

### ❌ `/api/auth/google/owner/start` — بداية Google OAuth
- **السبب:** تم تجميد Google OAuth
- **البيئة:** كانت في التطوير/الاختبار فقط
- **الحالة:** **مجمّد — يرد 403 `oauth_disabled`**
- **الملاحظات:**
  - لا توجد متغيرات `GOOGLE_CLIENT_ID` في `.env.local`
  - يمكن إعادة التفعيل في PHASE 5 إذا لزم الأمر

### ❌ `/api/auth/google/owner/callback` — رد الاتصال OAuth
- **السبب:** تم تجميد Google OAuth
- **الحالة:** **مجمّد — يرد 403 `oauth_disabled`**

### ❌ `/api/auth/device-activate` — تفعيل الجهاز
- **السبب:** تم تجميد Device Activation في نموذج الهوية الموحد
- **الحالة:** **مجمّد — يرد 403 `device_activation_disabled`**
- **الملاحظات:**
  - `components/auth/DeviceActivationPanel.tsx` سيظهر رسالة "معطل"
  - لا توجد نقاط نهاية رسمية لتفعيل الجهاز

### ❌ `/api/auth/register` — تسجيل عام
- **السبب:** تم تجميد التسجيل العام (يتم الدعوة فقط)
- **الحالة:** **مجمّد — يرد 403 `registration_disabled`**
- **الملاحظات:**
  - فقط مسؤولو الهوية يمكنهم إنشاء حسابات جديدة عبر الدعوة
  - التسجيل العام سيعيد تفعيله في PHASE 2 إذا لزم الأمر

### ⚠️ `/api/auth/mobile/*` — طلبات الوصول الجوال
- **السبب:** تطويري (قد يستخدم JSON)
- **الحالة:** **مجمّد — يتطلب تقييم في PHASE 1**
- **الملاحظات:**
  - قد يكون مرتبط بـ `enable_departments` JSON
  - سيتم مراجعته بعد نموذج الإدارات الموحد

---

## متغيرات البيئة — المتطلبات

### ✅ المتغيرات المطلوبة لـ PHASE 0

```bash
# ─ Auth Core
AUTH_SECRET=owner-platform-secret-2026-change-this    # توقيع JWT
PLATFORM_OWNER_EMAIL=alhadiasd@gmail.com               # بريد المالك

# ─ Database (مضمن في الكود)
DATABASE_URL=postgresql://...                          # يستخدم من نظام البيئة

# ─ Frozen Systems (واضح)
DEV_PORTAL_ENABLED=1                                   # دخول تطويري فقط
PHASE0_FROZEN_GOOGLE_OAUTH=true                        # Google OAuth معطل
PHASE0_FROZEN_DEVICE_ACTIVATION=true                   # Device Activation معطل
PHASE0_FROZEN_OPEN_REGISTRATION=true                   # التسجيل العام معطل
```

### ❌ المتغيرات المعطلة (لا تستخدم)

```bash
# لا توجد في .env.local
GOOGLE_CLIENT_ID                    # معطل في PHASE 0
GOOGLE_CLIENT_SECRET                # معطل في PHASE 0
DEVICE_ACTIVATION_SECRET            # معطل في PHASE 0
AUTH_STORE_BACKEND=json             # لا تستخدم JSON stores
```

---

## الملفات المرجحة للمراجعة/التعديل

| الملف | الحالة | ملاحظات |
|------|--------|----------|
| `.env.local` | ✅ محدّث | متغيرات PHASE0 واضحة |
| `middleware.ts` | ✅ محقق | تحقق من Bearer token بـ cryptographic |
| `app/api/auth/login-credentials/route.ts` | ✅ محقق | استخدام `auth_users` من PostgreSQL |
| `app/api/auth/dev-quick-login/route.ts` | ✅ محقق | محمي بـ `DEV_PORTAL_ENABLED` |
| `app/api/auth/activate/route.ts` | ⚠️ يتطلب تحقق | التأكد من استخدام PostgreSQL فقط |
| `app/api/auth/google/owner/*` | ❌ مجمّد | يرد 403 مباشرة |
| `app/api/auth/device-activate` | ❌ مجمّد | يرد 403 مباشرة |
| `app/api/auth/register` | ❌ مجمّد | يرد 403 مباشرة |
| `components/auth/LoginPanel.tsx` | ✅ محقق | توجيه إلى `login-credentials` |
| `components/auth/DeviceActivationPanel.tsx` | ⚠️ يتطلب تحديث | عرض رسالة "معطل" |

---

## اختبار الإغلاق — متطلبات PHASE 0

- [ ] **دخول المالك يعمل** — `POST /api/auth/login-credentials` بـ بريد المالك
- [x] **الدخول التطويري يعمل** — `POST /api/auth/dev-quick-login` بـ `DEV_PORTAL_ENABLED=1`
- [ ] **الدخول العادي موثق** — جميع المسارات والحالات معروّفة قبل PHASE 1
- [ ] **لا مسار مجمّد ظاهر** — جميع النقاط النهائية المعطلة ترد رسائل واضحة

---

## الخطوات التالية — PHASE 1

بعد إغلاق PHASE 0 بنجاح:
1. ✅ تثبيت `platform_department_catalog` الكامل
2. ✅ ربط `auth_users` بـ Tenant + Department + Section
3. ✅ إنشاء نموذج التفعيل الموحد
4. ✅ بناء RBAC النهائي

---

**آخر تحديث:** 2026-09-02 | **حالة التوثيق:** نهائي
