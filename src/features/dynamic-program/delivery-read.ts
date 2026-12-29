import { coachSubscriptionService as subscriptions } from '../coaches/services/subscription.service'
import { subscriptionFilesService as files } from '../storage/services/subscription-files.service'
import { dynamicProgramService } from './service'
import { draftMatchesOverview, overviewMatchesDelivery, sameProgramOverview } from './model'
import { deliveryIssue, type DeliveryIssue } from './errors'
import type { ProgramOverview } from './types'

/** Independently settle each read; a structured failure must not invalidate a
 * successful file catalog or subscription detail. Never manufacture permissions. */
export async function readDelivery(token: string, id: number, expected?: ProgramOverview) {
  const [detailResult, catalogResult, overviewResult, draftResult] = await Promise.allSettled([
    subscriptions.detail(token, id), files.catalog(token, id),
    dynamicProgramService.overview(token, id), dynamicProgramService.draft(token, id),
  ])
  const issues: DeliveryIssue[] = []
  function result<T>(value: PromiseSettledResult<T>, source: DeliveryIssue['source']): T | undefined {
    if (value.status === 'fulfilled') return value.value
    issues.push(deliveryIssue(source, value.reason))
  }
  const detail = result(detailResult, 'detail')
  const catalog = result(catalogResult, 'files')
  const overview = result(overviewResult, 'overview')
  const draft = result(draftResult, 'draft')
  const overviewValid = !!overview && !!detail && overviewMatchesDelivery(overview, id, detail.program_revision)
    && (!expected || sameProgramOverview(overview, expected))
  if (overview && detail && !overviewValid) issues.push({ source: 'overview', key: 'dynamicProgram.deliveryMismatch', code: 'PROGRAM_OVERVIEW_MISMATCH' })
  const draftValid = !!overview && !!draft && draftMatchesOverview(draft, overview)
  if (overview && draft && !draftValid) issues.push({ source: 'draft', key: 'dynamicProgram.draftMismatch', code: 'PROGRAM_DRAFT_MISMATCH' })
  return { detail, catalog, overview: overviewValid ? overview : undefined, draft, issues, ready: !!detail && !!catalog && overviewValid && draftValid }
}
