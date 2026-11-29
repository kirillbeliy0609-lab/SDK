"""
Макет Telegram-бота для студентов, которые едут учиться за границу.

По ТЗ (образец):
- /start → 7 пунктов меню
- кликабелен только «universities database» → 3 вуза, дальше стоп
- остальные пункты — макет (кнопки видны, полезного действия нет)
"""

import asyncio
import logging

from aiogram import Bot, Dispatcher, F
from aiogram.filters import CommandStart
from aiogram.types import CallbackQuery, Message

from config import BOT_TOKEN
from keyboards import main_menu_kb, universities_kb

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

WELCOME = (
    "👋 Welcome — sample bot for students moving abroad to study.\n\n"
    "Choose a section below.\n"
    "In this mockup only «universities database» opens further."
)

UNIVERSITIES_TEXT = (
    "universities database\n\n"
    "Pick a university (mockup — selection ends here):"
)

PLACEHOLDER_ALERT = "Макет: раздел пока недоступен"
UNI_ALERT = "Макет: на этом пункте всё — дальше ничего нет"


async def cmd_start(message: Message) -> None:
    await message.answer(WELCOME, reply_markup=main_menu_kb())


async def on_universities(callback: CallbackQuery) -> None:
    await callback.answer()
    if callback.message:
        await callback.message.edit_text(
            UNIVERSITIES_TEXT,
            reply_markup=universities_kb(),
        )


async def on_back(callback: CallbackQuery) -> None:
    await callback.answer()
    if callback.message:
        await callback.message.edit_text(WELCOME, reply_markup=main_menu_kb())


async def on_placeholder(callback: CallbackQuery) -> None:
    # Кнопка выглядит нажимаемой, но это макет — как просила Рита
    await callback.answer(PLACEHOLDER_ALERT, show_alert=True)


async def on_university(callback: CallbackQuery) -> None:
    await callback.answer(UNI_ALERT, show_alert=True)


async def main() -> None:
    bot = Bot(token=BOT_TOKEN)
    dp = Dispatcher()

    dp.message.register(cmd_start, CommandStart())
    dp.callback_query.register(on_universities, F.data == "menu:universities")
    dp.callback_query.register(on_back, F.data == "menu:back")
    dp.callback_query.register(on_placeholder, F.data.startswith("menu:placeholder:"))
    dp.callback_query.register(on_university, F.data.startswith("uni:"))

    logger.info("Bot starting (polling)…")
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
