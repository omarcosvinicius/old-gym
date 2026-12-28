// Endereço do projeto no Supabase.
// A chave "publishable" (sb_publishable_...) é feita para ficar pública: quem protege
// os dados são o login e as regras do banco (supabase/1-banco.sql).
// NUNCA coloque aqui a chave secreta (sb_secret_... ou service_role) nem senha.
// Vazio = o app funciona só no aparelho, sem nuvem.
// Ao mudar o endereço, mude também o connect-src no index.html.
export const SUPABASE_URL = 'https://ghhvbisbjzkyzmyvpzuz.supabase.co';
export const SUPABASE_CHAVE = 'sb_publishable_-IxagB60vLFSwzXwjZ9MEQ_7DtyXlin';
