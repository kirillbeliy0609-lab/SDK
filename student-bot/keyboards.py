"""Клавиатуры макета: кликабелен только universities database."""

from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup
from aiogram.utils.keyboard import InlineKeyboardBuilder

# Главное меню (7 пунктов по ТЗ Риты)
MAIN_MENU = [
    ("universities database", "menu:universities"),
    ("accommodation", "menu:placeholder:accommodation"),
    ("list of documents", "menu:placeholder:documents"),
    ("support", "menu:placeholder:support"),
    ("communication", "menu:placeholder:communication"),
    ("local mobility", "menu:placeholder:mobility"),
    ("Student Life", "menu:placeholder:student_life"),
]

UNIVERSITIES = [
    ("University of Oxford", "uni:oxford"),
    ("Polytechnic de Milano", "uni:milano"),
    ("Erasmus University Rotterdam", "uni:erasmus"),
]


def main_menu_kb() -> InlineKeyboardMarkup:
    builder = InlineKeyboardBuilder()
    for title, callback in MAIN_MENU:
        builder.row(InlineKeyboardButton(text=title, callback_data=callback))
    return builder.as_markup()


def universities_kb() -> InlineKeyboardMarkup:
    builder = InlineKeyboardBuilder()
    for title, callback in UNIVERSITIES:
        builder.row(InlineKeyboardButton(text=title, callback_data=callback))
    builder.row(InlineKeyboardButton(text="← Back", callback_data="menu:back"))
    return builder.as_markup()
