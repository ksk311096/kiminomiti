/*
 * 会場設定（本番用）。作品ごとに分かれています。初期値では三作品とも現地版は無効です。
 * 現地で使う会場だけ、各地点の項目をすべて埋めて enabled を true にしてください。
 * 足りない項目は admin.html（運営者向け画面）に作品ごとに表示されます。
 *
 * 地点の項目
 *   name          画面に出す実際の案内名
 *   mark          現地で観察できる印と説明（物語の手がかりと合っていること）
 *   meetingPlace  安全に待てる公開の集合・待機場所（橋の上や水際は避ける）
 *   lat, lng      確認位置の緯度・経度（運営が現地で確認した値だけを入れる）
 *   radius        到着とみなす半径（m）。寄り道の接近距離とは別の値
 *   qrId          QRリンクに入る地点ID（推測されにくい英数字）
 *   shortCode     掲示用の短いコード（作品をまたいで重複させない）
 *   enabled       この地点を使えるか
 * 出発と帰着が同じ場所の作品は、同じ地点（startSpot）を二回使います。
 */
window.HTB_VENUES = {
  hatobaza: {
    id: 'harbor-fictional',
    label: '架空の港町（初期値）',
    enabled: false,
    realVenue: false,      // 港町は架空。実在座標を割り当てない
    isTest: false,
    baseUrl: '',           // 公開先URL（例: https://example.org/walkstory/ ）
    gps: { accuracyMax: 30, consecutive: 2, maxAgeMs: 15000, timeoutMs: 20000 },
    spots: {
      theatre: { name: '波止場座前', mark: '赤い扉と、そのすぐ上の映写室の小さな窓', meetingPlace: '', lat: null, lng: null, radius: 40, qrId: '', shortCode: '', enabled: false },
      tower:   { name: '時計塔前', mark: '塔の根元の案内板に、同じ方を向く魚が二匹', meetingPlace: '', lat: null, lng: null, radius: 40, qrId: '', shortCode: '', enabled: false },
      shop:    { name: '潮灯堂前', mark: 'ひさしの下の青い灯台の印', meetingPlace: '', lat: null, lng: null, radius: 40, qrId: '', shortCode: '', enabled: false },
      bridge:  { name: '渡り橋のたもと', mark: 'たもとの石に並ぶ橋名板と竣工年の板（橋の上に出る必要はない）', meetingPlace: '', lat: null, lng: null, radius: 40, qrId: '', shortCode: '', enabled: false }
    }
  },
  yoimachi: {
    id: 'kyoto-sanjo',
    label: '京都・三条かいわい（現地未確認）',
    enabled: false,
    realVenue: true,       // 地点は実在。ただし立ち止まる位置は未確定なので座標は空
    isTest: false,
    baseUrl: '',
    gps: { accuracyMax: 30, consecutive: 2, maxAgeMs: 15000, timeoutMs: 20000 },
    spots: {
      sanjo:   { name: '三条大橋西詰', mark: '旅姿の二人の像（橋の上や河原には降りない）', meetingPlace: '', lat: null, lng: null, radius: 40, qrId: '', shortCode: '', enabled: false },
      funairi: { name: '高瀬川一之船入', mark: '細い水路の脇の、舟一艘ぶんの舟だまり（水際で操作しない）', meetingPlace: '', lat: null, lng: null, radius: 40, qrId: '', shortCode: '', enabled: false },
      oike:    { name: '御池大橋西詰', mark: '「御池大橋」の親柱（橋の上へ出ない）', meetingPlace: '', lat: null, lng: null, radius: 40, qrId: '', shortCode: '', enabled: false }
    }
  },
  // お台場編：確認地点と到着半径は下見で確かめるまで空（null）。実地確認済みの座標がない間は GPS を必須にしない（現地版は選べない）。
  // 立ち止まって読める陸側の位置を選ぶ。橋の上を歩く・観覧車跡地へ行く・乗船・入館・購入はどれも不要。
  odaiba: {
    id: 'odaiba-seaside',
    label: 'お台場海浜公園かいわい（現地未確認）',
    enabled: false,
    realVenue: true,
    isTest: false,
    baseUrl: '',
    gps: { accuracyMax: 30, consecutive: 2, maxAgeMs: 15000, timeoutMs: 20000 },
    spots: {
      station: { name: 'お台場海浜公園駅の外', mark: '駅の外の歩道（出発地点。到着の確認はしない）', meetingPlace: '', lat: null, lng: null, radius: 40, qrId: '', shortCode: '', enabled: false },
      shore:   { name: 'おだいばビーチの砂浜が見える園路', mark: '白い砂の曲線と遠くの橋（砂浜・水際には下りない）', meetingPlace: '', lat: null, lng: null, radius: 40, qrId: '', shortCode: '', enabled: false },
      jetty:   { name: '水上バス乗り場近くの園路', mark: '陸側の園路から見える乗り場（乗船・桟橋への立ち入りは不要）', meetingPlace: '', lat: null, lng: null, radius: 40, qrId: '', shortCode: '', enabled: false },
      torch:   { name: '自由の女神像が見えるデッキ周辺', mark: '右手にたいまつを掲げた像（デッキの立ち止まれる場所で）', meetingPlace: '', lat: null, lng: null, radius: 40, qrId: '', shortCode: '', enabled: false }
    }
  }
};
