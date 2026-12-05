/* Clear uses the shared Hrmnx/Nemawashi Supabase project. */
const CLEAR_SUPABASE_URL = "https://bftgnubawqwvpbqkldpm.supabase.co";
const CLEAR_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Uoky_Y8iSnzCu0wOa5_y-w_McGOJcJ4";

const clearSupabase = window.supabase.createClient(
  CLEAR_SUPABASE_URL,
  CLEAR_SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
);
window.clearSupabase = clearSupabase;