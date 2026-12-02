/**
 * 主應用控制器：整合心情溫度計（BSRS-5）互動儀表板、Three.js 3D 溫馨客廳場景與 Tone.js 療癒音訊
 */

import {
  BSRS_QUESTIONS,
  SCORE_LABELS,
  SUPPORT_RESOURCES,
  POSITIVE_CARDS,
  evaluateBSRS
} from './bsrsData.js';
import { LivingRoomAudio } from './audio.js';
import { LivingRoomDisplays } from './displays3d.js';
import { LivingRoomScene } from './scene3d.js';

// 全域應用狀態
const appState = {
  answers: {
    q1: 0,
    q2: 1,
    q3: 0,
    q4: 0,
    q5: 0,
    q6: 0
  },
  evalResult: null,
  lightingMode: 'day',
  appliances: {
    tvOn: true,
    fanOn: true,
    diffuserOn: true,
    vacuumOn: true,
    vinylOn: false,
    curtainsOpen: true,
    floorLampOn: true
  },
  breathing: {
    active: false,
    phase: 'inhale', // 'inhale' (4s) | 'hold' (7s) | 'exhale' (8s)
    label: '緩慢吸氣',
    secondsLeft: 4,
    scale: 0.2,
    timerId: null
  },
  spectrumLevels: [],
  quoteIndex: 0
};

appState.evalResult = evaluateBSRS(appState.answers);

const audio = new LivingRoomAudio();
const displays = new LivingRoomDisplays();
const container = document.getElementById('canvas-container');
const tooltipEl = document.getElementById('hover-tooltip');

const scene3d = new LivingRoomScene(container, displays, {
  onHover: (meta, x, y) => {
    if (!meta) {
      tooltipEl.style.display = 'none';
      return;
    }
    tooltipEl.textContent = meta.label;
    tooltipEl.style.left = `${x}px`;
    tooltipEl.style.top = `${y}px`;
    tooltipEl.style.display = 'block';
  },
  onHoverMove: (x, y) => {
    tooltipEl.style.left = `${x}px`;
    tooltipEl.style.top = `${y}px`;
  },
  onObjectClick: (meta) => handleSceneObjectClick(meta)
});

// ==================== 渲染左側心情溫度計量表與資源 ====================

function renderQuestionsUI() {
  const wrap = document.getElementById('questions-container');
  wrap.innerHTML = '';

  BSRS_QUESTIONS.forEach((q) => {
    const card = document.createElement('div');
    card.className = `q-card ${q.isStar ? 'star-question' : ''}`;

    const selectedVal = appState.answers[q.id];

    const titleDiv = document.createElement('div');
    titleDiv.className = 'q-title';
    titleDiv.innerHTML = `
      <span>${q.number}. ${q.text}</span>
      <span class="q-dim-tag">${q.dimension}</span>
    `;

    const optsDiv = document.createElement('div');
    optsDiv.className = 'score-options';

    SCORE_LABELS.forEach((sl) => {
      const btn = document.createElement('button');
      const isSelected = selectedVal === sl.value;
      btn.className = `score-btn ${isSelected ? 'selected' : ''}`;
      if (isSelected) {
        btn.style.background = sl.color;
      }
      btn.innerHTML = `
        <span class="num">${sl.value}</span>
        <span class="lbl">${sl.label}</span>
      `;
      btn.addEventListener('click', () => {
        selectAnswer(q.id, sl.value);
      });
      optsDiv.appendChild(btn);
    });

    card.appendChild(titleDiv);
    card.appendChild(optsDiv);
    wrap.appendChild(card);
  });
}

function renderResourcesUI() {
  const listEl = document.getElementById('resources-list');
  listEl.innerHTML = '';
  SUPPORT_RESOURCES.forEach((res) => {
    const row = document.createElement('div');
    row.className = 'resource-item';
    const isPhoneNum = /^\d+$/.test(res.phone);
    row.innerHTML = `
      <div>
        <div class="res-name">${res.name} <small style="color:#34d399;">[${res.badge}]</small></div>
        <div class="res-note">${res.note}</div>
      </div>
      ${
        isPhoneNum
          ? `<a class="res-phone" href="tel:${res.phone}" title="撥打 ${res.name}">📞 ${res.phone}</a>`
          : `<span class="res-phone">${res.phone}</span>`
      }
    `;
    listEl.appendChild(row);
  });
}

function updateDashboardUI() {
  appState.evalResult = evaluateBSRS(appState.answers);
  const res = appState.evalResult;

  const scoreEl = document.getElementById('ui-main-score');
  const badgeEl = document.getElementById('ui-level-badge');
  const fillEl = document.getElementById('ui-thermo-fill');

  scoreEl.textContent = res.mainScore;
  scoreEl.style.color = res.themeColor;

  badgeEl.textContent = `${res.levelTitle}（${res.rangeText}）`;
  badgeEl.style.background = res.themeColor;

  const pct = Math.max(6, Math.min(100, (res.mainScore / 20) * 100));
  fillEl.style.width = `${pct}%`;
  fillEl.style.background = res.themeColor;

  // ★ 附加題 ≥ 2 分特別關懷提醒
  const starCard = document.getElementById('star-alert-card');
  if (res.starAlert) {
    starCard.classList.add('visible');
  } else {
    starCard.classList.remove('visible');
  }

  // 正向處方回饋更新
  document.getElementById('ui-official-advice').textContent = `📌 量表指引：${res.officialAdvice}`;
  document.getElementById('ui-feedback-summary').textContent = res.summary;

  const stepsUl = document.getElementById('ui-action-steps');
  stepsUl.innerHTML = res.actionSteps.map((s) => `<li>${s}</li>`).join('');

  const topConcernsDiv = document.getElementById('ui-top-concerns');
  if (res.topConcerns.length > 0) {
    const top = res.topConcerns[0];
    topConcernsDiv.innerHTML = `
      <div style="background:rgba(255,255,255,0.06); padding:9px 11px; border-radius:10px; font-size:12px; color:#fde68a; margin-bottom:8px;">
        <strong>🎯 針對「${top.dimension}」的貼心微練習：</strong><br/>
        <span style="color:#f8fafc;">${top.tip}</span>
      </div>
    `;
  } else {
    topConcernsDiv.innerHTML = '';
  }
}

async function selectAnswer(qId, scoreVal) {
  appState.answers[qId] = scoreVal;
  audio.playScoreSelect(scoreVal);
  renderQuestionsUI();
  updateDashboardUI();

  // 若附加題勾選 ≥ 2 分，陪伴師主動送上溫暖關懷對話
  if (qId === 'q6' && scoreVal >= 2) {
    scene3d.triggerCounselorWave();
    showCharacterDialog(
      '🧑‍⚕️',
      '暖心陪伴師 林老師',
      appState.evalResult.companionSpeech
    );
  }
}

// ==================== 人物對話泡泡與正念呼吸控制 ====================

function showCharacterDialog(avatar, speaker, message) {
  const box = document.getElementById('character-dialog');
  document.getElementById('dialog-avatar').textContent = avatar;
  document.getElementById('dialog-speaker-name').textContent = speaker;
  document.getElementById('dialog-text').textContent = message;
  box.classList.add('visible');
}

function hideCharacterDialog() {
  document.getElementById('character-dialog').classList.remove('visible');
}

function toggleBreathingExercise() {
  const btnTop = document.getElementById('btn-open-breathing');
  const btnDialog = document.getElementById('dialog-breath-btn');

  if (appState.breathing.active) {
    appState.breathing.active = false;
    if (appState.breathing.timerId) clearInterval(appState.breathing.timerId);
    btnTop.textContent = '🌬️ 4-7-8 呼吸放鬆';
    btnDialog.textContent = '🌬️ 跟著電視做 4-7-8 深呼吸';
    showCharacterDialog(
      '🧑‍⚕️',
      '暖心陪伴師 林老師',
      '做完深呼吸之後，肩膀是不是感覺鬆開了一些呢？隨時覺得緊繃都可以再開啟呼吸引導喔！'
    );
    return;
  }

  // 啟動呼吸練習：自動開啟電視與香氛機，並將鏡頭帶向大螢幕
  appState.appliances.tvOn = true;
  appState.appliances.diffuserOn = true;
  audio.updateDiffuserSound(true);
  syncApplianceButtonsUI();
  scene3d.flyToPreset('tv');

  appState.breathing.active = true;
  appState.breathing.phase = 'inhale';
  appState.breathing.label = '鼻吸氣（感受溫暖空氣）';
  appState.breathing.secondsLeft = 4;
  appState.breathing.scale = 0.25;
  audio.playBreathCue('inhale');

  btnTop.textContent = '⏹️ 結束呼吸練習';
  btnDialog.textContent = '⏹️ 結束呼吸練習';

  showCharacterDialog(
    '🌬️',
    '正念呼吸放鬆引導（請看客廳大電視）',
    '我們一起跟著電視上的光球做 4-7-8 放鬆呼吸：吸氣 4 秒 → 屏息 7 秒 → 緩慢吐氣 8 秒，水氧香氛機已為您同步開啟。'
  );

  if (appState.breathing.timerId) clearInterval(appState.breathing.timerId);
  appState.breathing.timerId = setInterval(() => {
    if (!appState.breathing.active) return;
    appState.breathing.secondsLeft -= 1;

    if (appState.breathing.phase === 'inhale') {
      appState.breathing.scale = 0.25 + ((4 - appState.breathing.secondsLeft) / 4) * 0.75;
      if (appState.breathing.secondsLeft <= 0) {
        appState.breathing.phase = 'hold';
        appState.breathing.label = '輕柔屏息（停留放鬆）';
        appState.breathing.secondsLeft = 7;
        appState.breathing.scale = 1.0;
        audio.playBreathCue('hold');
      }
    } else if (appState.breathing.phase === 'hold') {
      appState.breathing.scale = 1.0;
      if (appState.breathing.secondsLeft <= 0) {
        appState.breathing.phase = 'exhale';
        appState.breathing.label = '嘴慢吐氣（卸下緊繃）';
        appState.breathing.secondsLeft = 8;
        audio.playBreathCue('exhale');
      }
    } else if (appState.breathing.phase === 'exhale') {
      appState.breathing.scale = Math.max(0.2, (appState.breathing.secondsLeft / 8) * 1.0);
      if (appState.breathing.secondsLeft <= 0) {
        appState.breathing.phase = 'inhale';
        appState.breathing.label = '鼻吸氣（感受溫暖空氣）';
        appState.breathing.secondsLeft = 4;
        appState.breathing.scale = 0.25;
        audio.playBreathCue('inhale');
      }
    }
  }, 1000);
}

// ==================== 3D 客廳場景物件點擊互動處理 ====================

function syncApplianceButtonsUI() {
  const stateLabels = {
    fanOn: ['已關閉', '運轉中'],
    diffuserOn: ['待機中', '噴霧舒緩中'],
    vacuumOn: ['待機休息', '巡航清掃中'],
    vinylOn: ['待機（點擊播放）', '黑膠旋律播放中'],
    curtainsOpen: ['已拉上遮光', '已拉開迎光'],
    floorLampOn: ['已熄燈', '暖光開啟']
  };

  document.querySelectorAll('.app-toggle').forEach((btn) => {
    const key = btn.dataset.app;
    const isOn = !!appState.appliances[key];
    btn.classList.toggle('on', isOn);
    const stSpan = btn.querySelector('.app-state');
    if (stSpan && stateLabels[key]) {
      stSpan.textContent = stateLabels[key][isOn ? 1 : 0];
    }
  });
}

async function toggleAppliance(key) {
  appState.appliances[key] = !appState.appliances[key];
  audio.playChime('switch');

  if (key === 'vinylOn') {
    await audio.ensureStarted();
    updateAudioButtonUI();
    audio.setVinylPlaying(appState.appliances.vinylOn);
  }
  if (key === 'diffuserOn') {
    audio.updateDiffuserSound(appState.appliances.diffuserOn);
  }
  syncApplianceButtonsUI();
}

function handleSceneObjectClick(meta) {
  switch (meta.type) {
    case 'tv':
      scene3d.flyToPreset('tv');
      audio.playChime('click');
      break;
    case 'wallThermo':
      scene3d.flyToPreset('thermometer');
      audio.playChime('click');
      showCharacterDialog(
        '🌡️',
        '牆面立體心情溫度計',
        `目前您的前 5 題總分為 ${appState.evalResult.mainScore} 分（${appState.evalResult.levelTitle}）。${appState.evalResult.officialAdvice}`
      );
      break;
    case 'tablet':
      scene3d.flyToPreset('tablet');
      openLeftPanel();
      audio.playChime('click');
      break;
    case 'fan':
      toggleAppliance('fanOn');
      break;
    case 'diffuser':
      toggleAppliance('diffuserOn');
      break;
    case 'vacuum':
      toggleAppliance('vacuumOn');
      break;
    case 'vinyl':
      toggleAppliance('vinylOn');
      break;
    case 'curtain':
      toggleAppliance('curtainsOpen');
      break;
    case 'floorLamp':
      toggleAppliance('floorLampOn');
      break;
    case 'clock': {
      const modes = ['day', 'sunset', 'night'];
      const next = modes[(modes.indexOf(appState.lightingMode) + 1) % modes.length];
      setLighting(next);
      break;
    }
    case 'poster':
      drawPositiveQuote();
      break;
    case 'pillow':
      audio.playChime('pet');
      showCharacterDialog(
        '🛋️',
        '溫暖減壓抱枕',
        '抱緊柔軟的靠枕深呼吸一下吧！讓緊繃的肩膀慢慢沉進沙發裡，在這個客廳你可以完全放鬆。'
      );
      break;
    case 'characterCounselor':
      scene3d.flyToPreset('counselor');
      scene3d.triggerCounselorWave();
      audio.playChime('complete');
      showCharacterDialog('🧑‍⚕️', '暖心陪伴師 林老師', appState.evalResult.companionSpeech);
      break;
    case 'characterUser': {
      audio.playChime('click');
      const calm = appState.evalResult.calmIndex;
      const userText =
        appState.evalResult.mainScore <= 5
          ? `「最近在客廳聽聽音樂、規律生活，覺得心裡很踏實平靜（平靜度 ${calm}%）！」`
          : `「最近確實有些事情讓我煩心（心情溫度 ${appState.evalResult.mainScore} 分），幸好有停下來檢測心情，也知道可以找林老師或親友聊聊。」`;
      showCharacterDialog('🙋', '小安（自我探索視角）', userText);
      break;
    }
    case 'pet':
      audio.playChime('pet');
      showCharacterDialog(
        '🐕',
        '療癒柴犬「暖暖」',
        '汪嗚～！（暖暖開心地搖著尾巴蹭蹭你的手，傳遞滿滿的無條件陪伴與溫暖能量💛）'
      );
      break;
    default:
      break;
  }
}

// ==================== UI 按鈕事件綁定 ====================

function openLeftPanel() {
  document.getElementById('left-panel').classList.remove('collapsed');
  document.getElementById('reopen-left').classList.remove('visible');
}

function closeLeftPanel() {
  document.getElementById('left-panel').classList.add('collapsed');
  document.getElementById('reopen-left').classList.add('visible');
}

function openRightPanel() {
  document.getElementById('right-panel').classList.remove('collapsed');
  document.getElementById('reopen-right').classList.remove('visible');
}

function closeRightPanel() {
  document.getElementById('right-panel').classList.add('collapsed');
  document.getElementById('reopen-right').classList.add('visible');
}

function updateAudioButtonUI() {
  const btn = document.getElementById('btn-toggle-audio');
  if (audio.enabled) {
    btn.textContent = '🔊 療癒音訊播放中';
    btn.classList.add('active');
  } else {
    btn.textContent = '🔇 開啟療癒音效';
    btn.classList.remove('active');
  }
}

function setLighting(mode) {
  appState.lightingMode = mode;
  scene3d.setLightingMode(mode);
  audio.playChime('switch');
  document.querySelectorAll('#lighting-selector .seg-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.light === mode);
  });
}

function drawPositiveQuote() {
  appState.quoteIndex = (appState.quoteIndex + 1) % POSITIVE_CARDS.length;
  audio.playChime('complete');
  showCharacterDialog('✨', '今日正向心情小卡', POSITIVE_CARDS[appState.quoteIndex]);
}

function bindUIEvents() {
  // 鏡頭快捷按鈕（含回到全景）
  document.querySelectorAll('[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetCam = btn.dataset.cam;
      scene3d.flyToPreset(targetCam);
      audio.playChime('click');
      // 窄螢幕／手機版切換視角時自動收起抽屜，讓使用者完整欣賞 3D 畫面
      if (window.innerWidth <= 900) {
        closeLeftPanel();
        closeRightPanel();
      }
    });
  });

  // 音訊開關
  document.getElementById('btn-toggle-audio').addEventListener('click', async () => {
    await audio.toggleAudio();
    audio.updateDiffuserSound(appState.appliances.diffuserOn);
    updateAudioButtonUI();
  });

  // 正念呼吸按鈕
  document.getElementById('btn-open-breathing').addEventListener('click', async () => {
    await audio.ensureStarted();
    updateAudioButtonUI();
    if (window.innerWidth <= 900) {
      closeLeftPanel();
      closeRightPanel();
    }
    toggleBreathingExercise();
  });
  document.getElementById('dialog-breath-btn').addEventListener('click', async () => {
    await audio.ensureStarted();
    updateAudioButtonUI();
    if (window.innerWidth <= 900) {
      closeLeftPanel();
      closeRightPanel();
    }
    toggleBreathingExercise();
  });

  // 抽屜收合展開（RWD 小螢幕互斥展開避免重疊）
  document.getElementById('close-left').addEventListener('click', closeLeftPanel);
  document.getElementById('reopen-left').addEventListener('click', () => {
    if (window.innerWidth <= 900) closeRightPanel();
    openLeftPanel();
  });

  document.getElementById('close-right').addEventListener('click', closeRightPanel);
  document.getElementById('reopen-right').addEventListener('click', () => {
    if (window.innerWidth <= 900) closeLeftPanel();
    openRightPanel();
  });

  // 光影模式切換
  document.querySelectorAll('#lighting-selector .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => setLighting(btn.dataset.light));
  });

  // 音樂氛圍切換
  document.querySelectorAll('#music-selector .seg-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await audio.ensureStarted();
      updateAudioButtonUI();
      audio.setMoodPreset(btn.dataset.mood);
      document.querySelectorAll('#music-selector .seg-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
    });
  });

  // 家電按鈕
  document.querySelectorAll('.app-toggle').forEach((btn) => {
    btn.addEventListener('click', () => toggleAppliance(btn.dataset.app));
  });

  // 人物與鼓勵互動按鈕
  const triggerCounselorTalk = () => {
    scene3d.flyToPreset('counselor');
    scene3d.triggerCounselorWave();
    audio.playChime('complete');
    showCharacterDialog('🧑‍⚕️', '暖心陪伴師 林老師', appState.evalResult.companionSpeech);
  };
  document.getElementById('btn-talk-counselor').addEventListener('click', triggerCounselorTalk);
  document.getElementById('btn-interact-counselor').addEventListener('click', triggerCounselorTalk);

  document.getElementById('btn-interact-user').addEventListener('click', () => {
    handleSceneObjectClick({ type: 'characterUser' });
  });

  document.getElementById('btn-interact-pet').addEventListener('click', () => {
    scene3d.characters.pet.jumpTimer = scene3d.clock.getElapsedTime();
    handleSceneObjectClick({ type: 'pet' });
  });

  document.getElementById('btn-positive-quote').addEventListener('click', drawPositiveQuote);
  document.getElementById('dialog-quote-btn').addEventListener('click', drawPositiveQuote);
  document.getElementById('dialog-close').addEventListener('click', hideCharacterDialog);

  // 重新測量歸零
  document.getElementById('btn-reset-quiz').addEventListener('click', () => {
    Object.keys(appState.answers).forEach((k) => {
      appState.answers[k] = 0;
    });
    audio.playChime('switch');
    renderQuestionsUI();
    updateDashboardUI();
    showCharacterDialog(
      '🔄',
      '量表已重設',
      '已為您重設所有題目，請回想最近一星期（包含今天）的真實感受，重新點選 0 ～ 4 分進行測量。'
    );
  });

  // 原版量表圖卡彈窗
  const sheetModal = document.getElementById('sheet-modal');
  document.getElementById('btn-show-sheet').addEventListener('click', () => {
    sheetModal.classList.add('visible');
  });
  document.getElementById('close-modal').addEventListener('click', () => {
    sheetModal.classList.remove('visible');
  });
  sheetModal.addEventListener('click', (e) => {
    if (e.target === sheetModal) sheetModal.classList.remove('visible');
  });
}

// ==================== PWA 離線註冊、安裝提示與網路狀態管理 ====================

let deferredInstallPrompt = null;

function setupPWA() {
  const installBtn = document.getElementById('btn-install-pwa');
  const offlineBadge = document.getElementById('offline-badge');

  // 1. 註冊 Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { scope: './' })
        .catch((err) => console.warn('Service Worker 註冊略過:', err));
    });
  }

  // 2. 若已處於 Standalone PWA 模式，隱藏安裝按鈕
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isStandalone && installBtn) {
    installBtn.style.display = 'none';
  }

  // 3. 攔截瀏覽器原生安裝事件
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (installBtn) {
      installBtn.classList.add('ready');
      installBtn.textContent = '📲 立即安裝 App';
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (installBtn) installBtn.style.display = 'none';
    showCharacterDialog('🎉', 'PWA 安裝成功', '「心情溫度計 3D 溫馨客廳」已加入您的裝置桌面，隨時離線也能打開關心身心狀態！');
  });

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      audio.playChime('click');
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        installBtn.classList.remove('ready');
      } else {
        showCharacterDialog(
          '📲',
          '安裝為桌面／手機應用程式 (PWA)',
          '• iOS Safari：點擊瀏覽器下方「分享」按鈕，選擇「加入主畫面」。\n• Chrome / Edge：點擊網址列右側的「安裝圖示」或選單中的「安裝應用程式」，即可全螢幕離線使用！'
        );
      }
    });
  }

  // 4. 離線／連線狀態即時提示
  const syncOnlineStatus = () => {
    if (offlineBadge) {
      offlineBadge.hidden = navigator.onLine;
    }
  };
  window.addEventListener('online', syncOnlineStatus);
  window.addEventListener('offline', syncOnlineStatus);
  syncOnlineStatus();
}

// ==================== 初始化與動畫主迴圈 ====================

function syncTopHudOffset() {
  const topHud = document.querySelector('.top-hud');
  if (!topHud) return;
  const rect = topHud.getBoundingClientRect();
  document.documentElement.style.setProperty('--top-hud-offset', `${Math.round(rect.bottom + 10)}px`);
}

function initApp() {
  renderQuestionsUI();
  renderResourcesUI();
  updateDashboardUI();
  syncApplianceButtonsUI();
  bindUIEvents();
  setupPWA();
  syncTopHudOffset();
  window.addEventListener('resize', syncTopHudOffset);
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => syncTopHudOffset());
    const topHud = document.querySelector('.top-hud');
    if (topHud) ro.observe(topHud);
  }

  // 平板直向與手機預設收起右側面板（手機窄螢幕 <= 640px 時雙側皆先收為底部快捷鈕，一眼飽覽 3D 客廳全景）
  if (window.innerWidth <= 900) {
    closeRightPanel();
  }
  if (window.innerWidth <= 640) {
    closeLeftPanel();
  }

  // 進場顯示溫暖歡迎語
  setTimeout(() => {
    scene3d.triggerCounselorWave();
    showCharacterDialog(
      '🧑‍⚕️',
      '暖心陪伴師 林老師',
      '歡迎回到溫馨客廳！你可以自由旋轉縮放探索房間、點擊家電與柴犬互動，並在左側「心情溫度計」記錄最近一週的感受，我會陪你一起關心身心狀態喔！'
    );
  }, 600);

  function animate() {
    requestAnimationFrame(animate);
    appState.spectrumLevels = audio.getSpectrumLevels();
    scene3d.update(appState);
  }
  animate();
}

initApp();
