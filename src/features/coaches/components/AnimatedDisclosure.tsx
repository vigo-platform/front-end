import { useEffect, useState, type ReactNode } from 'react'

/** Keep content alive while the closing transition finishes, then unmount it. */
export default function AnimatedDisclosure({open,id,children}: {open:boolean;id:string;children:ReactNode}) {
  const [present,setPresent] = useState(open)
  if(open && !present) setPresent(true)
  useEffect(()=>{
    if(open || !present) return
    const timer=window.setTimeout(()=>setPresent(false),340)
    return ()=>window.clearTimeout(timer)
  },[open,present])
  return <div id={id} className="vg-disclosure" data-open={open} aria-hidden={!open} inert={!open}>
    <div className="vg-disclosure-clip"><div className="vg-disclosure-content">{(open||present) && children}</div></div>
  </div>
}
