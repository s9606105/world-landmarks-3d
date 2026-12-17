# 世界景點 3D · World Landmarks 3D

用程式碼重建的世界著名景點，依國家瀏覽。所有幾何與材質都在瀏覽器中以程式產生（Three.js），沒有使用任何外部 3D 模型、貼圖或照片。

**線上版：** https://s9606105.github.io/world-landmarks-3d/

## 特色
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
每個景點是 `src/landmarks/<id>.js` 的一個模組，匯出 `build()` 回傳 `THREE.Group`；資料與說明在 `src/data/landmarks.js`。推上 `main` 後由 GitHub Actions 自動部署到 GitHub Pages。

## 說明
模型追求比例與特徵正確，屬於程式建模的風格化重建，不是照片級掃描。
