import { createClient } from '@supabase/supabase-js'

const DEFAULT_URL = 'https://rlwyuggwqwcrblxvugaw.supabase.co'
const DEFAULT_PUBLISHABLE_KEY = 'sb_publishable_Xy3tA279p57YyodaiHfrkw_twvDD7Dm'

export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || DEFAULT_URL
export const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || DEFAULT_PUBLISHABLE_KEY

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
})
