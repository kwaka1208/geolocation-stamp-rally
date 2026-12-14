// © crossroads inc. / MIT License（../LICENSE を参照）
//
// 画面・地図・スタンプの保存（用意済みのファイル）
//
// このファイルは、そのまま使えるように作ってある。読まなくても進められるが、
// geo.js の関数がどこで呼ばれているかを知りたいときは「geo.js」で検索してみよう。
//
// 保存するのは「どのスタンプを、いつ押したか」だけで、位置そのものは保存しない。

// localStorage に保存するときの名前
const STORAGE_KEY = 'geolocation-stamp-rally-finish'; // スタート版と記録が混ざらないよう、名前を変えている

// URL の末尾に ?demo を付けると、地図をクリックした場所を現在地として扱う（外に出ずに試すため）
const DEMO_MODE = new URLSearchParams(location.search).has('demo');

// ---------------------------------------------------------------
// 画面の部品
// ---------------------------------------------------------------

const el = {
  title: document.getElementById('title'),
  description: document.getElementById('description'),
  intro: document.getElementById('intro'),
  start: document.getElementById('start'),
  status: document.getElementById('status'),
  progress: document.getElementById('progress'),
  stamps: document.getElementById('stamps'),
  reset: document.getElementById('reset'),
  dialog: document.getElementById('dialog'),
  dialogMark: document.getElementById('dialog-mark'),
  dialogTitle: document.getElementById('dialog-title'),
  dialogText: document.getElementById('dialog-text'),
};

// ---------------------------------------------------------------
// アプリの状態
// ---------------------------------------------------------------

let rally; // checkpoints.json の中身
let stamped = loadStamps(); // 押したスタンプ { チェックポイントのid: 押した時刻 }
let current = null; // いまの位置 { lat, lng, accuracy, time }

// ---------------------------------------------------------------
// 地図（Leaflet と地理院タイル）
// ---------------------------------------------------------------

const map = L.map('map');

L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png', {
  maxZoom: 18,
  // 地理院タイルを使うときは、出典の表記が必要
  attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a>',
}).addTo(map);

const checkpointMarkers = new Map(); // id → マーカー
let positionMarker = null; // 現在地の印
let accuracyCircle = null; // 精度の範囲を表す円

// ---------------------------------------------------------------
// 保存（localStorage）
// ---------------------------------------------------------------

function loadStamps() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

function saveStamps() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped));
}

// ---------------------------------------------------------------
// 表示
// ---------------------------------------------------------------

function setStatus(message, level = 'info') {
  el.status.textContent = message;
  el.status.classList.toggle('is-warning', level === 'warning');
  el.status.classList.toggle('is-error', level === 'error');
}

function formatDistance(meters) {
  if (meters < 1000) return `${Math.round(meters)}m`;
  return `${(meters / 1000).toFixed(1)}km`;
}

function checkpointIcon(checkpoint) {
  return L.divIcon({
    className: '',
    html: `<div class="checkpoint-icon${stamped[checkpoint.id] ? ' is-stamped' : ''}">${checkpoint.mark}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

function addCheckpointsToMap() {
  for (const checkpoint of rally.checkpoints) {
    const popup = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = checkpoint.name;
    const note = document.createElement('p');
    note.textContent = checkpoint.note;
    popup.append(name, note);

    const marker = L.marker([checkpoint.lat, checkpoint.lng], { icon: checkpointIcon(checkpoint) })
      .bindPopup(popup)
      .addTo(map);
    // スタンプが押される範囲を薄い円で示す
    L.circle([checkpoint.lat, checkpoint.lng], {
      radius: rally.radius,
      color: '#47720f',
      weight: 1,
      fillOpacity: 0.08,
    }).addTo(map);

    checkpointMarkers.set(checkpoint.id, marker);
  }
  map.fitBounds(checkpointBounds(), { padding: [30, 30] });
}

function checkpointBounds() {
  return rally.checkpoints.map((checkpoint) => [checkpoint.lat, checkpoint.lng]);
}

// スタンプ台紙を描き直す
function renderStamps() {
  el.stamps.replaceChildren();

  // 現在地がわかっていれば、チェックポイントまでの距離を計算する（geo.js の distanceInMeters）
  const list = rally.checkpoints.map((checkpoint) => ({
    checkpoint,
    distance: current
      ? distanceInMeters(current.lat, current.lng, checkpoint.lat, checkpoint.lng)
      : null,
  }));
  // 距離がわかれば、近い順に並べる
  if (list.every((item) => typeof item.distance === 'number')) {
    list.sort((a, b) => a.distance - b.distance);
  }

  for (const { checkpoint, distance } of list) {
    const item = document.createElement('li');
    item.className = 'stamp';
    if (stamped[checkpoint.id]) item.classList.add('is-stamped');

    const mark = document.createElement('div');
    mark.className = 'stamp-mark';
    mark.textContent = checkpoint.mark;
    mark.setAttribute('aria-hidden', 'true');

    const body = document.createElement('div');
    const name = document.createElement('p');
    name.className = 'stamp-name';
    name.textContent = checkpoint.name;
    const info = document.createElement('p');
    info.className = 'stamp-info';
    if (stamped[checkpoint.id]) {
      const time = new Date(stamped[checkpoint.id]);
      info.textContent = `スタンプ済み（${time.toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}）`;
    } else if (typeof distance === 'number') {
      info.textContent = `あと ${formatDistance(distance)}`;
    } else {
      info.textContent = 'まだ押していません';
    }
    body.append(name, info);

    item.append(mark, body);
    el.stamps.append(item);
  }

  el.progress.textContent = `${Object.keys(stamped).length} / ${rally.checkpoints.length}`;
}

function showDialog(mark, title, text) {
  el.dialogMark.textContent = mark;
  el.dialogTitle.textContent = title;
  el.dialogText.textContent = text;
  if (!el.dialog.open) el.dialog.showModal();
}

// 現在地の印と、精度の範囲を表す円を地図に描く
function drawPosition(position) {
  const { lat, lng, accuracy } = position;
  if (!positionMarker) {
    accuracyCircle = L.circle([lat, lng], { radius: accuracy, color: '#1d5fae', weight: 1, fillOpacity: 0.12 }).addTo(map);
    positionMarker = L.circleMarker([lat, lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#1d5fae', fillOpacity: 1 }).addTo(map);
    // 最初の1回だけ、現在地とチェックポイントがすべて見える範囲に地図を合わせる
    map.fitBounds([...checkpointBounds(), [lat, lng]], { padding: [30, 30], maxZoom: 17 });
  } else {
    positionMarker.setLatLng([lat, lng]);
    accuracyCircle.setLatLng([lat, lng]).setRadius(accuracy);
  }
}

// ---------------------------------------------------------------
// 位置が届いたときの処理（geo.js の startWatching から呼ばれる）
// ---------------------------------------------------------------

function handlePosition(position) {
  current = position;
  drawPosition(position);

  // 精度を確かめる（geo.js の isAccurateEnough）
  if (isAccurateEnough(position.accuracy)) {
    setStatus(`現在地を確認しています（誤差 約${Math.round(position.accuracy)}m）`);
  } else {
    setStatus(`位置の誤差が大きいため（約${Math.round(position.accuracy)}m）、判定を待っています。空の見える場所へ移動してみてください。`, 'warning');
  }

  // 新しく到着したチェックポイントを探す（geo.js の findArrivedCheckpoints）
  for (const checkpoint of findArrivedCheckpoints(position, rally.checkpoints, rally.radius, stamped)) {
    stamp(checkpoint);
  }
  renderStamps();
}

function handleError({ message, level }) {
  setStatus(message, level);
}

function stamp(checkpoint) {
  stamped[checkpoint.id] = Date.now();
  saveStamps();
  checkpointMarkers.get(checkpoint.id).setIcon(checkpointIcon(checkpoint));
  // 対応している端末では、短く振動させる
  if (navigator.vibrate) navigator.vibrate(200);

  const count = Object.keys(stamped).length;
  if (count === rally.checkpoints.length) {
    showDialog('祝', 'ゴール！', `${rally.checkpoints.length}か所すべてのスタンプが集まりました。おつかれさまでした。`);
  } else {
    showDialog(checkpoint.mark, `${checkpoint.name} に到着！`, `${checkpoint.note}（${count} / ${rally.checkpoints.length}）`);
  }
}

// ---------------------------------------------------------------
// 「はじめる」ボタン
// ---------------------------------------------------------------

function start() {
  el.intro.hidden = true;

  // デモモードでは、地図をクリックした場所を、誤差5mの現在地として扱う
  if (DEMO_MODE) {
    setStatus('デモモード: 地図をクリックした場所を現在地として扱います。');
    const moveTo = (event) => {
      handlePosition({ lat: event.latlng.lat, lng: event.latlng.lng, accuracy: 5, time: Date.now() });
    };
    map.on('click', moveTo);
    // チェックポイントの印をクリックしたときも、その場所を現在地にする
    for (const marker of checkpointMarkers.values()) marker.on('click', moveTo);
    return;
  }

  // 位置情報が使える環境か確かめる（geo.js の checkGeolocationSupport）
  const problem = checkGeolocationSupport();
  if (problem) {
    setStatus(problem, 'error');
    return;
  }

  setStatus('現在地を取得しています…');
  // 現在地の追跡を始める（geo.js の startWatching）
  startWatching(handlePosition, handleError);
}

function reset() {
  if (!confirm('集めたスタンプをすべて消して、最初からやり直しますか？')) return;
  stamped = {};
  saveStamps();
  for (const checkpoint of rally.checkpoints) {
    checkpointMarkers.get(checkpoint.id).setIcon(checkpointIcon(checkpoint));
  }
  renderStamps();
}

// ---------------------------------------------------------------
// はじめに、チェックポイントのデータを読み込む
// ---------------------------------------------------------------

async function init() {
  try {
    const response = await fetch('checkpoints.json');
    if (!response.ok) throw new Error(response.statusText);
    rally = await response.json();
  } catch {
    setStatus('チェックポイントのデータを読み込めませんでした。ファイルを直接開かず、Webサーバー経由で開いてください。', 'error');
    el.start.disabled = true;
    return;
  }

  document.title = rally.title;
  el.title.textContent = rally.title;
  el.description.textContent = rally.description;
  if (DEMO_MODE) el.start.textContent = 'デモモードではじめる';

  addCheckpointsToMap();
  renderStamps();
  el.start.addEventListener('click', start);
  el.reset.addEventListener('click', reset);
  // ページを離れるときは、追跡を止める（geo.js の stopWatching）
  window.addEventListener('pagehide', stopWatching);
  // 「戻る」でこのページに戻ってきたときは、追跡をやり直す
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && el.intro.hidden && !DEMO_MODE) start();
  });
}

init();
