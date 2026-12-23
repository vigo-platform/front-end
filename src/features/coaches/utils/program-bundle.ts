import type { CatalogFile } from '../../storage/services/subscription-files.service'

export function serviceDrafts(catalog: CatalogFile[], service: string) {
  return catalog.filter(f => f.service === service && f.file_status === 'DRAFT')
    .sort((a,b) => (Date.parse(b.uploaded_at ?? '') || 0) - (Date.parse(a.uploaded_at ?? '') || 0))
}

export function selectProgramBundle(services: string[], catalog: CatalogFile[], picks: Record<string,string>) {
  return services.flatMap(service => {
    const candidates = serviceDrafts(catalog, service)
    const selected = candidates.find(f => f.file_id === picks[service]) ?? (candidates.length === 1 ? candidates[0] : undefined)
    return selected ? [{ service, file_id: selected.file_id }] : []
  })
}

export function isCompleteBundle(services: string[], bundle: {service:string;file_id:string}[]) {
  return services.length > 0 && services.length === bundle.length && new Set(bundle.map(f=>f.file_id)).size === services.length &&
    services.every(service=>bundle.some(f=>f.service===service && !!f.file_id))
}

export function isPublishableBundle(services: string[], bundle: {service:string;file_id:string}[]) {
  return bundle.length > 0 && bundle.length <= services.length &&
    new Set(bundle.map(f=>f.service)).size === bundle.length &&
    new Set(bundle.map(f=>f.file_id)).size === bundle.length &&
    bundle.every(f=>services.includes(f.service) && !!f.file_id)
}

export function programServicesState(services: string[], catalog: CatalogFile[]) {
  const current = (service: string) => catalog.some(f => f.service === service && f.file_status === 'CURRENT')
  const draft = (service: string) => catalog.some(f => f.service === service && f.file_status === 'DRAFT')
  const published_services = services.filter(current)
  const draft_services = services.filter(draft)
  const missing_services = services.filter(service => !current(service) && !draft(service))
  const delivery_status = services.length > 0 && published_services.length === services.length ? 'DELIVERED' as const : 'WAITING_FOR_PROGRAM' as const
  return { published_services, draft_services, missing_services, delivery_status, can_publish: draft_services.length > 0 }
}
