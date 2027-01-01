/* Supabase connection for the blog and the TV (posts, videos, comments, reactions).
   Leave both empty and the site runs in demo mode with the sample posts.
   Find both in Supabase: open your project and click "Connect" at the top.
   The publishable key is meant to be public; the database's row-level security
   (supabase/schema.sql) is what keeps visitors from editing your posts.
   Never put a "secret" key here. */
window.NOOK_CONFIG = {
  supabaseUrl: "https://xkwyfmgrrqbualagonjn.supabase.co",      // e.g. "https://abcdefgh.supabase.co"
  supabaseAnonKey: "sb_publishable_tItb_r-Dy4deKP2psG5_YQ_lD1kWk9t"   // the long "anon public" key
};
