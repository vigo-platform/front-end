import { useCallback, useState } from 'react'
import { FinanceFilter, FinanceIcon, Money, Panel, State } from './FinanceUi'
import { useFinanceCopy } from './copy'
import { exactRial } from './format'
import { formatPrice } from '../../shared/utils/money'
import { defaultChartSettings, granularities, weekDays, type Bucket, type ChartSettings, type FinanceFilters, type FinanceSeries, type MoneyKey } from './types'
import type { FinanceApi } from './service'
import { useFinanceRead } from './useFinanceRead'

const metricKeys = {
  compare: ['totalReceivedAmount','planAssignmentAmount'],
  receivedBreakdown: ['manualNetAmount','vigoRealAmount'],
  audit: ['manualReversedAmount','vigoTestAmount','vigoUnknownAmount'],
  count: ['count'],
} as const
type Metric = keyof typeof metricKeys
type DataKey = MoneyKey | 'count'
const timezones = [...new Set(['Asia/Tehran','UTC','Europe/Berlin',...(typeof Intl.supportedValuesOf==='function'?Intl.supportedValuesOf('timeZone'):[])])]
const tones: Partial<Record<DataKey,string>> = { totalReceivedAmount:'green', planAssignmentAmount:'blue', manualNetAmount:'green', vigoRealAmount:'blue', manualReversedAmount:'red', vigoTestAmount:'amber', vigoUnknownAmount:'gray', count:'green' }
function raw(bucket: Bucket, key: DataKey) { return key==='count' ? BigInt(bucket.count) : exactRial(bucket[key]) }

function TrendPlot({ series, metric }: { series: FinanceSeries; metric: Metric }) {
  const { tr, language } = useFinanceCopy()
  const {buckets,timezone,granularity} = series
  const keys: readonly DataKey[] = metricKeys[metric]
  const [picked,setPicked] = useState<string>()
  const active = buckets.find(bucket=>bucket.start===picked) ?? buckets.findLast(bucket=>bucket.count>0) ?? buckets.at(-1)
  const nf = new Intl.NumberFormat(language)
  const compact = new Intl.NumberFormat(language,{notation:'compact',maximumFractionDigits:1})
  const date = (value:string, short=false) => new Intl.DateTimeFormat(language.startsWith('fa') ? (granularity==='MONTH'||granularity==='QUARTER'?'fa-IR-u-ca-gregory':'fa-IR') : 'en-US',{timeZone:timezone,month:'short',...(short?{day:'numeric'}:{day:'numeric',year:'numeric'})}).format(new Date(value))
  const value = (bucket:Bucket,key:DataKey) => key==='count' ? nf.format(bucket.count) : <Money value={bucket[key]}/>
  let max = 0n
  for (const bucket of buckets) for (const key of keys) { const n=raw(bucket,key); if(n>max) max=n }
  const ceiling = max===0n ? 4n : ((max+3n)/4n)*4n
  const axis = (n:bigint) => metric==='count' ? compact.format(n) : formatPrice(n,'IRR',language).split(' ')[0]
  if (!buckets.length) return <p className="cf-state">{tr('noChartData')}</p>
  return <div className="cf-trend">
    <div className="cf-chart-meta">
      <div className="cf-legend">{keys.map(key=><span key={key}><i className={'cf-tone-'+tones[key]}/>{tr(key)}</span>)}</div>
      <span className="cf-muted">{tr(metric==='count'?'count':'thousandToman')}</span>
    </div>
    {active&&<div className="cf-chart-insight" aria-live="polite">
      <span className="cf-bucket-date">{date(active.start)}{granularity!=='DAY'&&<> – {date(new Date(Date.parse(active.end)-1).toISOString())}</>}</span>
      <div>{keys.map(key=><span key={key}><i className={'cf-tone-'+tones[key]}/><small>{tr(key)}</small><b>{value(active,key)}</b></span>)}</div>
    </div>}
    <div className="cf-plot" dir="ltr">
      <div className="cf-axis" aria-hidden="true">{[4n,3n,2n,1n,0n].map(n=><span key={n.toString()}>{max===0n&&n!==0n?'':axis(ceiling*n/4n)}</span>)}</div>
      <div className="cf-chart-scroll">
        <div className="cf-chart" style={{minWidth:Math.max(230,buckets.length*(keys.length===1?23:keys.length===2?36:48))}}>
          {buckets.map((bucket,index)=><div className="cf-chart-group" key={bucket.start}>
            <button type="button" className={'cf-bars'+(active?.start===bucket.start?' cf-bars-active':'')} aria-pressed={active?.start===bucket.start} aria-label={date(bucket.start)+', '+keys.map(key=>tr(key)+': '+(key==='count'?nf.format(bucket.count):formatPrice(bucket[key],'IRR',language)+' '+tr('toman'))).join(', ')} onClick={()=>setPicked(bucket.start)} onFocus={()=>setPicked(bucket.start)} onPointerEnter={event=>{if(event.pointerType==='mouse')setPicked(bucket.start)}}>
              {keys.map(key=><span key={key} className={'cf-bar cf-tone-'+tones[key]} style={{height:Number(raw(bucket,key)*10000n/ceiling)/100+'%'}}/>)}
            </button>
            <small>{buckets.length<=12||index%(keys.length===1?4:3)===0||index===buckets.length-1?date(bucket.start,true):'\u00a0'}</small>
          </div>)}
        </div>
      </div>
    </div>
    <details className="cf-exact"><summary>{tr('showData')}</summary><div className="cf-table-scroll"><table><thead><tr><th>{tr('bucket')}</th>{keys.map(key=><th key={key}>{tr(key)}</th>)}</tr></thead><tbody>{buckets.map(bucket=><tr key={bucket.start}><td>{date(bucket.start)}</td>{keys.map(key=><td key={key}>{value(bucket,key)}</td>)}</tr>)}</tbody></table></div></details>
  </div>
}
function RemoteTrend({api,filters,settings,metric}: {api:FinanceApi;filters:FinanceFilters;settings:ChartSettings;metric:Metric}) {
  const load=useCallback((signal:AbortSignal)=>api.series({...filters,...settings},signal),[api,filters,settings])
  const result=useFinanceRead(load)
  return <State loading={result.loading} error={result.error} retry={result.retry}>{result.data&&<TrendPlot series={result.data.series} metric={metric}/>}</State>
}
export function FinanceChartPanel({api,filters,series,settings,onSettings}: {api:FinanceApi;filters:FinanceFilters;series:FinanceSeries;settings:ChartSettings;onSettings:(settings:ChartSettings)=>void}) {
  const {tr}=useFinanceCopy()
  const [metric,setMetric]=useState<Metric>('compare')
  const [advanced,setAdvanced]=useState(false)
  const isDefault = Object.keys(defaultChartSettings).every(key=>settings[key as keyof ChartSettings]===defaultChartSettings[key as keyof ChartSettings])
  const update = <K extends keyof ChartSettings,>(key:K,value:ChartSettings[K])=>onSettings({...settings,[key]:value})
  return <Panel className="cf-chart-panel" title={tr('report')} action={<div className="cf-chart-toolbar">
      <FinanceFilter label={tr('metric')} value={metric} onChange={v=>setMetric(v as Metric)} options={Object.keys(metricKeys).map(value=>({value,label:tr(value)}))}/>
      <FinanceFilter label={tr('granularity')} value={settings.granularity} onChange={v=>update('granularity',v as ChartSettings['granularity'])} options={granularities.map(value=>({value,label:tr(value)}))}/>
      <button type="button" className="cf-icon-button" aria-label={tr('chartSettings')} title={tr('chartSettings')} aria-expanded={advanced} onClick={()=>setAdvanced(!advanced)}><FinanceIcon name="filter" size={17}/></button>
    </div>}>
    {advanced&&<div className="cf-chart-advanced">
      <FinanceFilter label={tr('timezone')} value={settings.timezone} onChange={v=>update('timezone',v)} options={timezones.map(value=>({value,label:value}))}/>
      {settings.granularity==='WEEK'&&<FinanceFilter label={tr('weekStartsOn')} value={settings.weekStartsOn} onChange={v=>update('weekStartsOn',v as ChartSettings['weekStartsOn'])} options={weekDays.map(value=>({value,label:tr(value)}))}/>}
      <label className="cf-check"><input type="checkbox" checked={settings.includeEmpty} onChange={e=>update('includeEmpty',e.target.checked)}/>{tr('includeEmpty')}</label>
    </div>}
    {['MONTH','QUARTER'].includes(settings.granularity)&&<p className="cf-muted">{tr('gregorianHint')}</p>}
    {isDefault?<TrendPlot series={series} metric={metric}/>:<RemoteTrend key={JSON.stringify(settings)} api={api} filters={filters} settings={settings} metric={metric}/>}
  </Panel>
}
