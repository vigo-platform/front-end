"""Regression for the real subscription cards and portaled actions, preview data only."""
import os, re
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get('VIGO_SMOKE_BASE_URL', 'http://127.0.0.1:5187').rstrip('/')
assert urlparse(BASE).hostname in ('localhost', '127.0.0.1', '::1')
HARNESS = BASE + '/tests/e2e/dynamic-program.html?subscriptions'

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('VIGO_SMOKE_CHROMIUM'), headless=True,
                                args=['--no-sandbox', '--disable-dev-shm-usage'])
    for suffix, viewport, end_label, delete_label, cancel_label in [
        ('', {'width': 1360, 'height': 1000}, 'End program', 'Delete subscription', 'Cancel'),
        ('&fa&dark', {'width': 390, 'height': 844}, 'پایان برنامه', 'حذف اشتراک', 'انصراف'),
    ]:
        page = browser.new_page(viewport=viewport, reduced_motion='reduce')
        errors = []
        unexpected = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        def route_local(route):
            url = urlparse(route.request.url)
            if url.hostname in ('localhost', '127.0.0.1', '::1') and not url.path.startswith('/api/'):
                route.continue_()
            else:
                unexpected.append(route.request.url)
                route.abort()
        page.route('**/*', route_local)
        page.goto(HARNESS + suffix)
        cards = page.locator('.vg-subscription-card')
        expect(cards).to_have_count(6)
        selected = page.locator('[data-selected-subscription]')
        def trigger(id):
            return page.locator(f'button[aria-controls="vg-sub-menu-{id}"]')
        def card(id):
            return cards.filter(has=trigger(id))
        def menu(id):
            return page.locator(f'#vg-sub-menu-{id}')
        def open_menu(id, keyboard=False):
            b = trigger(id)
            b.scroll_into_view_if_needed()
            if keyboard:
                b.focus()
                b.press('ArrowDown')
            else:
                b.click()
            expect(b).to_have_attribute('aria-expanded', 'true')
            expect(menu(id)).to_be_visible()
            # It must be a real portal, not clipped by the dashboard scroll container.
            assert menu(id).evaluate('(el) => el.parentElement === document.body')
            return menu(id)
        expect(trigger(301)).to_have_attribute('aria-expanded', 'false')
        expect(menu(301)).to_be_hidden()
        card(301).locator('h3 button').click()
        expect(card(301).locator('.cr-details')).to_be_visible()
        expect(selected).to_have_attribute('data-selected-subscription', '')
        card(301).locator('button.is-primary').click()
        expect(selected).to_have_attribute('data-selected-subscription', '301')
        actions = open_menu(301, keyboard=True)
        expect(actions.locator('.vg-sub-history-trigger')).to_be_focused()
        page.keyboard.press('ArrowDown')
        expect(actions.get_by_role('button', name='مشاهده شاگرد' if 'fa' in suffix else 'View athlete', exact=True)).to_be_focused()
        page.keyboard.press('ArrowDown')
        expect(actions.get_by_role('button', name=end_label, exact=True)).to_be_focused()
        page.keyboard.press('Escape')
        expect(menu(301)).to_be_hidden()
        expect(trigger(301)).to_be_focused()
        # Verify permission by concrete subscription, not by source or total count.
        for id in (301, 302, 303, 304, 305, 306):
            actions = open_menu(id)
            expect(actions.locator('.is-end')).to_have_count(1 if id in (301, 302) else 0)
            expect(actions.locator('.is-delete')).to_be_visible()
            if id == 305:
                expect(actions.locator('.is-delete')).to_be_disabled()
            else:
                expect(actions.locator('.is-delete')).to_be_enabled()
            page.keyboard.press('Escape')
            expect(menu(id)).to_be_hidden()

        # Ending keeps history; confirmation, cancellation and pending-payment protection are real UI checks.
        open_menu(301).get_by_role('button', name=end_label, exact=True).click()
        dialog = page.get_by_role('dialog', name=end_label)
        expect(dialog).to_be_visible()
        dialog.get_by_role('button', name=cancel_label, exact=True).click()
        expect(dialog).to_be_hidden()
        expect(card(301)).to_have_attribute('data-state', 'ACTIVE')
        open_menu(301).get_by_role('button', name=end_label, exact=True).click()
        dialog.get_by_role('button', name=end_label, exact=True).click()
        expect(card(301)).to_have_attribute('data-state', 'EXPIRED')
        expect(card(301).locator('.vg-end-dates')).to_be_visible()
        actions = open_menu(301)
        expect(actions.locator('.is-end')).to_have_count(0)
        page.keyboard.press('Escape')

        open_menu(306).get_by_role('button', name=delete_label, exact=True).click()
        dialog = page.get_by_role('dialog', name=delete_label)
        dialog.get_by_role('button', name=cancel_label, exact=True).click()
        expect(card(306)).to_be_visible()
        open_menu(306).get_by_role('button', name=delete_label, exact=True).click()
        dialog.get_by_role('button', name=delete_label, exact=True).click()
        expect(card(306)).to_have_count(0)
        expect(cards).to_have_count(5)
        open_menu(302).locator('.vg-sub-history-trigger').click()
        expect(page).to_have_url(re.compile(r"[?&]athleteId=19(?:&|$)"))
        expect(cards).to_have_count(4)
        expect(page.locator('.vg-sub-history-trigger')).to_have_count(0)
        card(302).locator('button.is-primary').click()
        expect(selected).to_have_attribute('data-selected-subscription', '302')
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        assert not errors, errors
        assert not unexpected, unexpected
        page.close()
    browser.close()
    print('PASS: subscription primary actions, scoped history, keyboard and portaled menus, end and delete confirmations, lifecycle and permissions in LTR desktop and RTL mobile dark mode.')
