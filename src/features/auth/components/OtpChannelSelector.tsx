import type { OtpChannel } from '../types/auth-config.types'
import Icon from '../../../shared/components/Icon'

interface OtpChannelSelectorProps {
  channels: OtpChannel[]
  value: OtpChannel
  onChange: (channel: OtpChannel) => void
}

function OtpChannelSelector({ channels, value, onChange }: OtpChannelSelectorProps) {
  if (channels.length <= 1) {
    return null
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="label">Continue with</span>
      <div className="grid grid-cols-2 gap-1 rounded-full border border-line bg-soft-gray/70 p-1">
        {channels.map((channel) => {
          const isSelected = value === channel

          return (
            <button
              key={channel}
              type="button"
              onClick={() => onChange(channel)}
              aria-pressed={isSelected}
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-full text-[12px] font-bold transition ${
                isSelected ? 'bg-ink text-paper shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              <Icon name={channel === 'EMAIL' ? 'mail' : 'phone'} size={13} />
              {channel === 'EMAIL' ? 'Email' : 'Phone'}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default OtpChannelSelector
