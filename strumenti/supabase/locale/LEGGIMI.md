# Prove in locale della funzione `crm-api` (API e MCP)

La funzione dei server `supabase/functions/crm-api/index.ts` si prova su un **PostgreSQL locale**, senza Supabase e senza toccare il database vero.

Serve: PostgreSQL 16 (utente `postgres`), `deno`, Python 3.

```
PGPASSWORD=<password locale> PGHOST=localhost python3 strumenti/supabase/locale/prova_api_locale.py
```

Lo script ricrea da capo il database locale `crm_api_prova`:

1. `1_finto_supabase.sql`: i ruoli `anon`, `authenticated`, `service_role`, `auth.uid()`, `auth.jwt()`, `auth.users` e un finto `vault`;
2. tutte le migrazioni di `../migrazioni/` nello schema `prova`;
3. `2_permessi.sql`: come fa `applica_migrazioni.py` su uno schema nuovo (funzioni con il loro `search_path`, permessi a `authenticated`, `crm_api_accesso` tolta);
4. `3_dati.sql`: tre persone (PA superadmin, LB e CM utenti; LB con D7), tre pipeline, due deal (DL-000001 di PA con LB a supporto, DL-000002 di CM), un'azienda, un contatto, un'azione.

Poi PA (superadmin) crea una chiave per sé e una per LB, avvia la funzione sulla porta 8000 e controlla 43 cose: permessi (LB vede il deal a cui è a supporto ma non ci scrive né lo elimina, non vede quello di CM; LB non crea chiavi), scritture e registro, doppioni evitati, cambio di stato (motivo, cifra, «Revisione» alla riapertura), eliminazione nel cestino, server MCP, D7 spento, tetto giornaliero, chiave revocata.
