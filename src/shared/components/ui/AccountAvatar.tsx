import { useState } from 'react'
import { getAvatarUrl } from '../../../features/coaches/utils/avatar'

export default function AccountAvatar({ name, url, className }: { name?: string | null; url?: string | null; className?: string }) {
  const avatar = url && (/^blob:/.test(url) || /^data:image\/(png|jpe?g);base64,/.test(url)) ? url : getAvatarUrl(url)
  const [failed, setFailed] = useState<string | null>(null)
  return <span className={className}>{avatar && avatar !== failed
    ? <img src={avatar} alt="" className="size-full rounded-[inherit] object-cover" onError={() => setFailed(avatar)}/>
    : name?.trim().slice(0, 1).toUpperCase() || 'V'}</span>
}
