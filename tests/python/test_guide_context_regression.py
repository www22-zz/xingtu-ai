"""Regression: standalone system-guide questions must not inherit unrelated context."""
from __future__ import annotations

from backend.xingtu.companion_knowledge import (
    _current_instructions, gate_query, guide_query, make_links,
)


def test_legacy_guide_packs_do_not_reopen_planning_screens():
    routes = ["#space/analysis/plans", "#space/materials/plan", "#space/analysis"]
    links = make_links([{"route": route, "title": route} for route in routes])
    assert [link["hash"] for link in links] == ["#space/analysis"]
    old = "查看已有计划可单独打开 #space/analysis/plans。"
    current = "点击「AI 学情分析」。"
    assert _current_instructions({"text": f"## 入口\n{old}\n{current}", "steps": [old, current]}) == (
        f"## 入口\n{current}", [current],
    )
    assert _current_instructions({"text": f"## 已有计划\n{old}"}) == ("", [])


def test_standalone_guide_question_ignores_previous_chat_and_page():
    history = [
        {"role": "user", "content": "用一句话解释为什么天空是蓝色的"},
        {"role": "assistant", "content": "通用问答服务暂时不可用。"},
    ]
    assert guide_query("算法练习在哪里", history, "#space/ask") == "算法练习在哪里"
    assert gate_query("算法练习在哪里", history) == "算法练习在哪里"


def test_explicit_guide_followup_still_uses_previous_topic_and_page():
    history = [{"role": "user", "content": "错题本在哪里"}]
    assert guide_query("那在哪里打开", history, "#space/practice") == "错题本在哪里 practice 那在哪里打开"
    assert gate_query("那在哪里打开", history) == "错题本在哪里 那在哪里打开"
