import type { TFunction } from 'i18next'

export function programFileTitle(service: string, t: TFunction) {
  switch (service) {
    case 'WORKOUT': return t('coachUi.delivery.workout')
    case 'NUTRITION': return t('coachUi.delivery.nutrition')
    case 'SUPPLEMENT': return t('coachUi.delivery.supplement')
    default: return t('coachUi.delivery.personal')
  }
}

/** Old files may have no original filename. Do not present an internal UUID as their name. */
export function programFilename(filename: string | null | undefined, t: TFunction) {
  return filename?.trim() || t('coachUi.delivery.missingFilename')
}
