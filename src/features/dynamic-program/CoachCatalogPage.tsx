import SelectionRail from '../../shared/components/ui/SelectionRail'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CatalogBrowser } from './CatalogPicker'
import CatalogIcon from './CatalogIcon'
import { catalogKinds } from './catalog-model'
import type { CatalogKind } from './types'

/** Same search, form, validation and mutations as the program editor's picker. */
export default function CoachCatalogPage({ token }: { token: string }) {
  const { t } = useTranslation()
  const [kind, setKind] = useState<CatalogKind>('exercises')
  return <section className="vg-stack dp-catalog-page">
    <div className="dp-catalog-tabs" role="group" aria-label={t('dynamicProgram.catalogTitle')}>
      <SelectionRail value={kind} />
      {catalogKinds.map(key => <button key={key} type="button" aria-pressed={kind === key} onClick={() => setKind(key)}>
        <span className="dp-catalog-tab-icon"><CatalogIcon name={key}/></span>
        <span>{t('dynamicProgram.' + key)}</span>
      </button>)}
    </div>
    <div className="cw-card dp-catalog-panel">
      <CatalogBrowser key={kind} token={token} kind={kind}/>
    </div>
  </section>
}
