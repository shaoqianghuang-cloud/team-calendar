-- ============================================================
-- 团队日历协作工具 —— CloudBase for Supabase 版建表脚本
-- 在云开发控制台 → PostgreSQL 管理 → SQL 编辑器，逐段执行
-- 关键顺序：建表 → 默认值 → 建索引 → GRANT → ENABLE RLS → CREATE POLICY
-- 注意1：GRANT 与 RLS 是两道独立闸门，漏 GRANT 会得到 42501 错误
-- 注意2：events 的读取策略引用 shares，必须先建 shares 再建 events
-- 执行顺序：1.profiles → 2.shares → 3.events
-- ============================================================

-- ---------- 1. profiles 成员档案 ----------
CREATE TABLE IF NOT EXISTS public.profiles (
  id          varchar(64) PRIMARY KEY,
  name        text NOT NULL,
  dept        text DEFAULT '',
  color       text DEFAULT '#64748b',
  created_at  timestamptz DEFAULT now()
);

COMMENT ON TABLE public.profiles IS '成员档案，id 等于 CloudBase JWT 的 sub';

GRANT SELECT, INSERT ON public.profiles TO authenticated;
GRANT UPDATE (name, dept, color) ON public.profiles TO authenticated;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_select ON public.profiles;
CREATE POLICY p_select ON public.profiles FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS p_update ON public.profiles;
CREATE POLICY p_update ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid());

-- 首次登录自动补个人档案（只能插入自己的 id）
DROP POLICY IF EXISTS p_insert ON public.profiles;
CREATE POLICY p_insert ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());


-- ---------- 2. shares 共享授权 ----------
CREATE TABLE IF NOT EXISTS public.shares (
  id          varchar(64) PRIMARY KEY,
  owner_id    varchar(64) NOT NULL DEFAULT (auth.uid()),
  viewer_id   varchar(64) NOT NULL,
  created_at  timestamptz DEFAULT now(),
  UNIQUE (owner_id, viewer_id)
);
CREATE INDEX IF NOT EXISTS idx_shares_viewer ON public.shares(viewer_id);

GRANT SELECT, INSERT, DELETE ON public.shares TO authenticated;
ALTER TABLE public.shares ENABLE ROW LEVEL SECURITY;

-- 双方可读（主人看自己授权的，被授权者看谁授权给我）
DROP POLICY IF EXISTS s_select ON public.shares;
CREATE POLICY s_select ON public.shares FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR viewer_id = auth.uid());
-- 只有主人能授权 / 撤销
DROP POLICY IF EXISTS s_insert ON public.shares;
CREATE POLICY s_insert ON public.shares FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
DROP POLICY IF EXISTS s_delete ON public.shares;
CREATE POLICY s_delete ON public.shares FOR DELETE TO authenticated USING (owner_id = auth.uid());


-- ---------- 3. events 日程 / 外出记录 ----------
CREATE TABLE IF NOT EXISTS public.events (
  id            varchar(64) PRIMARY KEY,
  owner_id      varchar(64) NOT NULL DEFAULT (auth.uid()),
  title         text NOT NULL,
  start_at      timestamptz NOT NULL,
  end_at        timestamptz NOT NULL,
  all_day       boolean DEFAULT false,
  location_text text DEFAULT '',
  status        text NOT NULL DEFAULT 'busy',
  visibility   text NOT NULL DEFAULT 'shared',
  note          text DEFAULT '',
  version       integer DEFAULT 1,
  created_at    timestamptz DEFAULT now(),
  updated_at    timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_events_owner ON public.events(owner_id);
CREATE INDEX IF NOT EXISTS idx_events_time ON public.events(start_at, end_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.events TO authenticated;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- 读取：自己的 + public + 被授权人的 shared
DROP POLICY IF EXISTS e_select ON public.events;
CREATE POLICY e_select ON public.events FOR SELECT TO authenticated USING (
  owner_id = auth.uid()
  OR visibility = 'public'
  OR (visibility = 'shared' AND EXISTS (
        SELECT 1 FROM public.shares s
        WHERE s.owner_id = events.owner_id AND s.viewer_id = auth.uid()))
);

-- 写入：只能写自己的
DROP POLICY IF EXISTS e_insert ON public.events;
CREATE POLICY e_insert ON public.events FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
DROP POLICY IF EXISTS e_update ON public.events;
CREATE POLICY e_update ON public.events FOR UPDATE TO authenticated USING (owner_id = auth.uid());
DROP POLICY IF EXISTS e_delete ON public.events;
CREATE POLICY e_delete ON public.events FOR DELETE TO authenticated USING (owner_id = auth.uid());


-- ============================================================
-- 注册新成员：在 Auth 里创建用户后，往 profiles 插一行（可用云函数/service_role）
-- INSERT INTO public.profiles (id, name, dept) VALUES ('<auth用户sub>', '张三', '业务部');
--
-- 说明：
--   - auth.uid() 取当前 JWT 的 sub（CloudBase 提供，兼容写法：
--     current_setting('request.jwt.claims', true)::json->>'sub'）
--   - anon 角色只有 Publishable Key，sub 是固定串 "anon"，不应有业务表权限
--   - service_role 绕过 RLS，只放云函数环境变量，严禁前端
-- ============================================================
