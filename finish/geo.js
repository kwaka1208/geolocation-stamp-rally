// © crossroads inc. / MIT License（../LICENSE を参照）
//
// 位置情報の処理（完成版）
//
// 現在地の取得・追跡、精度の確認、距離の計算、到着の判定をまとめたファイル。
// 画面・地図・スタンプの保存は app.js が受け持ち、ここにある関数を呼び出す。
//
// 位置情報は画面の表示とスタンプの判定にだけ使い、どこにも送信しない。

// 精度（誤差の半径）がこれより大きいときは、到着の判定をしない（メートル）
const ACCURACY_LIMIT = 50;

// watchPosition が返す番号。追跡を止めるときに使う
let watchId = null;

// ---------------------------------------------------------------
// 位置情報が使える環境か確かめる
// 使えないときは理由のメッセージを、使えるときは null を返す
// ---------------------------------------------------------------
function checkGeolocationSupport() {
  if (!('geolocation' in navigator)) {
    return 'このブラウザは位置情報に対応していません。';
  }
  // 位置情報は https か localhost のページでしか使えない
  if (!window.isSecureContext) {
    return '位置情報を使うには、https のページで開いてください。';
  }
  return null;
}

// ---------------------------------------------------------------
// 現在地の追跡を始める
// onPosition: 位置が届くたびに { lat, lng, accuracy, time } で呼ばれる
// onError:    うまくいかないときに { message, level } で呼ばれる
// ---------------------------------------------------------------
function startWatching(onPosition, onError) {
  watchId = navigator.geolocation.watchPosition(
    (position) => {
      onPosition({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy: position.coords.accuracy,
        time: position.timestamp,
      });
    },
    (error) => {
      onError(errorMessage(error));
    },
    {
      enableHighAccuracy: true, // できるだけ正確な位置を求める（GPSを使う）
      timeout: 20000, // 20秒以内に位置がわからなければ TIMEOUT にする
      maximumAge: 5000, // 5秒以内に調べた位置なら使い回してよい
    },
  );
}

// ---------------------------------------------------------------
// 現在地の追跡を止める
// ---------------------------------------------------------------
function stopWatching() {
  if (watchId !== null) {
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }
}

// ---------------------------------------------------------------
// エラーの種類に合わせて、利用者に伝えるメッセージを作る
// level は 'error'（続けられない）か 'warning'（しばらく待てば直るかもしれない）
// ---------------------------------------------------------------
function errorMessage(error) {
  if (error.code === error.PERMISSION_DENIED) {
    return {
      message: '位置情報の利用が許可されていません。ブラウザや端末の設定で、このページの位置情報を許可してから再読み込みしてください。',
      level: 'error',
    };
  }
  if (error.code === error.POSITION_UNAVAILABLE) {
    return {
      message: '現在地がわかりませんでした。屋外に出るか、端末の位置情報サービスがオンになっているか確認してください。',
      level: 'error',
    };
  }
  if (error.code === error.TIMEOUT) {
    // 追跡を続けていれば、あとで位置が届くこともある
    return {
      message: '現在地の取得に時間がかかっています。しばらく待つか、空の見える場所へ移動してみてください。',
      level: 'warning',
    };
  }
  return { message: '現在地を取得できませんでした。', level: 'error' };
}

// ---------------------------------------------------------------
// 精度が、到着を判定できるくらい良いか
// ---------------------------------------------------------------
function isAccurateEnough(accuracy) {
  return accuracy <= ACCURACY_LIMIT;
}

// ---------------------------------------------------------------
// 2地点間の距離をメートルで返す（ハバーサイン式）
// 地球を半径 6,371km の球とみなして計算する
// ---------------------------------------------------------------
function distanceInMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// ---------------------------------------------------------------
// いまの位置で、新しく到着したチェックポイントを探す
// position:    { lat, lng, accuracy }
// checkpoints: チェックポイントの配列
// radius:      何m以内なら到着とするか
// stamped:     押したスタンプ { id: 押した時刻 }
// ---------------------------------------------------------------
function findArrivedCheckpoints(position, checkpoints, radius, stamped) {
  // 誤差が大きいときは、誤って到着と判定しないよう何も返さない
  if (!isAccurateEnough(position.accuracy)) return [];

  return checkpoints.filter((checkpoint) => {
    if (stamped[checkpoint.id]) return false; // 押したスタンプは対象外
    const distance = distanceInMeters(position.lat, position.lng, checkpoint.lat, checkpoint.lng);
    return distance <= radius;
  });
}
