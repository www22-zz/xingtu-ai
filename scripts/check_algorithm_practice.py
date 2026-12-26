"""End-to-end Hot 100 practice regression. Run python -m scripts.check_algorithm_practice."""
from urllib.parse import urlencode

from playwright.sync_api import expect

from backend.xingtu import algorithm_demo
from scripts.check_algorithm_lessons import CUSTOM, main

CASES = {
    **CUSTOM,
    1: (dict(nums=[-3, 1, 4], target=1), [0, 2]),
    283: (dict(nums=[0, 2, -1, 0]), [2, -1, 0, 0]),
    11: (dict(height=[4, 6, 2, 4]), 12),
    3: (dict(s="abba"), 2),
    42: (dict(height=[3, 0, 1, 3]), 5),
    239: (dict(nums=[-1, 0, -1, 2], k=2), [0, 0, 2]),
    53: (dict(nums=[-3, -1, -2]), -1),
    73: (dict(matrix=[[0, 1], [2, 3]]), [[0, 0], [0, 3]]),
    54: (dict(matrix=[[1, 2, 3], [6, 5, 4]]), [1, 2, 3, 4, 5, 6]),
    48: (dict(matrix=[[1, 2], [3, 4]]), [[3, 1], [4, 2]]),
    206: (dict(head=[1, 1, 2]), [2, 1, 1]),
    146: (dict(capacity=1, ops=[["put", 1, 2], ["put", 2, 3], ["get", 1], ["get", 2]]), [-1, 3]),
    94: (dict(root=[2, 1, 3]), [1, 2, 3]),
    104: (dict(root=[8, 4, 2, None, 7]), 3),
    226: (dict(root=[2, 1, 3]), [2, 3, 1]),
    102: (dict(root=[7, 4, 3, None, 6]), [[7], [4, 3], [6]]),
    98: (dict(root=[3, 2, 4, None, None, 1, 5]), False),
    230: (dict(root=[2, 1, 5], k=2), 2),
    199: (dict(root=[7, 4, 3, None, 6]), [7, 3, 6]),
    124: (dict(root=[-4, -2, -6]), -2),
    200: (dict(grid=[[1, 0], [0, 1]]), 2),
    994: (dict(grid=[[2, 1, 0, 1]]), -1),
    207: (dict(numCourses=3, prerequisites=[[1, 2], [2, 1]]), False),
    46: (dict(nums=[3, 5]), [[3, 5], [5, 3]]),
    78: (dict(nums=[3, 5]), [[], [3], [3, 5], [5]]),
    51: (dict(n=3), []),
    35: (dict(nums=[1, 3, 4], target=8), 3),
    74: (dict(matrix=[[1, 2], [4, 6]], target=5), False),
    20: (dict(s="([)]"), False),
    121: (dict(prices=[7, 5, 2]), 0),
    70: (dict(n=6), 13),
    198: (dict(nums=[3, 1, 3]), 6),
    279: (dict(n=8), 2),
    322: (dict(coins=[2, 4], amount=5), -1),
    62: (dict(m=2, n=4), 4),
    64: (dict(grid=[[1, 3], [2, 4]]), 7),
    1143: (dict(text1="aab", text2="ab"), 2),
    72: (dict(word1="ab", word2="ba"), 2),
    101: (dict(root=[4, 1, 1, None, 2, None, 2]), False),
    240: (dict(matrix=[[1, 3], [2, 4]], target=2), True),
    543: (dict(root=[3, 2, None, 1]), 2),
    739: (dict(temperatures=[60, 60, 70]), [2, 1, 0]),
}

# Use a second instance only to find a legal path. All writes to the mounted lesson
# go through its real buttons or form events, including undo, reset and mode changes.
PLAY = r"""({demo, custom, expected, modes}) => {
    const lab = window.XingtuAlgoLab;
    const $ = selector => document.querySelector(selector);
    const check = (ok, what) => {
        if (!ok) throw Error(demo.number+' / '+$('.pr-step')?.textContent+' / '+what);
    };
    const visible = el => el?.getClientRects().length;
    if (custom) {
        $('[data-custom]').click();
        const form = $('[data-edit]');
        for (const [k,v] of Object.entries(custom)) {
            const field=form.elements.namedItem(k);
            field.value=typeof v==='string'?v:JSON.stringify(v);
            field.dispatchEvent(new Event('input',{bubbles:true}));
        }
        form.requestSubmit();
        check(form.hidden, form.querySelector('p').textContent);
        check($('[data-mode=debug]').disabled, 'debug enabled with custom input');
    }
    const model = lab.createPractice(demo.number, custom||lab.simulationInput(demo), expected);
    const guide = lab.practiceGuide(demo.number);
    check(guide?.goal && guide.question && guide.answer && $('.pr-context').textContent.includes(guide.goal),
          'missing goal or transfer question');
    // Browser screenshots may leave an empty inline style when restoring the caret.
    const screen = () => $('.pr-board').innerHTML.replaceAll(' style=""','');
    const issues=new Set();
    function inspect(){
        for (const el of document.querySelectorAll('html,.pr-board,.pr-controls,.pr-entry,.pr-shell,.pr-log,.pr-result,.pr-instruction,.pr-context,.pr-transfer,.pr-notice,.ls-stage,.lab-actions,.pr-piece,.pr-tiles,.pg-grid')) {
            if (el.clientWidth && el.scrollWidth > el.clientWidth+2)
                issues.add(el.className||el.tagName);
        }
    }
    function execute(key){
        const button=[...document.querySelectorAll('.pr-board [data-act]:enabled')].find(b=>b.dataset.act===key);
        if (button) {
            check(visible(button)&&!button.disabled,'disabled control '+key);
            button.click();
        } else {
            const form=$('.pr-board [data-entry]');
            check(visible(form),'cannot enter '+key);
            form.elements.namedItem('value').value=key;
            form.requestSubmit();
        }
    }
    const initial=screen();
    let n=0, retried=false;
    while(!model.view.done){
        inspect();
        const key=String(model.view.solution);
        const before=screen();
        check(visible($('.pr-board')),'hidden board');
        if ($('.pr-entry:not([data-with-actions])'))
            check(!$('.pr-board [data-act]:enabled'), 'reference values are clickable during input');
        check(++n<800,'action limit');
        if (!retried && $('.pr-entry') && !custom) {
            execute('错误输入');
            check(visible($('.pr-notice.error'))&&screen()===before,'wrong input changed board');
            check(document.querySelectorAll('.pr-log li').length===n-1,'error was logged as a valid move');
            retried=true;
        }
        const preview=model.preview();
        check(preview && !/undefined|NaN|\[object Object\]|Infinity/.test(preview), 'broken explanation '+preview);
        if (n===1) {
            check(visible($('[data-hint]')), 'missing hint');
            $('[data-hint]').click();
            check(visible($('.pr-notice.hint')) && screen()===before, 'hint advanced board');
            check(visible($('[data-locate]')), 'missing worked example');
            $('[data-locate]').click();
            check($('.pr-notice').textContent.includes(preview), 'missing reason for example');
            check($('.pr-board .pr-cue')?.dataset.act===key || visible($('.pr-board input:enabled')), 'example not located');
            check(!$('.pr-log li'),'example advanced progress');
            inspect();
        }
        execute(key);
        check(!$('.pr-notice.error'), 'correct move refused: '+key+' '+$('.pr-notice').textContent);
        if(n===1){
            const after=screen();
            if(modes){
                for(const name of ['learn','debug','practice']){
                    $('[data-mode='+name+']').click();
                    check(visible($({learn:'[data-board]',debug:'.lab-layout',practice:'.pr-board'}[name])), name);
                }
                check(screen()===after,'mode lost progress');
            }
            $('[data-undo]').click();
            check(screen()===before,'undo did not restore board');
            execute(key);
            check(screen()===after,'replaying first move changed board');
        }
        check(!model.act(key),'reference path failed');
        check(model.history.at(-1).why===preview && $('.pr-context').textContent.includes(preview),
              'missing explanation after '+key);
    }
    inspect();
    check(visible($('.pr-result')),'missing completion screen');
    check(!$('.pr-board button:enabled'),'action still enabled after completion');
    const answer=$('.pr-result .ls-math').textContent;
    check(answer===JSON.stringify(expected),'unexpected result '+answer);
    check(visible($('.pr-transfer')) && $('.pr-transfer').textContent.includes(guide.question), 'missing transfer');
    $('.pr-transfer summary').click();
    check(visible($('.pr-transfer details p')) && $('.pr-transfer details p').textContent===guide.answer,'missing reasoning');
    if (n){
        const finished=screen();
        const openStep=()=>{
            $('.pr-log li:last-child summary').click();
            check($('.pr-log li:last-child').textContent.includes(model.history[0].why), 'missing record reason');
            $('.pr-log [data-rehearse="0"]').click();
            check(visible($('[data-return]')) && screen()===initial,'wrong checkpoint');
        };
        openStep();
        $('[data-return]').click();
        check(screen()===finished,'cancel lost progress');
        openStep();
        execute(String(lab.createPractice(demo.number,custom||lab.simulationInput(demo),expected).view.solution));
        check(screen()===finished && document.querySelectorAll('.pr-log li').length===n &&
              $('.pr-notice').textContent.includes('重练成功'), 'rehearsal changed progress');
        $('[data-undo]').click();
        check(!$('.pr-result'),'could not undo completion');
        $('[data-start]').click();
        check(screen()===initial,'could not reset');
    }
    if (custom){
        $('[data-restore]').click();
        check(!$('[data-mode=debug]').disabled,'failed to restore original');
    }
    return [n,Number(retried),[...issues]];
}"""


def verify_alternate_moves(page, base, out):
    """Exercise physical pointer and keyboard paths independent of the suggested route."""
    loc = page.locator

    def open_task(qid):
        page.goto(base + "/algorithm-demo.html?" + urlencode(dict(question=qid)))
        expect(loc(".pr-board")).to_be_visible()

    def press(key):
        loc(f'.pr-board [data-act="{key}"]').click()

    page.set_viewport_size({"width": 375, "height": 800})
    open_task("h100-01")
    loc(".pr-entry input").fill("<b>9</b>")
    loc(".pr-entry input").press("Enter")
    expect(loc(".pr-notice.error")).to_contain_text("<b>9</b>")
    expect(loc(".pr-notice b")).to_have_count(0)
    loc("[data-locate]").click()
    expect(loc(".pr-step")).to_have_text("操作 1")
    loc(".pr-entry input").fill("7")
    loc(".pr-entry input").press("Enter")
    expect(loc(".pr-step")).to_have_text("操作 2")
    loc("[data-watch]").click()
    loc("[data-mode=practice]").click()
    expect(loc(".pr-step")).to_have_text("操作 2")
    press("store")
    expect(loc(".pr-entry input")).to_be_focused()
    loc(".pr-entry input").fill("2")
    loc(".pr-entry input").press("Enter")
    press("use0")
    expect(loc(".pr-result .ls-math")).to_have_text("[0,1]")
    loc(".pr-log li").last.locator("summary").click()
    expect(loc(".pr-correction")).to_contain_text("<b>9</b>")
    expect(loc(".pr-correction b")).to_have_count(0)
    loc(".pr-transfer [data-rehearse]").click()
    expect(loc(".pr-step")).to_have_text("单练 1")
    loc(".pr-entry input").fill("8")
    loc(".pr-entry input").press("Enter")
    expect(loc(".pr-notice.error")).to_be_visible()
    loc(".pr-entry input").fill("7")
    loc(".pr-entry input").press("Enter")
    expect(loc(".pr-result .ls-math")).to_have_text("[0,1]")
    expect(loc(".pr-log li")).to_have_count(4)

    # The same checkpoint also permits a different valid move without rewriting the original.
    open_task("h100-04")
    press("1")
    loc(".pr-log summary").click()
    loc("[data-rehearse]").click()
    press("2")
    expect(loc(".pr-notice")).to_contain_text("tan")
    expect(loc(".pr-board .now")).to_contain_text("tea")

    open_task("lc-240")
    press("r0")
    expect(loc(".pr-notice.error")).to_contain_text("左边")
    press("c4")
    expect(loc(".pr-board .now")).to_have_text("11")

    # A live maximum must be read without removing it. One slide later it expires.
    open_task("h100-15")
    loc("[data-custom]").click()
    loc("[data-edit] input[name=nums]").fill("[4,3,2]")
    loc("[data-edit] input[name=k]").fill("2")
    loc("[data-edit] button[type=submit]").click()
    press("a0")
    press("a1")
    press("q0")
    expect(loc(".pr-notice.error")).to_contain_text("还在窗口内")
    loc(".pr-entry input").fill("4")
    loc(".pr-entry input").press("Enter")
    press("a2")
    loc(".pr-entry input").fill("4")
    loc(".pr-entry input").press("Enter")
    expect(loc(".pr-notice.error")).to_contain_text("小于窗口左端")
    press("q0")
    loc(".pr-entry input").fill("3")
    loc(".pr-entry input").press("Enter")
    expect(loc(".pr-result .ls-math")).to_have_text("[4,3]")

    open_task("h100-84")
    for count in [1, 2, 3, 1, 2, 3, 4, 2, 1, 2, 3, 3]:
        loc(".pr-entry input").fill(str(count))
        loc(".pr-entry input").press("Enter")
    press("9")
    expect(loc(".pr-notice.error")).to_contain_text("超过")
    for _ in range(3):
        press("4")
    expect(loc(".pr-result .ls-math")).to_have_text("3")
    expect(loc(".pr-board")).to_contain_text("4 + 4 + 4 = 12")

    open_task("h100-58")
    press("0")
    press("4")
    expect(loc(".pr-notice.error")).to_be_visible()
    expect(loc(".pr-log li")).to_have_count(1)
    press("1")
    expect(loc(".pr-notice.error")).to_have_count(0)
    expect(loc(".pr-log li").first).to_contain_text("第 1 行 2 列")
    loc("[data-undo]").click()
    expect(loc(".pr-log li")).to_have_count(1)
    if out:
        page.screenshot(path=out / "word-undo.png", full_page=True)

    open_task("h100-23")
    press("2")
    press("5")
    expect(loc(".pr-notice.error")).to_be_visible()
    press("4")
    expect(loc(".pr-tiles .hit")).to_have_count(2)
    loc("[data-undo]").click()
    expect(loc(".pr-tiles .now")).to_have_text("3")

    open_task("h100-09")
    press("0")
    expect(loc(".pr-columns button:enabled")).to_have_count(0)
    loc(".pr-entry input").fill("0")
    loc(".pr-entry input").press("Enter")
    expect(loc(".pr-columns button:enabled")).not_to_have_count(0)


def verify_practice(page, base, out):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(8000)
    ids = algorithm_demo.supported_ids()
    assert len(ids) == len(CASES) == 100
    samples = steps = retries = 0
    seen = set()
    for qid in ids:
        count = 1
        index = 0
        while index < count:
            with page.expect_response(lambda r: "/api/learning/space/algorithm-demo/" in r.url) as response:
                if index:
                    page.locator("[data-sample]").select_option(str(index))
                else:
                    page.goto(base + "/algorithm-demo.html?" + urlencode(dict(question=qid)))
            d = response.value.json()["demo"]
            count, number = d["sampleCount"], d["number"]
            seen.add(number)
            expect(page.locator("[data-sample]")).to_have_value(str(index))
            expect(page.locator("#lab")).to_have_attribute("aria-busy", "false")
            expect(page.locator(".pr-board")).to_be_visible()
            expect(page.locator(".ls-modes button")).to_have_text(["原理演示", "逐行调试", "动手练习"])
            expect(page.locator(".lab-actions a")).to_have_attribute("href", "/#space/practice/hot100/" + qid)
            expect(page.locator("[data-mode=practice]")).to_have_attribute("aria-pressed", "true")
            demo = {k: d[k] for k in ("number", "inputs")}
            for width in (1366, 375):
                page.set_viewport_size({"width": width, "height": 840})
                if out and not index:
                    page.screenshot(path=out / f"practice-{number}-{width}.png", full_page=True)
                n, tried, issues = page.evaluate(PLAY, dict(demo=demo, expected=d["result"], modes=not index))
                if issues:
                    errors.append((number, index, width, issues))
                steps += n
                retries += tried
            if not index:
                custom, expected = CASES[number]
                n, _, issues = page.evaluate(PLAY, dict(demo=demo, custom=custom, expected=expected))
                if issues:
                    errors.append((number, "custom", issues))
                steps += n
            samples += 1
            index += 1
        if len(seen) % 20 == 0:
            print(f"{len(seen)} questions, {samples} samples, {steps} actions, {retries} retries", flush=True)
    assert seen == set(CASES)
    verify_alternate_moves(page, base, out)
    assert not errors, errors[:20]


if __name__ == "__main__":
    main(verify_practice)
