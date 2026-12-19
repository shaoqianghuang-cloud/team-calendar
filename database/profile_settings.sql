-- ============================================================
-- 团队日历 —— 成员档案重建 + 用户设置功能升级（2026-12-18 终版）
-- 在 云开发控制台 → PostgreSQL 管理 → SQL 编辑器，全选粘贴，一次性执行
-- 作用：
--   1) profiles 表新增 手机号 / 邮箱 / 头像 三列（用户设置功能需要）
--   2) 修复 profiles 的 INSERT 策略（此前未生效，导致新账号登录后自动建档 403）
--   3) 重新授权 UPDATE 覆盖新列（旧授权只有 name,dept,color）
--   4) 删除不属于团队的旧档案（team-01 删除重建后遗留的「黄绍强」）
--   5) 按云开发控制台的用户列表写入全部团队成员档案
-- 幂等：可重复执行
-- ============================================================

-- ---------- 1. 新增列 ----------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone  text DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email  text DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar text DEFAULT '';

-- ---------- 2. 修复 INSERT（RLS 策略 + GRANT） ----------
GRANT SELECT, INSERT ON public.profiles TO authenticated;

DROP POLICY IF EXISTS p_insert ON public.profiles;
CREATE POLICY p_insert ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

-- ---------- 3. UPDATE 授权覆盖新列 ----------
GRANT UPDATE (name, dept, color, phone, email, avatar) ON public.profiles TO authenticated;

DROP POLICY IF EXISTS p_update ON public.profiles;
CREATE POLICY p_update ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- ---------- 4. 清理不属于团队的旧档案 ----------
-- team-01 已删除重建，旧档案 id=2133050407366631425（黄绍强）失效
DELETE FROM public.profiles
 WHERE id NOT IN (
   '2133820543547416577','2133820401960558594','2133820308528242690',
   '2133820175677464578','2133820059138859009','2133819943392714753',
   '2133819677384994817'
 );

-- ---------- 5. 写入全部团队成员档案（id = 云开发控制台用户 ID） ----------
INSERT INTO public.profiles (id, name, dept, color) VALUES
  ('2133819677384994817', '黄少强', '总经办', '#2563eb'),
  ('2133819943392714753', '阮氏红绒', '总务部', '#0f9b8e'),
  ('2133820059138859009', '刘勇', '技术部', '#8b5cf6'),
  ('2133820543547416577', '邓氏秋', '', '#f59e0b'),
  ('2133820401960558594', '武氏碧儿', '', '#ec4899'),
  ('2133820308528242690', '罗玉琳', '', '#06b6d4'),
  ('2133820175677464578', '吴琼睿', '', '#a855f7')
ON CONFLICT (id) DO UPDATE
  SET name = EXCLUDED.name,
      dept = COALESCE(NULLIF(public.profiles.dept, ''), EXCLUDED.dept),
      color = EXCLUDED.color;

-- ---------- 结果自检：执行后应看到 7 行 ----------
-- SELECT id, name, dept FROM public.profiles ORDER BY name;
