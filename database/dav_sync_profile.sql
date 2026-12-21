-- ============================================================
-- 团队日历 · CalDAV 同步源存到云端账号（实现多端一致）
-- 作用：同一账号在手机 / 电脑 / 平板登录后，自动沿用同一套日历同步配置
-- 执行：云开发控制台 → PostgreSQL 管理 → SQL 编辑器 → 全选粘贴 → 执行
-- 幂等：可重复执行
-- ============================================================

-- ---------- 1. 新增同步源字段 ----------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS dav_url      text DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS dav_user     text DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS dav_pass     text DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS dav_calendar text DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS dav_label    text DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS dav_auto     boolean DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS dav_last     text DEFAULT '';

-- ---------- 2. 列级 UPDATE 授权必须覆盖新列（PostgreSQL 列级 GRANT 是覆盖式） ----------
GRANT UPDATE (name, dept, color, phone, email, avatar,
              dav_url, dav_user, dav_pass, dav_calendar, dav_label, dav_auto, dav_last)
  ON public.profiles TO authenticated;

-- ---------- 3. 确认行级策略仍在（只允许改自己的档案） ----------
DROP POLICY IF EXISTS p_update ON public.profiles;
CREATE POLICY p_update ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- ---------- 结果自检：执行后应能看到 0 行错误 ----------
-- SELECT id, name, dav_url, dav_auto FROM public.profiles;
