import { appConfig } from "@/config/appConfig";

/**
 * WebID Admin sebagai acl:agent. dotenv memotong nilai env pada karakter '#'
 * (dianggap awal komentar), sehingga VITE_NATFUN_ADMIN_WEBID bisa kehilangan
 * fragment "#me" di .env. WAC mencocokkan URI agen secara EKSAK — WebID tanpa
 * fragment tidak match WebID sesi (yang selalu menyertakan fragment) — jadi
 * fragment ditambahkan kembali di sini bila hilang.
 */
export function adminAgentWebId(): string {
  const webId = appConfig.adminWebId;
  return webId.includes("#") ? webId : `${webId}#me`;
}
