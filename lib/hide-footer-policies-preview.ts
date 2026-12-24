export const HIDE_FOOTER_POLICIES_PREVIEW_PATH = '/preview/hide-footer-policies'

export function hideFooterPoliciesPreview(pathname: string | null | undefined) {
  if (!pathname) return false
  return pathname === HIDE_FOOTER_POLICIES_PREVIEW_PATH
    || pathname.startsWith(`${HIDE_FOOTER_POLICIES_PREVIEW_PATH}/`)
}
