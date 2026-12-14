/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly SITE_URL?: string;
  readonly PUBLIC_CONTACT_EMAIL?: string;
  readonly PUBLIC_WALISON_FOTO?: string;
  readonly RADAR_STALE_HOURS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
