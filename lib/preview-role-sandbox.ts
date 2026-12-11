/** 只有 Vercel 預覽環境，而且只對這個 profiles.id。正式站不會啟用。 */
export const PREVIEW_ROLE_PROFILE_ID = 'e08b5f94-b536-42ab-8455-9d450ebba845'

export function previewRoleSandboxEnabled(vercelEnv: string | undefined) {
  return vercelEnv === 'preview'
}

export function usesPreviewRoleSandbox(userId: string | null | undefined, vercelEnv: string | undefined) {
  return previewRoleSandboxEnabled(vercelEnv) && userId === PREVIEW_ROLE_PROFILE_ID
}
