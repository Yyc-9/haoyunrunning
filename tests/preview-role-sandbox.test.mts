import test from 'node:test'
import assert from 'node:assert/strict'
import { PREVIEW_ROLE_PROFILE_ID, previewRoleSandboxEnabled, usesPreviewRoleSandbox } from '../lib/preview-role-sandbox.ts'

test('預覽沙盒只在 preview 環境對指定帳號開啟', () => {
  assert.equal(previewRoleSandboxEnabled('preview'), true)
  assert.equal(previewRoleSandboxEnabled('production'), false)
  assert.equal(previewRoleSandboxEnabled(undefined), false)
  assert.equal(usesPreviewRoleSandbox(PREVIEW_ROLE_PROFILE_ID, 'preview'), true)
  assert.equal(usesPreviewRoleSandbox(PREVIEW_ROLE_PROFILE_ID, 'production'), false)
  assert.equal(usesPreviewRoleSandbox('11111111-1111-4111-8111-111111111111', 'preview'), false)
  assert.equal(usesPreviewRoleSandbox(null, 'preview'), false)
})
