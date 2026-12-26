from playwright.sync_api import sync_playwright, expect
import os,re,copy
from pathlib import Path
from urllib.parse import urlparse
BASE = os.environ.get('VIGO_SMOKE_BASE_URL', 'http://127.0.0.1:5187').rstrip('/')
assert urlparse(BASE).hostname in ('localhost','127.0.0.1','::1'), 'Smoke test requires a local Vite server'
HARNESS = BASE + '/tests/e2e/dynamic-program.html'
state={'version':0,'revision':0,'content':None,'published':False,'conflict':False,'catalog':[], 'file_replaced':False, 'malformed':False}
dialogs=[]
artifact_dir = os.environ.get('VIGO_SMOKE_SCREENSHOTS')
def screenshot(page, name):
    if artifact_dir:
        Path(artifact_dir).mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(Path(artifact_dir)/name),full_page=True)
allowed=['WORKOUT','NUTRITION','SUPPLEMENT']
calls=[]
errors=[]
timestamp='2026-12-26T17:00:00Z'
workout={'days':[{'day_number':1,'title':'Frozen training','is_rest_day':False,'exercises':[{'position':1,'exercise':{'name':'Frozen squat','name_fa':'اسکوات ثبت‌شده'},'sets':4,'reps_min':8,'reps_max':12,'rest_seconds':90}]}],'summary':{'training_days':1,'rest_days':0,'total_exercises':1,'total_sets':4}}
summary={'workout':workout['summary'],'nutrition':{'days':1,'meals':1,'unknown_items':1,'daily_average':{'kcal':0,'protein_g':0,'carb_g':0,'fat_g':0}},'supplement':{'count':1}}
def mock(route):
    req=route.request; path=urlparse(req.url).path; method=req.method; calls.append((method,path,req.post_data))
    base='/api/v1/coaches/me/subscriptions/22'
    def ok(data,status=200):route.fulfill(status=status,json={'success':True,'data':data})
    def fail(code,status,data=None):route.fulfill(status=status,json={'success':False,'code':code,'data':data})
    def draft():return {'subscription_id':22,'draft_version':state['version'],'allowed_kinds':allowed,'assessment_revision':1 if state['version'] else None,'updated_at':timestamp,'content':state['content']}
    def deliveries():
        return [{'service':k,'source':'FILE' if k=='NUTRITION' and state['file_replaced'] else 'DYNAMIC','program_revision':2 if k=='NUTRITION' and state['file_replaced'] else 1,'published_at':timestamp} for k in allowed] if state['published'] else []
    if path==base:
        ok({'subscription_id':22,'plan_id':12,'athlete_display_name':'Test Athlete','plan_title':'Combined plan','starts_at':'2020-01-01','ends_at':'2099-01-01','subscription_status':'ACTIVE','assessment_status':'SUBMITTED','account_linked':True,'program_revision':state['revision'],'delivery_status':'DELIVERED' if state['published'] else 'WAITING_FOR_PROGRAM','workflow_status':'DELIVERED' if state['published'] else 'WAITING_FOR_PROGRAM','can_send_program':True,'can_publish':any(f['file_status']=='DRAFT' for f in state['catalog']),'shared_file_available':False,'required_services':allowed,'published_services':allowed if state['published'] else []})
    elif path==base+'/program-files':ok({'content':state['catalog'],'totalPages':1 if state['catalog'] else 0})
    elif path==base+'/program' and method=='PUT':
        assert req.post_data_json=={'expected_revision':state['revision'],'files':[{'service':'NUTRITION','file_id':'nutrition-draft'}]}
        state['revision']+=1
        state['file_replaced']=True
        state['catalog'][0].update(file_status='CURRENT', program_revision=state['revision'])
        ok({'subscription_id':22,'program_revision':state['revision'],'delivery_status':'DELIVERED','program_assigned_at':timestamp,'files':[{'service':'NUTRITION','file_id':'nutrition-draft'}]})
    elif path==base+'/program':
        ok({'subscription_id':22,'allowed_kinds':allowed,'subscription_status':'ACTIVE','assessment':{'available':True,'revision':1,'submitted_at':timestamp},'delivery':{'status':'DELIVERED' if state['published'] else 'WAITING_FOR_PROGRAM','source':'FILE' if state['file_replaced'] else 'DYNAMIC' if state['published'] else None,'program_revision':state['revision'],'services':deliveries(),'published_at':timestamp if state['published'] else None},'draft':{'exists':state['version']>0,'draft_version':state['version'],'has_unpublished_changes':state['version']>0 and not state['published'],'updated_at':timestamp}})
    elif path==base+'/program/draft':
        if method=='GET':ok(draft())
        else:
            body=req.post_data_json
            if state['conflict']:fail('PROGRAM_DRAFT_CONFLICT',409,{'draft_version':state['version']+1});return
            assert body['draft_version']==state['version']
            assert body['assessment_revision']==1
            state['version']+=1
            state['content']=copy.deepcopy(body['content'])
            for day in state['content']['workout']['days']:
                for ex in day['exercises']:
                    if ex['exercise_id']:ex['name']='Catalog squat'
            ok({**draft(),'summary':summary})
    elif path==base+'/program/publish':
        assert req.post_data_json=={'expected_revision':state['revision'],'draft_version':state['version']}
        state['revision']+=1;state['published']=True;state['file_replaced']=False
        ok({'subscription_id':22,'program_revision':state['revision'],'source':'DYNAMIC','kinds':allowed,'published_at':timestamp,'assessment_revision':1},201)
    elif path==base+'/program/revisions':
        ok({'subscription_id':22,'current_revision':state['revision'],'items':[{'revision':1,'source':'DYNAMIC','published_at':timestamp,'kinds':['WORKOUT'],'files':[]}] if state['published'] else []})
    elif path==base+'/program/revisions/1':
        ok({'revision':1,'source':'DYNAMIC','published_at':timestamp,'kinds':['WORKOUT'],'files':[],'content':{'schema':1,'kinds':['WORKOUT'],'workout':workout}})
    elif path.endswith('program-catalog/exercises'):
        ok({'content':[{'id':1,'name':'Catalog squat','name_fa':'اسکوات','owner':'GLOBAL','category':'STRENGTH','equipment_level':'GYM'}],'page':0,'size':20,'totalElements':1})
    elif path.endswith('program-catalog/foods') or path.endswith('program-catalog/supplements'):
        ok({'content':[],'page':0,'size':20,'totalElements':0})
    elif path=='/api/v1/users/me/subscriptions/23/program':
        fail('PROGRAM_NOT_ASSIGNED',404)
    elif path=='/api/v1/users/me/subscriptions/22/program':
        if state['malformed']:
            ok({'subscription_id':22,'program_revision':2,'source':'FILE','kinds':[],'content':None,'deliveries':[{'service':'WORKOUT','source':'DYNAMIC','program_revision':1,'content':{'days':[None]}}]});return
        ok({'subscription_id':22,'program_revision':2,'source':'FILE','kinds':[],'content':None,'deliveries':[{'service':'WORKOUT','source':'DYNAMIC','program_revision':1,'published_at':timestamp,'content':workout},{'service':'NUTRITION','source':'FILE','program_revision':2,'published_at':timestamp,'content':None}]})
    else:fail('NOT_FOUND',404)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('VIGO_SMOKE_CHROMIUM'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1360,'height':1000})
    page.on('pageerror',lambda e: errors.append(str(e)))
    def dialog_handler(dialog):
        dialogs.append(dialog.message)
        dialog.dismiss() if state.get('dismiss_confirmation') else dialog.accept()
    page.on('dialog',dialog_handler)
    # No real network requests: only local assets and mocked API calls.
    def route_all(route):
        path=urlparse(route.request.url)
        if path.path.startswith('/api/v1/'): mock(route)
        elif path.hostname in ('localhost','127.0.0.1','::1'):route.continue_()
        else:route.abort()
    page.route('**/*',route_all)
    page.goto(HARNESS)
    page.get_by_role('button',name=re.compile('Add day')).click()
    page.get_by_role('button',name=re.compile('Add exercise')).click()
    page.get_by_role('button',name='Add',exact=True).click()
    page.get_by_label('Sets',exact=True).fill('4')
    page.get_by_label('Reps (min)',exact=True).fill('8')
    page.get_by_label('Reps (max)',exact=True).fill('12')
    page.get_by_label('Rest (sec)',exact=True).fill('90')
    screenshot(page,'coach-desktop.png')
    page.get_by_role('button',name='Nutrition',exact=True).click()
    page.get_by_role('button',name=re.compile('Add day')).click()
    page.get_by_role('button',name=re.compile('Add meal')).click()
    page.get_by_role('button',name=re.compile('Add food')).click()
    page.get_by_role('button',name='Add custom item',exact=True).click()
    page.get_by_label('Name',exact=True).fill('Custom food')
    page.get_by_label('Amount',exact=True).fill('1')
    page.get_by_role('button',name='Supplements',exact=True).click()
    page.get_by_role('button',name=re.compile('Add supplement')).click()
    page.get_by_role('button',name='Add custom item',exact=True).click()
    page.get_by_label('Name',exact=True).fill('Coach-entered item')
    page.get_by_label('Dose',exact=True).fill('1')
    page.get_by_role('button',name='Save draft',exact=True).click()
    page.get_by_text('Saved draft summary',exact=True).wait_for()
    assert state['content']['workout']['days'][0]['exercises'][0]['sets']==4
    assert state['content']['nutrition']['days'][0]['meals'][0]['items'][0]['name']=='Custom food'
    assert state['content']['supplement']['items'][0]['name']=='Coach-entered item'
    page.get_by_role('button',name='Publish saved draft',exact=True).click()
    page.get_by_text('Program published',exact=True).wait_for()
    page.get_by_role('button',name='Delivery history',exact=True).click()
    page.get_by_role('button',name='View revision',exact=True).click()
    page.get_by_text('Frozen squat',exact=True).wait_for()
    page.get_by_role('button',name='Workout',exact=True).click()
    page.get_by_label('Sets',exact=True).fill('5')
    state['conflict']=True
    page.get_by_role('button',name='Save draft',exact=True).click()
    page.get_by_text('The program was changed elsewhere.',exact=False).wait_for()
    assert page.get_by_role('button',name='Save draft',exact=True).is_disabled()
    state['conflict']=False
    page.get_by_role('button',name='Reload from server',exact=True).click()
    page.get_by_label('Sets',exact=True).wait_for()
    assert page.get_by_label('Sets',exact=True).input_value()=='4'
    # A saved file replaces only nutrition. Cancel must never send a PUT.
    state['catalog']=[{'file_id':'nutrition-draft','service':'NUTRITION','file_status':'DRAFT','original_filename':'nutrition.pdf','size_bytes':1024,'uploaded_at':timestamp,'program_revision':None}]
    page.reload()
    page.get_by_role('button',name='Upload files',exact=True).click()
    publish_file=page.get_by_role('button',name='Publish revision 2',exact=True)
    state['dismiss_confirmation']=True
    publish_file.click()
    assert 'Replace the current structured program for Nutrition' in dialogs[-1]
    assert not any(m=='PUT' and path.endswith('/program') for m,path,_ in calls)
    state['dismiss_confirmation']=False
    publish_file.click()
    page.get_by_text('Program published.',exact=True).wait_for()
    assert state['file_replaced']
    page.get_by_role('group',name='Delivery method').get_by_role('button',name='Build program',exact=True).click()
    expect(page.get_by_role('button',name='Publish saved draft',exact=True)).to_be_enabled()
    # Independently model a saved, already-published workout-only draft with a
    # later unrelated nutrition file. This must not enable an identical publish.
    state['content']['nutrition']=None
    state['content']['supplement']=None
    page.reload()
    expect(page.get_by_role('button',name='Publish saved draft',exact=True)).to_be_disabled()
    page.set_viewport_size({'width':390,'height':844})
    page.goto(HARNESS+'?fa&dark')
    page.get_by_text('برنامه ساختاریافته',exact=True).wait_for()
    page.get_by_role('button',name='تمرین',exact=True).click()
    page.get_by_label('ست',exact=True).wait_for()
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    screenshot(page,'coach-mobile.png')
    page.goto(HARNESS+'?athlete&fa')
    page.get_by_role('button',name='مشاهده برنامه',exact=True).click()
    page.get_by_text('اسکوات ثبت‌شده',exact=True).wait_for()
    assert page.get_by_role('button',name='دریافت فایل',exact=True).count()==1
    assert page.locator('input').count()==0
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    screenshot(page,'athlete-mobile.png')
    page.get_by_role('button',name='Switch mock subscription').click()
    page.get_by_text('اسکوات ثبت‌شده',exact=True).wait_for(state='detached')
    assert page.get_by_role('button',name='دریافت فایل',exact=True).count()==0
    state['malformed']=True
    page.goto(HARNESS+'?athlete')
    page.get_by_role('alert').wait_for()
    assert page.get_by_role('button',name='Try again').count()==1
    assert page.get_by_role('button',name='Get file',exact=True).count()==0
    assert not errors, errors
    print('PASS: coach all editors, draft save, publish, history, conflict/reload; structured-to-file confirmation, athlete mixed deliveries and invalid response, subscription switch; mobile RTL/dark no overflow. API calls:',len(calls))
    browser.close()
