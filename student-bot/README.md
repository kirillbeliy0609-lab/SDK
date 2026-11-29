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

После `/start` — **7** рабочих разделов:

1. **universities database** — карточки Oxford / Milano / Erasmus  
2. **accommodation** — жильё, депозит, red flags  
3. **list of documents** — чеклист документов  
4. **support** — куда писать за помощью  
5. **communication** — SIM, чаты, связь  
6. **local mobility** — транспорт в городе  
7. **Student Life** — клубы, адаптация, wellbeing  

Тексты лежат в `content.py` — правь там.

## Если `python` не находится

Параметры Windows → Приложения → Дополнительные параметры приложений →  
**Псевдонимы выполнения приложений** → выключи `python.exe` и `python3.exe`.  
Потом снова `START.bat`.
