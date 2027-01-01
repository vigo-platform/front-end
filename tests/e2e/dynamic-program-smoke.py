from playwright.sync_api import sync_playwright, expect
import os,re,copy
from pathlib import Path
from urllib.parse import parse_qs, urlparse
BASE = os.environ.get('VIGO_SMOKE_BASE_URL', 'http://127.0.0.1:5187').rstrip('/')
assert urlparse(BASE).hostname in ('localhost','127.0.0.1','::1'), 'Smoke test requires a local Vite server'
HARNESS = BASE + '/tests/e2e/dynamic-program.html'
def initial_state():
    return {'version':0,'revision':0,'content':None,'published':False,'conflict':False,'catalog':[], 'file_replaced':False, 'malformed':False,'assessment_revision':1,'saved_assessment':None,'catalog_invalid':False,'deliveries':{},'unpublished':False,'latest_source':None}
state=initial_state()
dialogs=[]
artifact_dir = os.environ.get('VIGO_SMOKE_SCREENSHOTS')
def no_overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    assert page.evaluate('''() => [...document.querySelectorAll('.cw-content, .dp-fields, .dp-stats, .dp-catalog-row, .dp-item, .dp-subitem, .dp-reader-day, .dp-reader-item, .dp-active-day, .dp-editor-summary-row, .dp-program-dialog[open], .dp-editor-form')].every(el => el.scrollWidth <= el.clientWidth + 1)'''), page.evaluate('''() => [...document.querySelectorAll('.cw-content, .dp-fields, .dp-stats, .dp-catalog-row, .dp-item, .dp-subitem, .dp-reader-day, .dp-reader-item, .dp-active-day, .dp-editor-summary-row, .dp-program-dialog[open], .dp-editor-form')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.className,el.scrollWidth,el.clientWidth])''')
def screenshot(page, name):
    if artifact_dir:
        Path(artifact_dir).mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(Path(artifact_dir)/name),full_page=True)
allowed=['WORKOUT','NUTRITION','SUPPLEMENT']
calls=[]
errors=[]
timestamp='2026-12-26T17:00:00Z'
workout={'days':[{'day_number':1,'title':'Frozen training','is_rest_day':False,'exercises':[{'position':1,'exercise':{'name':'Frozen squat','name_fa':'اسکوات ثبت‌شده'},'sets':4,'reps_min':8,'reps_max':12,'rest_seconds':90}]}],'summary':{'training_days':1,'rest_days':0,'total_exercises':1,'total_sets':4}}
unknown_totals={'kcal':0,'protein_g':0,'carb_g':0,'fat_g':0,'unknown_items':1}
nutrition={'days':[{'day_number':1,'title':'Frozen meal day','totals':unknown_totals,'meals':[{'position':1,'title':'Frozen meal','meal_type':'BREAKFAST','time_hint':'08:30','totals':unknown_totals,'items':[{'position':1,'food':None,'name':'Frozen custom food','amount':1,'unit':'SERVING','kcal':None,'protein_g':None,'carb_g':None,'fat_g':None}]}]}],'summary':{'days':1,'meals':1,'unknown_items':1}}
supplement={'items':[{'position':1,'supplement':None,'name':'Frozen custom item','dose':1,'unit':'CAPSULE','timing':'WITH_MEAL','frequency':'DAILY'}],'summary':{'count':1}}
summary={'workout':workout['summary'],'nutrition':{'days':1,'meals':1,'unknown_items':1,'daily_average':{'kcal':0,'protein_g':0,'carb_g':0,'fat_g':0}},'supplement':{'count':1}}
def mock(route):
    req=route.request; path=urlparse(req.url).path; method=req.method; calls.append((method,path,req.post_data))
    base='/api/v1/coaches/me/subscriptions/22'
    def ok(data,status=200):route.fulfill(status=status,json={'success':True,'data':data})
    def fail(code,status,data=None):route.fulfill(status=status,json={'success':False,'code':code,'data':data})
    def draft():return {'subscription_id':22,'draft_version':state['version'],'allowed_kinds':allowed,'assessment_revision':state['saved_assessment'],'updated_at':timestamp,'content':state['content']}
    def deliveries():
        return list(state['deliveries'].values())
    def delivery_status():
        return 'DELIVERED' if all(k in state['deliveries'] for k in allowed) else 'WAITING_FOR_PROGRAM'
    if path==base:
        ok({'subscription_id':22,'plan_id':12,'athlete_display_name':'Test Athlete','plan_title':'Combined plan','starts_at':'2020-01-01','ends_at':'2099-01-01','subscription_status':'ACTIVE','assessment_status':'SUBMITTED','account_linked':True,'program_revision':state['revision'],'delivery_status':delivery_status(),'workflow_status':delivery_status(),'can_send_program':True,'can_publish':any(f['file_status']=='DRAFT' for f in state['catalog']),'shared_file_available':False,'required_services':allowed,'published_services':list(state['deliveries'])})
    elif path==base+'/program-files' and method=='POST':
        service=req.headers.get('x-program-service')
        assert service in allowed and 'multipart/form-data' in req.headers.get('content-type','')
        assert b'filename="nutrition.pdf"' in req.post_data_buffer
        file_id=f'{service.lower()}-upload-{len(state["catalog"])+1}'
        state['catalog'].append({'file_id':file_id,'service':service,'file_status':'DRAFT','original_filename':'nutrition.pdf','size_bytes':16,'uploaded_at':timestamp,'program_revision':None})
        ok({'file_id':file_id,'service':service},201)
    elif path==base+'/program-files':ok({'content':state['catalog'],'totalPages':1 if state['catalog'] else 0})
    elif path==base+'/program' and method=='PUT':
        body=req.post_data_json
        assert body['expected_revision']==state['revision'] and body['files']
        state['revision']+=1
        state['file_replaced']=True;state['latest_source']='FILE'
        for item in body['files']:
            service=item['service']
            picked=next(f for f in state['catalog'] if f['file_id']==item['file_id'] and f['service']==service and f['file_status']=='DRAFT')
            for f in state['catalog']:
                if f['service']==service and f['file_status']=='CURRENT':f['file_status']='SUPERSEDED'
            picked.update(file_status='CURRENT', program_revision=state['revision'])
            state['deliveries'][service]={'service':service,'source':'FILE','program_revision':state['revision'],'published_at':timestamp}
        ok({'subscription_id':22,'program_revision':state['revision'],'delivery_status':delivery_status(),'program_assigned_at':timestamp if delivery_status()=='DELIVERED' else None,'files':[{'service':f['service'],'file_id':f['file_id']} for f in state['catalog'] if f['file_status']=='CURRENT']})
    elif path==base+'/program':
        if state.get('overview_failure'):fail('INTERNAL_ERROR',500);return
        ok({'subscription_id':22,'allowed_kinds':state.get('overview_allowed_override',allowed),'subscription_status':'ACTIVE','assessment':{'available':True,'revision':state['assessment_revision'],'submitted_at':timestamp},'delivery':{'status':delivery_status(),'source':state['latest_source'],'program_revision':state['revision'],'services':deliveries(),'published_at':timestamp if state['deliveries'] else None},'draft':{'exists':state['version']>0,'draft_version':state['version'],'has_unpublished_changes':state['unpublished'],'updated_at':timestamp,**({'unpublished_kinds':state['unpublished_kinds']} if 'unpublished_kinds' in state else {})}})
    elif path==base+'/program/draft':
        if method=='GET':
            if state.get('draft_failure'):fail('INTERNAL_ERROR',500);return
            ok(draft())
        else:
            body=req.post_data_json
            if state['conflict']:fail('PROGRAM_DRAFT_CONFLICT',409,{'draft_version':state['version']+1});return
            assert body['draft_version']==state['version']
            if body.get('assessment_revision')!=state['assessment_revision']:fail('ASSESSMENT_REVISION_MISMATCH',409);return
            if state['catalog_invalid'] and body['content']['workout'] and body['content']['workout']['days'][0]['exercises'][0]['exercise_id']==1:
                fail('VALIDATION_FAILED',400,{'issues':[{'path':'workout.days[0].exercises[0].exercise_id','code':'CATALOG_ITEM_NOT_FOUND'}]});return
            state['saved_assessment']=body.get('assessment_revision')
            state['version']+=1;state['unpublished']=True
            if state.pop('fail_overview_after_save',False):state['overview_failure']=True
            if state.pop('change_allowed_on_save',False):state['overview_allowed_override']=['WORKOUT','NUTRITION']
            state['content']=copy.deepcopy(body['content'])
            for day in (state['content']['workout'] or {}).get('days',[]):
                for ex in day['exercises']:
                    if ex['exercise_id']:ex['name']='Catalog squat'
            if state.pop('uncertain_save_response',False):
                ok({**draft(),'summary':None});return
            ok({**draft(),'summary':{kind:summary[kind] if state['content'][kind] else None for kind in summary}})
    elif path==base+'/program/publish':
        if state.get('publish_conflict'):fail('PROGRAM_REVISION_CONFLICT',409,{'program_revision':state['revision']+1});return
        assert req.post_data_json['expected_revision']==state['revision'] and req.post_data_json['draft_version']==state['version']
        assert set(req.post_data_json)=={'expected_revision','draft_version','kinds'}
        content=state['content']
        kinds=[kind for kind,present in [
            ('WORKOUT', any(not d['is_rest_day'] and d['exercises'] for d in (content['workout'] or {}).get('days',[]))),
            ('NUTRITION', any(m['items'] for d in (content['nutrition'] or {}).get('days',[]) for m in d['meals'])),
            ('SUPPLEMENT', bool((content['supplement'] or {}).get('items',[])))] if present]
        selected=req.post_data_json['kinds']
        assert selected and len(selected)==len(set(selected)) and set(selected)<=set(kinds)
        kinds=selected
        state['revision']+=1;state['published']=True;state['unpublished']=False;state['latest_source']='DYNAMIC'
        if 'unpublished_kinds' in state:
            state['unpublished_kinds']=[k for k in state['unpublished_kinds'] if k not in kinds]
            state['unpublished']=bool(state['unpublished_kinds'])
        for kind in kinds:
            state['deliveries'][kind]={'service':kind,'source':'DYNAMIC','program_revision':state['revision'],'published_at':timestamp}
            for f in state['catalog']:
                if f['service']==kind and f['file_status']=='CURRENT':f['file_status']='SUPERSEDED'
        ok({'subscription_id':22,'program_revision':state['revision'],'source':'DYNAMIC','kinds':kinds,'published_at':timestamp,'assessment_revision':state['saved_assessment']},201)
    elif path==base+'/program/revisions':
        ok({'subscription_id':22,'current_revision':state['revision'],'items':[{'revision':1,'source':'DYNAMIC','published_at':timestamp,'kinds':['WORKOUT'],'files':[]}] if state['published'] else []})
    elif path==base+'/program/revisions/1':
        ok({'revision':1,'source':'DYNAMIC','published_at':timestamp,'kinds':['WORKOUT'],'files':[],'content':{'schema':1,'kinds':['WORKOUT'],'workout':workout}})
    elif path.endswith('program-catalog/exercises') and method=='POST':
        body=req.post_data_json
        assert body['name']=='Dropdown exercise' and body['category']=='STRENGTH' and body['equipment_level']=='GYM'
        state['created_exercise']={'id':987,'owner':'OWN','scope':'COACH',**body}
        ok(state['created_exercise'],201)
    elif path.endswith('program-catalog/exercises'):
        filters=parse_qs(urlparse(req.url).query)
        if filters.get('q')==['Dropdown exercise'] and state.get('created_exercise'):
            ok({'content':[state['created_exercise']],'page':0,'size':20,'totalElements':1});return
        if filters.get('q')==['test search']:
            assert filters.get('category')==['STRENGTH'] and filters.get('equipment_level')==['GYM']
            if filters.get('page')==['0']:
                ok({'content':[{'id':i,'name':f'Search result {i}','owner':'GLOBAL','category':'STRENGTH','equipment_level':'GYM'} for i in range(100,120)],'page':0,'size':20,'totalElements':21});return
            assert filters.get('page')==['1']
            ok({'content':[{'id':1,'name':'Catalog squat','name_fa':'اسکوات','owner':'GLOBAL','category':'STRENGTH','equipment_level':'GYM'}],'page':1,'size':20,'totalElements':21});return
        ok({'content':[{'id':2 if state['catalog_invalid'] else 1,'name':'Catalog squat','name_fa':'اسکوات','owner':'GLOBAL','category':'STRENGTH','equipment_level':'GYM'}],'page':0,'size':20,'totalElements':1})
    elif path.endswith('program-catalog/foods') or path.endswith('program-catalog/supplements'):
        ok({'content':[],'page':0,'size':20,'totalElements':0})
    elif path=='/api/v1/users/me/subscriptions/23/program':
        fail('PROGRAM_NOT_ASSIGNED',404)
    elif path=='/api/v1/users/me/subscriptions/22/program/download-url':
        service=parse_qs(urlparse(req.url).query).get('service',[None])[0]
        assert service=='NUTRITION'
        delivery=state['deliveries'][service]
        assert delivery['source']=='FILE'
        ok({'subscription_id':22,'service':service,'program_revision':delivery['program_revision'],'url':BASE+'/mock-private-nutrition.pdf','expires_at':'2099-01-01T00:00:00Z'})
    elif path=='/api/v1/users/me/subscriptions/22/program':
        if state.get('athlete_from_state'):
            sections={'WORKOUT':workout,'NUTRITION':nutrition,'SUPPLEMENT':supplement}
            latest=[d['service'] for d in deliveries() if d['program_revision']==state['revision']]
            structured=[k for k in latest if state['deliveries'][k]['source']=='DYNAMIC']
            ok({'subscription_id':22,'program_revision':state['revision'],'source':state['latest_source'],'kinds':structured,'content':{'schema':1,'kinds':structured,**{k.lower():sections[k] for k in structured}} if structured else None,'deliveries':[dict(d,content=sections[d['service']] if d['source']=='DYNAMIC' else None) for d in deliveries()]});return
        if state['malformed']:
            ok({'subscription_id':22,'program_revision':2,'source':'FILE','kinds':[],'content':None,'deliveries':[{'service':'WORKOUT','source':'DYNAMIC','program_revision':1,'content':{'days':[None]}}]});return
        if state.get('athlete_all_dynamic'):
            sections={'WORKOUT':workout,'NUTRITION':nutrition,'SUPPLEMENT':supplement}
            ok({'subscription_id':22,'program_revision':2,'source':'DYNAMIC','kinds':allowed,'content':{'schema':1,'kinds':allowed,**{kind.lower():section for kind,section in sections.items()}},'deliveries':[{'service':kind,'source':'DYNAMIC','program_revision':2,'published_at':timestamp,'content':section} for kind,section in sections.items()]});return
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
    page.goto(HARNESS+'?away')
    page.get_by_role('button',name='Open mock program').click()
    service_tabs=page.locator('.dp-delivery-workspace > .dp-service-tabs, .dp-published-services > .dp-service-tabs')
    service_names={'Training program':'Workout','Nutrition plan':'Nutrition','Supplement plan':'Supplements'}
    def open_service(title):
        service_tabs.get_by_role('button',name=title,exact=True).click()
    def choose_method(service,method):
        open_service(service_names[service])
        page.get_by_role('group',name=service+' · Delivery method').get_by_role('button',name=method,exact=True).click()
    def row_action(label,action):
        page.get_by_role('group',name=label,exact=True).locator('.vg-sub-more').click()
        page.locator('.vg-sub-more-menu:visible').get_by_role('button',name=action,exact=True).click()
    def confirm_publish():
        page.get_by_role('button',name='Publish program',exact=True).click()
        page.get_by_role('button',name='Confirm publication',exact=True).click()
    def reload_draft():
        reload=page.get_by_role('button',name='Reload from server',exact=True)
        if not reload.is_visible():
            page.get_by_role('button',name='Draft details').click()
        reload.click()
    # Service navigation and delivery method are independent.
    expect(service_tabs.get_by_role('button')).to_have_count(3)
    for service,title in service_names.items():
        open_service(title)
        expect(page.get_by_role('group',name=service+' · Delivery method')).to_be_visible()
    choose_method('Training program','Build program')
    screenshot(page,'coach-delivery-methods.png')
    expect(page.locator('.dp-builder-anchor')).to_be_visible()
    def form():
        return page.locator('dialog.dp-program-dialog[open]')
    def apply():
        form().get_by_role('button',name=re.compile('Add to draft|Apply to draft')).click()
        expect(form()).to_have_count(0)
    def close_form():
        form().locator('[data-form-close]').click()
        expect(form()).to_have_count(0)
    def day(number):
        return page.locator('.dp-day-tabs').get_by_role('button',name=f'Day {number}',exact=True)
    def sets_summary():
        return page.locator('.dp-editor-summary-row [data-summary-value="sets"]')
    def edit_sets(value):
        page.locator('.dp-editor-summary-row').first.get_by_role('button',name='Edit',exact=True).click()
        form().get_by_role('spinbutton',name='Sets',exact=True).fill(value)
        apply()
    add_day=page.get_by_role('button',name='Add day',exact=True)
    expect(page.locator('.dp-day-tabs button[data-day-number]')).to_have_count(0)
    expect(page.locator('.dp-day-tabs button')).to_have_count(1)
    expect(add_day).to_be_visible()
    add_day.click()
    expect(form()).to_have_count(0)
    expect(day(1)).to_have_attribute('aria-pressed','true')
    expect(day(1)).to_be_focused()
    expect(page.get_by_role('button',name=re.compile('Add exercise'))).to_be_visible()
    # Day details remain optional; cancelling an edit preserves the created day.
    page.get_by_role('button',name='Edit day',exact=True).click()
    expect(form().get_by_role('textbox',name='Day title',exact=True)).to_be_focused()
    form().get_by_role('textbox',name='Day title').fill('Discarded day')
    state['dismiss_confirmation']=True
    form().get_by_role('button',name='Close',exact=True).click()
    expect(form()).to_be_visible()
    state['dismiss_confirmation']=False
    close_form()
    expect(page.locator('.dp-active-day h3').first).to_have_text('Day 1')
    add_day.click()
    expect(day(2)).to_have_attribute('aria-pressed','true')
    expect(page.locator('.dp-day-tabs button[data-day-number]')).to_have_count(2)
    page.get_by_role('button',name='Edit day',exact=True).click()
    form().get_by_role('textbox',name='Day title').fill('Second session')
    apply()
    expect(page.locator('.dp-active-day')).to_have_count(1)
    expect(page.locator('.dp-active-day h3').first).to_have_text('Second session')
    day(1).click()
    expect(page.locator('.dp-active-day h3').first).to_have_text('Day 1')
    day(2).click()
    expect(page.locator('.dp-active-day h3').first).to_have_text('Second session')
    for number in range(3,8):
        add_day.click()
        expect(day(number)).to_have_attribute('aria-pressed','true')
    expect(add_day).to_have_count(0)
    expect(page.locator('.dp-day-tabs button[data-day-number]')).to_have_count(7)
    for number in range(7,1,-1):
        day(number).click()
        row_action(f'Day {number}','Remove')
        expect(day(number)).to_have_count(0)
        expect(day(number-1)).to_have_attribute('aria-pressed','true')
    expect(add_day).to_be_visible()
    # Removing the final day restores the initial empty state.
    row_action('Day 1','Remove')
    expect(day(1)).to_have_count(0)
    expect(page.locator('.dp-day-tabs button')).to_have_count(1)
    add_day.click()
    expect(day(1)).to_have_attribute('aria-pressed','true')
    catalog_trigger=page.get_by_role('button',name=re.compile('Add exercise'))
    catalog_trigger.click()
    search=page.get_by_role('searchbox')
    expect(search).to_be_focused()
    search.press('Tab')
    expect(page.get_by_label('Category',exact=True)).to_be_focused()
    page.get_by_label('Category',exact=True).press('Shift+Tab')
    expect(search).to_be_focused()
    search.press('Escape')
    expect(catalog_trigger).to_be_focused()
    catalog_trigger.click()
    # The picker must use the shared themed menu, with keyboard and focus support.
    category=page.get_by_role('button',name='Category',exact=True)
    category.press('ArrowDown')
    category_menu=page.get_by_role('listbox',name='Category',exact=True)
    expect(category_menu.get_by_role('option',name='All',exact=True)).to_be_focused()
    page.keyboard.press('Escape')
    expect(category_menu).to_have_count(0)
    expect(category).to_be_focused()
    expect(page.get_by_role('searchbox')).to_be_visible()
    category.press('ArrowDown')
    page.keyboard.press('Tab')
    expect(page.get_by_role('button',name='Equipment',exact=True)).to_be_focused()
    expect(category_menu).to_have_count(0)
    category.press('ArrowDown')
    page.keyboard.press('ArrowDown')
    page.keyboard.press('Enter')
    expect(category).to_have_text('Strength')
    equipment=page.get_by_role('button',name='Equipment',exact=True)
    equipment.click()
    expect(page.get_by_role('listbox',name='Equipment')).to_be_visible()
    page.get_by_role('option',name='Gym',exact=True).click()
    expect(equipment).to_have_text('Gym')
    assert page.locator('.dp-editor select').count()==0
    page.get_by_role('searchbox').fill('test search')
    expect(page.get_by_text('Search result 100',exact=True)).to_be_visible()
    page.get_by_role('button',name='Next page',exact=True).click()
    expect(page.get_by_text('Catalog squat',exact=True)).to_be_visible()
    page.get_by_role('button',name='Add',exact=True).click()
    sets=page.get_by_role('spinbutton',name='Sets',exact=True)
    expect(sets).to_be_focused()
    # Modal validation rejects missing required fields before adding a row or sending a PUT.
    form().get_by_role('button',name='Add to draft',exact=True).click()
    expect(sets).to_have_attribute('aria-invalid','true')
    expect(sets).to_be_focused()
    assert sets.get_attribute('aria-describedby')
    assert page.locator('.dp-editor-summary-row').count()==0
    assert not any(m=='PUT' and path.endswith('/program/draft') for m,path,_ in calls)
    sets.fill('4')
    page.get_by_label('Reps',exact=True).fill('8')
    page.get_by_role('button',name='Range',exact=True).click()
    expect(page.get_by_label('Reps (min)',exact=True)).to_have_value('8')
    page.get_by_label('Reps (max)',exact=True).fill('12')
    page.get_by_label('Rest (sec)',exact=True).fill('90')
    form().locator('.dp-exercise-details summary').click()
    page.get_by_label('RPE',exact=True).fill('11')
    form().get_by_role('button',name='Add to draft',exact=True).click()
    expect(page.get_by_label('RPE',exact=True)).to_be_focused()
    expect(page.get_by_label('RPE',exact=True)).to_have_attribute('aria-invalid','true')
    page.get_by_label('RPE',exact=True).fill('8')
    screenshot(page,'coach-workout-form.png')
    form().get_by_role('button',name='Add & continue',exact=True).click()
    expect(form().get_by_role('searchbox')).to_be_focused()
    expect(sets_summary()).to_have_text('4')
    # Catalog management is a separate existing workflow; Escape closes only its dialog.
    form().get_by_role('button',name='New exercise',exact=True).click()
    expect(page.locator('dialog[open]')).to_have_count(2)
    page.keyboard.press('Escape')
    expect(page.locator('dialog[open]')).to_have_count(1)
    expect(form().get_by_role('searchbox')).to_be_visible()
    close_form()
    expect(sets_summary()).to_have_text('4')
    # A copy is independent, cannot overwrite an existing day, and keeps item fields.
    page.get_by_role('button',name='Copy day',exact=True).click()
    form().get_by_role('button',name='Day 3',exact=True).click()
    form().get_by_role('button',name='Copy to draft',exact=True).click()
    expect(day(3)).to_have_attribute('aria-pressed','true')
    expect(sets_summary()).to_have_text('4')
    edit_sets('5')
    day(1).click()
    expect(sets_summary()).to_have_text('4')
    day(3).click()
    expect(sets_summary()).to_have_text('5')
    row_action('Day 3','Remove')
    day(1).click()
    preview=page.get_by_role('button',name='Preview current edits',exact=True)
    preview.click()
    expect(page.get_by_text('This is a preview of your unsaved edits',exact=False)).to_be_visible()
    close_form()
    expect(page.get_by_role('button',name='Publish program',exact=True)).to_be_disabled()
    expect(page.get_by_role('button',name='Publish program',exact=True)).to_have_accessible_description('Save the draft before publishing.')
    screenshot(page,'coach-desktop.png')
    choose_method('Training program','Upload files')
    expect(sets_summary()).to_have_count(0)
    choose_method('Training program','Build program')
    expect(sets_summary()).to_have_text('4')
    choose_method('Nutrition plan','Build program')
    expect(service_tabs.get_by_role('button',name='Nutrition',exact=True)).to_have_attribute('aria-pressed','true')
    expect(page.locator('.dp-day-tabs button[data-day-number]')).to_have_count(0)
    add_day.click()
    expect(day(1)).to_have_attribute('aria-pressed','true')
    expect(form()).to_have_count(0)
    add_day.click()
    expect(day(2)).to_have_attribute('aria-pressed','true')
    expect(page.get_by_role('button',name=re.compile('Add meal'))).to_be_visible()
    row_action('Day 2','Remove')
    expect(day(2)).to_have_count(0)
    expect(day(1)).to_have_attribute('aria-pressed','true')
    page.get_by_role('button',name=re.compile('Add meal')).click()
    expect(form().get_by_role('textbox',name='Meal title',exact=True)).to_be_focused()
    form().get_by_role('button',name='Meal type',exact=True).click()
    page.get_by_role('option',name='Lunch',exact=True).click()
    expect(form().get_by_role('button',name='Meal type',exact=True)).to_have_text('Lunch')
    form().get_by_role('button',name='Meal hour',exact=True).click()
    page.get_by_role('option',name='12',exact=True).click()
    form().get_by_role('button',name='Minute',exact=True).click()
    page.get_by_role('option',name='30',exact=True).click()
    expect(form().get_by_role('button',name='Minute',exact=True)).to_have_text('30')
    apply()
    page.get_by_role('button',name=re.compile('Add meal')).click()
    apply()
    expect(page.locator('.dp-meal-tabs button')).to_have_count(2)
    page.locator('.dp-meal-tabs button').first.click()
    page.get_by_role('button',name=re.compile('Add food')).click()
    expect(form().locator('select')).to_have_count(0)
    form().get_by_role('button',name='Category',exact=True).click()
    page.get_by_role('option',name='Protein',exact=True).click()
    expect(form().get_by_role('button',name='Category',exact=True)).to_have_text('Protein')
    form().get_by_role('button',name='Add custom item',exact=True).click()
    form().get_by_role('textbox',name='Name',exact=True).fill('Custom food')
    form().get_by_role('button',name='Add to draft',exact=True).click()
    expect(form().get_by_role('spinbutton',name='Amount',exact=True)).to_be_focused()
    form().get_by_role('spinbutton',name='Amount',exact=True).fill('1')
    apply()
    row_action('Meal 1','Move down')
    expect(page.locator('.dp-meal-tabs button').nth(1)).to_have_attribute('aria-pressed','true')
    expect(page.locator('.dp-editor-summary-row').get_by_text('Custom food',exact=True)).to_be_visible()
    row_action('Meal 2','Move up')
    expect(page.locator('.dp-meal-tabs button').first).to_have_attribute('aria-pressed','true')
    page.locator('.dp-meal-tabs button').nth(1).click()
    expect(page.locator('.dp-editor-summary-row')).to_have_count(0)
    page.locator('.dp-meal-tabs button').first.click()
    expect(page.locator('.dp-editor-summary-row').get_by_text('Custom food',exact=True)).to_be_visible()
    choose_method('Supplement plan','Build program')
    expect(service_tabs.get_by_role('button',name='Supplements',exact=True)).to_have_attribute('aria-pressed','true')
    expect(page.locator('.dp-day-tabs')).to_have_count(0)
    page.get_by_role('button',name=re.compile('Add supplement')).click()
    expect(form().locator('select')).to_have_count(0)
    form().get_by_role('button',name='Category',exact=True).click()
    page.get_by_role('option',name='Creatine',exact=True).click()
    expect(form().get_by_role('button',name='Category',exact=True)).to_have_text('Creatine')
    page.get_by_role('button',name='Add custom item',exact=True).click()
    page.get_by_role('textbox',name='Name',exact=True).fill('Coach-entered item')
    page.get_by_role('button',name='Frequency',exact=True).click()
    page.get_by_role('option',name='Weekly',exact=True).click()
    expect(page.get_by_role('button',name='Frequency',exact=True)).to_have_text('Weekly')
    form().get_by_role('button',name='Add to draft',exact=True).click()
    expect(form().get_by_role('spinbutton',name='Dose',exact=True)).to_be_focused()
    form().get_by_role('spinbutton',name='Dose',exact=True).fill('1')
    apply()
    assert not any(m=='PUT' and path.endswith('/program/draft') for m,path,_ in calls)
    state['assessment_revision']=2
    page.get_by_role('button',name='Save draft',exact=True).click()
    page.get_by_text('A new assessment was submitted.',exact=False).wait_for()
    page.get_by_role('button',name='Check latest assessment without discarding edits',exact=True).click()
    expect(page.locator('[data-summary-value=dose]')).to_have_text('1')
    expect(page.get_by_role('button',name='Save draft',exact=True)).to_be_disabled()
    page.get_by_role('button',name='Use latest submitted assessment',exact=True).click()
    state['catalog_invalid']=True
    page.get_by_role('button',name='Save draft',exact=True).click()
    expect(page.get_by_role('button',name=re.compile('Replace catalog item'))).to_be_focused()
    expect(page.get_by_role('spinbutton',name='Sets',exact=True)).to_have_value('4')
    page.get_by_role('button',name=re.compile('Replace catalog item')).click()
    page.get_by_role('button',name='Add',exact=True).click()
    expect(page.get_by_role('spinbutton',name='Sets',exact=True)).to_be_focused()
    expect(page.get_by_role('spinbutton',name='Sets',exact=True)).to_have_value('4')
    apply()
    state['change_allowed_on_save']=True
    page.get_by_role('button',name='Save draft',exact=True).click()
    page.get_by_role('button',name='Draft details').click()
    page.get_by_text('Saved draft summary',exact=True).wait_for()
    page.get_by_text('The program was changed elsewhere.',exact=False).wait_for()
    expect(page.get_by_role('button',name='Publish program',exact=True)).to_be_disabled()
    expect(page.get_by_role('button',name='Save draft',exact=True)).to_be_disabled()
    state.pop('overview_allowed_override')
    reload_draft()
    expect(page.get_by_role('button',name='Publish program',exact=True)).to_be_enabled()
    assert state['content']['workout']['days'][0]['exercises'][0]['sets']==4
    assert state['content']['nutrition']['days'][0]['meals'][0]['items'][0]['name']=='Custom food'
    assert state['content']['supplement']['items'][0]['name']=='Coach-entered item'
    state['publish_conflict']=True
    confirm_publish()
    page.get_by_text('The program was changed elsewhere.',exact=False).wait_for()
    expect(page.get_by_role('button',name='Publish program',exact=True)).to_be_disabled()
    state['publish_conflict']=False
    reload_draft()
    confirm_publish()
    page.get_by_text('Program published',exact=True).wait_for()
    page.get_by_role('button',name='Delivery history',exact=True).click()
    revision_button=page.get_by_role('button',name='View revision',exact=True)
    expect(revision_button).to_have_accessible_description(re.compile('Revision 1'))
    revision_button.focus()
    revision_button.press('Enter')
    page.locator('.vg-program-version-history').get_by_text('Frozen squat',exact=True).wait_for()
    choose_method('Training program','Build program')
    edit_sets('5')
    # A browser history POP within the coach workspace preserves edits in memory.
    page.go_back()
    expect(page.get_by_role('button',name='Open mock program')).to_be_visible()
    page.go_forward()
    expect(page.get_by_role('button',name='Restore local edits',exact=True)).to_be_enabled()
    expect(sets_summary()).to_have_text('4')
    page.get_by_role('button',name='Restore local edits',exact=True).click()
    expect(sets_summary()).to_have_text('5')
    expect(page.get_by_role('button',name='Publish program',exact=True)).to_be_disabled()
    # Switching a single service to file keeps unsaved structured edits in memory.
    choose_method('Training program','Upload files')
    expect(sets_summary()).to_have_count(0)
    choose_method('Training program','Build program')
    expect(sets_summary()).to_have_text('5')
    state['conflict']=True
    page.get_by_role('button',name='Save draft',exact=True).click()
    page.get_by_text('The program was changed elsewhere.',exact=False).wait_for()
    assert page.get_by_role('button',name='Save draft',exact=True).is_disabled()
    state['conflict']=False
    state['dismiss_confirmation']=True
    reload_draft()
    expect(sets_summary()).to_have_text('5')
    state['dismiss_confirmation']=False
    reload_draft()
    expect(sets_summary()).to_have_text('4')
    edit_sets('6')
    page.go_back()
    expect(page.get_by_role('button',name='Open mock program')).to_be_visible()
    state['version']+=1
    page.go_forward()
    expect(page.get_by_role('button',name='Restore local edits',exact=True)).to_be_disabled()
    page.get_by_role('button',name='Review local edits',exact=True).click()
    expect(page.get_by_text('These edits are not saved and cannot automatically replace the server draft.',exact=True)).to_be_visible()
    close_form()
    page.get_by_role('button',name='Discard local edits',exact=True).click()
    expect(sets_summary()).to_have_text('4')
    # A saved file replaces only nutrition. Cancel must never send a PUT.
    state['catalog']=[{'file_id':'nutrition-draft','service':'NUTRITION','file_status':'DRAFT','original_filename':'nutrition.pdf','size_bytes':1024,'uploaded_at':timestamp,'program_revision':None}]
    page.reload()
    choose_method('Nutrition plan','Upload files')
    publish_file=page.get_by_role('button',name='Publish revision 2',exact=True)
    state['dismiss_confirmation']=True
    publish_file.click()
    assert 'Replace the current structured program for Nutrition' in dialogs[-1]
    assert not any(m=='PUT' and path.endswith('/program') for m,path,_ in calls)
    state['dismiss_confirmation']=False
    publish_file.click()
    page.get_by_text('Program published.',exact=True).wait_for()
    assert state['file_replaced']
    choose_method('Training program','Build program')
    expect(page.get_by_role('button',name='Publish program',exact=True)).to_be_disabled()
    expect(page.get_by_text('The delivery revision changed after a file publication.',exact=False)).to_be_visible()
    page.get_by_role('button',name='Refresh delivery without discarding edits',exact=True).click()
    expect(page.get_by_text('Delivery refreshed. Your local edits are unchanged.',exact=True)).to_be_visible()
    expect(page.get_by_text('Nutrition still has content in the structured draft',exact=False)).to_be_visible()
    state['dismiss_confirmation']=True
    page.get_by_role('button',name='Remove Nutrition from structured draft',exact=True).click()
    expect(page.get_by_text('Nutrition still has content in the structured draft',exact=False)).to_be_visible()
    state['dismiss_confirmation']=False
    choose_method('Nutrition plan','Build program')
    expect(page.get_by_role('button',name='Publish program',exact=True)).to_be_enabled()
    # Independently model a saved, already-published workout-only draft with a
    # later unrelated nutrition file. This must not enable an identical publish.
    all_content=copy.deepcopy(state['content'])
    state['content']['nutrition']=None
    state['content']['supplement']=None
    page.reload()
    choose_method('Training program','Build program')
    expect(page.get_by_role('button',name='Publish program',exact=True)).to_be_disabled()
    # A legacy draft may already contain an invalid value on a nonselected
    # day/meal. Global validation must select both and focus the exact field.
    state['content']=copy.deepcopy(all_content)
    legacy_day=copy.deepcopy(state['content']['nutrition']['days'][0])
    legacy_day['day_number']=7
    legacy_day['meals'][0]['items'][0]['amount']=0
    state['content']['nutrition']['days'].append(legacy_day)
    page.reload()
    choose_method('Nutrition plan','Build program')
    choose_method('Training program','Build program')
    edit_sets('5')
    writes_before=sum(m=='PUT' and path.endswith('/program/draft') for m,path,_ in calls)
    page.get_by_role('button',name='Save draft',exact=True).click()
    expect(form().get_by_role('spinbutton',name='Amount',exact=True)).to_be_focused()
    expect(form().get_by_role('spinbutton',name='Amount',exact=True)).to_have_attribute('aria-invalid','true')
    expect(day(7)).to_have_attribute('aria-pressed','true')
    expect(page.locator('.dp-day-tabs button[data-day-number]')).to_have_count(2)
    expect(day(2)).to_have_count(0)
    assert sum(m=='PUT' and path.endswith('/program/draft') for m,path,_ in calls)==writes_before
    form().get_by_role('spinbutton',name='Amount',exact=True).fill('1')
    apply()
    expect(page.locator('.dp-editor-summary-row [data-summary-value=amount]')).to_have_text('1')
    expect(page.get_by_role('button',name='Save draft',exact=True)).to_be_enabled()
    state['content']=all_content
    reload_draft()
    expect(page.get_by_role('button',name='Save draft',exact=True)).to_be_disabled()
    page.set_viewport_size({'width':390,'height':844})
    page.goto(HARNESS+'?fa&dark')
    open_service('تمرین')
    page.locator('.dp-methods').get_by_role('button',name='ساخت برنامه',exact=True).click()
    expect(page.locator('[data-summary-value=sets]')).to_be_visible()
    no_overflow(page)
    screenshot(page,'coach-mobile.png')
    # The catalog menu is portalled above the animated disclosure and fixed
    # workspace scroller; it remains entirely inside the narrow RTL viewport.
    page.get_by_role('button',name='افزودن حرکت',exact=False).first.click()
    expect(page.locator('.dp-catalog-filterbar select')).to_have_count(0)
    page.get_by_role('button',name='دسته‌بندی',exact=True).first.click()
    themed_menu=page.get_by_role('listbox',name='دسته‌بندی',exact=True)
    expect(themed_menu).to_be_visible()
    assert themed_menu.evaluate('(el) => {const r=el.getBoundingClientRect();return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight+1}')
    screenshot(page,'coach-filter-mobile.png')
    page.keyboard.press('Escape')
    expect(themed_menu).to_have_count(0)
    expect(page.get_by_role('searchbox').first).to_be_visible()
    page.keyboard.press('Escape')
    for locale, tabs, fields in [
        ('?fa&dark',['تمرین','تغذیه','مکمل'],['ست','مقدار','دوز']),
        ('',['Workout','Nutrition','Supplements'],['Sets','Amount','Dose'])
    ]:
        page.goto(HARNESS+locale)
        for width in [320,390,768,1280]:
            page.set_viewport_size({'width':width,'height':844})
            for tab,field in zip(tabs,fields):
                open_service(tab)
                page.locator('.dp-methods').get_by_role('button',name='ساخت برنامه' if locale else 'Build program',exact=True).click()
                expect(page.locator('.dp-editor-summary-row').first).to_be_visible()
                no_overflow(page)
                page.locator('.dp-editor-summary-row').first.locator('[data-edit-row]').click()
                expect(form().get_by_role('spinbutton',name=field,exact=True)).to_be_visible()
                no_overflow(page)
                if width==390 and artifact_dir:
                    page.get_by_role('spinbutton',name=field,exact=True).scroll_into_view_if_needed()
                    screenshot(page,f'coach-{tab}-{"fa" if locale else "en"}-mobile.png')
                close_form()
    page.set_viewport_size({'width':390,'height':844})
    page.goto(HARNESS+'?athlete&fa')
    workout_article=page.get_by_role('article',name='تمرین',exact=True)
    expect(workout_article).to_be_visible()
    expect(workout_article.get_by_text('اسکوات ثبت‌شده',exact=True)).to_be_visible()
    open_service('تغذیه')
    expect(page.get_by_role('button',name='دریافت فایل',exact=True)).to_have_accessible_description('تغذیه')
    assert page.get_by_role('button',name='دریافت فایل',exact=True).count()==1
    assert page.locator('input').count()==0
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    screenshot(page,'athlete-mobile.png')
    page.get_by_role('button',name='Switch mock subscription').click()
    page.get_by_text('اسکوات ثبت‌شده',exact=True).wait_for(state='detached')
    assert page.get_by_role('button',name='دریافت فایل',exact=True).count()==0
    # All three structured readers, independently from the mixed FILE case.
    state['athlete_all_dynamic']=True
    page.emulate_media(reduced_motion='reduce')
    for locale in ['?athlete','?athlete&fa&dark']:
        page.goto(HARNESS+locale)
        expect(page.get_by_role('article').first).to_be_visible()
        open_service('مکمل' if 'fa' in locale else 'Supplements')
        expect(page.get_by_text('Frozen custom item',exact=True)).to_be_visible()
        open_service('تغذیه' if 'fa' in locale else 'Nutrition')
        expect(page.get_by_text('Frozen custom food',exact=True)).to_be_visible()
        assert page.locator('input,textarea,select').count()==0
        for width in [320,390,768,1280]:
            page.set_viewport_size({'width':width,'height':844})
            no_overflow(page)
        page.set_viewport_size({'width':390,'height':844})
        page.get_by_text('Frozen custom food',exact=True).scroll_into_view_if_needed()
        screenshot(page,'athlete-nutrition-'+('fa' if 'fa' in locale else 'en')+'.png')
    page.emulate_media(reduced_motion='no-preference')
    state.pop('athlete_all_dynamic')
    state['malformed']=True
    page.goto(HARNESS+'?athlete')
    page.get_by_role('alert').wait_for()
    assert page.get_by_role('button',name='Try again').count()==1
    assert page.get_by_role('button',name='Get file',exact=True).count()==0
    # Expired subscriptions must not fetch or expose an assigned program.
    before=len(calls)
    page.goto(HARNESS+'?athlete&expired')
    expect(page.get_by_role('button',name='Switch mock subscription')).to_be_visible()
    expect(page.get_by_role('button',name='Get file',exact=True)).to_have_count(0)
    assert not any(path.endswith('/program') for _,path,_ in calls[before:])
    # A failed structured overview must not replace the usable file UI with one global error.
    state['overview_failure']=True
    page.goto(HARNESS)
    expect(page.get_by_text('Structured delivery could not be loaded.',exact=False)).to_be_visible()
    expect(page.get_by_text('Athlete’s personal program',exact=True)).to_be_visible()
    alert=page.get_by_role('alert').filter(has_text='Structured delivery could not be loaded.')
    expect(alert.get_by_text('Program overview',exact=True)).to_be_visible()
    expect(alert.get_by_text('INTERNAL_ERROR',exact=True)).to_be_visible()
    for service in ['Training program','Nutrition plan','Supplement plan']:
        open_service(service_names[service])
        group=page.get_by_role('group',name=service+' · Delivery method')
        if group.count():
            expect(group.get_by_role('button',name='Build program',exact=True)).to_be_disabled()
            expect(group.get_by_role('button',name='Upload files',exact=True)).to_be_enabled()
        else:
            # On an initial overview failure there is no verified structured
            # entitlement, so main renders the working file-only fallback.
            expect(page.get_by_label('Choose file — '+service,exact=True)).to_be_enabled()
    state['overview_failure']=False
    alert.get_by_role('button',name='Try again').click()
    open_service('Workout')
    expect(page.get_by_role('group',name='Training program · Delivery method').get_by_role('button',name='Build program',exact=True)).to_be_enabled()
    # The save is committed by the mock server but the response is malformed:
    # distinguish uncertainty from rejection, preserve the edit and block retries.
    state['uncertain_save_response']=True
    page.goto(HARNESS)
    choose_method('Training program','Build program')
    edit_sets('7')
    field=sets_summary()
    old_version=state['version']
    save=page.get_by_role('button',name='Save draft',exact=True)
    save.focus()
    save.press('Enter')
    uncertain=page.get_by_role('alert').filter(has_text='The result of the request could not be confirmed.')
    expect(uncertain).to_be_visible()
    expect(uncertain).to_be_focused()
    expect(save).to_be_disabled()
    expect(page.get_by_role('button',name='Publish program',exact=True)).to_be_disabled()
    expect(field).to_have_text('7')
    assert state['version']==old_version+1
    reload_draft()
    expect(field).to_have_text('7')
    expect(save).to_be_disabled()
    assert state['version']==old_version+1
    # Fresh mixed delivery: select a real local file, navigate Back/Forward,
    # upload it over multipart, publish the file and only then publish workout.
    workout_only=copy.deepcopy(state['content']['workout'])
    for file_first in [True,False]:
        state.clear();state.update(initial_state())
        if not file_first:
            state.update(content={'workout':workout_only,'nutrition':None,'supplement':None},version=1,saved_assessment=1,unpublished=True)
        page.goto(HARNESS+'?away')
        page.get_by_role('button',name='Open mock program').click()
        if not file_first:
            confirm_publish()
            expect(page.get_by_text('Program published',exact=True)).to_be_visible()
            assert list(state['deliveries'])==['WORKOUT']
        choose_method('Nutrition plan','Upload files')
        picker=page.get_by_label('Choose file — Nutrition plan',exact=True)
        picker.set_input_files({'name':'nutrition.pdf','mimeType':'application/pdf','buffer':b'%PDF-mock-contents'})
        expect(page.get_by_text('nutrition.pdf',exact=True)).to_be_visible()
        picker.set_input_files({'name':'wrong.exe','mimeType':'application/octet-stream','buffer':b'invalid'})
        expect(page.get_by_text('Your previously selected file is still selected.',exact=False)).to_be_visible()
        expect(page.get_by_text('nutrition.pdf',exact=True)).to_be_visible()
        picker.set_input_files({'name':'nutrition.pdf','mimeType':'application/pdf','buffer':b'%PDF-mock-contents'})
        page.go_back()
        expect(page.get_by_role('button',name='Open mock program')).to_be_visible()
        page.go_forward()
        expect(page.get_by_text('nutrition.pdf',exact=True)).to_be_visible()
        page.get_by_role('button',name='Upload file',exact=True).click()
        expect(page.get_by_role('button',name=f'Publish revision {state["revision"]+1}',exact=True)).to_be_enabled()
        page.get_by_role('button',name=f'Publish revision {state["revision"]+1}',exact=True).click()
        expect(page.get_by_text('Program published.',exact=True)).to_be_visible()
        assert state['deliveries']['NUTRITION']['source']=='FILE'
        if file_first:
            assert list(state['deliveries'])==['NUTRITION']
            choose_method('Training program','Build program')
            page.get_by_role('button',name='Add day',exact=True).click()
            expect(day(1)).to_have_attribute('aria-pressed','true')
            expect(form()).to_have_count(0)
            page.get_by_role('button',name=re.compile('Add exercise')).click()
            page.get_by_role('button',name='Add',exact=True).click()
            field=page.get_by_role('spinbutton',name='Sets',exact=True)
            field.fill('8')
            page.get_by_label('Reps',exact=True).fill('۸')
            expect(page.get_by_label('Reps',exact=True)).to_have_value('8')
            expect(page.get_by_label('Reps (max)',exact=True)).to_have_count(0)
            apply()
            field=sets_summary()
            state['fail_overview_after_save']=True
            page.get_by_role('button',name='Save draft',exact=True).click()
            expect(page.get_by_text('Structured delivery could not be loaded.',exact=False)).to_be_visible()
            expect(field).to_have_text('8')
            saved=state['content']['workout']['days'][0]['exercises'][0]
            assert saved['reps_min']==saved['reps_max']==8 and saved.get('duration_seconds') is None
            expect(page.get_by_role('button',name='Publish program',exact=True)).to_be_disabled()
            state['overview_failure']=False
            reload_draft()
            expect(page.get_by_role('button',name='Publish program',exact=True)).to_be_enabled()
            confirm_publish()
            expect(page.get_by_text('Program published',exact=True)).to_be_visible()
        assert {k:d['source'] for k,d in state['deliveries'].items()}=={'WORKOUT':'DYNAMIC','NUTRITION':'FILE'}
        assert state['revision']==2
        # The athlete reads the actual services resulting from the mock writes.
        state['athlete_from_state']=True
        page.goto(HARNESS+'?athlete')
        expect(page.get_by_role('article',name='Workout',exact=True)).to_be_visible()
        expect(page.get_by_role('article',name='Workout',exact=True).get_by_text('Frozen squat',exact=True)).to_be_visible()
        open_service('Nutrition')
        page.get_by_role('button',name='Get file',exact=True).click()
        expect(page.get_by_role('link',name=re.compile('Open file'))).to_have_attribute('href',BASE+'/mock-private-nutrition.pdf')
        assert any(method=='GET' and path.endswith('/download-url') for method,path,_ in calls)
    state['assessment_revision']+=1
    state['unpublished']=True
    page.goto(HARNESS)
    choose_method('Training program','Build program')
    expect(page.get_by_text('Review and update the assessment link before saving or publishing.',exact=True)).to_be_visible()
    expect(page.get_by_role('button',name='Publish program',exact=True)).to_be_disabled()
    page.get_by_role('button',name='Use latest submitted assessment',exact=True).click()
    page.get_by_role('button',name='Save draft',exact=True).click()
    expect(page.get_by_role('button',name='Publish program',exact=True)).to_be_enabled()
    # A missing initial draft cannot initialize methods from unverified data.
    state['draft_failure']=True
    page.goto(HARNESS)
    unavailable=page.get_by_role('alert').filter(has_text='Structured delivery could not be loaded.')
    expect(unavailable).to_be_visible()
    expect(unavailable.get_by_text('Program draft',exact=True)).to_be_visible()
    expect(unavailable.get_by_text('INTERNAL_ERROR',exact=True)).to_be_visible()
    state['draft_failure']=False
    unavailable.get_by_role('button',name='Try again').click()
    expect(service_tabs.get_by_role('button',name='Workout',exact=True)).to_be_visible()
    # Current Bruno 61/67: each selected kind is independently published,
    # while other saved content remains unpublished, without another PUT.
    state.clear();state.update(initial_state())
    state.update(content=copy.deepcopy(all_content),version=1,saved_assessment=1,unpublished=True,unpublished_kinds=allowed.copy())
    page.goto(HARNESS)
    choose_method('Training program','Build program')
    publish=page.get_by_role('button',name='Publish program',exact=True)
    expect(publish).to_have_accessible_description('Ready to publish: Workout, Nutrition, Supplements')
    publish.click()
    dialog=form()
    checkboxes=dialog.get_by_role('checkbox')
    expect(checkboxes).to_have_count(3)
    for box in checkboxes.all():
        box.uncheck()
    expect(dialog.get_by_role('button',name='Confirm publication')).to_be_disabled()
    dialog.get_by_role('button',name='Cancel',exact=True).click()
    assert state['revision']==0
    publish.click()
    dialog.get_by_role('checkbox',name=re.compile('Nutrition')).uncheck()
    dialog.get_by_role('checkbox',name=re.compile('Supplements')).uncheck()
    dialog.get_by_role('button',name='Confirm publication').click()
    expect(page.get_by_text('Program published',exact=True)).to_be_visible()
    assert state['unpublished_kinds']==['NUTRITION','SUPPLEMENT']
    assert state['deliveries']['WORKOUT']['program_revision']==1
    assert state['content']==all_content
    expect(publish).to_have_accessible_description('Ready to publish: Nutrition, Supplements')
    # File mode still excludes a service from publication without discarding its content.
    choose_method('Supplement plan','Upload files')
    open_service('Nutrition')
    expect(publish).to_have_accessible_description('Ready to publish: Nutrition')
    confirm_publish()
    expect(page.get_by_text('Program published',exact=True)).to_be_visible()
    assert state['unpublished_kinds']==['SUPPLEMENT']
    assert state['deliveries']['WORKOUT']['program_revision']==1
    assert state['deliveries']['NUTRITION']['program_revision']==2
    assert state['content']==all_content
    expect(publish).to_be_disabled()
    expect(publish).to_have_accessible_description('No selected service has changes ready to publish.')
    choose_method('Supplement plan','Build program')
    expect(publish).to_have_accessible_description('Ready to publish: Supplements')
    confirm_publish()
    expect(page.get_by_text('Program published',exact=True)).to_be_visible()
    assert state['unpublished_kinds']==[]
    assert [state['deliveries'][kind]['program_revision'] for kind in allowed]==[1,2,3]
    assert state['content']==all_content
    expect(publish).to_be_disabled()
    # Standalone coach bank: all three category filters and every choice field
    # use FilterSelect. Verify query values and a real mocked create payload.
    page.set_viewport_size({'width':1280,'height':900})
    page.goto(HARNESS+'?catalog')
    bank=page.locator('.dp-catalog-page')
    expect(bank).to_be_visible()
    def choose_dropdown(scope, label, option):
        trigger=scope.get_by_role('button',name=label,exact=True)
        trigger.click()
        menu=page.get_by_role('listbox',name=label,exact=True)
        expect(menu).to_be_visible()
        menu.get_by_role('option',name=option,exact=True).click()
        expect(trigger).to_have_text(option)
        expect(menu).to_have_count(0)
    for tab,kind,category,code,new in [
        ('Exercises','exercises','Strength','STRENGTH','New exercise'),
        ('Foods','foods','Protein','PROTEIN','New food'),
        ('Supplements','supplements','Creatine','CREATINE','New supplement')
    ]:
        bank.locator('.dp-catalog-tabs').get_by_role('button',name=tab,exact=True).click()
        expect(bank.locator('select')).to_have_count(0)
        with page.expect_request(lambda r: r.method=='GET' and urlparse(r.url).path.endswith('program-catalog/'+kind) and parse_qs(urlparse(r.url).query).get('category')==[code]):
            choose_dropdown(bank,'Category',category)
        if kind=='exercises':
            with page.expect_request(lambda r: r.method=='GET' and urlparse(r.url).path.endswith('program-catalog/exercises') and parse_qs(urlparse(r.url).query).get('equipment_level')==['GYM']):
                choose_dropdown(bank,'Equipment','Gym')
        else:
            expect(bank.get_by_role('button',name='Equipment',exact=True)).to_have_count(0)
        bank.locator('.dp-catalog-toolbar').get_by_role('button',name=new,exact=True).click()
        dialog=page.get_by_role('dialog',name=new,exact=True)
        expect(dialog).to_be_visible()
        expect(dialog.locator('select')).to_have_count(0)
        if kind=='exercises':
            dialog.get_by_role('textbox',name='Exercise name',exact=True).fill('Dropdown exercise')
            dialog.get_by_role('button',name='Save item',exact=True).click()
            missing_category=dialog.get_by_role('button',name='Category',exact=True)
            expect(missing_category).to_have_attribute('aria-invalid','true')
            expect(missing_category).to_be_focused()
        choose_dropdown(dialog,'Category',category)
        if kind=='exercises':
            choose_dropdown(dialog,'Equipment','Gym')
            with page.expect_request(lambda r: r.method=='POST' and urlparse(r.url).path.endswith('program-catalog/exercises')):
                dialog.get_by_role('button',name='Save item',exact=True).click()
            expect(dialog).to_have_count(0)
            expect(bank.get_by_text('Item added to your library.',exact=True)).to_be_visible()
            row=bank.locator('.dp-catalog-row').filter(has_text='Dropdown exercise')
            expect(row).to_be_visible()
            more=row.get_by_role('button',name='More actions: Dropdown exercise',exact=True)
            expect(row.get_by_role('button',name='Edit',exact=True)).to_have_count(0)
            more.click()
            item_menu=page.locator('.vg-glass-portal.open')
            item_menu.get_by_role('button',name='Edit',exact=True).click()
            edit=page.get_by_role('dialog',name='Edit library item',exact=True)
            expect(edit.get_by_role('button',name='Category',exact=True)).to_have_text('Strength')
            expect(edit.get_by_role('button',name='Equipment',exact=True)).to_have_text('Gym')
            choose_dropdown(edit,'Equipment','Basic')
            edit.get_by_role('button',name='Cancel',exact=True).click()
            expect(edit).to_have_count(0)
            expect(more).to_be_focused()
            more.click()
            item_menu.get_by_role('button',name='Delete',exact=True).click()
            removal=page.get_by_role('dialog',name='Remove from your library?',exact=True)
            expect(removal).to_be_visible()
            removal.get_by_role('button',name='Cancel',exact=True).click()
            expect(removal).to_have_count(0)
            expect(more).to_be_focused()
        else:
            if kind=='supplements':
                choose_dropdown(dialog,'Default unit','Capsule')
            dialog.get_by_role('button',name='Cancel',exact=True).click()
            expect(dialog).to_have_count(0)
    # The standalone bank is also usable in narrow Persian dark mode.
    page.set_viewport_size({'width':320,'height':844})
    page.goto(HARNESS+'?catalog&fa&dark')
    bank=page.locator('.dp-catalog-page')
    bank.get_by_role('button',name='دسته‌بندی',exact=True).click()
    menu=page.get_by_role('listbox',name='دسته‌بندی',exact=True)
    expect(menu).to_be_visible()
    assert menu.evaluate('(el) => {const r=el.getBoundingClientRect();return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight+1}')
    page.keyboard.press('Escape')
    expect(menu).to_have_count(0)
    expect(bank.get_by_role('button',name='دسته‌بندی',exact=True)).to_be_focused()
    no_overflow(page)
    assert not errors, errors
    print('PASS: coach single-day editors, modal add/edit and add-and-continue, copy day, hidden-day issue focus, draft save, publish, history, local validation, catalog search/pagination/replacement, keyboard row focus, assessment refresh, unsaved recovery, entitlement/version conflict/reload; structured-to-file confirmation, athlete all structured and mixed deliveries, invalid response, subscription switch; RTL/LTR, dark/light, reduced motion and responsive workspace, keyboard accessibility and uncertain committed write recovery, explicit per-kind publication with retained unpublished sections. API calls:',len(calls))
    browser.close()
