import { useTranslation } from 'react-i18next'
import type { DeliveryIssue } from './errors'

export default function DeliveryIssues({ issues, includeSummary = true }: { issues: DeliveryIssue[]; includeSummary?: boolean }) {
  const { t } = useTranslation()
  return <ul className="vg-stack m-0 list-none p-0">{issues.map(issue =>
    <li key={issue.source + ':' + issue.code} className="min-w-0">
      <b>{t('dynamicProgram.issueSource.' + issue.source)}</b>
      {includeSummary && <p>{t(issue.key)}</p>}
      {(issue.status != null || issue.code) && <small className="break-all">
        {issue.status != null && <>{t('dynamicProgram.httpStatus')}: <bdi>{issue.status}</bdi>{issue.code && ' · '}</>}
        {issue.code && <>{t('dynamicProgram.errorCode')}: <bdi>{issue.code}</bdi></>}
      </small>}
      {issue.message && <p className="break-words">{issue.message}</p>}
    </li>
  )}</ul>
}
