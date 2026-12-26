"""Tests for single-call inline follow-up suggestions and stream stripping."""
from __future__ import annotations

from backend.xingtu import auto_rag as A
from backend.xingtu import qa_policy as Q


def test_split_followup_suggestions_extracts_and_caps():
    text = (
        "冒泡排序通过相邻元素交换把较大值逐步移到末尾。\n\n"
        "---FOLLOWUP---\n"
        "1. 如何用提前终止标志把最好情况优化到 O(n)？\n"
        "- 冒泡排序和插入排序在几乎有序数组上的性能差异是什么？\n"
        "3. 鸡尾酒排序是如何改进冒泡排序的？\n"
        "4. 这条超过三条上限应该被截断\n"
    )
    body, items = Q.split_followup_suggestions(text)
    assert body == "冒泡排序通过相邻元素交换把较大值逐步移到末尾。"
    assert items == [
        "如何用提前终止标志把最好情况优化到 O(n)？",
        "冒泡排序和插入排序在几乎有序数组上的性能差异是什么？",
        "鸡尾酒排序是如何改进冒泡排序的？",
    ]


def test_split_followup_ignores_marker_inside_code_fence():
    text = "示例代码：\n```text\n---FOLLOWUP---\n1. 代码块内的内容不应被切分\n```\n正文结束。"
    body, items = Q.split_followup_suggestions(text)
    assert body == text
    assert items == []


def test_stream_filter_hides_split_marker_and_preserves_horizontal_rule():
    flt = Q.FollowupStreamFilter()
    chunks = [
        "第一段正文。\n",
        "---\n",
        "第二段正文。\n",
        "-", "--", "FOL", "LOWUP", "---\n",
        "1. 追问一？\n2. 追问二？",
    ]
    out = "".join(flt.feed(c) for c in chunks) + flt.flush()
    assert out.rstrip("\n") == "第一段正文。\n---\n第二段正文。"
    assert "FOLLOWUP" not in out
    assert "追问一" not in out


def test_split_followup_handles_xml_tag_and_multiline_hr_split():
    xml_text = (
        "冒泡排序稳定。\n\n"
        "<followup>\n"
        "1. 相等也交换会破坏稳定性吗？\n"
        "2. 选择排序为什么不稳定？\n"
        "</followup>\n"
    )
    body, items = Q.split_followup_suggestions(xml_text)
    assert body == "冒泡排序稳定。"
    assert items == ["相等也交换会破坏稳定性吗？", "选择排序为什么不稳定？"]

    # Real DeepSeek quirk: emits "---\nFOLLOWUP---" across two lines
    split_text = (
        "一句话总结：算法稳定。\n\n"
        "---\n"
        "FOLLOWUP---\n"
        "如果给冒泡排序加上“相等也交换”的优化，还能保持稳定吗？\n"
        "选择排序为什么通常不稳定，能举个反例吗？\n"
        "插入排序的稳定性又是靠什么保证的？\n"
    )
    body2, items2 = Q.split_followup_suggestions(split_text)
    assert body2 == "一句话总结：算法稳定。"
    assert len(items2) == 3
    assert "选择排序为什么通常不稳定，能举个反例吗？" in items2


def test_stream_filter_hides_xml_and_multiline_hr_split():
    flt = Q.FollowupStreamFilter()
    chunks = [
        "总结完成。\n",
        "---\n",
        "FOL", "LOWUP", "---\n",
        "问题一？\n问题二？",
    ]
    out = "".join(flt.feed(c) for c in chunks) + flt.flush()
    assert out.rstrip("\n") == "总结完成。"
    assert "---" not in out and "FOLLOWUP" not in out

    flt2 = Q.FollowupStreamFilter()
    chunks2 = ["正文一。\n", "<fol", "lowup>\n", "追问一？\n</followup>"]
    out2 = "".join(flt2.feed(c) for c in chunks2) + flt2.flush()
    assert out2.rstrip("\n") == "正文一。"
    assert "followup" not in out2.lower()


def test_prompts_include_followup_rule_only_for_main_assistant():
    main_auto = A.auto_rag_system_prompt(companion=False)
    buddy_auto = A.auto_rag_system_prompt(companion=True)
    assert Q.FOLLOWUP_MARKER in main_auto
    assert Q.FOLLOWUP_MARKER not in buddy_auto

    main_aug = Q.augmented_messages("什么是冒泡排序", [], [], guide=False)[0]["content"]
    guide_aug = Q.augmented_messages("怎么进入错题本", [], [], guide=True)[0]["content"]
    assert Q.FOLLOWUP_MARKER in main_aug
    assert Q.FOLLOWUP_MARKER not in guide_aug
