import { toLatinKeyboard, toAsciiDigits } from '../../../shared/utils/verification-code'
import { isPersianLanguage } from '../../../shared/utils/language'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import CoachPublicLayout from '../components/CoachPublicLayout'
import { coachApplicationService } from '../services/coach-application.service'
import type { CoachApplicationCertificate, CoachApplicationExperience } from '../types/coach.types'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { Button, Input } from '../../../shared/components/ui'
import { useAuth } from '../../auth/context/auth-context'

type CertificateDraft = CoachApplicationCertificate & { id: number }
type ExperienceDraft = CoachApplicationExperience & { id: number }

function toE164Phone(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null

  let digits = trimmed.replace(/\D/g, '')
  if (digits.startsWith('0098')) digits = digits.slice(4)
  else if (digits.startsWith('98')) digits = digits.slice(2)
  digits = digits.replace(/^0+/, '')
  return digits ? `+98${digits}` : null
}

const panelClass = 'rounded-3xl border border-border-default bg-surface'
const inputClass = 'min-h-11 w-full rounded-xl border border-border-default bg-surface-muted px-3.5 py-2.5 text-sm text-fg outline-none transition placeholder:text-fg-muted focus:border-brand focus-visible:ring-2 focus-visible:ring-focus-ring'
const labelClass = 'mb-2 block text-xs font-semibold text-fg'

function CoachApplicationPage() {
  const { t, i18n } = useTranslation()
  const { isAuthenticated } = useAuth()
  const isPersian = isPersianLanguage(i18n)
  const [step, setStep] = useState(1)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [headline, setHeadline] = useState('')
  const [bio, setBio] = useState('')
  const [specialties, setSpecialties] = useState<string[]>([])
  const [specialtyInput, setSpecialtyInput] = useState('')
  const [experienceYears, setExperienceYears] = useState('0')
  const [instagramHandle, setInstagramHandle] = useState('')
  const [profileImageFileId, setProfileImageFileId] = useState('')
  const [certificates, setCertificates] = useState<CertificateDraft[]>([])
  const [experiences, setExperiences] = useState<ExperienceDraft[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ applicationId: string; lookupToken: string | null; submittedAt: string } | null>(null)
  const [tracking, setTracking] = useState(false)
  const [lookupToken, setLookupToken] = useState('')
  const [trackedStatus, setTrackedStatus] = useState<{ applicationId: string; status: string; submittedAt: string; reviewedAt: string | null } | null>(null)
  const [isChecking, setIsChecking] = useState(false)

  const steps = [
    t('ui.Personal information'),
    t('ui.Experience and specialties'),
    t('ui.Certifications and work history'),
    t('ui.Review application'),
  ]

  function updateCertificate(id: number, patch: Partial<CertificateDraft>) {
    setCertificates((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item))
  }

  function updateExperience(id: number, patch: Partial<ExperienceDraft>) {
    setExperiences((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item))
  }

  function validateStep() {
    if (step === 1 && (!firstName.trim() || !lastName.trim() || !email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) {
      setError(t('ui.Check your name and email address.'))
      return false
    }
    if (step === 2) {
      const years = Number(experienceYears)
      if (!bio.trim() || bio.trim().length < 20 || specialties.length < 1 || !Number.isInteger(years) || years < 0 || years > 60) {
        setError(t('ui.Add a biography, at least one specialty, and valid experience years.'))
        return false
      }
    }
    if (step === 3 && certificates.some((item) => item.title.trim() && !item.fileId.trim())) {
      setError(t('ui.Add a file ID for each certificate or remove the incomplete certificate.'))
      return false
    }
    setError('')
    return true
  }

  function nextStep() {
    if (validateStep()) setStep((current) => Math.min(4, current + 1))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validateStep()) return
    setError('')
    setIsSubmitting(true)
    try {
      const response = await coachApplicationService.submit({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: toE164Phone(phone),
        headline: headline.trim() || null,
        bio: bio.trim(),
        specialties,
        experienceYears: Number(experienceYears),
        profileImageFileId: profileImageFileId.trim() || null,
        certificates: certificates.filter((item) => item.title.trim()).map((item) => ({
          category: item.category,
          title: item.title,
          issuer: item.issuer,
          fieldOfStudy: item.fieldOfStudy,
          degree: item.degree,
          fileId: item.fileId,
        })),
        experiences: experiences.filter((item) => item.title.trim()).map((item) => ({
          title: item.title,
          organization: item.organization,
          description: item.description,
          durationMonths: item.durationMonths,
        })),
        instagramHandle: instagramHandle.trim().replace(/^@/, '') || null,
        locale: isPersian ? 'fa' : 'en',
      })
      setResult({
        applicationId: response.applicationId,
        lookupToken: response.lookupToken ?? null,
        submittedAt: response.submittedAt,
      })
    } catch (requestError) {
      setError(getUserErrorMessage(requestError, t, 'errors.action'))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleTrack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!lookupToken.trim()) return
    setError('')
    setIsChecking(true)
    try {
      const response = await coachApplicationService.getStatus(lookupToken.trim())
      setTrackedStatus(response)
    } catch (requestError) {
      setError(getUserErrorMessage(requestError, t, 'errors.action'))
      setTrackedStatus(null)
    } finally {
      setIsChecking(false)
    }
  }

  const statusLabel = (status: string) => {
    if (status === 'APPROVED') return t('ui.Approved')
    if (status === 'REJECTED') return t('ui.Rejected')
    return t('ui.Pending review')
  }

  return (
    <CoachPublicLayout title={t('ui.Apply to become a coach')}>
      <div className="coach-application mx-auto w-full max-w-6xl">
        {tracking ? (
          <>
            <section className={panelClass + ' mx-auto max-w-2xl overflow-hidden'}>
            <div className="p-5 sm:p-8">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">{t('ui.Track your application')}</p>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-fg sm:text-3xl">{t('ui.Coach application status')}</h1>
              <p className="mt-3 text-sm leading-7 text-fg-secondary">{t('ui.Enter the private lookup token from your application confirmation.')}</p>

              <form onSubmit={handleTrack} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="lookupToken" className={labelClass}>{t('ui.Lookup token')}</label>
                  <Input
                    id="lookupToken"
                    value={lookupToken}
                    onChange={(event) => setLookupToken(toLatinKeyboard(event.target.value))}
                    required
                    dir="ltr"
                    autoComplete="off"
                    placeholder="vg_app_..."
                    className={inputClass}
                  />
                </div>
                {error && <p role="alert" className="rounded-xl border border-danger-border bg-danger-surface px-4 py-3 text-sm text-danger-fg">{error}</p>}
                <Button type="submit" size="lg" loading={isChecking} disabled={!lookupToken.trim()} className="w-full rounded-full">
                  {t('ui.Check application status')} <span aria-hidden="true">→</span>
                </Button>
              </form>
            </div>

            {trackedStatus && (
              <div role="status" className="border-t border-border-default bg-surface-muted/50 p-5 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-fg-muted">{t('ui.Application status')}</p>
                  </div>
                  <span className={`rounded-full border px-3 py-1.5 text-xs font-bold ${
                    trackedStatus.status === 'APPROVED'
                      ? 'border-success-border bg-success-surface text-success-fg'
                      : trackedStatus.status === 'REJECTED'
                        ? 'border-danger-border bg-danger-surface text-danger-fg'
                        : 'border-brand/20 bg-brand/10 text-brand'
                  }`}>
                    {statusLabel(trackedStatus.status)}
                  </span>
                </div>

                <div className="mt-7">
                  <div className="flex gap-3">
                    <div className="flex shrink-0 flex-col items-center">
                      <span className="grid h-8 w-8 place-items-center rounded-full border border-success-border bg-success-surface text-sm font-bold text-success-fg">✓</span>
                      <span className="my-1 min-h-8 w-px bg-success-border" />
                    </div>
                    <div className="min-w-0 pb-5">
                      <p className="text-sm font-bold text-fg">{t('ui.Application submitted')}</p>
                      <p className="mt-1 text-xs text-fg-muted">{new Date(trackedStatus.submittedAt).toLocaleDateString(isPersian ? 'fa-IR-u-ca-persian' : 'en-US')}</p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <div className="flex shrink-0 flex-col items-center">
                      <span className={`grid h-8 w-8 place-items-center rounded-full border text-sm font-bold ${trackedStatus.status === 'PENDING' ? 'border-brand bg-brand text-on-brand' : 'border-success-border bg-success-surface text-success-fg'}`}>
                        {trackedStatus.status === 'PENDING' ? '2' : '✓'}
                      </span>
                      <span className={`my-1 min-h-8 w-px ${trackedStatus.status === 'PENDING' ? 'bg-border-default' : 'bg-success-border'}`} />
                    </div>
                    <div className="min-w-0 pb-5">
                      <p className="text-sm font-bold text-fg">{t('ui.Under Vigo review')}</p>
                      <p className="mt-1 text-xs text-fg-muted">
                        {trackedStatus.status === 'PENDING'
                          ? t('ui.Pending review')
                          : trackedStatus.reviewedAt
                            ? `${t('ui.Reviewed')}: ${new Date(trackedStatus.reviewedAt).toLocaleDateString(isPersian ? 'fa-IR-u-ca-persian' : 'en-US')}`
                            : t('ui.Review completed')}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <div className="flex shrink-0 flex-col items-center">
                      <span className={`grid h-8 w-8 place-items-center rounded-full border text-sm font-bold ${trackedStatus.status === 'PENDING' ? 'border-border-default bg-surface text-fg-muted' : 'border-brand bg-brand text-on-brand'}`}>
                        {trackedStatus.status === 'PENDING' ? '3' : '✓'}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className={`text-sm font-bold ${trackedStatus.status === 'PENDING' ? 'text-fg-muted' : 'text-fg'}`}>{t('ui.Final decision')}</p>
                      <p className="mt-1 text-xs text-fg-muted">
                        {trackedStatus.status === 'PENDING' ? t('ui.Awaiting final decision') : statusLabel(trackedStatus.status)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-7 rounded-2xl border border-border-default bg-surface p-4">
                  <p className="text-xs text-fg-muted">{t('ui.Application ID')}</p>
                  <p dir="ltr" className="mt-1 break-all font-mono text-sm font-semibold text-fg">{trackedStatus.applicationId}</p>
                </div>
              </div>
            )}
          </section>
          <div className="mt-5 text-center">
            <button type="button" onClick={() => { setTracking(false); setError(''); setTrackedStatus(null) }} className="text-sm font-semibold text-brand hover:underline">
              {t('ui.Submit a new application')} <span aria-hidden="true">→</span>
            </button>
          </div>
          </>
        ) : result ? (
          <section role="status" className={panelClass + ' mx-auto max-w-2xl p-6 text-center sm:p-10'}>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success-surface text-3xl text-success-fg">✓</div>
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-success-fg">{t('ui.Application received')}</p>
            <h1 className="mt-3 text-2xl font-bold text-fg">{t('ui.Thank you for applying')}</h1>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-fg-secondary">{t('ui.We have received your application. Keep your lookup token to check its status later.')}</p>
            <div className="mt-6 rounded-2xl border border-border-default bg-surface-muted p-4 text-start">
              <p className="text-xs text-fg-muted">{t('ui.Application ID')}</p>
              <p dir="ltr" className="mt-1 break-all font-mono text-sm text-fg">{result.applicationId}</p>
              <p className="mt-4 text-xs text-fg-muted">{t('ui.Lookup token')}</p>
              <p dir="ltr" className="mt-1 break-all font-mono text-sm text-fg">{result.lookupToken ?? t('ui.Not provided by the server')}</p>
            </div>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {result.lookupToken && <Button onClick={() => { setLookupToken(result.lookupToken ?? ''); setTracking(true) }} className="rounded-full">{t('ui.Track application')}</Button>}
              <Link to="/" className="inline-flex items-center rounded-full border border-border-default px-5 py-3 text-sm font-semibold text-fg hover:bg-surface-muted">{t('ui.Back to home')}</Link>
            </div>
          </section>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[0.72fr_1.28fr] lg:items-stretch">
            <aside className="relative overflow-hidden rounded-3xl border border-border-default bg-surface-muted p-6 sm:p-8">
              <div className="pointer-events-none absolute -end-24 -top-24 h-64 w-64 rounded-full bg-brand/10 blur-3xl" />
              <div className="relative">
                <img src="/vigo-logo.svg" className="w-20 vigo-logo" alt="Vigo" />
                <p className="mt-10 text-xs font-bold uppercase tracking-[0.18em] text-brand">{t('ui.COACH APPLICATION')}</p>
                <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-fg">{t('ui.Join the Vigo coaching team')}</h1>
                <p className="mt-4 text-sm leading-7 text-fg-secondary">{t('ui.Share your expertise with athletes ready to change.')}</p>
                <div className="mt-9 space-y-4">
                  {steps.map((item, index) => (
                    <div key={item} className="flex items-center gap-3">
                      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border text-xs font-bold ${step === index + 1 ? 'border-brand bg-brand text-on-brand' : step > index + 1 ? 'border-success-border bg-success-surface text-success-fg' : 'border-border-default bg-surface text-fg-muted'}`}>
                        {step > index + 1 ? '✓' : String(index + 1).padStart(2, '0')}
                      </span>
                      <span className={`text-sm ${step === index + 1 ? 'font-bold text-fg' : 'text-fg-muted'}`}>{item}</span>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={() => { setTracking(true); setError(''); setTrackedStatus(null) }} className="mt-10 inline-flex items-center gap-2 text-sm font-semibold text-brand transition hover:gap-3 hover:underline">
                  {t('ui.I already applied; track status')} <span aria-hidden="true">→</span>
                </button>
              </div>
            </aside>

            <section className={panelClass + ' min-w-0 p-5 shadow-sm sm:p-8'}>
              <div className="mb-7">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs font-bold text-brand">{t('ui.STEP')} {step} / 04</span>
                  <span className="text-xs text-fg-muted">{Math.round(step * 25)}% {t('ui.complete')}</span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                  <div className="h-full rounded-full bg-brand transition-all duration-300" style={{ width: `${step * 25}%` }} />
                </div>
                <h2 className="mt-7 text-xl font-bold text-fg sm:text-2xl">{steps[step - 1]}</h2>
                <p className="mt-2 text-sm leading-6 text-fg-muted">{t('ui.Fields marked with * are required.')}</p>
              </div>

              <form onSubmit={step === 4 ? handleSubmit : (event) => { event.preventDefault(); nextStep() }} className="space-y-6">
                {step === 1 && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input id="firstName" label={t('common.firstName') + ' *'} value={firstName} onChange={(event) => setFirstName(event.target.value)} autoComplete="given-name" required maxLength={60} className={inputClass} labelClassName={labelClass} />
                    <Input id="lastName" label={t('common.lastName') + ' *'} value={lastName} onChange={(event) => setLastName(event.target.value)} autoComplete="family-name" required maxLength={60} className={inputClass} labelClassName={labelClass} />
                    <Input id="email" type="email" label={t('common.emailAddress') + ' *'} value={email} onChange={(event) => setEmail(toLatinKeyboard(event.target.value))} autoComplete="email" required maxLength={254} dir="ltr" className={inputClass} labelClassName={labelClass} />
                    <Input id="phone" type="tel" label={t('common.phoneNumber')} value={phone} onChange={(event) => setPhone(toAsciiDigits(event.target.value))} autoComplete="tel" inputMode="tel" maxLength={30} dir="ltr" placeholder={isPersian ? 'مثلاً 09121234567' : 'e.g. 09121234567'} className={inputClass} labelClassName={labelClass} />
                    <div className="sm:col-span-2">
                      <Input id="headline" label={t('ui.Professional headline')} value={headline} onChange={(event) => setHeadline(event.target.value)} maxLength={120} placeholder={t('ui.e.g. Strength and conditioning coach')} className={inputClass} labelClassName={labelClass} />
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-5">
                    <div>
                      <label htmlFor="specialtyInput" className={labelClass}>{t('ui.Coaching specialties')} *</label>
                      <div className="flex gap-2">
                        <Input id="specialtyInput" value={specialtyInput} onChange={(event) => setSpecialtyInput(event.target.value)} maxLength={60} placeholder={t('ui.Add a specialty')} className={inputClass} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); const value = specialtyInput.trim(); if (value && specialties.length < 10 && !specialties.some((item) => item.toLocaleLowerCase() === value.toLocaleLowerCase())) { setSpecialties((current) => [...current, value]); setSpecialtyInput('') } } }} />
                        <Button type="button" variant="secondary" disabled={!specialtyInput.trim() || specialties.length >= 10} onClick={() => { const value = specialtyInput.trim(); if (value && !specialties.some((item) => item.toLocaleLowerCase() === value.toLocaleLowerCase())) { setSpecialties((current) => [...current, value]); setSpecialtyInput('') } }}>{t('ui.Add')}</Button>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {specialties.map((item) => <button key={item} type="button" onClick={() => setSpecialties((current) => current.filter((value) => value !== item))} className="rounded-full border border-brand/30 bg-brand/10 px-3 py-1.5 text-xs font-semibold text-brand">{item} ×</button>)}
                      </div>
                      <p className="mt-2 text-xs text-fg-muted">{t('ui.Add between 1 and 10 specialties. Select a tag to remove it.')}</p>
                    </div>
                    <Input id="experienceYears" type="number" label={t('ui.Years of experience') + ' *'} value={experienceYears} onChange={(event) => setExperienceYears(event.target.value)} min={0} max={60} step={1} required className={inputClass} labelClassName={labelClass} />
                    <div>
                      <label htmlFor="bio" className={labelClass}>{t('ui.Professional biography')} *</label>
                      <textarea id="bio" value={bio} onChange={(event) => setBio(event.target.value)} required minLength={20} maxLength={3000} rows={6} placeholder={t('ui.Tell athletes about your coaching approach and experience…')} className={inputClass + ' resize-y'} />
                      <p className="mt-2 text-xs text-fg-muted">{t('ui.Your bio must contain between 20 and 3000 characters.')}</p>
                    </div>
                    <Input id="instagramHandle" label={t('ui.Instagram username')} value={instagramHandle} onChange={(event) => setInstagramHandle(toLatinKeyboard(event.target.value))} maxLength={31} placeholder="@username" dir="ltr" className={inputClass} labelClassName={labelClass} />
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-5">
                    <div className="rounded-2xl border border-dashed border-border-default bg-surface-muted p-4">
                      <p className="text-sm font-semibold text-fg">{t('ui.Profile image file ID')}</p>
                      <p className="mt-1 text-xs leading-6 text-fg-muted">{t('ui.The application API accepts a previously uploaded file ID. Public file upload details are not currently documented.')}</p>
                      <Input id="profileImageFileId" label={t('ui.File ID')} value={profileImageFileId} onChange={(event) => setProfileImageFileId(toLatinKeyboard(event.target.value))} dir="ltr" placeholder="UUID" className={inputClass + ' mt-2'} labelClassName={labelClass} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div><h3 className="text-sm font-bold text-fg">{t('ui.Certifications')}</h3><p className="mt-1 text-xs text-fg-muted">{t('ui.Add certificates that support your qualifications.')}</p></div>
                      <Button type="button" variant="secondary" onClick={() => setCertificates((current) => [...current, { id: Date.now(), category: 'SKILL', title: '', issuer: '', fieldOfStudy: '', degree: '', fileId: '' }])}>{t('ui.Add certificate')}</Button>
                    </div>
                    {certificates.map((certificate) => (
                      <div key={certificate.id} className="grid gap-3 rounded-2xl border border-border-default bg-surface-muted p-4 sm:grid-cols-2">
                        <div><label className={labelClass} htmlFor={`certificate-category-${certificate.id}`}>{t('ui.Category')}</label><select id={`certificate-category-${certificate.id}`} value={certificate.category} onChange={(event) => updateCertificate(certificate.id, { category: event.target.value as CoachApplicationCertificate['category'] })} className={inputClass}><option value="UNIVERSITY">{t('ui.University')}</option><option value="FEDERATION">{t('ui.Federation')}</option><option value="SKILL">{t('ui.Skill')}</option></select></div>
                        <Input id={`certificate-title-${certificate.id}`} label={t('ui.Certificate title')} value={certificate.title} onChange={(event) => updateCertificate(certificate.id, { title: event.target.value })} className={inputClass} labelClassName={labelClass} />
                        <Input id={`certificate-issuer-${certificate.id}`} label={t('ui.Issuer')} value={certificate.issuer ?? ''} onChange={(event) => updateCertificate(certificate.id, { issuer: event.target.value })} className={inputClass} labelClassName={labelClass} />
                        <Input id={`certificate-file-${certificate.id}`} label={t('ui.Certificate file ID') + ' *'} value={certificate.fileId} onChange={(event) => updateCertificate(certificate.id, { fileId: event.target.value })} dir="ltr" className={inputClass} labelClassName={labelClass} />
                        <div className="sm:col-span-2 flex justify-end"><button type="button" onClick={() => setCertificates((current) => current.filter((item) => item.id !== certificate.id))} className="text-xs font-semibold text-danger-fg hover:underline">{t('ui.Remove certificate')}</button></div>
                      </div>
                    ))}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-default pt-5">
                      <div><h3 className="text-sm font-bold text-fg">{t('ui.Work experience')}</h3><p className="mt-1 text-xs text-fg-muted">{t('ui.Add relevant coaching roles or work history.')}</p></div>
                      <Button type="button" variant="secondary" onClick={() => setExperiences((current) => [...current, { id: Date.now(), title: '', organization: '', description: '', durationMonths: 0 }])}>{t('ui.Add experience')}</Button>
                    </div>
                    {experiences.map((experience) => (
                      <div key={experience.id} className="grid gap-3 rounded-2xl border border-border-default bg-surface-muted p-4 sm:grid-cols-2">
                        <Input id={`experience-title-${experience.id}`} label={t('ui.Role or title')} value={experience.title} onChange={(event) => updateExperience(experience.id, { title: event.target.value })} className={inputClass} labelClassName={labelClass} />
                        <Input id={`experience-org-${experience.id}`} label={t('ui.Organization')} value={experience.organization ?? ''} onChange={(event) => updateExperience(experience.id, { organization: event.target.value })} className={inputClass} labelClassName={labelClass} />
                        <Input id={`experience-duration-${experience.id}`} type="number" min={0} label={t('ui.Duration in months')} value={experience.durationMonths ?? 0} onChange={(event) => updateExperience(experience.id, { durationMonths: Number(event.target.value) })} className={inputClass} labelClassName={labelClass} />
                        <Input id={`experience-description-${experience.id}`} label={t('ui.Description')} value={experience.description ?? ''} onChange={(event) => updateExperience(experience.id, { description: event.target.value })} className={inputClass} labelClassName={labelClass} />
                        <div className="sm:col-span-2 flex justify-end"><button type="button" onClick={() => setExperiences((current) => current.filter((item) => item.id !== experience.id))} className="text-xs font-semibold text-danger-fg hover:underline">{t('ui.Remove experience')}</button></div>
                      </div>
                    ))}
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-border-default bg-surface-muted p-5">
                      <div className="mb-4 flex items-center justify-between gap-3"><h3 className="font-bold text-fg">{t('ui.Personal information')}</h3><button type="button" onClick={() => setStep(1)} className="text-xs font-semibold text-brand">{t('ui.Edit')}</button></div>
                      <div className="grid gap-3 text-sm sm:grid-cols-2"><p><span className="text-fg-muted">{t('ui.Name')}: </span><b className="text-fg">{firstName} {lastName}</b></p><p><span className="text-fg-muted">{t('common.emailAddress')}: </span><b dir="ltr" className="text-fg">{email}</b></p><p><span className="text-fg-muted">{t('common.phoneNumber')}: </span><b dir="ltr" className="text-fg">{phone || '—'}</b></p><p><span className="text-fg-muted">{t('ui.Professional headline')}: </span><b className="text-fg">{headline || '—'}</b></p></div>
                    </div>
                    <div className="rounded-2xl border border-border-default bg-surface-muted p-5">
                      <div className="mb-4 flex items-center justify-between gap-3"><h3 className="font-bold text-fg">{t('ui.Experience and specialties')}</h3><button type="button" onClick={() => setStep(2)} className="text-xs font-semibold text-brand">{t('ui.Edit')}</button></div>
                      <p className="text-sm text-fg-secondary">{t('ui.Years of experience')}: <b className="text-fg">{experienceYears}</b></p>
                      <div className="mt-3 flex flex-wrap gap-2">{specialties.map((item) => <span key={item} className="rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">{item}</span>)}</div>
                      <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-fg-secondary">{bio}</p>
                    </div>
                    <div className="rounded-2xl border border-border-default bg-surface-muted p-5">
                      <div className="mb-3 flex items-center justify-between gap-3"><h3 className="font-bold text-fg">{t('ui.Certifications and work history')}</h3><button type="button" onClick={() => setStep(3)} className="text-xs font-semibold text-brand">{t('ui.Edit')}</button></div>
                      <p className="text-sm text-fg-secondary">{t('ui.Certifications')}: {certificates.filter((item) => item.title.trim()).length} · {t('ui.Work experience')}: {experiences.filter((item) => item.title.trim()).length}</p>
                    </div>
                    <p className="text-xs leading-6 text-fg-muted">{t('ui.By submitting, you confirm that the information is accurate.')}</p>
                  </div>
                )}

                {error && <p role="alert" className="rounded-xl border border-danger-border bg-danger-surface px-4 py-3 text-sm text-danger-fg">{error}</p>}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-default pt-5">
                  <Button type="button" variant="ghost" disabled={step === 1 || isSubmitting} onClick={() => { setError(''); setStep((current) => Math.max(1, current - 1)) }}>{t('common.back')}</Button>
                  <Button type="submit" size="lg" loading={isSubmitting} className="min-w-36 rounded-full">{step === 4 ? t('ui.Submit application') : t('common.continue')} {step < 4 && <span aria-hidden="true">→</span>}</Button>
                </div>
              </form>
              {isAuthenticated && <p className="mt-5 text-xs text-fg-muted">{t('ui.This is a public application form and is separate from your signed-in profile.')}</p>}
            </section>
          </div>
        )}
      </div>
    </CoachPublicLayout>
  )
}

export default CoachApplicationPage
