/* Collegamento della pagina a Supabase (30/11/2026, passo 4).
   Qui va SOLO la chiave pubblica (publishable): può stare nella pagina perché da sola non legge nulla,
   la protezione sta nell'accesso (Supabase Auth) e nelle regole riga per riga del database.
   MAI qui la password del database né la chiave segreta (sb_secret_…).
   schema: "public" = dati veri; "prova" = database delle prove (scelta di Paolo del 30/11). */
window.CRM_CONFIG = {
  url: "https://kfkmxzrkbyrkcdairmiv.supabase.co",
  chiavePubblica: "sb_publishable_3dOfStcFdE3ZYdbr7TEd2w_Mnw3L-gy",
  schema: "public",
  /* «Password dimenticata?» nella pagina di accesso (codice via email). Spento il 30/11 (decisione di Paolo): si accende con true
     dopo aver configurato in Supabase la posta aziendale (Microsoft 365, SMTP) e il modello dell'email «Reset password» con {{ .Token }}. */
  recuperoPassword: false
};
