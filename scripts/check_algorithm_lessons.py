"""Offline browser regression. Run python -m scripts.check_algorithm_lessons."""
import json
import os
import socket
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlencode

import uvicorn
from playwright.sync_api import expect, sync_playwright

from backend.xingtu import algorithm_demo
from backend.xingtu.app import create_app
from backend.xingtu.config import Config
from scripts.browser_runtime import browser_path

ROOT = Path(__file__).resolve().parents[1]

# 与官方首例不同的输入，覆盖重值、空侧、回绕、共享节点、嵌套和回溯。
CUSTOM = {
    49: (dict(strs=["ab","ba","a",""]), [["ab","ba"],["a"],[""]]),
    128: (dict(nums=[2,0,1,0,-1]), 4),
    15: (dict(nums=[-2,0,1,1,2]), [[-2,0,2],[-2,1,1]]),
    287: (dict(nums=[2,2,2,2]), 2),
    76: (dict(s="bbaac",t="aac"), "aac"),
    438: (dict(s="baaab",p="aa"), [1,2]),
    560: (dict(nums=[0,0,0],k=0), 6),
    56: (dict(intervals=[[3,4],[1,3],[2,2],[8,8]]), [[1,4],[8,8]]),
    189: (dict(nums=[3,1,2],k=7), [2,3,1]),
    238: (dict(nums=[0,2,0]), [0,0,0]),
    41: (dict(nums=[2,2,1]), 3),
    118: (dict(numRows=3), [[1],[1,1],[1,2,1]]),
    160: (dict(headA=[3,3],headB=[3],skipA=1,skipB=0), 3),
    234: (dict(head=[1,2,3,2,1]), True),
    142: (dict(head=[2,2,2],pos=2), 2),
    2: (dict(l1=[9,9],l2=[1]), [0,0,1]),
    19: (dict(head=[9,7,3],n=3), [7,3]),
    148: (dict(head=[3,-1,2,2]), [-1,2,2,3]),
    25: (dict(head=[9,8,7,6],k=3), [7,8,9,6]),
    23: (dict(lists=[[],[3,4],[1,3]]), [1,3,3,4]),
    236: (dict(root=[3,1,4,None,2],p=1,q=2), 1),
    79: (dict(board=[["B","C"],["A","A"]],word="BCB"), False),
    33: (dict(nums=[2,3,1],target=1), 2),
    34: (dict(nums=[7,7,7],target=7), [0,2]),
    153: (dict(nums=[8,1,2,3]), 1),
    4: (dict(nums1=[],nums2=[-2,3]), 0.5),
    155: (dict(ops=[["push",2],["push",2],["pop"],["getMin"]]), [2]),
    394: (dict(s="2[x2[y]]z"), "xyyxyyz"),
    347: (dict(nums=[2,3,2,4,2],k=1), [2]),
    215: (dict(nums=[7,4,7,5],k=2), 7),
    55: (dict(nums=[1,0,2]), False),
    45: (dict(nums=[1,1,1,0]), 3),
    763: (dict(s="abaccd"), [3,2,1]),
    295: (dict(ops=[["addNum",4],["addNum",-1],["findMedian"],["addNum",5],["findMedian"]]), [1.5,4]),
    139: (dict(s="aaaaab",wordDict=["aa","aaa","ab"]), True),
    300: (dict(nums=[3,1,2,2,4]), 3),
    152: (dict(nums=[-2,3,-4,0]), 24),
    416: (dict(nums=[1,2,5]), False),
    32: (dict(s="()(())("), 6),
    136: (dict(nums=[-2,-1,-2]), -1),
    169: (dict(nums=[4,1,1]), 1),
    75: (dict(nums=[2,2,1,0]), [0,1,2,2]),
    31: (dict(nums=[1,3,2,2]), [2,1,2,3]),
    105: (dict(preorder=[1,3,2],inorder=[1,2,3]), [1,None,3,2]),
    108: (dict(nums=[1,2,3,4]), [3,2,4,1]),
    114: (dict(root=[5,2,6,None,4]), [5,None,2,None,4,None,6]),
    131: (dict(s="aba"), [["a","b","a"],["aba"]]),
    138: (dict(head=[[4,1],[4,0]]), [[4,1],[4,0]]),
    141: (dict(head=[1,2,3],pos=2), True),
    17: (dict(digits="7"), ["p","q","r","s"]),
    208: (dict(ops=[["insert","abc"],["search","ab"],["startsWith","ab"]]), [False,True]),
    21: (dict(list1=[-1,2],list2=[0,2]), [-1,0,2,2]),
    22: (dict(n=2), ["(())","()()"]),
    24: (dict(head=[3,2,1]), [2,3,1]),
    39: (dict(candidates=[2,3],target=6), [[2,2,2],[3,3]]),
    437: (dict(root=[0,0,0],targetSum=0), 5),
    5: (dict(s="abccba"), "abccba"),
    84: (dict(heights=[3,3,3]), 9),
}


def verify(page, base, out):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(6000)
    loc = page.locator

    def open_demo(qid, sample=0):
        page.goto(base + "/algorithm-demo.html?" + urlencode(dict(question=qid, sample=sample)))
        expect(loc("[data-practice]")).to_be_visible()
        loc("[data-mode=learn]").click()
        expect(loc("[data-choice]")).to_have_count(2)
        expect(loc(".lab-layout")).to_be_hidden()
        expect(loc("[data-board]")).to_be_visible()

    def capture(name):
        if out:
            page.screenshot(path=out / (name + ".png"), full_page=True)

    open_demo("h100-01")
    capture("hash")
    loc("[data-choice]").filter(has_text="有序").click()
    expect(loc(".retry")).to_be_visible()
    loc("[data-choice]").filter(has_text="下标").click()
    expect(loc(".correct")).to_be_visible()
    loc("[data-continue]").click()
    loc("[data-reveal]").click()
    loc("[data-tempo]").select_option("1200")
    loc("[data-run]").click()
    expect(loc("[data-step-count]")).to_contain_text("4 /")
    expect(loc("[data-run]")).to_have_attribute("aria-pressed", "false")
    expect(loc("[data-run]")).to_have_text("去作答")
    loc("[data-seek]").press("End")
    expect(loc(".ls-output")).to_have_text("[0,1]")
    expect(loc("[data-board] .hit")).to_have_count(2)
    expect(loc(".ls-review")).to_contain_text("首次答对 0 / 3")
    loc("[data-revisit='0']").click()
    expect(loc(".retry")).to_have_count(0)
    expect(loc("[data-choice]")).to_have_count(2)
    loc("[data-custom]").click()
    loc("input[name=nums]").fill("[2]")
    loc("[data-edit] button[type=submit]").click()
    expect(loc("[data-edit] p")).not_to_be_empty()
    loc("input[name=nums]").fill("[2,5,5]")
    loc("input[name=target]").fill("10")
    loc("[data-edit] button[type=submit]").click()
    expect(loc("[data-mode=debug]")).to_be_disabled()
    loc("[data-seek]").press("End")
    expect(loc(".ls-output")).to_have_text("[1,2]")
    loc("[data-restore]").click()
    loc("[data-sample]").select_option("2")
    expect(loc("[data-example-input]")).to_contain_text("3, 3")
    loc("[data-mode=debug]").click()
    expect(loc(".lab-layout")).to_be_visible()
    loc("[data-progress]").press("End")
    expect(loc("[data-result]")).to_contain_text("[0, 1]")
    loc("[data-mode=learn]").click()
    expect(loc("[data-step-count]")).to_contain_text("1 /")
    open_demo("h100-09")
    loc("[data-custom]").click()
    loc("input[name=height]").fill("[3,1,3]")
    loc(".ls-sliders input").nth(1).press("Home")
    expect(loc("input[name=height]")).to_have_value("[3,0,3]")
    loc("[data-edit] button[type=submit]").click()
    loc("[data-seek]").press("End")
    expect(loc(".ls-output")).to_have_text("3")
    open_demo("h100-53")
    loc("[data-custom]").click()
    loc("input[name=grid]").fill("[[1,1,1]]")
    loc(".ls-input-grid button").nth(1).click()
    loc("[data-edit] button[type=submit]").click()
    loc("[data-seek]").press("End")
    expect(loc(".ls-output")).to_have_text("2")
    open_demo("h100-81")
    loc("[data-custom]").click()
    loc("input[name=n]").fill("6")
    loc("[data-edit] button[type=submit]").click()
    loc("[data-seek]").press("End")
    expect(loc(".ls-output")).to_have_text("13")
    loc("[data-restore]").click()
    loc("[data-mode=debug]").click()
    expect(loc("[data-stage]")).not_to_contain_text("缺少 DP 表")
    open_demo("h100-10")
    loc("[data-jump]").select_option("2")
    loc("[data-mode=debug]").click()
    expect(loc("[data-code] .active")).to_be_visible()
    loc("[data-mode=learn]").click()
    expect(loc("[data-step-count]")).to_contain_text("3 /")
    open_demo("h100-08")
    loc("[data-custom]").click()
    loc("input[name=s]").fill("<b>a</b>")
    loc("[data-edit] button[type=submit]").click()
    loc("[data-seek]").press("End")
    expect(loc(".ls-output")).to_have_text("5")
    loc("[data-prev-key]").click()
    expect(loc(".ls-output")).to_have_count(0)
    loc("[data-next-key]").click()
    expect(loc(".ls-output")).to_have_text("5")
    for qid, step in [("09", 11), ("32", 4), ("81", 2), ("53", 4), ("85", 7),
                      ("95", 6), ("42", 9), ("59", 3), ("56", 5), ("38", 4)]:
        open_demo("h100-" + qid)
        loc("[data-jump]").select_option(str(step))
        capture(qid)
        page.set_viewport_size({"width": 375, "height": 800})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), qid
        if qid in ("09", "32", "95"):
            capture(qid + "-mobile")
        page.set_viewport_size({"width": 1366, "height": 800})
    ids = algorithm_demo.supported_ids()
    assert len(ids) == 100
    # Check all samples without repeatedly starting an HTTP server or creating accounts.
    def samples(qid):
        first = algorithm_demo.trace(qid)
        return [first] + [algorithm_demo.trace(qid, i) for i in range(1, first["sampleCount"])]

    count = dedicated = actions = 0
    custom_ids = set()
    interactive = {}
    with ThreadPoolExecutor(max_workers=4) as workers:
        for batch in workers.map(samples, ids):
            for demo in batch:
                result = page.evaluate("""demo => {
                    const lab = window.XingtuAlgoLab;
                    const model = lab.buildLesson(demo);
                    const frames = model.frames;
                    let checkpoint;
                    const board=document.createElement('div');
                    for (const [index,f] of frames.entries()) {
                        if (!f.html || f.raw!==undefined) throw Error('Unexpected trace: '+demo.title);
                        if (!index || f.end || !f.html.includes('data-pick')) continue;
                        board.innerHTML=f.html;
                        const values=[...board.querySelectorAll('[data-pick]')].map(b=>b.dataset.pick);
                        if (!f.quiz || !values.includes(f.quiz[1]) || !values.includes(f.quiz[2]))
                            throw Error('Cannot answer: '+demo.title+' '+index);
                        checkpoint??=[index,values.indexOf(f.quiz[1]),values.indexOf(f.quiz[2])];
                    }
                    const valid = frames.length >= 3 && frames[0].quiz && frames.at(-1).end &&
                        frames.every(f => f.title && (!f.quiz || f.quiz.length===4 &&
                          f.quiz.every(Boolean) && f.quiz[1] !== f.quiz[2]));
                    return [!!valid, model.dedicated, checkpoint, frames.length];
                }""", demo)
                valid, active, checkpoint, size = result
                assert valid and active, (demo["title"], demo["sampleIndex"], result)
                if demo["sampleIndex"] == 0 and demo["number"] in CUSTOM:
                    assert checkpoint, demo["title"]
                    interactive[demo["number"]] = (demo["questionId"], checkpoint)
                count += 1
                dedicated += int(active)
                if active:
                    custom_ids.add(demo["number"])
                actions += size
    assert len(custom_ids) == 100
    assert len(interactive) == len(CUSTOM) == 58
    for number, (qid, (index, right, wrong)) in interactive.items():
        open_demo(qid)
        loc("[data-jump]").select_option(str(index))
        picks = loc("[data-board] [data-pick]")
        expect(picks.nth(right)).to_be_visible()
        if number in (4, 79, 56, 84, 142, 295, 114, 416, 76, 136, 75, 22, 45, 131, 17, 160):
            capture(str(number) + "-pick")
        picks.nth(wrong).click()
        expect(loc(".retry")).to_be_visible()
        picks.nth(right).click()
        expect(loc("[data-pick].ls-right")).to_be_visible()
        expect(loc("[data-continue]")).to_be_visible()
        page.set_viewport_size({"width": 375, "height": 800})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), qid
        if number in (79, 84, 142, 45, 131):
            capture(str(number) + "-narrow")
        page.set_viewport_size({"width": 1366, "height": 800})
        loc("[data-custom]").click()
        if number == 75:
            loc(".ls-tiles button").first.click()
            expect(loc("input[name=nums]")).to_have_value("[0,0,2,1,1,0]")
        elif number == 79:
            loc(".ls-letter-edit input").first.fill("Z")
            assert json.loads(loc("input[name=board]").input_value())[0][0] == "Z"
        elif number == 142:
            loc(".ls-tiles button").last.click()
            expect(loc("input[name=pos]")).to_have_value("-1")
        elif number == 295:
            loc(".ls-draft button").filter(has_text="清空操作").click()
            loc(".ls-draft input").fill("-3")
            loc("[data-method=addNum]").click()
            loc("[data-method=findMedian]").click()
            expect(loc("input[name=ops]")).to_have_value('[["addNum",-3],["findMedian"]]')
            loc(".ls-queue button").last.click()
            expect(loc("input[name=ops]")).to_have_value('[["addNum",-3]]')
            capture("median-input")
        custom, expected = CUSTOM[number]
        for key, value in custom.items():
            loc(f"[data-edit] input[name={key}]").fill(value if isinstance(value, str) else json.dumps(value))
        loc("[data-edit] button[type=submit]").click()
        assert not loc("[data-edit]").is_visible(), (qid, loc("[data-edit] p").inner_text())
        expect(loc("[data-mode=debug]")).to_be_disabled()
        assert page.evaluate("""() => {
            const jump = document.querySelector('[data-jump]');
            for (const option of jump.options) {
                if (!option.index || !option.text.includes('？')) continue;
                jump.value=option.value;
                jump.dispatchEvent(new Event('change'));
                if (document.querySelector('[data-board] [data-pick]')) return true;
            }
            return false;
        }"""), qid
        loc("[data-seek]").press("End")
        assert json.loads(loc(".ls-output").inner_text()) == expected, qid
        loc("[data-restore]").click()
        expect(loc("[data-mode=debug]")).to_be_enabled()
    assert not errors, errors
    print(f"{len(ids)} questions, {len(custom_ids)} editable, {count} samples, {dedicated} simulated samples, {actions} frames")


def main(check=verify):
    scratch = ROOT / ".tmp"
    scratch.mkdir(exist_ok=True)
    out = os.environ.get("LESSON_SCREENSHOTS")
    if out:
        out = Path(out)
        out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=scratch) as work:
        os.environ.update(TEMP=work, TMP=work)
        algorithm_demo.WORK_ROOT = work
        config = Config(root=ROOT, data_dir=Path(work) / "db", api_key="", auto_import_demo=False)
        server = uvicorn.Server(uvicorn.Config(create_app(config), log_level="error"))
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            base = f"http://127.0.0.1:{sock.getsockname()[1]}"
            thread = threading.Thread(target=lambda: server.run(sockets=[sock]), daemon=True)
            thread.start()
            try:
                for _ in range(200):
                    if server.started:
                        break
                    time.sleep(.05)
                assert server.started
                with sync_playwright() as pw:
                    browser = pw.chromium.launch(executable_path=browser_path(), headless=True)
                    ctx = browser.new_context(viewport={"width": 1366, "height": 800})
                    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base + "/") else r.abort())
                    response = ctx.request.post(base + "/api/account/register", data={
                        "username": "lessoncheck", "password": "Fixture123", "confirmPassword": "Fixture123"})
                    assert response.ok, response.status
                    check(ctx.new_page(), base, out)
                    browser.close()
            finally:
                server.should_exit = True
                thread.join(10)


if __name__ == "__main__":
    main()
