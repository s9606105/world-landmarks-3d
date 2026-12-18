# 世界景點 3D · World Landmarks 3D

用程式碼重建的世界著名景點，依國家或世界地圖瀏覽。景點本體的幾何與材質都在瀏覽器中以程式產生（Three.js），沒有使用任何外部 3D 模型、貼圖或照片；周邊街區與地形來自開放資料（見下方〈資料來源與授權〉）。

**線上版：** https://s9606105.github.io/world-landmarks-3d/

## 特色
- 首頁是世界地圖（MapLibre GL 地球），51 個景點依真實經緯度標示，點圖釘飛入 3D 場景
- 景點周邊約 1 km 的真實建築與道路（OpenStreetMap），程式產生立面、窗戶與夜間燈光；OSM 資料稀疏處以合理街區補齊
- 富士山、馬丘比丘、南山首爾塔、長城使用真實數值地形（DEM）
- 國家下拉選單、景點選單與左右切換；網址可直接分享（例如 `#/tw/taipei-101`）
- 依公開資料的真實尺寸建模（1 單位 = 1 公尺）
- 物理材質（PBR）、大氣散射天空與雲、柔和陰影、環境光遮蔽（GTAO）、夜間燈光與光暈
- 時間滑桿（日出、白天、黃昏、夜晚）、自動旋轉、1.75 m 人物比例、截圖
- 畫質自動調整（手機與電腦皆可瀏覽）

## 開發
```bash
npm install
npm run dev      # 本機開發
npm run build    # 產生 dist/
```
OSM 與地形資料在建置時預先抓好存成靜態檔（`public/osm/`、`public/dem/`），執行時不呼叫任何外部資料 API：
```bash
node scripts/fetch-osm.mjs taipei-101 eiffel-tower   # 由 GitHub Actions 的「OSM data」工作流程執行（Overpass）
node scripts/fetch-dem.mjs mount-fuji               # Terrarium 高程圖磚
```
每個景點是 `src/landmarks/<id>.js` 的一個模組，匯出 `build()` 回傳 `THREE.Group`；資料與說明在 `src/data/landmarks.js`。推上 `main` 後由 GitHub Actions 自動部署到 GitHub Pages。

## 說明
模型追求比例與特徵正確，屬於程式建模的風格化重建，不是照片級掃描。

## 資料來源與授權
- **周邊建築與道路**：© [OpenStreetMap](https://www.openstreetmap.org/copyright) 貢獻者，以 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/) 授權。`public/osm/*.json` 是由 OSM 衍生的資料庫，同樣以 ODbL 提供。
- **世界地圖底圖**：[OpenFreeMap](https://openfreemap.org/)，資料 © OpenStreetMap 貢獻者；地圖上有對應的版權標示。
- **地形高程**：Mapzen Terrarium 高程圖磚（AWS Open Data「Terrain Tiles」），來源包含 SRTM、GMTED、ETOPO1 等公共資料，依其各自條款標示。
- 本專案程式碼本身沒有使用第三方 3D 模型、貼圖或照片。
