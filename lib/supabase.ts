import { createClient } from '@supabase/supabase-js'

// Серверный клиент с service_role — используется только в API-роутах.
// Ключ не попадает в браузер, поэтому запись идёт в обход RLS.
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''
)
