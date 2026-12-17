# Эксплуатация релиза 1.0.0

## Запуск и штатная остановка

Подготовьте `.env` по [инструкции](../README.md) и выполните команды в папке `practice-14`.

```powershell
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps
curl.exe -i http://localhost:5505/health/ready
```

Ответ `200` с полями `status: ready` и `version: 1.0.0` подтверждает готовность API и БД. Для проверки конкретного запроса используйте `.\tools\health.ps1`. При работающем Node.js на хосте общий тест выполняется через `npm.cmd run smoke`.

Чтобы выполнить тот же тест из PowerShell без локального Node.js, передайте скрипт интерпретатору в контейнере.

```powershell
Get-Content -Raw -Encoding UTF8 .\tools\smoke.mjs | docker compose exec -T api node --input-type=module
```

Штатная остановка через `docker compose down` сохраняет данные. Параметр `-v` удаляет том вместе с базой. Для локального сервера используйте Ctrl+C.

## Диагностика

| Симптом                              | Проверка                                                | Действие                                                                                              |
| ------------------------------------ | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Порт 5505 занят                      | `Get-NetTCPConnection -LocalPort 5505`                  | Завершить ранее запущенный учебный API или изменить порт в `.env`.                                    |
| API завершился на старте             | `docker compose logs --tail=30 api`                     | Найти `startup_failed`, по полю `stage` проверить настройки, доступ к БД или порт.                    |
| Процесс жив, но готовность равна 503 | `docker compose ps`, `docker compose logs --tail=30 db` | Запустить БД, дождаться `healthy`, повторить запрос готовности.                                       |
| После замены пароля нет доступа к БД | Сопоставить конфигурацию с ролью существующего тома.    | Вернуть прежний пароль или согласованно изменить пароль роли. Повторный запуск сохраняет старую роль. |
| Один из запросов завершился ошибкой  | Сопоставить `X-Request-Id` и `requestId` в журнале.     | Проверить маршрут, метод, статус и длительность. При 400 проверить входные поля.                      |

## Проверка отказа БД

Выполняйте только на своей учебной установке. Во время остановки базы прикладные запросы недоступны.

```powershell
docker compose stop db
curl.exe -i http://localhost:5505/health/live
curl.exe -i http://localhost:5505/health/ready
docker compose up -d --wait db
curl.exe -i http://localhost:5505/health/ready
```

Ожидаемая последовательность кодов HTTP — 200, 503 и 200. Если БД ещё запускается, повторите последнюю проверку после перехода в `healthy`.

## Резервное копирование и пробное восстановление

Следующие команды используют стандартные имена роли `tip_app` и базы `tip_tasks`. Архив создаётся в контейнере, затем копируется на хост в уникальный файл в папке временных данных. Перенесите его в закрытое хранилище. Дамп в Git не добавляется.

```powershell
$name = 'tip_' + [guid]::NewGuid().ToString('N')
$file = Join-Path $env:TEMP "$name.dump"
docker compose exec -T db pg_dump -U tip_app -Fc -f "/tmp/$name.dump" tip_tasks
docker compose cp "db:/tmp/$name.dump" "$file"
```

Для пробного восстановления используйте отдельную новую базу. Эти команды не заменяют исходные таблицы.

```powershell
docker compose cp "$file" "db:/tmp/$name.restore"
docker compose exec -T db createdb -U tip_app "$name"
docker compose exec -T db pg_restore --exit-on-error -U tip_app -d "$name" "/tmp/$name.restore"
docker compose exec -T db psql -U tip_app -d "$name" -c "SELECT count(*) FROM public.tasks"
```

Сверьте число строк с исходным состоянием на момент создания копии. Условие эксплуатации — локальная учебная сеть. Для внешнего доступа потребуются аутентификация, TLS и отдельная политика резервного копирования.
