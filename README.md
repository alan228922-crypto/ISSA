# ISSA

ISSA 是一套基於 Django、Django Templates、Vanilla JavaScript 與 SVG 的結構分析工作區。它保留正式版的 CAD 建模、2D Truss Mechanics 與 AV-01 工程圖核心，並提供獨立部署版本：不需要帳號、不使用資料庫、不在伺服器儲存模型或分析資料。

本分支不是另一款產品或簡化版替代介面；它與正式版共用相同核心工作區、CAD、求解器、AV-01、材料與截面概念及 UI 設計。兩條維護線的主要差異是管理／持久化方式與部署方式。

## main 與 standalone 的維護關係

- **共用核心**：CAD 互動、精確輸入與快捷鍵、幾何編輯、吸附／正交／追蹤、undo／redo、TRUSS_2D Mechanics、AV-01、模型檢查、材料、矩形／組合截面及條材管理，以及主要 UI 設計系統。
- **main**：保留完整平臺的帳號、管理、賽事／專案、資料庫持久化與既有歷史／教學流程。
- **standalone**：不需要登入、不使用資料庫，模型儲存在瀏覽器目前頁面；下載的 JSON 是使用者自行儲存的模型檔案。伺服器不儲存跨請求模型、結果或使用者資料。
- 兩條分支應透過受控方式同步 CAD、Mechanics、AV-01、材料截面與 UI 核心修正；管理、持久化與部署實作可依分支需求分離，不以本分支名稱重構完整正式版。

## 功能

- 節點、構件、支座與節點荷載建模及 CAD 編輯。
- 精確座標、Grid／Object Snap、ORTHO、Track、Dynamic Input、選取與 Undo／Redo。
- 材料、矩形截面、組合截面與條材截面指派。
- 模型檢查、TRUSS_2D 線彈性求解及既有 AV-01 分析結果呈現。
- 完整模型 JSON 匯入／匯出；匯出包含自訂材料與截面。
- 「儲存模型」會下載本機模型檔案，不代表伺服器持久化儲存。

Standalone 範圍不提供帳號、賽事／專案管理、Django Admin、預測、反思、歷史紀錄或伺服器端跨次使用資料儲存。

## 操作

1. 開啟工作區，使用節點、構件、支座及荷載工具建模。
2. 在「材料與截面」建立自訂材料、矩形截面或組合截面。
3. 指派條材材料與截面，執行「模型檢查」。
4. 透過檢查後使用「開始分析」，在分析結果與 AV-01 檢視反力、位移、軸力及變形等既有圖形。
5. 使用「儲存模型」下載完整 JSON；使用「匯入模型」載入先前匯出的檔案。

分析送算的模型快照會繫結送算資料摘要；修改目前草稿後，舊結果不應當作目前模型的有效結果。瀏覽器重新載入會清除未匯出的記憶體模型。

## 架構

- Django + Gunicorn，獨立 Free-style settings/URL configuration，不啟用帳號或資料庫應用持久化。
- Django Templates、Vanilla JavaScript、SVG 及既有正式版 static assets。
- TRUSS_2D Idealizer、Mechanics Solver 與結果後處理沿用既有模組，不重寫求解器。
- 模型僅存在於瀏覽器目前頁面的記憶體及使用者下載的 JSON；伺服器不儲存或主動記錄使用者模型內容。
- 分析請求只處理單次送算，不儲存跨請求模型或結果。

主要目錄包含 `projects/`、`modeling/`、`idealization/`、`mechanics/`、`analysis/`、`templates/`、`projects/static/`及獨立 settings／URL／WSGI 配置。

## 本機啟動

系統需求：Python 3.12+、pip、現代桌面瀏覽器。

```bash
cd ~/Documents/developement/ISSA-free
python3 -m venv .venv-free
source .venv-free/bin/activate
python -m pip install -r requirements-free.txt
DJANGO_SETTINGS_MODULE=config.free_settings gunicorn config.wsgi:application \
  --bind 0.0.0.0:8000 --workers 1 --threads 2 --timeout 30
```

預覽：<http://127.0.0.1:8000/>；健康檢查：<http://127.0.0.1:8000/healthz>。

亦可使用 Django 開發伺服器：

```bash
DJANGO_SETTINGS_MODULE=config.free_settings python manage.py runserver 0.0.0.0:8000
```

## Render 部署

本分支保留 Django + Gunicorn 架構，可使用根目錄 `render.yaml` 建立名為 `issa` 的 Python Free Web Service。公開入口繫結 `0.0.0.0:$PORT`，健康檔案路徑為 `/healthz`，啟動設定使用獨立 settings 與 `requirements-free.txt`。

部署前確認：

- 不需要或未配置資料庫持久化；不要加入 SQLite／PostgreSQL 資料儲存依賴。
- 靜態資產可由服務公開取得，部署環境需安裝所有相依套件。
- Gunicorn 建議單 worker、低並發；請依平臺資源調整，不宣稱超出 Free plan 的容量。
- 請求上限約 2 MB；送算限制目前為最多 500 節點／1000 構件，分析頻率限制為每 IP 每分鐘 30 次。
- 不儲存、記錄或以服務日誌持久化使用者模型內容。

## 力學限制

核心求解範圍為 2D、線彈性、小位移、鉸接軸力桿件的 TRUSS_2D。輸入／輸出單位沿用既有模型（mm／N／MPa／g）。不提供完整 Frame、3D FEM、彎矩／剪力、非線性、屈曲破壞、自動最佳化或工程安全認證。支座約束、節點連線、構件完整性與幾何／數值診斷仍受既有 TRUSS_2D solver contract 限制。

分析結果不能取代正式工程設計審查；高複雜度模型、平臺資源或平臺超時可能導致送算失敗或需縮小規模。

## 維護與交付邊界

- 不為命名改動而重構內部模組。
- 不以簡易替代介面冒充正式 CAD、求解或 AV-01。
- 不新增跨版本、跨請求或伺服器持久化資料功能。
- 此分支名稱僅表示獨立部署維護線，不是對外產品名稱或介面版本標籤。
