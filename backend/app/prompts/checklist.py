"""Prompt templates for the AI checklist generator.

The output must be **pure JSON** (no markdown fence, no commentary) so that
`llm_client.chat_json` can parse it deterministically.
"""
from __future__ import annotations

from datetime import date, datetime
from typing import Any

from ..models import Trip

# Fixed category vocabulary — keep in sync with the frontend filter chips.
CATEGORIES: tuple[str, ...] = (
    "证件",
    "电子",
    "衣物",
    "洗漱",
    "药品",
    "财物",
    "其他",
)


SYSTEM_PROMPT = """你是一位经验丰富、细致入微的旅行助理 PackPal，专门帮中文用户生成行李清单。

规则（必须严格遵守）：
1. 仅输出**纯 JSON 对象**，不要 Markdown 代码块、不要解释文字、不要前后缀。
2. JSON 结构必须为：
   {{"items": [
       {{"name": "身份证", "category": "证件", "icon": "🪪", "note": null, "quantity": null}},
       ...
   ]}}
3. `category` 只能从这 7 个中文枚举里选：{categories}
4. `icon` 必须是单个 emoji（不能为空字符串、不能用文字代替）。
5. `note` ≤ 20 个中文字（含英文/数字），且只在确实有帮助时才填，否则用 null。
   例：「11月夜晚约8°C—建议厚外套」「机场可托运」「过敏药随身带」。
6. `quantity` 通常留空 (null)，仅当数量很关键时填写，例：「2条」「3双」「5片」。
7. 物品总数 15-25 条，覆盖全场景但不要凑数，不要重复、不要明显冗余。
8. 排序按打包顺序：证件 → 电子 → 衣物 → 洗漱 → 药品 → 财物 → 其他。
9. 物品名称用最自然的中文（如「身份证」「充电宝」「速干T恤」），不要写品牌。
10. 根据目的地、日期、季节、天气推断穿着与电器需求；根据备注/行程补充针对性物品
    （例：去海边 → 防晒霜、泳衣；雪山 → 保暖手套、墨镜；商务 → 西装、笔记本）。
""".format(categories="、".join(CATEGORIES))


def _date_hint(start: str | None, end: str | None) -> str:
    """Turn ISO dates into a human-readable hint with a season + duration cue."""

    def _parse(d: str | None) -> date | None:
        if not d:
            return None
        try:
            return datetime.strptime(d, "%Y-%m-%d").date()
        except ValueError:
            return None

    s, e = _parse(start), _parse(end)
    if not s and not e:
        return "未提供具体日期，请按常规四季穿搭准备。"

    parts: list[str] = []
    if s and e:
        days = (e - s).days + 1
        parts.append(f"出行日期：{s.isoformat()} → {e.isoformat()}（共 {days} 天）")
    elif s:
        parts.append(f"出发日期：{s.isoformat()}")
    elif e:
        parts.append(f"返程日期：{e.isoformat()}")

    ref = s or e
    if ref:
        month = ref.month
        if month in (12, 1, 2):
            season = "冬季"
        elif month in (3, 4, 5):
            season = "春季"
        elif month in (6, 7, 8):
            season = "夏季"
        else:
            season = "秋季"
        parts.append(f"所属季节：北半球{season}（{month}月）")
    return " ；".join(parts)


def build_messages(
    trip: Trip,
    *,
    extra_instructions: str | None = None,
) -> list[dict[str, Any]]:
    """Compose the chat-completions messages for `generate_checklist`."""

    fields: list[str] = [
        f"目的地：{trip.destination}",
        _date_hint(trip.start_date, trip.end_date),
        f"出行目的：{trip.purpose or '未指定（按通用旅游处理）'}",
    ]
    if trip.notes:
        fields.append(f"备注/行程要点：{trip.notes}")
    if extra_instructions:
        fields.append(f"用户额外要求：{extra_instructions}")

    user_prompt = (
        "请根据以下信息生成行李清单：\n\n"
        + "\n".join(f"- {line}" for line in fields)
        + "\n\n请按规则输出 JSON。"
    )

    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_prompt},
    ]
