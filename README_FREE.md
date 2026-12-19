# ISSA Free

免登入、無資料庫的單次使用版。模型僅保存在瀏覽器目前頁面的記憶體；JSON 匯出／匯入負責跨重新載入保存。

## 本機啟動

```sh
python3 -m venv .venv-free
. .venv-free/bin/activate
pip install -r requirements-free.txt
DJANGO_SETTINGS_MODULE=config.free_settings python manage.py runserver 0.0.0.0:8000
```

預覽：http://127.0.0.1:8000/projects/free/workspace/

正式啟動：

```sh
DJANGO_SETTINGS_MODULE=config.free_settings gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers 1 --threads 2 --timeout 30
```

健康檢查：`/healthz`

## 限制

- 不使用 SQLite、PostgreSQL、帳號、ORM 或伺服器持久化。
- 請求主體上限約 2 MB；建議模型節點／構件規模維持小型代表算例。
- 每個請求只處理單次送算，不保存跨請求模型或分析結果。
- Render Free 建議單 worker、單執行緒或低並行；長時間／高頻／大型求解可能受平台資源限制。
- 本版不提供賽事、專案、歷史、預測、反思及 Django Admin。
