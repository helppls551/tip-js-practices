# Демонстрация релиза 1.0.0

## План на девять минут

| Время   | Действие                                                                             | Ожидаемый результат                                                                    |
| ------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| 0–1 мин | Показать версию в `package.json`, Dockerfile и Compose.                              | Express передаёт запросы в PostgreSQL. Внешний порт есть только у API.                 |
| 1–2 мин | Проверить `docker compose ps` и `/health/ready`.                                     | Два работающих сервиса и версия 1.0.0.                                                 |
| 2–5 мин | Создать задачу, изменить приоритет, отфильтровать список и отправить неверный PATCH. | Коды 201, 200, 200 и 400. В списке видна изменённая задача.                            |
| 5–6 мин | Перезапустить API, запросить задачу по id.                                           | Идентификатор и приоритет сохранены.                                                   |
| 6–7 мин | Выполнить `.\tools\health.ps1`.                                                      | Ответ и запись в журнале связаны одним идентификатором.                                |
| 7–8 мин | Показать тесты и конфигурацию GitHub Actions.                                        | CI использует ту же команду `release:check` и проверяет собранный образ.               |
| 8–9 мин | Запустить тест варианта 3 и показать код `/health/ready`.                            | При зависшем `ping` возвращается 503. Ограничение ожидания не отменяет сам SQL-запрос. |

## Команды в PowerShell

Подготовьте `.env` по [инструкции](../README.md). До показа выполните `docker compose up --build -d --wait` в папке `practice-14`. Для проверки данных ниже используется задача, созданная в ходе демонстрации.

```powershell
docker compose ps
$base = 'http://localhost:5505'
Invoke-RestMethod "$base/health/ready"

$uri = "$base/api/tasks"
$json = 'application/json'
$task = @{ title = 'Release 1.0.0'; priority = 'high'; categoryId = 2 } | ConvertTo-Json
$created = Invoke-WebRequest -UseBasicParsing -Method Post -Uri $uri -ContentType $json -Body $task
$created.StatusCode
$id = ($created.Content | ConvertFrom-Json).data.id
$updated = Invoke-WebRequest -UseBasicParsing -Method Patch -Uri "$uri/$id" -ContentType $json -Body '{"priority":"low"}'
$updated.StatusCode
(Invoke-RestMethod "${uri}?priority=low").data | Where-Object id -eq $id

try {
    Invoke-RestMethod -Method Patch -Uri "$uri/$id" -ContentType $json -Body '{"priority":"bad"}'
} catch {
    [int]$_.Exception.Response.StatusCode
}

docker compose restart api
curl.exe --retry 10 --retry-connrefused --retry-delay 1 -fsS "$uri/$id"
.\tools\health.ps1
```

В последнем ответе о задаче должны сохраниться исходный `id` и приоритет `low`. Неверный PATCH отклоняется до выполнения SQL. В журнале запроса состояния сравните `requestId` с заголовком `X-Request-Id`.

## Запасной сценарий

Если реестр контейнеров недоступен, запустите уже собранные образы командой `docker compose up --no-build --pull never -d --wait`. При отсутствии образов используйте [локальный запуск](../README.md) с отдельной учебной PostgreSQL. В другом терминале выполните команды ниже после `npm.cmd ci`.

```powershell
npm.cmd run smoke
node --test --test-name-pattern="вариант 3" tests/integration/health.test.js
npm.cmd run quality
```

Результат локального прогона для сверки — 60 успешных тестов без БД, 3 с PostgreSQL и 0 сбоев. [Сводка покрытия](../README.md#результаты-проверок) приведена в отчёте. Проверку отказа СУБД и восстановления готовности можно повторить по [эксплуатационной памятке](OPERATIONS.md).
