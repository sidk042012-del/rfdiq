// Offflow settings. The publishable key is meant to be public:
// the database rules (row-level security) are what keep each person's data private.
window.RFDIQ_CONFIG = {
  SUPABASE_URL: "https://lxodlpldmuvjvhjapkhv.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_bdubRzyOdvAJ79dGh5hXuA_dBy_8Ge9",
  // Optional: your deployed Tabroom Worker link, so Auto-fetch works for everyone.
  TABROOM_WORKER_URL: "",
  // The "debaters use Offflow" section shows the real number of accounts once it reaches this many.
  // Set it to 1 to show it from the first account.
  SHOW_COUNT_AT: 25
};
