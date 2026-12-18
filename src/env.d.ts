/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly SITE_URL?: string;
  readonly PUBLIC_CONTACT_EMAIL?: string;
  /** IA externa pública: só é ativada com o valor exato "true" (padrão: desligada). */
  readonly PUBLIC_IA_ENABLED?: string;
  /** Endpoint HTTPS do Worker; ignorado no build enquanto PUBLIC_IA_ENABLED não for "true". */
  readonly PUBLIC_IA_ENDPOINT?: string;
  readonly RADAR_STALE_HOURS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
