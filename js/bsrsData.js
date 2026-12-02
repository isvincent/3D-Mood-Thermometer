/**
 * 心情溫度計（簡式健康量表 BSRS-5）資料與正向協助邏輯模組
 * 依據標準心情溫度計量表設計：前 5 題計分（0~20 分）＋ ★ 附加題單獨評估
 */

export const SCORE_LABELS = [
  { value: 0, label: '完全沒有', short: '0 無', color: '#34d399' },
  { value: 1, label: '輕微', short: '1 輕微', color: '#84cc16' },
  { value: 2, label: '中等程度', short: '2 中等', color: '#eab308' },
  { value: 3, label: '厲害', short: '3 厲害', color: '#f97316' },
  { value: 4, label: '非常厲害', short: '4 非常', color: '#ef4444' }
];

export const BSRS_QUESTIONS = [
  {
    id: 'q1',
    number: '1',
    dimension: '睡眠品質',
    text: '睡眠困難，譬如難以入睡、易醒或早醒',
    isStar: false,
    careTip: '睡前 30 分鐘可調暗客廳與臥室燈光、開啟水氧香氛或進行腹式呼吸，讓大腦慢慢卸下白天的緊繃。'
  },
  {
    id: 'q2',
    number: '2',
    dimension: '緊張安定',
    text: '感覺緊張不安',
    isStar: false,
    careTip: '當感到緊繃時，試著把注意力帶回雙腳踩在地板的踏實感，做 3 次緩慢的深吐氣，告訴自己「此刻我是安全的」。'
  },
  {
    id: 'q3',
    number: '3',
    dimension: '情緒平穩',
    text: '覺得容易苦惱或動怒',
    isStar: false,
    careTip: '煩躁往往是身心發出的「需要休息」訊號。暫時離開壓力源、喝杯溫水或聽首輕音樂，給自己一點緩衝空間。'
  },
  {
    id: 'q4',
    number: '4',
    dimension: '心情活力',
    text: '感覺憂鬱、心情低落',
    isStar: false,
    careTip: '允許自己有低落的時刻，不必勉強立刻振作。拉開窗簾讓自然光灑進來，或找信任的親友聊聊近況。'
  },
  {
    id: 'q5',
    number: '5',
    dimension: '自我肯定',
    text: '覺得比不上別人',
    isStar: false,
    careTip: '每個人都有自己的時區與步調。試著寫下今天完成的 1 件微小事（例如好好吃飯、完成這個測驗），肯定自己的努力。'
  },
  {
    id: 'q6',
    number: '★',
    dimension: '自我保護（附加題）',
    text: '有自殺的想法',
    isStar: true,
    careTip: '您的存在非常珍貴，面對沉重的痛苦時請不要獨自承受。專業人員與安心專線 1925 全天候都在這裡陪伴您。'
  }
];

/**
 * 計算心情溫度計結果與正向建議
 * @param {Record<string, number|null>} answers
 */
export function evaluateBSRS(answers) {
  const mainIds = ['q1', 'q2', 'q3', 'q4', 'q5'];
  let answeredMainCount = 0;
  let mainScore = 0;

  mainIds.forEach((id) => {
    if (answers[id] !== null && answers[id] !== undefined) {
      answeredMainCount += 1;
      mainScore += answers[id];
    }
  });

  const starScore = answers.q6 !== null && answers.q6 !== undefined ? answers.q6 : null;
  const totalAnswered = answeredMainCount + (starScore !== null ? 1 : 0);
  const isComplete = totalAnswered === 6;

  // 判定前 5 題等級
  let levelKey = 'normal';
  let levelTitle = '一般正常範圍';
  let rangeText = '0 - 5 分';
  let themeColor = '#10b981'; // 溫和翠綠
  let thermoRatio = Math.min(1, Math.max(0.08, mainScore / 20));
  let summary = '您最近一週的身心狀態相當平穩！請繼續保持規律作息與喜歡的生活儀式感。';
  let officialAdvice = '一般正常範圍：身心適應良好，持續維持日常自我照顧即可。';
  let actionSteps = [
    '每天保留 10 分鐘給自己泡杯溫茶、聽聽輕柔音樂或伸展身體。',
    '睡前減少滑手機時間，維持穩定充足的睡眠品質。',
    '偶爾關心身邊的家人朋友，分享彼此生活中的小確幸。'
  ];
  let companionSpeech = '看到你最近狀態不錯真替你開心！繼續保持這份舒適的步調，累了隨時來客廳坐坐喝杯熱茶喔！';

  if (mainScore >= 6 && mainScore <= 9) {
    levelKey = 'mild';
    levelTitle = '輕度情緒困擾';
    rangeText = '6 - 9 分';
    themeColor = '#f59e0b'; // 溫暖琥珀黃
    summary = '最近有些壓力悄悄累積囉！這是一個溫柔的提醒，建議給自己一點喘息空間，找信任的親友聊聊。';
    officialAdvice = '建議找親友談談，抒發情緒。';
    actionSteps = [
      '找一位願意傾聽的家人或好朋友，聊聊最近讓你煩心的事，把感受說出來就能減輕一半重量。',
      '點擊下方「4-7-8 正念呼吸引導」，跟著客廳香氛機與大螢幕一起做 3 回合深呼吸。',
      '安排一個不帶工作壓力的散步或休閒時段，適度調整生活節奏。'
    ];
    companionSpeech = '這陣子辛苦你了，好像累積了一些小壓力呢。要不要跟我聊聊，或者我們一起打開香氛機做幾次深呼吸？';
  } else if (mainScore >= 10 && mainScore <= 14) {
    levelKey = 'moderate';
    levelTitle = '中度情緒困擾';
    rangeText = '10 - 14 分';
    themeColor = '#f97316'; // 柔和暖橘
    summary = '您近期承受了不少情緒負荷，身心已經發出需要支援的訊號。尋求專業心理諮詢能幫您更有效率地梳理壓力！';
    officialAdvice = '建議尋求心理衛生或精神醫療專業諮詢。';
    actionSteps = [
      '善用各縣市「社區心理衛生中心」或醫療院所心理諮商服務，讓專業心理師陪您一起整理思緒。',
      '隨時可撥打 24 小時免付費「衛福部安心專線 1925」或「生命線 1995」、「張老師 1980」傾訴。',
      '暫時降低對自己的嚴苛標準，優先照顧睡眠與三餐規律。'
    ];
    companionSpeech = '我感受到你最近背負了好多重量，真的不容易。別一個人硬撐，讓心理衛生專業人員或我陪你一起面對好嗎？';
  } else if (mainScore >= 15) {
    levelKey = 'severe';
    levelTitle = '重度情緒困擾';
    rangeText = '15 分以上';
    themeColor = '#ef4444'; // 關懷珊瑚紅
    summary = '您目前正處於高度的情緒苦惱與壓力之中，請務必溫柔對待自己，並盡快讓精神醫療或心理專業團隊提供您實質協助。';
    officialAdvice = '建議尋求精神醫療專業諮詢。';
    actionSteps = [
      '強烈建議預約身心科／精神科門診，透過專業醫療評估改善失眠、焦慮與低落等不適症狀。',
      '請告訴身邊信任的家人或朋友您目前的感受，讓他們陪伴您就醫與度過這段時期。',
      '若此刻感到難以負荷，請立即撥打 24 小時免付費安心專線 1925（依舊愛我）。'
    ];
    companionSpeech = '這段時間你一定受了很多苦，謝謝你願意誠實面對自己的感受。請讓我們陪你尋求專業醫師的幫忙，你並不孤單。';
  }

  // ★ 附加題特別規則：2 分以上（中等程度）時，建議尋求精神醫療專業諮詢
  const starAlert = starScore !== null && starScore >= 2;
  if (starAlert) {
    thermoRatio = Math.max(thermoRatio, 0.82);
    companionSpeech = '謝謝你願意表達內心深處的痛苦。你的生命非常寶貴，現在請先深呼吸，撥打 1925 安心專線或尋求專業醫師陪伴，我們都在這裡陪著你。';
  }

  // 找出分數最高的困擾項目給予針對性微建議
  let topConcerns = [];
  mainIds.forEach((id, idx) => {
    const val = answers[id] ?? 0;
    if (val >= 2) {
      topConcerns.push({
        dimension: BSRS_QUESTIONS[idx].dimension,
        score: val,
        tip: BSRS_QUESTIONS[idx].careTip
      });
    }
  });
  topConcerns.sort((a, b) => b.score - a.score);

  // 換算心情溫暖舒適指數（正向視角指標）
  const calmIndex = Math.max(10, Math.round(100 - (mainScore / 20) * 80 - (starAlert ? 15 : 0)));

  return {
    mainScore,
    starScore,
    answeredMainCount,
    totalAnswered,
    isComplete,
    levelKey,
    levelTitle,
    rangeText,
    themeColor,
    thermoRatio,
    summary,
    officialAdvice,
    actionSteps,
    companionSpeech,
    starAlert,
    topConcerns,
    calmIndex
  };
}

export const SUPPORT_RESOURCES = [
  {
    name: '衛福部安心專線',
    phone: '1925',
    note: '24 小時免付費心理諮詢（「依舊愛我」）',
    badge: '24H 免費'
  },
  {
    name: '國際生命線台灣總會',
    phone: '1995',
    note: '24 小時協談專線，傾聽您的心情與困擾',
    badge: '24H 協談'
  },
  {
    name: '張老師基金會專線',
    phone: '1980',
    note: '提供溫暖情緒支持與生活壓力協談服務',
    badge: '心理支持'
  },
  {
    name: '各縣市社區心理衛生中心',
    phone: '洽詢各地衛生局',
    note: '提供在地心理諮商資源與青壯世代心理健康支持方案',
    badge: '專業諮詢'
  }
];

export const POSITIVE_CARDS = [
  '「情緒就像天氣，有晴天也有雨天；測量心情溫度，是為了給自己撐一把溫柔的傘。」',
  '「承認自己累了並不是軟弱，而是懂得照顧身心的勇敢開始。」',
  '「你不需要每時每刻都完美，光是願意停下來關心自己的感受，就已經很棒了。」',
  '「深吸一口氣，把緊繃交給吐氣；此刻在這個溫暖的小客廳裡，你可以放心做自己。」',
  '「向親友或專業人員求助，就像感冒看醫生一樣自然，讓溫暖的力量陪你走過低谷。」'
];
