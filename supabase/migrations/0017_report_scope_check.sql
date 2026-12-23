-- ============================================================
-- 0017: the current report scope check, on every database
-- ============================================================
--
-- 0008 was improved after some databases had applied it. Those still compare a
-- report scope's signature with the expected one as they are, and in theory the
-- time that takes tells how much of a forged signature is right. This is the
-- function as 0008 has it now, which compares digests of the two. On a database
-- that got it with 0008, nothing changes.
--
-- Rights and the comment stay as they are. Idempotent: re-running it is harmless.

create or replace function reporting.scope_group_id()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  raw_scope   text := current_setting('reports.scope', true);
  parts       text[];
  uuid_re     constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  signing_key text;
begin
  if raw_scope is null or raw_scope = '' then
    return null;
  end if;

  parts := string_to_array(raw_scope, '.');
  if coalesce(array_length(parts, 1), 0) <> 4
     or parts[1] !~ uuid_re
     or parts[2] !~ '^[0-9]{1,12}$'
     or parts[3] !~ uuid_re
     or parts[4] !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  if to_timestamp(parts[2]::bigint) <= statement_timestamp() then
    return null;
  end if;

  select ds.decrypted_secret into signing_key
  from vault.decrypted_secrets ds
  where ds.name = 'reports_scope_key';

  if signing_key is null or signing_key = '' then
    return null;
  end if;

  -- Compare digests of the two signatures rather than the signatures
  -- themselves, so the comparison's timing reveals nothing about how much of
  -- a forged signature matches.
  if extensions.digest(
       encode(
         extensions.hmac(parts[1] || '.' || parts[2] || '.' || parts[3], signing_key, 'sha256'),
         'hex'
       ),
       'sha256'
     ) <> extensions.digest(parts[4], 'sha256') then
    return null;
  end if;

  return parts[1]::uuid;
end;
$$;
