# Student abroad — Telegram bot (mockup)

Образец бота для студентов, которые едут учиться за границу.

## Запуск на Windows (самый простой способ)

1. Установи [Python 3.12](https://www.python.org/downloads/windows/)  
   **обязательно** галочка **Add python.exe to PATH**.
2. В папке `student-bot` дважды кликни **`START.bat`**.
3. Если попросит — вставь токен от [@BotFather](https://t.me/BotFather) в `.env`.
4. В Telegram напиши боту `/start`.  
   Окно `START.bat` не закрывай.

`pip` и Rust **не нужны** — бот на чистом Python.

## Что умеет

После `/start` — **7** пунктов. Кликабелен только **universities database**  
(Oxford / Polytechnic de Milano / Erasmus). Остальное — макет.

## Если `python` не находится

Параметры Windows → Приложения → Дополнительные параметры приложений →  
**Псевдонимы выполнения приложений** → выключи `python.exe` и `python3.exe`.  
Потом снова `START.bat`.
