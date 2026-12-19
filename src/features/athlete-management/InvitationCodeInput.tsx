import { useTranslation } from 'react-i18next'
import SegmentedCodeInput from '../../shared/components/forms/SegmentedCodeInput'

interface Props {
  otp: boolean
  value: string
  onChange: (value: string) => void
  onComplete?: (value: string) => void
  disabled: boolean
  invalid?: boolean
}

export default function InvitationCodeInput({ otp, value, onChange, onComplete, disabled, invalid }: Props) {
  const { t } = useTranslation('athleteManagement')
  return <SegmentedCodeInput
    key={otp ? 'otp' : 'invitation-code'} label={t(otp ? 'otp' : 'code')} value={value}
    length={otp ? 6 : 5} alphanumeric={!otp} autoFocus={otp}
    onChange={onChange} onComplete={otp ? onComplete : undefined}
    disabled={disabled} invalid={invalid}
    hint={otp ? t('translation:auth.codeHint') : undefined}
  />
}
