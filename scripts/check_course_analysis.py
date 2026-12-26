"""Desktop regression for course attempts, analysis and retry. No external API calls."""
import json
from pathlib import Path
import socket
import tempfile
import threading
import time

import uvicorn
from playwright.sync_api import expect, sync_playwright

from backend.xingtu.app import create_app
from backend.xingtu.config import Config, ROOT
from backend.xingtu.server import _ensure_catalog_ready
from scripts.browser_runtime import browser_path
from scripts.check_isolated import isolate


QUESTION = 'ds-c01-n1-q3'
PATH = ('book.html?courseId=course-data-structures&view=practice'
        '#space/learn/course-data-structures/practice/ds-c01-n1/' + QUESTION)


class ReportFixture:
    def __init__(self):
        self.snapshots = []

    async def generate(self, messages, **options):
        snapshot = json.loads(messages[1]['content'])
        self.snapshots.append(snapshot)
        question = next(q for q in snapshot['questions'] if q['id'] == QUESTION)
        item = {'title': '数据结构分类', 'questionIds': [question['id']]}
        report = {
            'title': '复盘第 %d 次作答' % snapshot['stats']['attempts'],
            'summary': '请对照元素之间的关系检查答案。',
            'findings': [dict(item, kind='pattern', detail='检查节点之间的关系。')],
            'recommendations': [dict(item, reason='再做一次原题。')],
            'limitations': ['仅用于离线回归。'],
        }
        return {'model': 'fixture', 'content': json.dumps(report, ensure_ascii=False)}


def check(page, base, provider):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(15000)
    page.goto(base + PATH)
    for count, choice, category in [(1, '集合结构', 'all'), (2, '树形结构', 'course')]:
        card = page.locator('[data-ccv-qcard]')
        expect(card).to_contain_text('按照关系特点分类')
        retry = card.locator('[data-ccv-retry-answer]')
        if retry.is_visible():
            retry.click()
        card.get_by_text(choice, exact=True).click()
        card.locator('[data-ccv-submit]').click()
        expect(retry).to_be_visible(timeout=15000)
        if count == 1:
            page.goto(base + '#space/review')
            expect(page.locator('body')).to_contain_text('按照关系特点分类', timeout=15000)
        if count == 2:
            page.goto(base + '#space/review')
        nav = page.locator('.learning-center-nav [data-view=analysis]')
        nav.click()
        expect(nav).to_have_attribute('aria-current', 'page')
        expect(page.locator('#analysisModule [data-tab-switch=plan]')).to_have_count(0)
        select = page.locator('[data-analysis-filter="category"]')
        expect(select).to_be_enabled(timeout=15000)
        if category == 'course':
            page.get_by_text('全部题库', exact=True).filter(visible=True).first.click()
            page.get_by_text('课程题库', exact=True).filter(visible=True).last.click()
        expect(select).to_have_value(category)
        page.locator('[data-analysis-action="generate"]').click()
        report = page.locator('.analysis-report')
        expect(report).to_contain_text('复盘第 %d 次作答' % count, timeout=20000)
        expect(select.locator('option')).to_have_count(4)
        if count == 1:
            options = page.locator('.diagnosis-options').bounding_box()
            left = report.bounding_box()
            assert left['x'] < options['x'] and abs(left['height'] - options['height']) < 1
            report.hover()
            page.mouse.wheel(0, 500)
            page.wait_for_function("() => document.querySelector('.analysis-report').scrollTop > 0", timeout=3000)
        assert len(provider.snapshots) == count
        snapshot = provider.snapshots[-1]
        assert snapshot['filters']['category'] == category
        stats = snapshot['stats']
        assert (stats['attempts'], stats['correct'], stats['currentWrong']) == (count, count-1, 2-count)
        assert ('本期课程错题' in report.inner_text()) == (count == 1)
        link = report.get_by_role('link', name='回到原题', exact=False).first
        expect(link).to_have_attribute('href', PATH)
        link.click()
        page.wait_for_url(base + PATH)
        expect(card).to_contain_text('按照关系特点分类')
    assert not errors, errors


def main():
    isolate()
    scratch = ROOT / '.tmp'
    scratch.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=scratch) as tmp, socket.socket() as sock:
        config = Config(data_dir=Path(tmp), catalog_enabled=True, api_key='fixture')
        _ensure_catalog_ready(config)
        provider = ReportFixture()
        app = create_app(config, provider=provider)
        sock.bind(('127.0.0.1', 0))
        base = 'http://127.0.0.1:%d/' % sock.getsockname()[1]
        server = uvicorn.Server(uvicorn.Config(app, log_level='error'))
        thread = threading.Thread(target=server.run, kwargs={'sockets': [sock]}, daemon=True)
        thread.start()
        try:
            for _ in range(300):
                if server.started:
                    break
                time.sleep(.05)
            assert server.started
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=browser_path())
                page = browser.new_page(viewport={'width': 1440, 'height': 900})
                page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
                check(page, base, provider)
                browser.close()
            print('Course error, wrong book, all-bank report, retry and course-only report passed.')
        finally:
            server.should_exit = True
            thread.join(10)


if __name__ == '__main__':
    main()
