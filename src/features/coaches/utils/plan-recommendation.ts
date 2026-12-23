import type { CoachOwnedPlanSummary, ManagedCoachPlan } from '../types/coach.types'

/** Managed plan payloads omit recommendation; the owned summaries expose it. */
export function mergePlanRecommendations(plans: ManagedCoachPlan[], summaries?: CoachOwnedPlanSummary[] | null) {
  const flags = new Map((summaries ?? []).map(plan=>[plan.id,plan.is_recommended]))
  return plans.map(plan=>({
    ...plan,
    isRecommended: typeof flags.get(plan.planId)==='boolean' ? flags.get(plan.planId) : plan.isRecommended,
  }))
}

export function canRecommendPlan(plan: Pick<ManagedCoachPlan,'isActive'|'isArchived'|'privateOnly'>) {
  return plan.isActive && !plan.isArchived && !plan.privateOnly
}

/** The current PUT endpoint replaces the one recommendation across the coach's plans. */
export function applyPlanRecommendation(plans: ManagedCoachPlan[], planId: number) {
  return plans.map(plan=>({...plan,isRecommended:plan.planId===planId}))
}

export function removePlanRecommendation(plans: ManagedCoachPlan[], planId: number) {
  return plans.map(plan=>plan.planId===planId ? {...plan,isRecommended:false} : plan)
}
