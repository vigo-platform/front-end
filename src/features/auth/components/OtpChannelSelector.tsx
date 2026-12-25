import type { OtpChannel } from '../types/auth-config.types'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../athlete-management/ui'

interface Props {
  channels: OtpChannel[]
  value: OtpChannel
  onChange: (channel: OtpChannel) => void
  disabled?: boolean
}

export default function OtpChannelSelector({ channels, value, onChange, disabled }: Props) {
  const { t } = useTranslation()
  if (channels.length <= 1) return null
  return (
    <div role="group" aria-label={t('auth.continueWith')} className="auth-channels">
      {channels.map(channel => (
        <button key={channel} type="button" onClick={() => onChange(channel)}
          disabled={disabled} aria-pressed={value === channel} data-selected={value === channel || undefined}>
          {channel === 'EMAIL' && <Icon name="mail" size={17} />}
          {t(channel === 'EMAIL' ? 'common.email' : 'common.phone')}
        </button>
      ))}
    </div>
  )
}
