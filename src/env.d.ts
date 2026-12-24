/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly SITE_URL?: string;
  readonly PUBLIC_CONTACT_EMAIL?: string;
  /** Endpoint HTTPS público da pesquisa externa do Worker (não é segredo). */
  readonly PUBLIC_PESQUISA_ENDPOINT?: string;
  /** Endpoint HTTPS público da resposta assistida do Worker (não é segredo). */
  readonly PUBLIC_IA_ENDPOINT?: string;
  readonly RADAR_STALE_HOURS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
