import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const page = read('src/features/coaches/pages/CoachWorkspacePage.tsx')
const dictionary = read('src/i18n.ts')

const keys = [
  'currentPlans', 'deletedPlans', 'planDeletionTitle', 'planDeletionDescription',
  'recommendationUnavailable', 'retry', 'deleted', 'inactive', 'private',
  'coachRecommendation', 'planActions', 'removeRecommendation', 'recommendPlan',
  'restorePlan', 'delete', 'aboutPlanDeletion', 'planRemovedFromSaleHint', 'off',
  'structureLocked', 'editPlan', 'manageSharedFile', 'planActionsFor', 'sharedFile',
  'noDeletedPlans', 'chooseDashboardAppearance', 'light', 'dark',
  'planMovedToDeleted', 'planRestored', 'planRefreshFailed', 'recommendationUpdated',
  'recommendationRemoved', 'brandLabel', 'workspaceLabel', 'website',
  'backSubscriptions', 'backFiles', 'backDashboard', 'backPrograms', 'latestProgram',
  'athleteProgram', 'planNotFound', 'programNotFound', 'selectedSubscriptionUnavailable',
  'back', 'workspaceFooter', 'imageInvalidType', 'imageTooLarge', 'nameMin', 'nameMax',
  'invalidBirthDate', 'professionalTitleMax', 'bioMin', 'bioMax', 'specialtyMin',
  'specialtyMax', 'experienceNumber', 'experienceInteger', 'experienceRange',
  'fixProfileErrors', 'profileImageUploadFailed', 'profileSavedAccountUpdateFailed',
  'notSet', 'other', 'profilePhoto', 'imageSizeHint', 'cancel'
]

test('coach workspace plan and settings UI no longer uses local bilingual helpers', () => {
  const plans = page.slice(page.indexOf('function PlansPage'), page.indexOf('function NotificationsPage'))
  const settings = page.slice(page.indexOf('function SettingsPage'))
  assert.doesNotMatch(plans, /\btr\s*\(/)
  assert.doesNotMatch(settings, /\btranslate\s*\(/)
  assert.match(settings, /t\('coachWorkspace\.copy\.language_and_direction'\)/)
  assert.match(settings, /t\('coachWorkspace\.copy\.appearance'\)/)
})

test('coach workspace copy keys exist in both locale dictionaries', () => {
  for (const key of keys) {
    const matches = dictionary.match(new RegExp('"' + key + '"\\s*:', 'g')) ?? []
    assert.equal(matches.length, 2, key)
    assert.ok(page.includes(`coachWorkspace.copy.${key}`) || key === 'light' || key === 'dark', key)
  }
})
