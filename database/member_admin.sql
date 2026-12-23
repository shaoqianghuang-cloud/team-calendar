-- ============================================================
-- 团队日历 · 成员维护（管理员 huangshaoqiang 可增删改成员档案）
-- 执行：云开发控制台 → PostgreSQL 管理 → SQL 编辑器 → 全选粘贴 → 执行
-- 幂等：可重复执行
-- 管理员标识：sub = 2133819677384994817（登录名 huangshaoqiang / 档案「黄少强」）
-- 说明：列级 GRANT 是覆盖式，必须包含全部可写列（含 dav_* 同步列）
-- ============================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;

GRANT UPDATE (name, dept, color, phone, email, avatar,
              dav_url, dav_user, dav_pass, dav_calendar, dav_label, dav_auto, dav_last)
  ON public.profiles TO authenticated;

DROP POLICY IF EXISTS p_insert ON public.profiles;
CREATE POLICY p_insert ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid() OR auth.uid()::text = '2133819677384994817');

DROP POLICY IF EXISTS p_update ON public.profiles;
CREATE POLICY p_update ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid() OR auth.uid()::text = '2133819677384994817')
  WITH CHECK (id = auth.uid() OR auth.uid()::text = '2133819677384994817');

DROP POLICY IF EXISTS p_delete ON public.profiles;
CREATE POLICY p_delete ON public.profiles FOR DELETE TO authenticated
  USING (auth.uid()::text = '2133819677384994817');
