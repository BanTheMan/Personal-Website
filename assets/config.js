/* Supabase connection for the blog (posts, comments, reactions).
   Leave both empty and the site runs in demo mode with the sample posts.
   Find these in Supabase: Project Settings → API.
   The anon key is meant to be public; the database's row-level security
   (supabase/schema.sql) is what keeps visitors from editing your posts. */
window.NOOK_CONFIG = {
  supabaseUrl: "",      // e.g. "https://abcdefgh.supabase.co"
  supabaseAnonKey: ""   // the long "anon public" key
};
