-- 對 public schema 所有資料表開啟 RLS（不建 policy），在 Supabase SQL Editor 執行；可重複執行
-- 本站資料一律經 server API 以 Prisma 存取（資料表擁有者連線，不受 RLS 影響），前端不直接用 Supabase client 查表
-- 開啟後 Supabase REST（anon/authenticated key）讀寫一律被擋，避免繞過 requireOwner 讀到進價等內部資料
-- 新增資料表後也要開啟（可再執行一次本檔）
DO $$
DECLARE
    t record;
BEGIN
    FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
    END LOOP;
END $$;

-- 檢查：應該全部是 true
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;
