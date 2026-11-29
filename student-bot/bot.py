"""
Telegram-бот для студентов за границей.
Только стандартная библиотека Python — pip и Rust не нужны.
"""

from __future__ import annotations

import json
import ssl
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from content import (
    SECTIONS,
    UNIVERSITIES_INTRO,
    UNIVERSITY_PAGES,
    WELCOME,
)

ENV_PATH = Path(__file__).resolve().parent / ".env"

MAIN_MENU = [
    ("universities database", "menu:universities"),
    ("accommodation", "menu:section:accommodation"),
    ("list of documents", "menu:section:documents"),
    ("support", "menu:section:support"),
    ("communication", "menu:section:communication"),
    ("local mobility", "menu:section:mobility"),
    ("Student Life", "menu:section:student_life"),
]

UNIVERSITIES = [
    ("University of Oxford", "uni:oxford"),
    ("Polytechnic de Milano", "uni:milano"),
    ("Erasmus University Rotterdam", "uni:erasmus"),
]


def load_token() -> str:
    token = ""
    if ENV_PATH.exists():
        for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            if key.strip() == "BOT_TOKEN":
                token = value.strip().strip('"').strip("'")
                break
    if not token:
        raise SystemExit(
            "Нет BOT_TOKEN.\n"
            "1) Скопируй .env.example в .env\n"
            "2) Вставь токен от BotFather в строку BOT_TOKEN=...\n"
            "3) Запусти START.bat снова"
        )
    return token


def inline_kb(rows: list[list[tuple[str, str]]]) -> dict:
    return {
        "inline_keyboard": [
            [{"text": text, "callback_data": data} for text, data in row]
            for row in rows
        ]
    }


def main_menu_markup() -> dict:
    return inline_kb([[item] for item in MAIN_MENU])


def universities_markup() -> dict:
    rows = [[item] for item in UNIVERSITIES]
    rows.append([("← Back", "menu:back")])
    return inline_kb(rows)


def back_only_markup(target: str = "menu:back") -> dict:
    return inline_kb([[("← Back", target)]])


def back_to_unis_markup() -> dict:
    return inline_kb([[("← Universities", "menu:universities"), ("⌂ Menu", "menu:back")]])


class Telegram:
    def __init__(self, token: str) -> None:
        self.base = f"https://api.telegram.org/bot{token}/"
        self.ctx = ssl.create_default_context()

    def call(self, method: str, **params) -> dict:
        data = {k: v for k, v in params.items() if v is not None}
        for key, value in list(data.items()):
            if isinstance(value, (dict, list)):
                data[key] = json.dumps(value, ensure_ascii=False)
        body = urllib.parse.urlencode(data).encode("utf-8")
        req = urllib.request.Request(
            self.base + method,
            data=body,
            method="POST",
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        try:
            with urllib.request.urlopen(req, context=self.ctx, timeout=60) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")
            raise RuntimeError(f"Telegram HTTP {exc.code}: {detail}") from exc
        if not payload.get("ok"):
            raise RuntimeError(f"Telegram error: {payload}")
        return payload["result"]

    def get_updates(self, offset: int | None) -> list[dict]:
        return self.call(
            "getUpdates",
            offset=offset,
            timeout=50,
            allowed_updates=json.dumps(["message", "callback_query"]),
        )


def edit(api: Telegram, chat_id: int, message_id: int, text: str, markup: dict) -> None:
    api.call(
        "editMessageText",
        chat_id=chat_id,
        message_id=message_id,
        text=text,
        reply_markup=markup,
        disable_web_page_preview=True,
    )


def handle_callback(api: Telegram, cq: dict) -> None:
    data = cq.get("data") or ""
    cq_id = cq["id"]
    message = cq.get("message") or {}
    chat_id = message.get("chat", {}).get("id")
    message_id = message.get("message_id")

    api.call("answerCallbackQuery", callback_query_id=cq_id)
    if not chat_id or not message_id:
        return

    if data == "menu:universities":
        edit(api, chat_id, message_id, UNIVERSITIES_INTRO, universities_markup())
        return

    if data == "menu:back":
        edit(api, chat_id, message_id, WELCOME, main_menu_markup())
        return

    if data.startswith("menu:section:"):
        key = data.removeprefix("menu:section:")
        text = SECTIONS.get(key)
        if text:
            edit(api, chat_id, message_id, text, back_only_markup())
        return

    if data.startswith("uni:"):
        key = data.removeprefix("uni:")
        text = UNIVERSITY_PAGES.get(key)
        if text:
            edit(api, chat_id, message_id, text, back_to_unis_markup())
        return


def handle_message(api: Telegram, message: dict) -> None:
    text = (message.get("text") or "").strip()
    chat_id = message["chat"]["id"]
    if text.startswith("/start"):
        api.call(
            "sendMessage",
            chat_id=chat_id,
            text=WELCOME,
            reply_markup=main_menu_markup(),
            disable_web_page_preview=True,
        )


def main() -> None:
    token = load_token()
    api = Telegram(token)
    me = api.call("getMe")
    print(f"Бот @{me.get('username')} запущен. Не закрывай это окно.")
    print("В Telegram напиши боту /start")

    offset: int | None = None
    while True:
        try:
            updates = api.get_updates(offset)
        except Exception as exc:  # noqa: BLE001 — держим polling живым
            print(f"Сеть/API: {exc}. Повтор через 3 сек…")
            time.sleep(3)
            continue

        for update in updates:
            offset = update["update_id"] + 1
            try:
                if "callback_query" in update:
                    handle_callback(api, update["callback_query"])
                elif "message" in update:
                    handle_message(api, update["message"])
            except Exception as exc:  # noqa: BLE001
                print(f"Ошибка обработки update: {exc}")


if __name__ == "__main__":
    main()
