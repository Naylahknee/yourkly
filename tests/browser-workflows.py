"""Synthetic local UI checks. Run with a Vite server on :4173 and Python Playwright.

Uses an isolated browser and fake GitHub responses; never modifies a real account.
"""
import base64
import json
import os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get('YOURKLY_TEST_URL', 'http://127.0.0.1:4173')


def landing_workflow(browser):
    for width in (1440, 390):
        context = browser.new_context(viewport={'width': width, 'height': 900})
        page = context.new_page()
        page.route('**/api/session', lambda r: r.fulfill(status=401, json={'error': 'not_signed_in'}))
        page.route('**/api/oauth/start', lambda r: r.fulfill(status=503, json={'error': 'unavailable'}))
        page.goto(BASE + '/?session_ended=1')
        expect(page.get_by_role('heading', level=1)).to_contain_text('Your work, delivered')
        expect(page.get_by_role('alert')).to_contain_text('Anything you hadn\'t saved yet')
        if width > 500:
            page.locator('summary').filter(has_text='Product').click()
            expect(page.locator('.ykl-desktop-nav details').first).to_have_attribute('open', '')
            page.keyboard.press('Escape')
            expect(page.locator('.ykl-desktop-nav details').first).not_to_have_attribute('open', '')
        else:
            page.locator('.ykl-mobile-nav summary').click()
            expect(page.locator('.ykl-mobile-nav')).to_have_attribute('open', '')
            page.mouse.click(width - 10, 880)
            expect(page.locator('.ykl-mobile-nav')).not_to_have_attribute('open', '')
        group = page.get_by_role('group', name='Explore the workspace', exact=True)
        group.get_by_role('button', name='What changed', exact=True).focus()
        page.keyboard.press('End')
        expect(group.get_by_role('button', name='Continue with AI')).to_have_attribute('aria-pressed', 'true')
        page.keyboard.press('Home')
        page.keyboard.press('ArrowRight')
        expect(group.get_by_role('button', name='Save Points')).to_have_attribute('aria-pressed', 'true')
        page.get_by_role('button', name='Pause', exact=True).click()
        expect(page.get_by_role('button', name='Play', exact=True)).to_have_attribute('aria-pressed', 'true')
        page.emulate_media(reduced_motion='reduce')
        assert page.locator('.ykl-fact-track').evaluate('(e) => getComputedStyle(e).animationName') == 'none'
        page.get_by_role('button', name='Previous example').click()
        expect(page.locator('.ykl-story-controls')).to_contain_text('3 / 3')
        page.get_by_role('button', name='Next example').click()
        expect(page.locator('.ykl-story-controls')).to_contain_text('1 / 3')
        page.locator('.ykl-feature button').filter(has_text='Keep a version you can return to').click()
        page.locator('.ykl-feature-detail:not([hidden]) button').click()
        expect(page.locator('#yk-workspace h2')).to_have_text('Save Points')
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), f'overflow at {width}px'
        page.goto(BASE + '/')
        page.screenshot(path='/tmp/yourkly-desktop.png' if width > 500 else '/tmp/yourkly-mobile.png', full_page=True)
        page.get_by_role('button', name='Get started', exact=True).click()
        page.get_by_role('button', name='I already have a GitHub account').click()
        expect(page.get_by_role('alert').filter(has_text='could not start')).to_be_visible()
        page.get_by_role('button', name="I don't want to use GitHub").click()
        expect(page).to_have_url(BASE + '/native/projects')
        context.close()
    print('PASS landing UI: desktop/mobile, keyboard menus/switch, carousel, pause, walkthrough, onboarding and OAuth failure')


def account_workflow(browser):
    for remove in (False, True):
        context = browser.new_context()
        page = context.new_page()
        page.add_init_script("""localStorage.setItem('plainly_drafts_alice_writing', JSON.stringify({'notes.md': {content:'keep me', sha:'old'}})); localStorage.setItem('yourkly_native_projects', JSON.stringify([{id:'native1',name:'Local project'}]));""")
        page.route('**/api/session', lambda r: r.fulfill(json={'user': {'login': 'alice', 'name': 'Synthetic Alice'}, 'csrf': 'synthetic-csrf'}))
        page.route('**/api/oauth/check', lambda r: r.fulfill(json={'connected': True}))
        page.route('**/api/github/**', lambda r: r.fulfill(json=[]))
        page.route('**/api/logout', lambda r: r.abort())
        page.goto(BASE + '/account')
        checkbox = page.get_by_role('checkbox', name='Also remove my Yourkly information')
        expect(checkbox).not_to_be_checked()
        if remove:
            checkbox.check()
        page.get_by_role('button', name='Sign out', exact=True).click()
        expect(page.get_by_role('heading', name='Account', exact=True)).to_be_visible()
        expect(page.get_by_role('alert')).to_be_visible()
        assert page.evaluate("localStorage.getItem('plainly_drafts_alice_writing')") is not None
        page.unroute('**/api/logout')
        page.route('**/api/logout', lambda r: r.fulfill(status=204, headers={'X-Yourkly-Session-Cleared': '1'}))
        page.get_by_role('button', name='Sign out', exact=True).click()
        expect(page.get_by_role('heading', level=1)).to_contain_text('Your work, delivered')
        stored = page.evaluate("localStorage.getItem('plainly_drafts_alice_writing')")
        assert (stored is None) == remove
        assert page.evaluate("JSON.parse(localStorage.getItem('yourkly_native_projects'))[0].name") == 'Local project'
        context.close()
    context = browser.new_context()
    page = context.new_page()
    page.route('**/api/session', lambda r: r.fulfill(status=503, json={'error': 'session_unavailable'}))
    page.goto(BASE + '/projects')
    expect(page.get_by_role('button', name='Try again')).to_be_visible()
    page.goto(BASE + '/native/projects')
    expect(page.get_by_role('button', name='Try again')).not_to_be_visible()
    context.close()
    print('PASS account UI: failed logout retains session/drafts; successful logout clear opt-in; native data preserved; session outage retry')

def native_workflow(browser):
    context = browser.new_context(accept_downloads=True)
    page = context.new_page()
    page.route('**/api/session', lambda route: route.fulfill(status=401, json={'error': 'not_signed_in'}))
    page.goto(BASE + '/native/new')
    expect(page.get_by_role('heading', name='Make your project')).to_be_visible()
    page.locator('input').nth(0).fill('Synthetic writing')
    page.locator('input').nth(1).fill('Browser workflow verification')
    page.get_by_role('button', name='Continue', exact=True).click()
    page.get_by_role('button', name='Create project', exact=True).click()
    expect(page.get_by_role('heading', name='Synthetic writing')).to_be_visible()
    page.get_by_role('button', name='+ New file').click()
    page.locator('.native-editor input').fill('chapter.md')
    page.locator('.native-editor textarea').fill('First version 🦄')
    page.get_by_role('button', name='Save file', exact=True).click()
    page.once('dialog', lambda dialog: dialog.accept('First version'))
    page.get_by_role('button', name='Save Point', exact=True).click()
    page.get_by_role('button', name='chapter.md', exact=True).click()
    page.locator('.native-editor textarea').fill('Second version')
    page.get_by_role('button', name='Save file', exact=True).click()
    page.once('dialog', lambda dialog: dialog.accept('Second version'))
    page.get_by_role('button', name='Save Point', exact=True).click()
    page.get_by_role('button', name='Save Points', exact=True).click()
    row = page.locator('.native-file-row').filter(has_text='Second version')
    row.get_by_role('button', name='What changed').click()
    expect(page.locator('.version-diff')).to_contain_text('Changed: chapter.md')
    page.once('dialog', lambda dialog: dialog.accept())
    page.locator('.native-file-row').filter(has_text='First version').get_by_role('button', name='Restore').click()
    page.get_by_role('button', name='Files', exact=True).click()
    page.get_by_role('button', name='chapter.md', exact=True).click()
    expect(page.locator('.native-editor textarea')).to_have_value('First version 🦄')
    page.get_by_role('button', name='Close', exact=True).click()
    page.reload()
    page.get_by_role('button', name='Project', exact=True).click()
    with page.expect_download() as download_event:
        page.get_by_role('button', name='Export project', exact=True).click()
    download = download_event.value
    exported = json.load(open(download.path()))
    assert exported['format'] == 'yourkly-project-v1'
    assert any(f['content'] == 'First version 🦄' for f in exported['files'])
    page.goto(BASE + '/native/projects')
    page.locator('input[type=file]').set_input_files({'name': 'writing.yourkly.json', 'mimeType': 'application/json', 'buffer': json.dumps(exported).encode()})
    expect(page.get_by_role('heading', name='Synthetic writing (imported)')).to_be_visible()
    page.get_by_role('button', name='chapter.md', exact=True).click()
    expect(page.locator('.native-editor textarea')).to_have_value('First version 🦄')
    context.close()
    print('PASS native UI: create/edit/save/history/compare/restore/reload/export/import')


def github_save_workflow(browser):
    context = browser.new_context()
    page = context.new_page()
    calls, state = [], {'merge_attempts': 0, 'published': False, 'starred': False, 'issues': []}
    project = {'name': 'writing', 'full_name': 'alice/writing', 'owner': {'login': 'alice'}, 'default_branch': 'trunk', 'private': True, 'description': 'Synthetic writing', 'permissions': {'admin': True, 'push': True}, 'updated_at': '2026-12-24T00:00:00Z'}
    def api(route):
        request = route.request
        if not urlparse(request.url).path.startswith('/api/'):
            route.continue_()
            return
        path = request.url.split('/api/')[-1].split('?')[0]
        method = request.method
        body = request.post_data_json if request.post_data else None
        calls.append((path, method, body))
        status, result = 200, {}
        if path == 'session': result = {'user': {'login': 'alice', 'name': 'Synthetic Alice'}, 'csrf': 'synthetic-csrf'}
        elif path == 'github/user/repos': result = [project]
        elif path == 'github/repos/alice/writing': result = project
        elif path.endswith('/branches/trunk'): result = {'commit': {'sha': 'head'}}
        elif path.endswith('/git/refs'): result = {'ref': body['ref']}
        elif path.endswith('/contents/notes.md'):
            result = {'type': 'file', 'encoding': 'base64', 'content': base64.b64encode(b'Historical notes' if '?ref=older' in request.url else b'Original notes').decode(), 'sha': 'original-blob'} if method == 'GET' else {'commit': {'sha': 'saved'}}
        elif path.endswith('/pulls'): result = {'number': 7, 'head': {'sha': 'saved'}, 'html_url': 'https://github.com/alice/writing/pull/7'}
        elif path.endswith('/pulls/7/merge'):
            state['merge_attempts'] += 1
            if state['merge_attempts'] == 1: status, result = 405, {}
            else: result = {'merged': True, 'sha': 'merged'}
        elif path.endswith('/contents'): result = [{'type': 'file', 'name': 'notes.md', 'path': 'notes.md'}]
        elif path.endswith('/commits'): result = [{'sha': 'older', 'commit': {'message': 'Earlier notes', 'author': {'name': 'Alice', 'date': '2026-12-23T12:00:00Z'}}}]
        elif path.endswith('/commits/older'): result = {'files': [{'filename': 'notes.md', 'status': 'modified'}]}
        elif path.endswith('/check-runs'): result = {'total_count': 0, 'check_runs': []}
        elif path.endswith('/branches'): result = [{'name': 'trunk', 'commit': {'sha': 'head'}}]
        elif path.endswith('/issues'):
            if method == 'POST':
                state['issues'].append({'number': 1, 'title': body['title'], 'body': body.get('body', ''), 'state': 'open', 'html_url': 'https://github.com/alice/writing/issues/1'})
                result = state['issues'][0]
            else: result = state['issues']
        elif path.endswith('/issues/1'):
            state['issues'][0]['state'] = body['state']; result = state['issues'][0]
        elif path.endswith('/pages'):
            if method == 'POST': state['published'] = True
            if state['published']: result = {'status': 'building', 'html_url': 'https://alice.github.io/writing/', 'source': {'branch': 'trunk', 'path': '/'}}
            else: status = 404
        elif '/starred/' in path:
            if method != 'GET': state['starred'] = method == 'PUT'
            status = 204 if state['starred'] or method != 'GET' else 404
        if status == 204:
            route.fulfill(status=204)
            return
        route.fulfill(status=status, json=result)
    page.route('**/api/**', api)
    page.goto(BASE + '/p/alice/writing/f/notes.md')
    expect(page.get_by_role('textbox', name='Contents of notes.md')).to_have_value('Original notes')
    page.get_by_role('textbox', name='Contents of notes.md').fill('# Revised notes\n<img src=x onerror="window.BAD=true">')
    page.get_by_role('button', name='See it formatted').click()
    expect(page.locator('.editor-area--preview h1')).to_have_text('Revised notes')
    assert not page.evaluate('window.BAD === true')
    assert page.locator('.editor-area--preview [onerror]').count() == 0
    page.get_by_role('link', name='Review and save', exact=True).click()
    page.get_by_label('What changed?', exact=True).fill('Updated notes')
    page.get_by_role('button', name='Create Save Point and save to GitHub').click()
    expect(page.get_by_role('button', name='Try finishing this save again')).to_be_visible()
    assert page.evaluate("JSON.parse(localStorage.getItem('plainly_drafts_alice_writing'))['notes.md'].content").startswith('# Revised')
    saves = [call for call in calls if call[1] == 'PUT' and '/contents/' in call[0]]
    assert len(saves) == 1 and saves[0][2]['branch'].startswith('yourkly-update-')
    page.get_by_role('button', name='Try finishing this save again').click()
    expect(page.get_by_role('heading', name='Your work is saved to your main version.')).to_be_visible()
    assert len([call for call in calls if call[0].endswith('/pulls')]) == 1
    assert all(call[2]['sha'] == 'saved' for call in calls if call[0].endswith('/pulls/7/merge'))
    assert 'notes.md' not in page.evaluate("JSON.parse(localStorage.getItem('plainly_drafts_alice_writing'))")
    page.goto(BASE + '/p/alice/writing/points')
    page.get_by_role('button', name='Go back to this version').first.click()
    page.get_by_role('button', name='Yes, go back to this').click()
    expect(page.locator('.points-restored')).to_be_visible()
    restored = [call for call in calls if call[1] == 'PUT' and '/contents/' in call[0]][-1][2]
    assert base64.b64decode(restored['content']).decode() == 'Historical notes', 'Restore must never save blank content'
    page.goto(BASE + '/p/alice/writing/publish')
    page.get_by_role('button', name='Publish this project').click()
    expect(page.locator('.publish-state')).to_contain_text('building')
    page.goto(BASE + '/p/alice/writing/versions')
    expect(page.get_by_role('heading', name='Separate versions')).to_be_visible()
    page.goto(BASE + '/p/alice/writing/share')
    expect(page.get_by_role('heading', name='Who can see it')).to_be_visible()
    page.get_by_role('button', name='Just the people I invite').click()
    expect(page.get_by_role('link', name='Send invite')).to_have_attribute('href', 'https://github.com/alice/writing/settings/access')
    expect(page.locator('.share-invite')).to_contain_text('does not send invitations itself')
    page.goto(BASE + '/p/alice/writing')
    page.get_by_role('button', name='Star', exact=True).click()
    expect(page.get_by_role('button', name='Starred')).to_have_attribute('aria-pressed', 'true')
    context.close()
    print('PASS GitHub UI: editor/sanitization, review/branch save/merge retry, exact history restoration, publication building state, versions, collaboration handoff and star')


if __name__ == '__main__':
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True, args=['--no-sandbox'])
        native_workflow(browser)
        landing_workflow(browser)
        account_workflow(browser)
        github_save_workflow(browser)
        browser.close()
