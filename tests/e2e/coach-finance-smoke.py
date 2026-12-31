"""Browser coverage of the proposed finance contract, not live service acceptance."""
from playwright.sync_api import sync_playwright, expect
from urllib.parse import urlparse, parse_qs
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
import copy
import os
import uuid
from pathlib import Path

BASE = os.environ.get('VIGO_SMOKE_BASE_URL', 'http://127.0.0.1:5187').rstrip('/')
assert urlparse(BASE).hostname in ('localhost','127.0.0.1','::1')
HARNESS = BASE + '/tests/e2e/coach-finance.html'
REPORT = '/api/v1/coaches/me/finance/payments'
MANUAL = REPORT + '/manual'
ROSTER = '/api/v1/coaches/me/athletes'
INVITATIONS = '/api/v1/coaches/me/athlete-invitations'
athletes = [
    dict(id=81, userId=501, firstName='Mock', lastName='Linked', archived=False, source='COACH_ADDED', status='CONNECTED', email=None, phoneNumber=None, createdAt='2020-01-01T00:00:00Z',description=None),
    dict(id=82, userId=None, firstName='Mock', lastName='Offline', archived=False, source='COACH_ADDED', status='MANUAL', email=None, phoneNumber=None, createdAt='2020-01-01T00:00:00Z',description=None),
]
state = dict(report_forbidden=True, receipts=[], writes={}, create_attempt=0, reverse_attempt=0, online_error=True, malformed_group=True)
calls, crashes = [], []
def page_data(items, schema='items'):
    return {schema:items, 'page':0, 'size':20 if schema=='items' else 8,'totalElements':len(items),'totalPages':int(bool(items))}
def iso(d):
    return d.isoformat().replace('+00:00','Z')
def amounts(rows):
    manual = [r for r in rows if r['source']=='MANUAL']
    gross = sum(int(r['amount']) for r in manual)
    reversed_total = sum(int(r['amount']) for r in manual if r['status']=='REVERSED')
    online = {kind:sum(int(r['amount']) for r in rows if r['source']=='VIGO' and r['settlementKind']==kind)
              for kind in ('REAL','TEST','UNKNOWN')}
    return dict(totalReceivedAmount=str(gross-reversed_total+online['REAL']),
                manualGrossAmount=str(gross), manualReversedAmount=str(reversed_total),
                manualNetAmount=str(gross-reversed_total), vigoRealAmount=str(online['REAL']),
                vigoTestAmount=str(online['TEST']), vigoUnknownAmount=str(online['UNKNOWN']), count=len(rows))

def report_page(rows, page, size):
    total_pages = (len(rows)+size-1)//size
    page = min(page, max(0,total_pages-1))
    return dict(items=rows[page*size:(page+1)*size], page=page, size=size,
                totalElements=len(rows), totalPages=total_pages)

def make_report(query):
    start=datetime.fromisoformat(query['from'][0])
    end=datetime.fromisoformat(query['to'][0])
    assert start < end
    source=query['source'][0]
    gran=query['granularity'][0]
    assert source in ('ALL','VIGO','MANUAL') and gran in ('DAY','WEEK','MONTH')
    # Both payment sources use the same filter scope, including a roster ID
    # for offline athletes. Test settlements are visible but never received money.
    checkout=dict(id=101,source='VIGO',coachAthleteId=81,athleteId=501,athleteName='Mock Linked',
                  amount='100000',currency='IRR',method='CHECKOUT',status='SETTLED',paidAt=iso(start),
                  settlementKind='TEST',plan=dict(planId=12,title='Synthetic checkout'),subscriptionActivationStatus='ACTIVATED')
    rows=[r for r in [*state['receipts'],checkout]
          if (source=='ALL' or r['source']==source)
          and ('coachAthleteId' not in query or r['coachAthleteId']==int(query['coachAthleteId'][0]))
          and ('method' not in query or r['method']==query['method'][0])
          and ('status' not in query or r['status']==query['status'][0])
          and ('settlementKind' not in query or r.get('settlementKind')==query['settlementKind'][0])
          and start<=datetime.fromisoformat(r['paidAt'])<end]
    rows.sort(key=lambda r: (r['paidAt'], r['source'], r['id']),reverse=True)
    by_athlete={}
    for row in rows:
        by_athlete.setdefault(row['coachAthleteId'], []).append(row)
    groups=[dict(coachAthleteId=roster_id,athleteId=entries[0]['athleteId'],
                 athleteName=entries[0]['athleteName'],**amounts(entries))
            for roster_id,entries in by_athlete.items()]
    tz=ZoneInfo('Asia/Tehran')
    cursor=start
    buckets=[]
    while cursor<end:
        local=cursor.astimezone(tz)
        day=local.replace(hour=0,minute=0,second=0,microsecond=0)
        if gran=='DAY': stop=day+timedelta(days=1)
        elif gran=='WEEK': stop=day+timedelta(days=(5-day.weekday())%7 or 7)
        else: stop=(day.replace(day=28)+timedelta(days=4)).replace(day=1)
        stop=min(end,stop.astimezone(timezone.utc))
        buckets.append(dict(start=iso(cursor),end=iso(stop),**amounts([r for r in rows if cursor<=datetime.fromisoformat(r['paidAt'])<stop])))
        cursor=stop
    report=dict(currency='IRR',summary=amounts(rows),
                series=dict(timezone='Asia/Tehran',granularity=gran,buckets=buckets),
                payments=report_page(rows,int(query['page'][0]),int(query['size'][0])),
                byAthlete=report_page(groups,int(query['athletePage'][0]),int(query['athleteSize'][0])))
    if source=='VIGO' and state['malformed_group']:
        del report['byAthlete']['items'][0]['vigoUnknownAmount']
    return report

def mock(route):
    req=route.request
    url=urlparse(req.url)
    path,method=url.path,req.method
    if not path.startswith('/api/v1/'):
        return route.continue_() if url.hostname in ('localhost','127.0.0.1','::1') else route.abort()
    query=parse_qs(url.query)
    calls.append((method,path,query,req.post_data_json if method=='POST' else None))
    assert req.headers.get('authorization')=='Bearer mock-coach'
    def ok(data,status=200): route.fulfill(status=status,json={'success':True,'data':data})
    def fail(code,status): route.fulfill(status=status,json={'success':False,'code':code,'message':'PRIVATE diagnostic not for UI','data':{'secret':'PRIVATE'}})
    if path == INVITATIONS:
        records = [dict(id=a['id']+100, athleteId=a['id'], firstName=a['firstName'], lastName=a['lastName'],
                        status='ACCEPTED', createdAt=a['createdAt'], expiresAt=a['createdAt'])
                   for a in athletes if not query.get('athleteId') or query['athleteId']==[str(a['id'])]]
        return ok(page_data(records,'content'))
    if path == ROSTER:
        return ok(page_data(athletes,'content'))
    if path.startswith(ROSTER+'/'):
        return ok(next(a for a in athletes if a['id']==int(path.rsplit('/',1)[1])))
    if path.startswith(MANUAL) and method=='POST':
        body=req.post_data_json
        key=body['idempotencyKey']
        assert str(uuid.UUID(key))==key
        if key in state['writes']:
            old_path,old_body,row=state['writes'][key]
            assert old_body==body and old_path==path
        else:
            if path==MANUAL:
                assert body['currency']=='IRR' and body['amount']==125005 and body['coachAthleteId']==81
                row=dict(id=901,source='MANUAL',coachAthleteId=81,athleteId=501,athleteName='Mock Linked',amount=body['amount'],currency='IRR',method=body['method'],paidAt=body['paidAt'],createdAt=body['paidAt'],status='RECORDED',reversedAt=None,reversalReason=None,note=body.get('note'))
                state['receipts'].append(row)
            else:
                assert path==MANUAL+'/901/reverse' and body['reason']=='Duplicate entry'
                row=state['receipts'][0]
                row.update(status='REVERSED',reversedAt=row['createdAt'],reversalReason=body['reason'])
            state['writes'][key]=(path,copy.deepcopy(body),copy.deepcopy(row))
        # Commit before the first malformed success; a subsequent error is not
        # proof the previous write failed. The third create confirms its replay.
        attempt='create_attempt' if path==MANUAL else 'reverse_attempt'
        state[attempt]+=1
        if state[attempt]==1: return ok({'id':901},201)
        if path==MANUAL and state[attempt]==2: return fail('UNAUTHORIZED',401)
        return ok(state['writes'][key][2])
    if path == REPORT and method=='GET':
        if state['report_forbidden']: return fail('FORBIDDEN',403)
        if query['source']==['VIGO'] and state['online_error']: return fail('FINANCE_NOT_AVAILABLE',503)
        return ok(make_report(query))
    return fail('NOT_FOUND',404)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('VIGO_SMOKE_CHROMIUM'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1360,'height':1000})
    page.route('**/*',mock)
    page.on('pageerror',lambda e:crashes.append(str(e)))
    page.goto(HARNESS)
    # The unified report is atomic: one diagnostic, one retry, and no
    # fabricated summary/chart/history on either a HTTP or contract error.
    group=page.get_by_role('alert')
    expect(group.get_by_text('FORBIDDEN',exact=True)).to_have_count(1)
    expect(group.get_by_text('403',exact=True)).to_have_count(1)
    expect(group).not_to_contain_text('PRIVATE')
    expect(page.locator('.cf-metric')).to_have_count(0)
    expect(group.get_by_role('button',name='Try again')).to_have_count(1)
    expect(page.get_by_role('img',name='Trend chart')).to_have_count(0)
    before_retry=sum(method=='GET' and path==REPORT for method,path,_,_ in calls)
    assert before_retry==1
    if os.environ.get('VIGO_SMOKE_SCREENSHOTS'):
        path=Path(os.environ['VIGO_SMOKE_SCREENSHOTS']); path.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=str(path/'finance-forbidden-desktop.png'))
    state['report_forbidden']=False
    group.get_by_role('button',name='Try again').click()
    expect(page.get_by_role('alert')).to_have_count(0)
    expect(page.get_by_text('Net manual receipts',exact=True).first).to_be_visible()
    expect(page.locator('.cf-metric').filter(has_text='Total net received')).to_contain_text('0 thousand')
    expect(page.locator('.cf-metric').filter(has_text='Test Vigo payments')).to_contain_text('10 thousand')
    expect(page.get_by_role('img',name='Trend chart')).to_be_visible()
    assert sum(method=='GET' and path==REPORT for method,path,_,_ in calls)==before_retry+1
    # Choosing month/year within the shared calendar must not close it.
    date=page.get_by_role('button',name='From date',exact=True)
    date.click()
    calendar=page.get_by_role('dialog',name='From date',exact=True)
    month=calendar.get_by_role('button',name='Month',exact=True)
    month.click()
    page.get_by_role('listbox',name='Month',exact=True).get_by_role('option',selected=True).click()
    expect(calendar).to_be_visible()
    calendar.get_by_role('button',name='Year',exact=True).click()
    expect(page.get_by_role('listbox',name='Year')).to_be_visible()
    page.keyboard.press('Escape')
    expect(calendar).to_be_visible()
    expect(page.get_by_role('listbox',name='Year')).to_have_count(0)
    page.keyboard.press('Escape')
    expect(calendar).to_have_count(0)
    assert page.locator('select').count()==0
    page.get_by_role('button',name='Vigo payments',exact=True).click()
    alert=page.get_by_role('alert')
    expect(alert).to_contain_text('FINANCE_NOT_AVAILABLE')
    expect(alert).to_contain_text('503')
    expect(alert).not_to_contain_text('PRIVATE')
    expect(page.locator('.cf-metric')).to_have_count(0)
    expect(page.get_by_role('img',name='Trend chart')).to_have_count(0)
    state['online_error']=False
    alert.get_by_role('button',name='Try again').click()
    expect(alert).to_contain_text('INVALID_FINANCE_RESPONSE')
    expect(alert).not_to_contain_text('502')
    expect(page.locator('.cf-metric')).to_have_count(0)
    expect(page.get_by_role('img',name='Trend chart')).to_have_count(0)
    state['malformed_group']=False
    alert.get_by_role('button',name='Try again').click()
    expect(page.locator('.cf-row-plan').filter(has_text='Synthetic checkout')).to_be_visible()
    expect(page.get_by_text('Test',exact=True)).to_be_visible()
    expect(page.get_by_text('Test Vigo payments',exact=True).first).to_be_visible()
    expect(alert).to_have_count(0)
    classification=page.get_by_role('button',name='Settlement classification',exact=True)
    classification.click()
    page.get_by_role('option',name='Verified real',exact=True).click()
    expect(page.get_by_text('No records for these filters.',exact=True).first).to_be_visible()
    assert any(path==REPORT and q.get('settlementKind')==['REAL'] and q.get('source')==['VIGO'] for _,path,q,_ in calls)
    classification.click()
    page.get_by_role('option',name='All classifications',exact=True).click()
    expect(page.locator('.cf-row-plan').filter(has_text='Synthetic checkout')).to_be_visible()

    page.get_by_role('button',name='Payment trends',exact=True).click()
    page.get_by_role('option',name='Weekly').click()
    expect(page.get_by_role('img',name='Trend chart')).to_be_visible()
    assert any(q.get('granularity')==['WEEK'] for _,_,q,_ in calls)
    page.get_by_role('button',name='Manual payments',exact=True).click()
    page.get_by_role('button',name='Record payment',exact=True).click()
    dialog=page.get_by_role('dialog')
    dialog.get_by_role('combobox',name='Athlete').click()
    dialog.get_by_role('button',name='Mock Linked',exact=False).click()
    dialog.get_by_label('Amount (toman)').fill('12500.5')
    # The dropdown lives in the native dialog's top layer, not behind it.
    dialog.get_by_role('button',name='Payment method',exact=True).click()
    dialog.get_by_role('option',name='Bank transfer',exact=True).click()
    expect(dialog.get_by_role('button',name='Payment method',exact=True)).to_have_text('Bank transfer')
    # Internal time selects also stay usable in this modal calendar.
    dialog.get_by_role('button',name='Payment date / time (Tehran)',exact=True).click()
    datetime_picker=dialog.get_by_role('dialog')
    datetime_picker.get_by_role('button',name='Hour',exact=True).click()
    dialog.get_by_role('listbox',name='Hour').get_by_role('option',selected=True).click()
    expect(datetime_picker).to_be_visible()
    datetime_picker.get_by_role('button',name='Minute',exact=True).click()
    dialog.get_by_role('listbox',name='Minute').get_by_role('option',selected=True).click()
    datetime_picker.get_by_role('button',name='Done').click()
    expect(datetime_picker).to_have_count(0)
    dialog.get_by_role('button',name='Save payment').click()
    expect(dialog.get_by_text('INVALID_FINANCE_RESPONSE')).to_be_visible()
    expect(dialog.get_by_label('Amount (toman)')).to_be_disabled()
    dialog.get_by_role('button',name='Try again').click()
    expect(dialog.get_by_text('UNAUTHORIZED',exact=True)).to_be_visible()
    expect(dialog.get_by_label('Amount (toman)')).to_be_disabled()
    dialog.get_by_role('button',name='Try again').click()
    expect(page.get_by_text('Payment recorded.',exact=True)).to_be_visible()
    expect(page.get_by_text('12.5005 thousand',exact=True).first).to_be_visible()
    expect(page.get_by_role('button',name='Void receipt')).to_be_visible()
    assert len(state['receipts'])==1 and state['create_attempt']==3
    assert state['receipts'][0]['method']=='BANK_TRANSFER'
    page.get_by_role('button',name='Void receipt').click()
    dialog.get_by_label('Reason for voiding').fill('Duplicate entry')
    dialog.get_by_role('button',name='Void receipt').click()
    expect(dialog.get_by_text('INVALID_FINANCE_RESPONSE')).to_be_visible()
    expect(dialog.get_by_label('Reason for voiding')).to_be_disabled()
    dialog.get_by_role('button',name='Try again').click()
    expect(page.get_by_text('Receipt voided.',exact=True)).to_be_visible()
    expect(page.get_by_text('Voided',exact=True)).to_be_visible()
    expect(page.get_by_role('button',name='Void receipt')).to_have_count(0)
    assert len(state['writes'])==2 and state['reverse_attempt']==2
    assert state['receipts'][0]['status']=='REVERSED'
    expect(page.locator('.cf-metric').filter(has_text='Net manual receipts')).to_contain_text('0 thousand')
    # Offline athlete retains the same roster scope when switching sources.
    # The unified contract returns a valid empty Vigo report, never a linked athlete's records.
    receipt = state['receipts'][0]
    state['receipts'].append(dict(receipt,id=902,coachAthleteId=82,athleteId=None,athleteName='Mock Offline',
                                  amount=50000,status='RECORDED',reversedAt=None,reversalReason=None))
    page.goto(HARNESS+'?offline')
    expect(page.get_by_text('Net manual receipts',exact=True).first).to_be_visible()
    assert any(path==REPORT and q.get('coachAthleteId')==['82'] and q.get('source')==['ALL'] for _,path,q,_ in calls)
    expect(page.get_by_text('Synthetic checkout')).to_have_count(0)
    expect(page.locator('.cf-metric').filter(has_text='Net manual receipts')).to_contain_text('5 thousand')
    expect(page.get_by_role('row').filter(has_text='Mock Offline').first).to_be_visible()
    expect(page.get_by_role('row').filter(has_text='Mock Linked')).to_have_count(0)
    page.get_by_role('button',name='Vigo payments',exact=True).click()
    expect(page.get_by_text('No records for these filters.',exact=True).first).to_be_visible()
    expect(page.get_by_text('Synthetic checkout')).to_have_count(0)
    assert any(path==REPORT and q.get('coachAthleteId')==['82'] and q.get('source')==['VIGO'] for _,path,q,_ in calls)
    page.set_viewport_size({'width':390,'height':844})
    page.goto(HARNESS+'?fa&dark')
    try:
        expect(page.get_by_text('خالص پرداخت‌های دستی',exact=True).first).to_be_visible(timeout=15000)
    except AssertionError:
        print('Fixture body:',page.locator('body').inner_text(), 'Errors:', crashes)
        raise
    expect(page.locator('html')).to_have_attribute('dir','rtl')
    state['report_forbidden']=True
    page.reload()
    expect(page.get_by_role('alert')).to_be_visible(timeout=15000)
    expect(page.locator('.cf-metric')).to_have_count(0)
    expect(page.get_by_role('alert').get_by_text('FORBIDDEN',exact=True)).to_have_count(1)
    if os.environ.get('VIGO_SMOKE_SCREENSHOTS'):
        page.screenshot(path=str(Path(os.environ['VIGO_SMOKE_SCREENSHOTS'])/'finance-forbidden-dark-mobile.png'))
    page.get_by_role('button',name='روش پرداخت',exact=True).click()
    menu=page.get_by_role('listbox',name='روش پرداخت')
    expect(menu).to_be_visible()
    assert menu.evaluate('(el) => {const r=el.getBoundingClientRect();return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight+1}')
    if os.environ.get('VIGO_SMOKE_SCREENSHOTS'):
        page.screenshot(path=str(Path(os.environ['VIGO_SMOKE_SCREENSHOTS'])/'finance-filter-dark-mobile.png'))
    page.keyboard.press('Escape')
    expect(menu).to_have_count(0)
    assert page.locator('select').count()==0
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    # Keep the original management directory using the same tested selector.
    page.set_viewport_size({'width':1360,'height':1000})
    page.goto(HARNESS+'?directory')
    page.get_by_role('button',name='Filters',exact=True).click()
    filter_trigger=page.get_by_role('button',name='All sources',exact=True)
    filter_trigger.click()
    page.get_by_role('listbox',name='All sources').get_by_role('option',name='Coach added',exact=True).click()
    expect(filter_trigger).to_have_text('Coach added')
    expect(page.get_by_text('Mock Linked',exact=True)).to_be_visible()
    assert any(q.get('source')==['COACH_ADDED'] for _,path,q,_ in calls if path==ROSTER)
    # Details are read-only. Invitation history routes to the sibling tab by roster ID.
    linked=page.locator('.vigo-directory-row').filter(has_text='Mock Linked')
    linked.locator('.vigo-roster-name').click()
    dialog=page.get_by_role('dialog')
    expect(dialog.locator('dl')).to_be_visible()
    expect(dialog.get_by_role('button')).to_have_count(1)
    page.keyboard.press('Escape')
    linked.locator('.vg-sub-more').click()
    page.get_by_role('button',name='Invitation history',exact=True).click()
    expect(page.locator('.roster-switch button[aria-pressed=true]')).to_have_text('Invitations')
    expect(page.get_by_role('dialog')).to_have_count(0)
    expect(linked).to_be_visible()
    expect(page.locator('.vigo-directory-row')).to_have_count(1)
    assert any(q.get('athleteId')==['81'] for _,path,q,_ in calls if path==INVITATIONS)
    page.locator('.vigo-roster-scope').click()
    expect(page.locator('.vigo-directory-row')).to_have_count(2)
    assert not crashes, crashes
    print('PASS: unified finance source filters, atomic error/retry, malformed report, exact amounts, linked/unlinked athlete, classification, chart, idempotent create/reversal including uncertain replay, RTL dark mobile. API calls:',len(calls))
    browser.close()
