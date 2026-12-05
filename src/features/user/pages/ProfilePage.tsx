import { useEffect, useState, type FormEvent } from 'react'
import AppShell from '../../../shared/components/layout/AppShell'
import { useAuth } from '../../auth/context/auth-context'
import { coachService } from '../../coaches/services/coach.service'
import { previewCoachProfile as defaultPreviewCoachProfile } from '../../auth/data/dashboard-preview'
import type { CoachProfile, CoachProfileRequest } from '../../coaches/types/coach.types'
import { userService } from '../services/user.service'
import type { Gender, UpdateProfileRequest } from '../types/user.types'
import PageHeader from '../../../shared/components/PageHeader'
import Icon from '../../../shared/components/Icon'
import { Avatar, NoticeBanner } from '../../../shared/components/ui'

interface ProfilePageProps {
  isPreview?: boolean
  previewCoachProfile?: CoachProfile
}

const fieldClass = 'field mt-2'
const labelClass = 'label'

function ProfilePage({ isPreview = false, previewCoachProfile }: ProfilePageProps) {
  const { accessToken, user, updateUser, isPreview: previewContext } = useAuth()
  const previewMode = isPreview || Boolean(previewContext)
  const initialCoachProfile = previewCoachProfile ?? (previewMode ? defaultPreviewCoachProfile : null)
  const isCoach = user?.role === 'COACH'
  const [displayName, setDisplayName] = useState(user?.display_name ?? '')
  const [birthDate, setBirthDate] = useState(user?.birth_date ?? '')
  const [gender, setGender] = useState<Gender | ''>(user?.gender ?? '')
  const [coachProfile, setCoachProfile] = useState<CoachProfile | null>(initialCoachProfile)
  const [headline, setHeadline] = useState(initialCoachProfile?.headline ?? '')
  const [bio, setBio] = useState(initialCoachProfile?.bio ?? '')
  const [specialties, setSpecialties] = useState(initialCoachProfile?.specialties.join(', ') ?? '')
  const [experienceYears, setExperienceYears] = useState(String(initialCoachProfile?.experience_years ?? 0))
  const [instagram, setInstagram] = useState(initialCoachProfile?.instagram_handle ?? '')
  const [isLoadingCoach, setIsLoadingCoach] = useState(isCoach && !(isPreview || previewContext))
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    if (!isCoach || previewMode || !accessToken) return
    let active = true
    coachService.getMyProfile(accessToken)
      .then((profile) => {
        if (!active) return
        setCoachProfile(profile)
        setHeadline(profile.headline ?? '')
        setBio(profile.bio ?? '')
        setSpecialties(profile.specialties.join(', '))
        setExperienceYears(String(profile.experience_years))
        setInstagram(profile.instagram_handle ?? '')
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setError(requestError instanceof Error ? requestError.message : 'Could not load your coach profile.')
      })
      .finally(() => {
        if (active) setIsLoadingCoach(false)
      })
    return () => { active = false }
  }, [accessToken, isCoach, previewMode])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const normalizedName = displayName.trim()
    if (normalizedName.length < 2 || normalizedName.length > 60) {
      setError('Your name must contain between 2 and 60 characters.')
      return
    }

    const coachSpecialties = specialties.split(',').map((item) => item.trim()).filter(Boolean)
    if (isCoach) {
      if (bio.trim().length < 20 || bio.trim().length > 3000) {
        setError('Your coach bio must contain between 20 and 3000 characters.')
        return
      }
      if (coachSpecialties.length < 1 || coachSpecialties.length > 10) {
        setError('Enter between 1 and 10 specialties, separated by commas.')
        return
      }
      if (!Number.isInteger(Number(experienceYears)) || Number(experienceYears) < 0 || Number(experienceYears) > 60) {
        setError('Experience must be a whole number between 0 and 60.')
        return
      }
      if (instagram && !/^[A-Za-z0-9._]{1,30}$/.test(instagram)) {
        setError('Enter an Instagram username without the @ symbol.')
        return
      }
    }

    setIsSaving(true)
    try {
      const userPayload: UpdateProfileRequest = {
        display_name: normalizedName,
        birth_date: birthDate || null,
        ...(gender ? { gender } : {}),
      }

      if (previewMode) {
        if (!user) throw new Error('Preview user is unavailable.')
        updateUser({
          ...user,
          display_name: normalizedName,
          birth_date: birthDate || null,
          ...(gender ? { gender } : {}),
          updated_at: new Date().toISOString(),
        })
        if (isCoach && coachProfile) {
          setCoachProfile({
            ...coachProfile,
            display_name: normalizedName,
            headline: headline.trim(),
            bio: bio.trim(),
            specialties: coachSpecialties,
            experience_years: Number(experienceYears),
            instagram_handle: instagram.trim() || null,
          })
        }
      } else {
        if (!accessToken || !user) throw new Error('Your session is not available. Please sign in again.')
        const updatedUser = await userService.updateMe(accessToken, userPayload)
        updateUser(updatedUser)

        if (isCoach) {
          const coachPayload: CoachProfileRequest = {
            display_name: normalizedName,
            headline: headline.trim(),
            bio: bio.trim(),
            specialties: coachSpecialties,
            experience_years: Number(experienceYears),
            certifications: coachProfile?.certifications ?? [],
            instagram_handle: instagram.trim() || null,
            result_image_urls: coachProfile?.result_image_urls ?? [],
          }
          const updatedCoach = await coachService.updateMyProfile(accessToken, coachPayload)
          setCoachProfile(updatedCoach)
        }
      }
      setSuccess('Your profile has been updated.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save your profile. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <AppShell title="My profile">
      <div className="mx-auto w-full max-w-[1120px] space-y-6">
        <PageHeader
          eyebrow="Account settings"
          title="Your profile"
          description="Keep your account details up to date. Your verified contact information is managed separately."
          actions={
            <span className="chip chip-lime">
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {user?.role ?? 'Member'} account
            </span>
          }
        />

        <form onSubmit={handleSubmit} className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_312px]">
          <div className="space-y-5">
            {/* --------------------------------------------- Personal details */}
            <section className="card p-5 sm:p-7">
              <div className="flex items-center gap-2.5 border-b border-line pb-4">
                <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-soft-gray text-ink">
                  <Icon name="user" size={15} />
                </span>
                <div>
                  <h2 className="text-[14px] font-extrabold text-ink">Basic details</h2>
                  <p className="mt-0.5 text-[10.5px] text-muted">These fields are shared across your Vigo account.</p>
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="sm:col-span-2">
                  <span className={labelClass}>Full name</span>
                  <input
                    className={fieldClass}
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    minLength={2}
                    maxLength={60}
                    required
                  />
                </label>

                <label>
                  <span className={labelClass}>Email address</span>
                  <input className={fieldClass} value={user?.email ?? ''} readOnly />
                  <span className="mt-1.5 block text-[10px] text-faint">Email is managed by Authentication.</span>
                </label>

                <label>
                  <span className={labelClass}>Phone number</span>
                  <input className={fieldClass} value={user?.phone ?? 'Not provided'} readOnly />
                  <span className="mt-1.5 block text-[10px] text-faint">Verified phone number cannot be changed here.</span>
                </label>

                <label>
                  <span className={labelClass}>Date of birth</span>
                  <input
                    className={fieldClass}
                    type="date"
                    value={birthDate}
                    onChange={(event) => setBirthDate(event.target.value)}
                  />
                </label>

                <label>
                  <span className={labelClass}>Gender</span>
                  <select
                    className={fieldClass}
                    value={gender}
                    onChange={(event) => setGender(event.target.value as Gender | '')}
                  >
                    <option value="">Prefer not to say</option>
                    <option value="FEMALE">Female</option>
                    <option value="MALE">Male</option>
                    <option value="OTHER">Other</option>
                  </select>
                </label>
              </div>
            </section>

            {/* ------------------------------------------------ Coach profile */}
            {isCoach && (
              <section className="card p-5 sm:p-7">
                <div className="flex items-center gap-2.5 border-b border-line pb-4">
                  <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-ink text-accent">
                    <Icon name="coach" size={15} />
                  </span>
                  <div>
                    <h2 className="text-[14px] font-extrabold text-ink">Your coaching identity</h2>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      This information is used on your public coach profile.
                    </p>
                  </div>
                </div>

                {isLoadingCoach ? (
                  <p className="py-8 text-[12px] text-muted">Loading coach profile…</p>
                ) : (
                  <div className="mt-5 grid gap-4">
                    <label>
                      <span className={labelClass}>Professional headline</span>
                      <input
                        className={fieldClass}
                        value={headline}
                        onChange={(event) => setHeadline(event.target.value)}
                        maxLength={120}
                        placeholder="e.g. Strength and conditioning coach"
                      />
                    </label>

                    <label>
                      <span className={labelClass}>Biography</span>
                      <textarea
                        className={fieldClass + ' min-h-[140px] resize-y'}
                        value={bio}
                        onChange={(event) => setBio(event.target.value)}
                        minLength={20}
                        maxLength={3000}
                        required
                        placeholder="Tell athletes about your coaching approach and experience…"
                      />
                      <span className="mt-1.5 block text-end text-[10px] text-faint">{bio.length}/3000</span>
                    </label>

                    <label>
                      <span className={labelClass}>Specialties</span>
                      <input
                        className={fieldClass}
                        value={specialties}
                        onChange={(event) => setSpecialties(event.target.value)}
                        required
                        placeholder="Strength, Mobility, Conditioning"
                      />
                      <span className="mt-1.5 block text-[10px] text-faint">
                        Separate specialties with commas (up to 10).
                      </span>
                    </label>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <label>
                        <span className={labelClass}>Years of experience</span>
                        <input
                          className={fieldClass}
                          type="number"
                          min={0}
                          max={60}
                          step={1}
                          value={experienceYears}
                          onChange={(event) => setExperienceYears(event.target.value)}
                          required
                        />
                      </label>

                      <label>
                        <span className={labelClass}>Instagram username</span>
                        <div className="relative">
                          <span className="pointer-events-none absolute inset-y-0 start-3.5 flex items-center text-[12px] text-faint">
                            @
                          </span>
                          <input
                            className={fieldClass + ' ps-8'}
                            value={instagram}
                            onChange={(event) => setInstagram(event.target.value.replace(/^@/, ''))}
                            maxLength={30}
                            placeholder="your.profile"
                          />
                        </div>
                      </label>
                    </div>

                    {coachProfile?.status && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line bg-canvas/50 px-4 py-3">
                        <span className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">
                          Profile review status
                        </span>
                        <span className="chip chip-lime">{coachProfile.status}</span>
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>

          {/* ---------------------------------------------------------- Aside */}
          <aside className="flex flex-col gap-4">
            <section className="card-dark p-5">
              <div className="relative z-10">
                <Avatar name={user?.display_name || 'Vigo'} src={user?.avatar_url} size="lg" className="ring-2 ring-white/15" />
                <p className="mt-4 text-[9px] font-extrabold uppercase tracking-[0.16em] text-accent">
                  Profile visibility
                </p>
                <h2 className="mt-2 text-[19px] font-extrabold leading-[1.2] tracking-[-0.02em] text-white">
                  {isCoach ? 'Make your profile count.' : 'Your account, up to date.'}
                </h2>
                <p className="mt-2 text-[11px] leading-5 text-white/50">
                  {isCoach
                    ? 'Your headline, bio, and specialties help athletes understand your coaching approach.'
                    : 'Your personal details help keep your Vigo account accurate.'}
                </p>
              </div>
            </section>

            <section className="card p-5">
              <p className="eyebrow">Account status</p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="text-[15px] font-extrabold text-ink">{user?.status ?? 'Unavailable'}</p>
                <span className="chip">{user?.role ?? '—'}</span>
              </div>
              <p className="mt-1.5 text-[10.5px] text-muted">Signed in to your Vigo workspace.</p>
            </section>

            {error && (
              <div role="alert">
                <NoticeBanner tone="danger">{error}</NoticeBanner>
              </div>
            )}
            {success && (
              <div role="status">
                <NoticeBanner tone="success">{success}</NoticeBanner>
              </div>
            )}

            <button
              type="submit"
              disabled={isSaving || isLoadingCoach}
              className="btn btn-primary w-full"
            >
              {isSaving ? 'Saving changes…' : 'Save changes'}
              {!isSaving && <Icon name="check" size={15} strokeWidth={2.4} />}
            </button>

            <p className="px-2 text-center text-[9.5px] leading-4 text-faint">
              Only fields supported by your current API contracts are editable here.
            </p>
          </aside>
        </form>
      </div>
    </AppShell>
  )
}

export default ProfilePage
