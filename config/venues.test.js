/*
 * テスト用の会場設定。URL に ?venue=test を付けたときだけ使われます。
 * 座標は模擬検証用の値で、緯度0・経度0付近の海上に置いています（実在の通りへは案内しません）。
 */
window.HTB_VENUES_TEST = {
  hatobaza: {
    id: 'harbor-test', label: 'テスト用設定（模擬座標）', enabled: true, realVenue: false, isTest: true,
    baseUrl: 'http://localhost:8080/',
    gps: { accuracyMax: 30, consecutive: 2, maxAgeMs: 15000, timeoutMs: 8000 },
    spots: {
      theatre: { name: '波止場座前（テスト）', mark: '赤い扉と小窓（模擬）', meetingPlace: 'テスト地点T', lat: 0.0000, lng: 0.0000, radius: 40, qrId: 'tq-hb-theatre-7k2', shortCode: 'HT01', enabled: true },
      tower:   { name: '時計塔前（テスト）', mark: '魚二匹の案内板（模擬）', meetingPlace: 'テスト地点A', lat: 0.0030, lng: 0.0020, radius: 40, qrId: 'tq-hb-tower-4m9', shortCode: 'HT02', enabled: true },
      shop:    { name: '潮灯堂前（テスト）', mark: '青い灯台の印（模擬）', meetingPlace: 'テスト地点B', lat: 0.0040, lng: 0.0050, radius: 40, qrId: 'tq-hb-shop-8p1', shortCode: 'HT03', enabled: true },
      bridge:  { name: '渡り橋のたもと（テスト）', mark: '二枚板（模擬）', meetingPlace: 'テスト地点C', lat: 0.0010, lng: 0.0060, radius: 40, qrId: 'tq-hb-bridge-2x5', shortCode: 'HT04', enabled: true }
    }
  },
  yoimachi: {
    id: 'kyoto-test', label: 'テスト用設定（模擬座標）', enabled: true, realVenue: false, isTest: true,
    baseUrl: 'http://localhost:8080/',
    gps: { accuracyMax: 30, consecutive: 2, maxAgeMs: 15000, timeoutMs: 8000 },
    spots: {
      sanjo:   { name: '三条大橋西詰（テスト）', mark: '旅人の像（模擬）', meetingPlace: 'テスト地点S', lat: -0.0100, lng: 0.0100, radius: 40, qrId: 'tq-ym-sanjo-3q8', shortCode: 'YM01', enabled: true },
      funairi: { name: '高瀬川一之船入（テスト）', mark: '舟だまり（模擬）', meetingPlace: 'テスト地点F', lat: -0.0033, lng: 0.0095, radius: 40, qrId: 'tq-ym-funairi-6w1', shortCode: 'YM02', enabled: true },
      oike:    { name: '御池大橋西詰（テスト）', mark: '親柱（模擬）', meetingPlace: 'テスト地点O', lat: -0.0062, lng: 0.0120, radius: 40, qrId: 'tq-ym-oike-9d4', shortCode: 'YM03', enabled: true }
    }
  },
  odaiba: {
    id: 'odaiba-test', label: 'テスト用設定（模擬座標）', enabled: true, realVenue: false, isTest: true,
    baseUrl: 'http://localhost:8080/',
    gps: { accuracyMax: 30, consecutive: 2, maxAgeMs: 15000, timeoutMs: 8000 },
    spots: {
      station: { name: '駅の外（テスト）', mark: '出発地点（模擬）', meetingPlace: 'テスト地点D', lat: 0.0200, lng: 0.0000, radius: 40, qrId: 'tq-od-station-5h3', shortCode: 'OD01', enabled: true },
      shore:   { name: '砂浜が見える園路（テスト）', mark: '白い砂の曲線（模擬）', meetingPlace: 'テスト地点E', lat: 0.0222, lng: 0.0004, radius: 40, qrId: 'tq-od-shore-2k8', shortCode: 'OD02', enabled: true },
      jetty:   { name: '乗り場近くの園路（テスト）', mark: '乗り場（模擬）', meetingPlace: 'テスト地点J', lat: 0.0224, lng: -0.0017, radius: 40, qrId: 'tq-od-jetty-7m1', shortCode: 'OD03', enabled: true },
      torch:   { name: '像が見えるデッキ（テスト）', mark: 'たいまつの像（模擬）', meetingPlace: 'テスト地点T', lat: 0.0221, lng: -0.0036, radius: 40, qrId: 'tq-od-torch-4p6', shortCode: 'OD04', enabled: true }
    }
  }
};
