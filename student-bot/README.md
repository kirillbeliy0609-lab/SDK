# Student abroad — Telegram bot (mockup)

Образец бота для студентов, которые приезжают учиться в другую страну.

По переписке с Ритой: это **макет / сэмпл**, не полный продукт.

## Что умеет

После `/start` — **7** пунктов:

| # | Пункт | Поведение |
|---|--------|-----------|
| 1 | universities database | Открывает 3 вуза |
| 2 | accommodation | Макет (alert) |
| 3 | list of documents | Макет |
| 4 | support | Макет |
| 5 | communication | Макет |
| 6 | local mobility | Макет |
| 7 | Student Life | Макет |

Вузы (дальше клик только показывает, что макет закончен):

- University of Oxford
- Polytechnic de Milano
- Erasmus University Rotterdam

В Telegram нельзя сделать кнопку «совсем ненажимаемой», поэтому макетные пункты отвечают всплывающим «Макет: раздел пока недоступен».

## Запуск

1. Создай бота у [@BotFather](https://t.me/BotFather), скопируй токен.
2. По желанию поставь аватар бота (иконка приложения, о которой писала Рита) — в BotFather → Edit Bot → Edit Botpic.
3. В этой папке:

```bash
cd student-bot
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# впиши BOT_TOKEN в .env
python bot.py
```

Бот работает на long polling. Оставь процесс запущенным и напиши боту `/start` в Telegram.

## Структура

- `bot.py` — хендлеры
- `keyboards.py` — кнопки меню
- `config.py` — токен из `.env`
