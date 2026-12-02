/**
 * 客廳場景內嵌 3D 顯示器與動態儀表板繪圖模組 (CanvasTexture)
 * 包含：
 * 1. 65 吋智慧電視大螢幕（五維度分析圖表 + 半圓錶盤 + 4-7-8 正念呼吸引導模式）
 * 2. 牆面智慧心情溫度計數位面板（即時得分、等級與關懷提示）
 * 3. 茶几互動平板螢幕（6 題填答矩陣預覽）
 * 4. 邊櫃居家環境與 Tone.js 即時音訊頻譜顯示器
 */

import * as THREE from 'three';
import { BSRS_QUESTIONS } from './bsrsData.js';

export class LivingRoomDisplays {
  constructor() {
    // 1. 智慧電視 1024 x 576
    this.tvCanvas = document.createElement('canvas');
    this.tvCanvas.width = 1024;
    this.tvCanvas.height = 576;
    this.tvCtx = this.tvCanvas.getContext('2d');
    this.tvTexture = new THREE.CanvasTexture(this.tvCanvas);
    this.tvTexture.colorSpace = THREE.SRGBColorSpace;

    // 2. 牆面溫度計數位資訊板 512 x 640
    this.wallCanvas = document.createElement('canvas');
    this.wallCanvas.width = 512;
    this.wallCanvas.height = 640;
    this.wallCtx = this.wallCanvas.getContext('2d');
    this.wallTexture = new THREE.CanvasTexture(this.wallCanvas);
    this.wallTexture.colorSpace = THREE.SRGBColorSpace;

    // 3. 茶几平板螢幕 512 x 360
    this.tabletCanvas = document.createElement('canvas');
    this.tabletCanvas.width = 512;
    this.tabletCanvas.height = 360;
    this.tabletCtx = this.tabletCanvas.getContext('2d');
    this.tabletTexture = new THREE.CanvasTexture(this.tabletCanvas);
    this.tabletTexture.colorSpace = THREE.SRGBColorSpace;

    // 4. 邊櫃環境與頻譜電子鐘 512 x 256
    this.clockCanvas = document.createElement('canvas');
    this.clockCanvas.width = 512;
    this.clockCanvas.height = 256;
    this.clockCtx = this.clockCanvas.getContext('2d');
    this.clockTexture = new THREE.CanvasTexture(this.clockCanvas);
    this.clockTexture.colorSpace = THREE.SRGBColorSpace;

    this.lastDrawTime = 0;
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  updateAll(state, elapsed) {
    // 節流至約 20 FPS 更新 CanvasTexture，兼顧流暢動畫與極佳效能
    if (elapsed - this.lastDrawTime < 0.05) return;
    this.lastDrawTime = elapsed;

    this.drawTV(state, elapsed);
    this.drawWallPanel(state, elapsed);
    this.drawTablet(state);
    this.drawClock(state, elapsed);
  }

  drawTV(state, elapsed) {
    const ctx = this.tvCtx;
    const W = this.tvCanvas.width;
    const H = this.tvCanvas.height;

    if (!state.appliances.tvOn) {
      ctx.fillStyle = '#0b1017';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.font = '600 26px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('智慧電視待機中（點擊電視即可開啟身心儀表板）', W / 2, H / 2);
      this.tvTexture.needsUpdate = true;
      return;
    }

    // 漸層深色溫潤背景
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.55, '#17253b');
    grad.addColorStop(1, '#132a2e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 頂部標題列
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    this.roundRect(ctx, 28, 22, W - 56, 66, 16);
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 28px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('🏠 居家智慧身心健康中心｜心情溫度計（BSRS-5）即時總覽', 50, 64);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '20px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'right';
    const modeLabel = state.breathing.active ? '🌿 正念呼吸練習進行中' : '📊 即時量表視覺化模式';
    ctx.fillText(modeLabel, W - 50, 63);

    // 若正念呼吸啟動中，顯示大螢幕呼吸光球引導
    if (state.breathing.active) {
      const cx = W / 2;
      const cy = H / 2 + 32;
      const radius = 85 + state.breathing.scale * 95;

      const glow = ctx.createRadialGradient(cx, cy, 20, cx, cy, radius + 60);
      glow.addColorStop(0, 'rgba(52, 211, 153, 0.85)');
      glow.addColorStop(0.6, 'rgba(56, 189, 248, 0.35)');
      glow.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 60, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 44px "Microsoft JhengHei", sans-serif';
      ctx.fillText(state.breathing.label, cx, cy - 8);

      ctx.fillStyle = '#a7f3d0';
      ctx.font = 'bold 34px "Microsoft JhengHei", sans-serif';
      ctx.fillText(`${state.breathing.secondsLeft} 秒`, cx, cy + 42);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '22px "Microsoft JhengHei", sans-serif';
      ctx.fillText('4 秒吸氣 → 7 秒屏息 → 8 秒緩慢吐氣，讓客廳的溫暖包圍您', cx, H - 36);

      this.tvTexture.needsUpdate = true;
      return;
    }

    const evalRes = state.evalResult;

    // 左欄：半圓心情溫度計錶盤
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    this.roundRect(ctx, 28, 108, 310, 440, 20);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 23px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('前 5 題總分指標', 183, 150);

    const gx = 183;
    const gy = 300;
    const gr = 105;
    // 背景弧線
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(gx, gy, gr, Math.PI, Math.PI * 2);
    ctx.stroke();

    // 分數弧線
    const ratio = Math.min(1, evalRes.mainScore / 20);
    ctx.strokeStyle = evalRes.themeColor;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, Math.PI, Math.PI + Math.PI * Math.max(0.03, ratio));
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 58px "Microsoft JhengHei", sans-serif';
    ctx.fillText(`${evalRes.mainScore}`, gx, gy - 14);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '20px "Microsoft JhengHei", sans-serif';
    ctx.fillText('/ 20 分', gx, gy + 20);

    // 狀態膠囊
    ctx.fillStyle = evalRes.themeColor;
    this.roundRect(ctx, 58, 348, 250, 48, 24);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 23px "Microsoft JhengHei", sans-serif';
    ctx.fillText(evalRes.levelTitle, gx, 380);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '19px "Microsoft JhengHei", sans-serif';
    ctx.fillText(`填答進度：${evalRes.totalAnswered} / 6 題`, gx, 438);
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText(`平靜舒適度：${evalRes.calmIndex}%`, gx, 472);

    if (evalRes.starAlert) {
      ctx.fillStyle = 'rgba(239,68,68,0.25)';
      this.roundRect(ctx, 44, 492, 278, 42, 10);
      ctx.fill();
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 18px "Microsoft JhengHei", sans-serif';
      ctx.fillText('★ 建議立即聯繫專業諮詢 / 1925', gx, 519);
    }

    // 中欄：各維度長條圖
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    this.roundRect(ctx, 356, 108, 340, 440, 20);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 23px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('各向度困擾程度（0 ~ 4）', 380, 150);

    const barColors = ['#34d399', '#84cc16', '#eab308', '#f97316', '#ef4444'];
    BSRS_QUESTIONS.forEach((q, idx) => {
      const y = 192 + idx * 58;
      const val = state.answers[q.id];
      const numVal = val !== null && val !== undefined ? val : 0;

      ctx.fillStyle = q.isStar ? '#fda4af' : '#e2e8f0';
      ctx.font = '19px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${q.number}. ${q.dimension}`, 380, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = val === null ? '#64748b' : '#ffffff';
      ctx.fillText(val === null ? '未填' : `${numVal} 分`, 672, y);

      // 長條底
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      this.roundRect(ctx, 380, y + 10, 292, 16, 8);
      ctx.fill();

      if (val !== null) {
        const w = Math.max(18, (numVal / 4) * 292);
        ctx.fillStyle = barColors[numVal] || '#38bdf8';
        this.roundRect(ctx, 380, y + 10, w, 16, 8);
        ctx.fill();
      }
    });

    // 右欄：正向行動處方與安心專線
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    this.roundRect(ctx, 714, 108, 282, 440, 20);
    ctx.fill();

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 23px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('💡 溫暖照護建議', 736, 150);

    this.wrapText(ctx, evalRes.officialAdvice, 736, 192, 238, 28, '#ffffff', 'bold 19px "Microsoft JhengHei", sans-serif');
    this.wrapText(ctx, evalRes.summary, 736, 265, 238, 26, '#cbd5e1', '18px "Microsoft JhengHei", sans-serif');

    // 底部安心資源卡
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    this.roundRect(ctx, 732, 412, 246, 118, 14);
    ctx.fill();
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 19px "Microsoft JhengHei", sans-serif';
    ctx.fillText('📞 正向支持資源', 748, 442);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '18px "Microsoft JhengHei", sans-serif';
    ctx.fillText('• 安心專線：1925 (24H)', 748, 472);
    ctx.fillText('• 生命線：1995｜張老師：1980', 748, 502);

    // 微妙動態呼吸邊框光點
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.2);
    ctx.fillStyle = `rgba(56, 189, 248, ${0.3 + pulse * 0.5})`;
    ctx.beginPath();
    ctx.arc(W - 34, 34, 6, 0, Math.PI * 2);
    ctx.fill();

    this.tvTexture.needsUpdate = true;
  }

  drawWallPanel(state, elapsed) {
    const ctx = this.wallCtx;
    const W = this.wallCanvas.width;
    const H = this.wallCanvas.height;
    const evalRes = state.evalResult;

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = evalRes.themeColor;
    ctx.lineWidth = 8;
    this.roundRect(ctx, 14, 14, W - 28, H - 28, 26);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px "Microsoft JhengHei", sans-serif';
    ctx.fillText('🌡️ 心情溫度計', W / 2, 74);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '22px "Microsoft JhengHei", sans-serif';
    ctx.fillText('簡式健康量表 BSRS-5', W / 2, 112);

    // 分數圓環
    const cx = W / 2;
    const cy = 248;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.arc(cx, cy, 94, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 12;
    ctx.strokeStyle = evalRes.themeColor;
    ctx.beginPath();
    ctx.arc(cx, cy, 94, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.06, evalRes.mainScore / 20));
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 72px "Microsoft JhengHei", sans-serif';
    ctx.fillText(`${evalRes.mainScore}`, cx, cy + 18);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '22px "Microsoft JhengHei", sans-serif';
    ctx.fillText('總分 (0-20)', cx, cy + 56);

    // 等級標示
    ctx.fillStyle = evalRes.themeColor;
    this.roundRect(ctx, 56, 372, W - 112, 60, 30);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px "Microsoft JhengHei", sans-serif';
    ctx.fillText(evalRes.levelTitle, cx, 412);

    // 分級刻度表對照
    const tiers = [
      { t: '0-5 分：一般正常範圍', c: '#34d399' },
      { t: '6-9 分：輕度（找親友談談）', c: '#eab308' },
      { t: '10-14 分：中度（專業諮詢）', c: '#f97316' },
      { t: '15 分以上：重度（醫療諮詢）', c: '#ef4444' }
    ];
    ctx.textAlign = 'left';
    ctx.font = '20px "Microsoft JhengHei", sans-serif';
    tiers.forEach((tier, i) => {
      const y = 476 + i * 34;
      ctx.fillStyle = tier.c;
      ctx.beginPath();
      ctx.arc(64, y - 7, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(tier.t, 82, y);
    });

    if (evalRes.starAlert) {
      const blink = 0.65 + 0.35 * Math.sin(elapsed * 4);
      ctx.fillStyle = `rgba(239, 68, 68, ${blink})`;
      this.roundRect(ctx, 36, 586, W - 72, 36, 10);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 19px "Microsoft JhengHei", sans-serif';
      ctx.fillText('★ 附加題 ≥ 2 分：請尋求專業醫療諮詢 (1925)', cx, 610);
    }

    this.wallTexture.needsUpdate = true;
  }

  drawTablet(state) {
    const ctx = this.tabletCtx;
    const W = this.tabletCanvas.width;
    const H = this.tabletCanvas.height;
    const evalRes = state.evalResult;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#0f766e';
    ctx.fillRect(0, 0, W, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('📋 心情溫度計互動量表平板', 22, 41);

    ctx.textAlign = 'right';
    ctx.font = '20px "Microsoft JhengHei", sans-serif';
    ctx.fillText(`${evalRes.totalAnswered}/6 已填`, W - 22, 41);

    BSRS_QUESTIONS.forEach((q, idx) => {
      const y = 96 + idx * 40;
      ctx.fillStyle = idx % 2 === 0 ? '#f1f5f9' : '#ffffff';
      ctx.fillRect(16, y - 24, W - 32, 34);

      ctx.fillStyle = q.isStar ? '#dc2626' : '#1e293b';
      ctx.font = 'bold 18px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${q.number}. ${q.dimension}`, 28, y);

      // 0~4 圓點
      for (let s = 0; s <= 4; s++) {
        const cx = 290 + s * 44;
        const selected = state.answers[q.id] === s;
        ctx.beginPath();
        ctx.arc(cx, y - 6, 13, 0, Math.PI * 2);
        ctx.fillStyle = selected ? '#0d9488' : '#e2e8f0';
        ctx.fill();
        ctx.fillStyle = selected ? '#ffffff' : '#475569';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${s}`, cx, y - 1);
      }
    });

    ctx.fillStyle = '#0f766e';
    ctx.font = 'bold 17px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('👆 點擊此平板或使用左側面板填答量表', W / 2, H - 14);

    this.tabletTexture.needsUpdate = true;
  }

  drawClock(state, elapsed) {
    const ctx = this.clockCtx;
    const W = this.clockCanvas.width;
    const H = this.clockCanvas.height;

    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    this.roundRect(ctx, 8, 8, W - 16, H - 16, 18);
    ctx.stroke();

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 54px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${hh}:${mm}:${ss}`, 28, 78);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '20px "Microsoft JhengHei", sans-serif';
    const lightNames = { day: '☀️ 晴朗暖陽', sunset: '🌇 溫馨黃昏', night: '🌙 靜謐舒眠夜' };
    ctx.fillText(`${lightNames[state.lightingMode] || '☀️ 暖陽'}｜室溫 24.5°C 濕度 52%`, 28, 118);

    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 20px "Microsoft JhengHei", sans-serif';
    ctx.fillText(`💚 客廳療癒指數：${state.evalResult.calmIndex}%`, 28, 154);

    // Tone.js 即時音訊頻譜視覺化條
    const levels = state.spectrumLevels || [];
    const barW = 22;
    const gap = 7;
    const baseX = 28;
    const baseY = H - 24;

    for (let i = 0; i < 16; i++) {
      const lv = levels[i] ?? (0.12 + 0.05 * Math.sin(elapsed * 3 + i));
      const bh = Math.max(6, lv * 64);
      const hue = 165 + i * 4;
      ctx.fillStyle = `hsl(${hue}, 78%, 58%)`;
      this.roundRect(ctx, baseX + i * (barW + gap), baseY - bh, barW, bh, 4);
      ctx.fill();
    }

    this.clockTexture.needsUpdate = true;
  }

  wrapText(ctx, text, x, y, maxWidth, lineHeight, color, font) {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = 'left';
    const chars = Array.from(text);
    let line = '';
    let curY = y;
    for (let i = 0; i < chars.length; i++) {
      const testLine = line + chars[i];
      if (ctx.measureText(testLine).width > maxWidth && line.length > 0) {
        ctx.fillText(line, x, curY);
        line = chars[i];
        curY += lineHeight;
      } else {
        line = testLine;
      }
    }
    if (line) {
      ctx.fillText(line, x, curY);
    }
  }
}
