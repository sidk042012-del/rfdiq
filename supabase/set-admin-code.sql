-- Run this AFTER admin-and-stats.sql. Make up your own long code (12+ characters) and
-- replace CHANGE-THIS-CODE below, keeping the quotation marks. Do not share the code.
-- If you leave it unchanged, nothing is saved.
with c as (select 'CHANGE-THIS-CODE'::text as code)
insert into public.admin_codes (code_hash, note)
select encode(extensions.digest(code, 'sha256'), 'hex'), 'owner'
from c where code <> 'CHANGE-THIS-CODE' and length(code) >= 12
on conflict do nothing;

-- To remove all admin Pro access later, run:
--   update public.subscriptions set status = 'none' where interval = 'admin';
-- To stop a code working, run:
--   delete from public.admin_codes;
