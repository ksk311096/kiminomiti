/*
 * 縦画面の読書表示の絵（装飾。すべて aria-hidden で使う）
 * 人物：腰から上のシルエット（viewBox 0 0 240 300、下端は本文窓の上辺で切れる）。
 *       .f 塗り（輪郭）／.d 内側の線。見分けは肩・襟・袖・姿勢・持ち物の形で付ける。
 * 媒体：録音・画面・手紙・布。人物を立たせずに声や文字の出どころを示す。
 * 風景：新しく描いた室内・街の絵（viewBox 0 0 320 220）。屋外の到着地点は既存の風景カードを中央基準で切り出して使う。
 * 名前・正体は絵に書き込まない（代替テキストにも出さない）。
 */
(function (root) {
  'use strict';
  function g(f, d, extra) { return '<g class="f">' + f + '</g>' + (d ? '<g class="d">' + d + '</g>' : '') + (extra || ''); }
  // 体：首は短め、肩の線は y≈165〜190（頭の中心 y≈100）
  var TORSO = '<path d="M12 300 C14 246 26 200 64 182 C82 174 96 168 104 158 L136 158 C144 168 158 174 176 182 C214 200 226 246 228 300 Z"/>';
  var TORSO_SLIM = '<path d="M22 300 C24 250 34 206 68 188 C84 180 98 172 106 162 L134 162 C142 172 156 180 172 188 C206 206 216 250 218 300 Z"/>';
  var KIMONO = '<path d="M4 300 L8 236 C10 206 28 192 60 186 L102 162 L138 162 L180 186 C212 192 230 206 232 236 L236 300 Z"/>';
  var KIMONO_WIDE = '<path d="M0 300 L2 232 C4 200 24 188 58 182 L100 162 L140 162 L182 182 C216 188 236 200 238 232 L240 300 Z"/>';
  var KIMONO_SLIM = '<path d="M16 300 L20 240 C22 212 38 198 68 192 L106 164 L134 164 L172 192 C202 198 218 212 220 240 L224 300 Z"/>';
  function head(cx, cy, rx, ry) { return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '"/>'; }
  function ears(cy, l, r) { return '<ellipse cx="' + l + '" cy="' + cy + '" rx="7" ry="10"/><ellipse cx="' + r + '" cy="' + cy + '" rx="7" ry="10"/>'; }
  function neck(x1, x2, y1, y2) { return '<path d="M' + x1 + ' ' + y1 + ' L' + x1 + ' ' + y2 + ' L' + x2 + ' ' + y2 + ' L' + x2 + ' ' + y1 + ' Z"/>'; }

  var FIGS = {
    // ---- 港町の四人（現代の服） ----
    // 秋人：片目にかかる長い前髪と外へはねる襟足、高い襟の長い外套、肩の横に立てて持つ原稿の封筒
    akito: g(
      '<rect x="172" y="96" width="26" height="132" rx="2" transform="rotate(9 185 162)"/>' +
      '<path d="M168 196 C176 186 192 186 198 196 C200 206 190 214 178 212 C170 210 166 204 168 196 Z"/>' +
      TORSO + neck(104, 136, 126, 166) + ears(104, 86, 154) + head(120, 100, 34, 42) +
      '<path d="M94 150 C106 143 134 143 146 150 L150 182 C134 190 106 190 90 182 Z"/>' +
      '<path d="M76 122 C66 78 88 44 122 44 C156 44 176 76 166 122 C162 112 158 104 154 98 C152 112 148 122 142 130 C144 114 142 100 136 92 C126 86 112 86 104 92 C102 110 96 126 86 138 C84 128 80 122 76 122 Z"/>' +
      '<path d="M84 124 C80 138 74 148 58 156 C68 144 72 134 74 120 Z"/>' +
      '<path d="M158 124 C162 138 170 148 186 154 C174 144 168 134 168 120 Z"/>',
      '<path d="M104 92 C112 98 116 112 108 128 M96 186 L76 300 M144 186 L164 300 M100 188 L118 246 M140 188 L122 246"/>' +
      '<path d="M178 112 L196 115 M175 130 L194 133"/>'),

    // 玲央：外へはねた髪とアホ毛、短い上着と開いたシャツの襟、顔の横で振る片手
    reo: g(
      '<path d="M44 300 L52 196 C46 182 40 166 40 148 L58 146 C62 164 70 180 78 192 L80 300 Z"/>' +
      '<path d="M28 150 C26 134 28 116 32 102 C34 96 40 96 40 102 L40 118 L42 94 C43 88 50 88 50 94 L50 118 L54 96 C55 90 62 91 61 97 L58 122 L64 110 C67 104 74 106 72 112 L64 138 C62 148 58 156 52 160 L34 162 C30 160 28 156 28 150 Z"/>' +
      TORSO + neck(104, 136, 128, 166) +
      '<g transform="rotate(-5 120 140)">' + ears(106, 86, 154) + head(120, 102, 34, 42) +
      '<path d="M78 112 C70 76 92 46 122 46 C152 46 174 74 166 112 C172 116 180 122 190 120 C180 130 166 128 160 120 C158 106 152 96 144 92 C146 104 142 112 136 116 C136 104 130 96 122 94 C122 106 116 112 108 116 C110 106 108 98 102 94 C98 104 90 114 82 120 C74 128 62 130 52 124 C62 122 72 118 78 112 Z"/>' +
      '<path d="M114 50 C108 32 118 18 134 14 C124 24 122 34 126 50 Z"/></g>',
      '<path d="M100 170 L120 210 L140 170 M92 178 L112 250 M148 178 L128 250 M120 210 L120 300"/>' +
      '<circle cx="88" cy="124" r="5"/>'),

    // 律：きっちり分けた髪、眼鏡、耳に挟んだ鉛筆、ベストとネクタイ
    ritsu: g(
      '<path d="M146 94 L168 44 L176 48 L156 98 Z"/><path d="M168 44 L174 30 L176 48 Z"/>' +
      TORSO_SLIM + neck(105, 135, 128, 168) + ears(104, 87, 153) + head(120, 100, 33, 42) +
      '<path d="M82 108 C76 68 96 48 122 48 C150 48 166 68 160 106 C156 94 150 86 142 82 C126 76 108 78 96 86 C90 92 86 100 82 108 Z"/>' +
      '<path d="M96 86 C108 72 132 68 150 80 C128 80 112 86 100 100 Z"/>' +
      '<path d="M82 108 C80 116 82 124 86 128 L88 108 Z M160 106 C162 114 160 122 156 126 L154 106 Z"/>',
      '<path d="M134 52 C136 62 140 72 144 80"/>' +
      '<rect x="95" y="101" width="21" height="13" rx="3"/><rect x="124" y="101" width="21" height="13" rx="3"/><path d="M116 106 L124 106 M95 104 L87 102 M145 104 L153 102"/>' +
      '<path d="M106 170 L120 190 L134 170 M118 190 L120 234 L122 190 M96 184 L120 250 L144 184"/>' +
      '<circle cx="120" cy="262" r="2.5"/><circle cx="120" cy="282" r="2.5"/>'),

    // 翔：頭の上のヘッドホンと片耳の大きなカップ、肩まで届くはねた髪、作業用の上着と鞄のベルト
    sho: g(
      TORSO + neck(104, 136, 128, 166) + ears(106, 86, 154) + head(120, 102, 34, 42) +
      '<path d="M76 118 C66 74 92 46 122 46 C154 46 176 76 166 118 C168 132 172 144 180 154 C164 150 158 138 156 124 C154 108 148 96 138 90 C140 102 136 112 128 118 C126 106 120 96 110 94 C112 106 108 116 98 122 C96 112 92 104 90 100 C86 116 86 130 92 150 C80 142 74 130 76 118 Z"/>' +
      '<path d="M72 104 C68 52 94 28 122 28 C152 28 176 52 172 104 L163 104 C165 62 146 38 122 38 C98 38 80 62 81 104 Z"/>' +
      '<rect x="154" y="84" width="30" height="46" rx="12"/>' +
      '<rect x="56" y="112" width="26" height="38" rx="11" transform="rotate(-28 69 131)"/>',
      '<path d="M100 162 L100 184 M140 162 L140 184 M120 172 L120 300 M154 184 L84 300"/>' +
      '<path d="M161 98 L177 98 M161 114 L177 114"/>'),

    // ---- 宵待組の四人（和装） ----
    // 冬弥：広い肩の羽織と羽織紐、袖に腕を入れた構え、センターで分けた厚い短髪、太い首
    toya: g(
      KIMONO_WIDE + neck(100, 140, 128, 168) + ears(102, 84, 156) + head(120, 100, 36, 43) +
      '<path d="M78 110 C70 70 92 44 120 46 C126 44 132 44 136 46 C158 50 172 76 162 110 C158 98 152 90 144 86 C136 84 126 86 120 92 C114 86 104 84 96 86 C88 90 82 98 78 110 Z"/>' +
      '<path d="M114 48 L120 58 L126 48 Z" class="cut"/>' +
      '<path d="M16 300 L22 250 C24 240 34 234 48 234 L192 234 C206 234 216 240 218 250 L224 300 Z"/>',
      '<path d="M120 50 L120 88"/>' +
      '<path d="M104 166 L90 234 M136 166 L150 234 M104 168 L120 206 L136 168"/>' +
      '<path d="M106 220 C112 214 118 218 120 222 C122 218 128 214 134 220 M120 222 L116 232 M120 222 L124 232"/>' +
      '<path d="M34 250 L206 250"/>'),

    // 宗十郎：面長、頬骨まで下りるセンター分けの前髪、肩へ垂れる長い結い髪、胸の前で持つ帳面、墨色の羽織
    sojuro: g(
      '<path d="M144 116 C160 128 172 150 174 176 C176 200 170 226 160 250 C158 226 158 200 152 176 C148 160 142 144 134 132 Z"/>' +
      KIMONO + neck(105, 135, 124, 166) + ears(98, 88, 152) + head(120, 96, 32, 44) +
      '<path d="M82 112 C74 68 96 40 120 40 C146 40 166 68 158 112 C156 126 152 136 146 142 C142 126 140 112 138 102 C134 90 126 86 120 88 C114 86 106 90 102 102 C100 112 98 126 94 142 C88 136 84 126 82 112 Z"/>' +
      '<path d="M20 172 L78 158 L86 222 L28 236 Z"/>' +
      '<path d="M56 228 C62 220 76 220 82 228 C84 238 74 244 64 242 C58 240 54 234 56 228 Z"/>',
      '<path d="M120 44 L120 86 M148 132 L162 124"/>' +
      '<path d="M104 168 L94 300 M136 168 L146 300 M104 170 L120 208 L136 170"/>' +
      '<path d="M28 182 L76 170 M30 194 L78 182 M32 206 L80 194 M50 166 L57 230"/>'),

    // 千景：細いなで肩、うなじで丸く収まる髪に挿した櫛、耳の後ろから垂れる細い三つ編み、着物の衿
    chikage: g(
      '<path d="M86 116 C80 136 78 156 80 176 C82 192 86 206 90 220 L82 222 C76 206 72 190 72 174 C72 154 76 134 82 116 Z"/>' +
      KIMONO_SLIM + neck(106, 134, 128, 168) + ears(104, 88, 152) + head(120, 102, 32, 41) +
      '<path d="M78 118 C68 72 94 46 122 46 C150 46 174 72 164 118 C166 130 162 140 154 146 C152 132 150 120 146 110 C140 96 130 88 120 88 C110 96 102 104 98 114 C96 126 94 136 88 146 C80 140 76 130 78 118 Z"/>' +
      '<path d="M138 56 L166 40 L173 51 L145 67 Z"/>',
      '<path d="M146 54 L150 62 M152 51 L156 59 M158 47 L162 55 M164 44 L167 51"/>' +
      '<path d="M76 140 L84 144 M76 158 L84 162 M78 176 L86 180 M80 194 L88 198"/>' +
      '<path d="M108 172 L120 214 L132 172 M112 172 L120 194 L128 172 M28 290 L212 290"/>'),

    // 灯吉：四方へはねた髪とうなじの小さな結び、縞の羽織、竹の先に付けた紙の鯛
    tokichi: g(
      '<path d="M40 300 L48 90 L54 90 L48 300 Z"/>' +
      '<path d="M12 86 C24 68 50 66 64 78 L78 68 L76 86 L80 102 L64 94 C50 104 24 102 12 86 Z"/>' +
      '<path d="M40 230 C46 220 62 220 66 230 C68 240 58 246 48 244 C42 242 38 236 40 230 Z"/>' +
      KIMONO + neck(104, 136, 130, 166) + ears(108, 86, 154) + head(120, 104, 34, 42) +
      '<path d="M150 126 C164 128 176 136 186 152 C172 148 160 146 150 144 Z"/>' +
      '<path d="M76 118 C68 88 74 64 88 52 L82 28 L102 42 L108 16 L122 38 L136 16 L142 40 L160 26 L156 52 C170 64 174 90 164 118 L172 116 L162 128 C158 112 150 100 142 94 L138 108 L130 94 L122 110 L114 94 L106 108 L102 94 C94 100 86 110 82 126 L70 118 Z"/>',
      '<circle cx="28" cy="84" r="3.5"/><path d="M152 130 L158 144"/>' +
      '<path d="M104 168 L120 206 L136 168 M104 168 L92 300 M136 168 L148 300"/>' +
      '<path d="M22 244 L20 300 M36 226 L34 300 M60 208 L58 300 M74 200 L72 300 M166 200 L168 300 M180 206 L182 300 M194 218 L196 300 M208 234 L210 300"/>'),

    // ---- そのほかの人物（固有の手がかりを持たせない汎用の姿） ----
    // 玄太：年配の男性。少し前かがみ、薄くなった頭頂と横の髪、カーディガン
    genta: g(
      '<path d="M16 300 C18 244 30 200 66 184 C82 176 94 170 100 164 L136 164 C144 170 156 176 172 184 C206 200 220 244 222 300 Z"/>' +
      neck(102, 134, 134, 166) + ears(110, 84, 152) + head(118, 108, 34, 41) +
      '<path d="M80 118 C76 92 86 74 100 68 C92 80 92 94 94 108 L88 120 Z"/><path d="M156 118 C160 92 150 74 136 68 C144 80 144 94 142 108 L148 120 Z"/>' +
      '<path d="M100 70 C110 64 126 64 136 68 C126 70 110 70 100 70 Z"/>',
      '<path d="M96 172 L118 240 L140 172"/><circle cx="118" cy="254" r="2.5"/><circle cx="118" cy="276" r="2.5"/>'),
    // 大悟：店主。頭に巻いた手拭いと結び目、前掛け
    daigo: g(
      TORSO + neck(102, 138, 130, 168) + ears(104, 82, 158) + head(120, 102, 36, 42) +
      '<path d="M80 98 C76 66 96 48 122 48 C148 48 166 66 160 98 C148 92 94 92 80 98 Z"/>' +
      '<path d="M76 94 C94 86 146 86 164 94 L164 108 C146 100 94 100 76 108 Z"/>' +
      '<path d="M160 94 L184 80 L182 96 L190 108 L166 106 Z"/>',
      '<path d="M92 192 L92 300 M148 192 L148 300 M92 192 L148 192 M92 192 L76 178 M148 192 L164 178"/>'),
    // 少年：小柄な子供。耳の下で切りそろえた丸い髪、小袖の衿（後で分かる人物の特徴は持たせない）
    boy: g(
      '<g transform="translate(24 60) scale(0.8)">' +
      '<path d="M30 300 L34 244 C36 216 50 202 76 196 L108 176 L132 176 L164 196 C190 202 204 216 206 244 L210 300 Z"/>' +
      neck(108, 132, 132, 178) + head(120, 106, 33, 40) +
      '<path d="M78 126 C70 76 94 52 120 52 C146 52 170 76 162 126 L152 126 C152 112 150 102 146 98 L94 98 C90 102 88 112 88 126 Z"/></g>',
      '<g transform="translate(24 60) scale(0.8)"><path d="M108 178 L120 214 L132 178"/></g>'),
    // 一番客：着物の大人（汎用）
    guest: g(
      KIMONO + neck(104, 136, 128, 166) + ears(104, 86, 154) + head(120, 102, 34, 42) +
      '<path d="M80 106 C74 70 96 50 122 50 C148 50 168 70 160 106 C154 94 142 86 120 86 C98 86 86 94 80 106 Z"/>',
      '<path d="M104 170 L120 206 L136 170"/>'),
    // 制作班の人（港町・汎用）：首から下げた名札と短い髪
    staff: g(
      TORSO_SLIM + neck(105, 135, 128, 168) + ears(104, 87, 153) + head(120, 102, 33, 41) +
      '<path d="M82 104 C78 70 98 52 122 52 C146 52 164 70 158 104 C152 92 140 86 120 86 C100 86 88 92 82 104 Z"/>',
      '<path d="M104 166 L114 214 M136 166 L126 214"/><rect x="108" y="214" width="24" height="18" rx="2"/>'),

    // ---- お台場の四人（現代の服。高校の同級生、いまは二十五歳前後） ----
    // 文太：前へつばを向けた帽子、胸に下げた古いカメラ、斜めにかけた鞄の紐
    bunta: g(
      TORSO + neck(104, 136, 128, 166) + ears(108, 86, 154) + head(120, 106, 34, 41) +
      '<path d="M86 116 C84 104 86 96 90 92 L92 118 Z M154 116 C156 104 154 96 150 92 L148 118 Z"/>' +
      '<path d="M82 96 C80 62 100 46 122 46 C146 46 164 62 160 96 Z"/>' +
      '<path d="M70 98 C88 86 154 86 172 98 C152 106 90 106 70 98 Z"/>' +
      '<circle cx="121" cy="46" r="5"/>' +
      '<rect x="94" y="206" width="54" height="36" rx="5"/><rect x="104" y="198" width="16" height="10" rx="2"/>',
      '<path d="M102 166 L104 206 M140 166 L138 206"/><rect x="94" y="206" width="54" height="36" rx="5"/><circle cx="121" cy="224" r="11"/><circle cx="121" cy="224" r="5"/>' +
      '<path d="M64 186 L190 288 M70 182 L196 284"/><path d="M90 66 C104 58 140 58 152 66"/>'),

    // 七生：短く整えて横へ流した髪と刈り上げた横、片耳の小さな輪、顔の横に上げた片手（指で遠くのものをつまむ形）、開いた襟の長い上着
    nanao: g(
      '<path d="M44 300 L52 204 C46 190 40 172 40 156 L62 154 C64 172 72 186 80 196 L84 300 Z"/>' +
      '<path d="M30 158 C28 146 30 132 36 124 L40 104 C41 98 48 98 48 104 L47 124 L56 110 C59 105 66 108 64 114 L56 136 C54 148 52 156 48 162 Z"/>' +
      TORSO + neck(104, 136, 128, 166) + ears(108, 86, 154) + head(120, 106, 33, 41) +
      '<path d="M84 112 C80 100 82 88 88 80 L90 110 Z M156 112 C160 100 158 88 152 80 L150 110 Z"/>' +
      '<path d="M84 100 C78 70 96 50 124 48 C150 46 168 62 164 92 C162 98 160 102 158 104 C154 92 146 84 132 80 C120 78 106 80 96 88 C90 92 86 96 84 100 Z"/>' +
      '<path d="M100 62 C110 52 130 48 148 54 C160 58 168 66 170 76 C160 68 146 64 132 64 C120 64 108 68 100 74 Z"/>',
      '<path d="M98 168 L112 222 L120 196 L128 222 L142 168 M86 180 L92 300 M154 180 L148 300"/>' +
      '<circle cx="155" cy="124" r="3"/><path d="M104 70 C118 62 140 62 156 68"/>'),

    // 弦：短く刈った髪、耳に挟んだ鉛筆、脇に抱えた木の箱、作業用の前掛け、肩幅の広い体
    gen: g(
      '<path d="M8 300 C10 240 24 194 62 178 C80 170 94 164 102 156 L138 156 C146 164 160 170 178 178 C216 194 230 240 232 300 Z"/>' +
      neck(100, 140, 128, 164) + ears(108, 84, 156) + head(120, 106, 36, 41) +
      '<path d="M84 102 C80 72 98 56 122 56 C146 56 164 72 160 102 C152 94 140 90 122 90 C104 90 92 94 84 102 Z"/>' +
      '<rect x="150" y="84" width="34" height="6" rx="2" transform="rotate(-14 166 87)"/>' +
      '<rect x="168" y="196" width="66" height="58" rx="3" transform="rotate(-6 200 225)"/>',
      '<path d="M86 196 L86 300 M154 196 L154 300 M86 196 L154 196 M86 196 L70 178 M154 196 L170 178"/>' +
      '<path d="M176 214 L228 208 M178 232 L230 226 M200 199 L204 250"/><path d="M98 62 L146 62"/>'),

    // 頼：目の上まで下りた前髪とはねた毛先、肩にのった平たいフード、片手に抱えた飲み物のボトル（四本を一度に持とうとする）
    rai: g(
      TORSO_SLIM + '<path d="M80 188 C78 174 94 164 120 164 C146 164 162 174 160 188 Z"/>' +
      neck(105, 135, 130, 168) + ears(108, 87, 153) + head(120, 106, 33, 41) +
      '<path d="M78 118 C70 76 92 50 122 50 C152 50 172 76 164 118 C160 110 156 104 152 102 C150 112 144 118 136 120 C134 110 128 104 120 104 C116 114 108 120 98 122 C96 112 92 106 88 104 C84 108 80 114 78 118 Z"/>' +
      '<path d="M76 108 C68 104 64 96 66 88 C72 96 78 98 84 96 Z M164 108 C172 104 176 96 174 88 C168 96 162 98 156 96 Z"/>' +
      '<path d="M14 250 L14 196 C14 190 18 186 22 184 L22 174 L30 174 L30 184 C34 186 38 190 38 196 L38 250 Z"/>' +
      '<path d="M40 250 L40 204 C40 198 44 194 48 192 L48 182 L56 182 L56 192 C60 194 64 198 64 204 L64 250 Z"/>' +
      '<path d="M8 236 C20 228 60 228 74 238 L70 256 C56 250 24 250 10 256 Z"/>',
      '<path d="M112 176 L110 216 M128 176 L130 216"/><path d="M86 184 C100 174 140 174 154 184"/>' +
      '<path d="M18 210 L34 210 M44 216 L60 216"/>'),

    // ---- お台場のそのほかの人物（固有の手がかりを持たせない汎用の姿） ----
    // 宮内（幹事）：きちんと分けた髪、上着の襟とネクタイ、手に持った携帯
    miyauchi: g(
      TORSO_SLIM + neck(105, 135, 128, 168) + ears(104, 87, 153) + head(120, 102, 33, 41) +
      '<path d="M82 106 C76 68 98 50 122 50 C148 50 166 70 160 104 C152 90 138 82 118 84 C104 84 92 92 82 106 Z"/>' +
      '<rect x="160" y="200" width="22" height="38" rx="4"/>',
      '<path d="M104 168 L120 196 L136 168 M120 196 L116 236 L120 246 L124 236 Z M96 176 L114 250 M144 176 L126 250"/>'),
    // 先生：年配。後退した生え際と眼鏡、カーディガン
    teacher: g(
      '<path d="M16 300 C18 244 30 200 66 184 C82 176 94 170 100 164 L136 164 C144 170 156 176 172 184 C206 200 220 244 222 300 Z"/>' +
      neck(102, 134, 132, 166) + ears(108, 84, 152) + head(118, 106, 34, 41) +
      '<path d="M82 110 C80 86 92 70 104 66 C98 78 96 92 98 104 Z M154 110 C156 86 144 70 132 66 C138 78 140 92 138 104 Z"/>',
      '<rect x="95" y="104" width="19" height="12" rx="3"/><rect x="122" y="104" width="19" height="12" rx="3"/><path d="M114 109 L122 109"/>' +
      '<path d="M96 172 L118 240 L140 172"/><circle cx="118" cy="254" r="2.5"/><circle cx="118" cy="276" r="2.5"/>'),
    // 男性（通りがかりの大人）
    man: g(
      TORSO + neck(104, 136, 128, 166) + ears(106, 86, 154) + head(120, 104, 34, 42) +
      '<path d="M80 108 C74 72 96 52 122 52 C148 52 168 72 160 108 C154 96 142 88 120 88 C98 88 86 96 80 108 Z"/>',
      '<path d="M100 170 L120 214 L140 170 M120 214 L120 300"/>'),
    // 男の子（小学生くらい）
    kid: g(
      '<g transform="translate(30 72) scale(0.75)">' +
      '<path d="M24 300 C26 250 36 214 70 200 C86 194 98 188 104 180 L136 180 C142 188 154 194 170 200 C204 214 214 250 216 300 Z"/>' +
      neck(106, 134, 140, 182) + ears(112, 84, 156) + head(120, 112, 36, 40) +
      '<path d="M82 116 C76 80 96 60 122 60 C150 60 168 80 160 116 C156 104 150 98 144 96 C140 102 132 106 122 106 C110 106 102 102 98 96 C92 100 86 108 82 116 Z"/></g>',
      '<g transform="translate(30 72) scale(0.75)"><path d="M106 186 C112 196 128 196 134 186"/></g>'),
    // 配達員：帽子と肩にのせた箱
    courier: g(
      TORSO + neck(104, 136, 128, 166) + ears(108, 86, 154) + head(120, 106, 34, 41) +
      '<path d="M82 98 C80 66 100 50 122 50 C146 50 164 66 160 98 Z"/><path d="M76 100 C90 92 150 92 166 100 C150 106 92 106 76 100 Z"/>' +
      '<rect x="150" y="124" width="72" height="54" rx="3"/>',
      '<path d="M150 150 L222 150 M186 124 L186 178"/><path d="M100 170 L120 210 L140 170"/>'),
    // 同級生（汎用の若い男性）：短いはねた髪と肩に掛けた鞄の紐
    classmate: g(
      TORSO_SLIM + neck(105, 135, 128, 168) + ears(106, 87, 153) + head(120, 104, 33, 41) +
      '<path d="M80 110 C72 72 94 48 122 48 C150 48 170 72 162 110 C160 100 156 92 150 88 L146 98 L138 86 L130 96 L122 84 L114 96 L106 86 L98 98 L92 88 C86 94 82 102 80 110 Z"/>',
      '<path d="M100 170 L120 196 L140 170 M150 176 L150 300"/>')
  };
  FIGS.customer = FIGS.man;

  var MEDIA = {
    // 録音：小さな再生機。人の立ち姿は出さない
    rec: g('<rect x="76" y="180" width="88" height="98" rx="14"/><rect x="88" y="164" width="8" height="20" rx="3"/><rect x="144" y="164" width="8" height="20" rx="3"/>',
      '<circle cx="120" cy="222" r="24"/><circle cx="120" cy="222" r="8"/><path d="M92 262 L148 262"/>' +
      '<path d="M58 206 C50 216 50 230 58 240 M44 196 C32 214 32 232 44 250 M182 206 C190 216 190 230 182 240 M196 196 C208 214 208 232 196 250"/>'),
    // 画面：白い札が出た端末
    screen: g('<rect x="70" y="146" width="100" height="140" rx="12"/>',
      '<rect x="80" y="158" width="80" height="116" rx="4"/>',
      '<rect x="92" y="194" width="56" height="40" rx="2" class="w"/><path class="w-line" d="M100 206 L140 206 M100 214 L140 214 M100 222 L128 222"/>'),
    // 手紙：折り目のついた紙
    letter: '<path class="p" d="M72 166 L164 154 L178 292 L84 302 Z"/><path class="p-line" d="M88 184 L160 175 M90 200 L162 191 M92 216 L164 207 M94 232 L150 225 M78 228 L172 216"/>',
    // 布：帰り図の布（刺し糸の線）
    cloth: '<path class="p" d="M62 150 L178 150 L174 298 L66 298 Z"/><path class="p-line" d="M72 162 L168 162 M74 290 L166 290"/>' +
      '<path class="p-thread" d="M80 260 C100 236 96 210 120 196 C140 184 150 176 160 168 M86 276 C110 254 132 250 158 232"/>'
  };

  // ---- 新しく描いた風景（320×220） ----
  var SCENES = {
    // 劇場の客席とロビー：幕のかかった舞台と並ぶ椅子、壁の古地図
    lobby: '<rect width="320" height="220" fill="#7d5f55"/><rect x="0" y="0" width="320" height="18" fill="#5f463f"/>' +
      '<rect x="56" y="26" width="208" height="104" fill="#6e2e29"/>' +
      [70, 92, 114, 136, 158, 180, 202, 224, 246].map(function (x) { return '<path d="M' + x + ' 26 L' + (x + 8) + ' 130" stroke="#5a2420" stroke-width="5"/>'; }).join('') +
      '<rect x="48" y="126" width="224" height="8" fill="#a07a4a"/><rect x="8" y="40" width="34" height="44" fill="#d8c08a" stroke="#4a3426" stroke-width="3"/>' +
      '<path d="M14 52 L36 50 M14 62 L32 64 M16 72 L36 70" stroke="#8a6a46" stroke-width="2"/>' +
      '<rect y="134" width="320" height="86" fill="#4d3934"/>' +
      [148, 172, 196].map(function (y, k) { var s = ''; for (var x = -10 + k * 9; x < 330; x += 30) s += '<rect x="' + x + '" y="' + y + '" width="24" height="18" rx="5" fill="#8a3d33"/><rect x="' + x + '" y="' + (y + 14) + '" width="24" height="5" fill="#5e2a24"/>'; return s; }).join('') +
      '<circle cx="290" cy="40" r="14" fill="#f2d99a" opacity="0.5"/><circle cx="290" cy="40" r="6" fill="#f8e6b8"/>',
    // 幕の裏：袖幕のひだと、床を走る細い光、黒い幕の下の箱
    backstage: '<rect width="320" height="220" fill="#5d5568"/>' +
      [0, 26, 52, 78, 242, 268, 294].map(function (x) { return '<rect x="' + x + '" y="0" width="26" height="170" fill="#463f50"/><path d="M' + (x + 13) + ' 0 L' + (x + 13) + ' 170" stroke="#3a3443" stroke-width="4"/>'; }).join('') +
      '<rect y="170" width="320" height="50" fill="#7b6a58"/><path d="M60 196 L320 176 L320 184 L60 200 Z" fill="#f4e3b2" opacity="0.55"/>' +
      '<rect x="138" y="160" width="60" height="30" fill="#8c6a44" stroke="#4a3626" stroke-width="2"/><path d="M138 168 L198 168" stroke="#4a3626" stroke-width="2"/>',
    // 舞台と袖：ライトの円錐と、袖に置いた二脚の椅子
    stage: '<rect width="320" height="220" fill="#4f3b45"/><rect x="40" y="0" width="240" height="150" fill="#7c2f2b"/>' +
      [60, 90, 120, 150, 180, 210, 240].map(function (x) { return '<path d="M' + x + ' 0 L' + (x + 6) + ' 150" stroke="#62241f" stroke-width="6"/>'; }).join('') +
      '<path d="M150 0 L110 170 L210 170 L170 0 Z" fill="#f6e6b6" opacity="0.35"/><rect y="150" width="320" height="70" fill="#8a6848"/>' +
      '<g fill="#3e2c22"><rect x="14" y="150" width="26" height="6"/><rect x="16" y="120" width="4" height="34"/><rect x="34" y="156" width="4" height="22"/><rect x="16" y="156" width="4" height="22"/>' +
      '<rect x="280" y="150" width="26" height="6"/><rect x="300" y="120" width="4" height="34"/><rect x="282" y="156" width="4" height="22"/><rect x="300" y="156" width="4" height="22"/></g>',
    // 港町の通り：夕方の空、海の帯、家並みと街灯、遠くの灯台
    street: '<rect width="320" height="220" fill="#d8dcd2"/><rect width="320" height="70" fill="#e9dcc0"/>' +
      '<rect y="96" width="320" height="22" fill="#86a8b2"/><rect x="250" y="64" width="10" height="34" fill="#f1efe6"/><path d="M248 64 L262 64 L255 54 Z" fill="#3f6f9a"/>' +
      '<path d="M0 118 L0 60 L40 60 L40 44 L80 44 L80 70 L118 70 L118 52 L150 52 L150 118 Z" fill="#a8a392"/>' +
      '<g fill="#e6d9b8">' + [12, 26, 52, 92, 126].map(function (x) { return '<rect x="' + x + '" y="80" width="9" height="12"/>'; }).join('') + '</g>' +
      '<rect y="118" width="320" height="102" fill="#bda98a"/><path d="M0 168 L320 150" stroke="#a8946f" stroke-width="3"/>' +
      '<rect x="196" y="70" width="5" height="96" fill="#4b4a44"/><circle cx="198" cy="68" r="8" fill="#f4dc94"/>',
    // 記録の展示室：細長いガラス台、壁の額、小さなスピーカー
    exhibit: '<rect width="320" height="220" fill="#d9d1c0"/><rect y="150" width="320" height="70" fill="#a8977a"/>' +
      '<rect x="30" y="34" width="44" height="54" fill="#efe6d0" stroke="#6b5a44" stroke-width="3"/><rect x="246" y="34" width="44" height="54" fill="#efe6d0" stroke="#6b5a44" stroke-width="3"/>' +
      '<rect x="60" y="112" width="200" height="44" fill="#bcd5da" stroke="#5f7a80" stroke-width="3"/><rect x="70" y="156" width="8" height="40" fill="#5f5a50"/><rect x="242" y="156" width="8" height="40" fill="#5f5a50"/>' +
      '<rect x="88" y="124" width="40" height="22" fill="#f6f1e4"/><rect x="146" y="124" width="56" height="22" fill="#f6f1e4"/>' +
      '<rect x="286" y="118" width="16" height="22" rx="3" fill="#4d4a44"/><rect x="292" y="140" width="4" height="40" fill="#4d4a44"/>',
    // 宵待組の詰所：障子の窓、畳、膝の前の五つの朱椀と別の膳の白い椀
    room: '<rect width="320" height="220" fill="#cdb98f"/><rect x="20" y="12" width="280" height="96" fill="#eadcb6" stroke="#7a5f3f" stroke-width="6"/>' +
      [66, 112, 158, 204, 250].map(function (x) { return '<path d="M' + x + ' 12 L' + x + ' 108" stroke="#a88a60" stroke-width="3"/>'; }).join('') +
      '<path d="M20 44 L300 44 M20 76 L300 76" stroke="#a88a60" stroke-width="3"/><rect x="12" y="0" width="10" height="132" fill="#7a5f3f"/><rect x="298" y="0" width="10" height="132" fill="#7a5f3f"/>' +
      '<rect y="118" width="320" height="102" fill="#b49d6c"/><path d="M0 150 L320 140 M0 186 L320 176" stroke="#a08856" stroke-width="2"/>' +
      '<path d="M30 160 L210 136 L290 168 L110 200 Z" fill="#7a5a3a"/>' +
      [[96, 160], [150, 150], [196, 144], [122, 176], [176, 168]].map(function (p) { return '<ellipse cx="' + p[0] + '" cy="' + (p[1] + 8) + '" rx="17" ry="5" fill="#4d3524" opacity="0.6"/><path d="M' + (p[0] - 15) + ' ' + p[1] + ' Q' + p[0] + ' ' + (p[1] + 14) + ' ' + (p[0] + 15) + ' ' + p[1] + ' Z" fill="#a6372b"/><ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="15" ry="4" fill="#6e2018"/>'; }).join('') +
      '<path d="M240 186 L300 176 L318 194 L258 206 Z" fill="#8a6a46"/><path d="M262 186 Q276 198 290 186 Z" fill="#f2ece0"/><ellipse cx="276" cy="186" rx="14" ry="4" fill="#d9d0bc"/>',
    // 京の通り：夕方の町家の格子と提灯
    street_kyoto: '<rect width="320" height="220" fill="#d8cfdc"/><rect y="0" width="320" height="40" fill="#e9d6c2"/>' +
      '<path d="M0 44 L130 30 L130 170 L0 170 Z" fill="#6a5644"/><path d="M190 30 L320 44 L320 170 L190 170 Z" fill="#6a5644"/>' +
      [10, 30, 50, 70, 90, 110].map(function (x) { return '<path d="M' + x + ' 70 L' + x + ' 160" stroke="#8f7a5c" stroke-width="4"/>'; }).join('') +
      [206, 226, 246, 266, 286, 306].map(function (x) { return '<path d="M' + x + ' 70 L' + x + ' 160" stroke="#8f7a5c" stroke-width="4"/>'; }).join('') +
      '<path d="M0 44 L130 30 L130 40 L0 56 Z M190 30 L320 44 L320 56 L190 40 Z" fill="#3f342a"/>' +
      [[118, 64], [202, 64]].map(function (p) { return '<rect x="' + (p[0] - 1) + '" y="' + (p[1] - 14) + '" width="2" height="12" fill="#3f342a"/><ellipse cx="' + p[0] + '" cy="' + (p[1] + 8) + '" rx="10" ry="14" fill="#f2c76a"/><path d="M' + (p[0] - 10) + ' ' + (p[1] + 8) + ' L' + (p[0] + 10) + ' ' + (p[1] + 8) + '" stroke="#c9822a" stroke-width="1.5"/>'; }).join('') +
      '<rect y="170" width="320" height="50" fill="#bfb3a0"/><path d="M130 170 L100 220 M190 170 L220 220" stroke="#a89c88" stroke-width="2"/>',
    // 提灯屋：吊るした張りかけの提灯と作業台、片目の紙の鯛
    lantern_shop: '<rect width="320" height="220" fill="#c9b48b"/><rect y="0" width="320" height="22" fill="#7a5f40"/>' +
      [[60, 70, 24], [130, 60, 20], [210, 72, 26], [276, 58, 18]].map(function (p) { var s = '<path d="M' + p[0] + ' 22 L' + p[0] + ' ' + (p[1] - p[2] * 1.2) + '" stroke="#5a4430" stroke-width="2"/><ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="' + p[2] + '" ry="' + (p[2] * 1.25) + '" fill="#f4e6be"/>'; for (var k = -2; k <= 2; k++) s += '<path d="M' + (p[0] - p[2] + 2) + ' ' + (p[1] + k * p[2] * 0.4) + ' L' + (p[0] + p[2] - 2) + ' ' + (p[1] + k * p[2] * 0.4) + '" stroke="#c9a46a" stroke-width="1.2"/>'; return s; }).join('') +
      '<path d="M24 150 C30 140 44 140 50 146 L58 140 L57 150 L60 160 L50 156 C44 162 30 160 24 150 Z" fill="#c8402b"/>' +
      '<rect y="150" width="320" height="70" fill="#8a6c4a"/><rect x="90" y="150" width="160" height="16" fill="#6a4e32"/><rect x="100" y="166" width="10" height="40" fill="#5a422a"/><rect x="230" y="166" width="10" height="40" fill="#5a422a"/>'
  };
  // ---- お台場の風景（物語用の絵。実在の建物・看板の文字は描かない） ----
  function odBridge(y, x0, x1, color) {
    var t1 = x0 + (x1 - x0) * 0.3, t2 = x0 + (x1 - x0) * 0.7, m = (x0 + x1) / 2;
    return '<g stroke="' + (color || '#5c7d85') + '" fill="none" stroke-width="2.2"><path d="M' + x0 + ' ' + y + ' L' + x1 + ' ' + (y - 4) + '"/>' +
      '<path d="M' + t1 + ' ' + (y - 1) + ' V' + (y - 40) + ' M' + t2 + ' ' + (y - 3) + ' V' + (y - 42) + '"/>' +
      '<path d="M' + x0 + ' ' + (y - 6) + ' Q' + (t1 - 12) + ' ' + (y - 24) + ' ' + t1 + ' ' + (y - 40) + ' Q' + m + ' ' + (y - 8) + ' ' + t2 + ' ' + (y - 42) + ' Q' + (t2 + 14) + ' ' + (y - 24) + ' ' + x1 + ' ' + (y - 10) + '"/>' +
      [0.38, 0.46, 0.54, 0.62].map(function (k) { var x = x0 + (x1 - x0) * k; return '<path d="M' + x + ' ' + (y - 2) + ' V' + (y - 14 + Math.abs(k - 0.5) * 30) + '" stroke-width="1"/>'; }).join('') + '</g>';
  }
  var OD_SCENES = {
    // 駅の外：高架の線路と駅のひさし、植え込み
    od_station: '<rect width="320" height="220" fill="#dfe8ec"/><rect y="26" width="320" height="14" fill="#a9b4b8"/><rect y="40" width="320" height="5" fill="#8b979b"/>' +
      [30, 110, 190, 270].map(function (x) { return '<rect x="' + x + '" y="45" width="12" height="105" fill="#b9c2c5"/>'; }).join('') +
      '<path d="M70 92 L250 92 L262 108 L58 108 Z" fill="#8fa3aa"/><rect x="76" y="108" width="168" height="50" fill="#e9ecea" stroke="#8b979b" stroke-width="2"/>' +
      [96, 136, 176, 216].map(function (x) { return '<rect x="' + x + '" y="116" width="26" height="34" fill="#c7d6da"/>'; }).join('') +
      '<rect y="150" width="320" height="70" fill="#cfcabd"/><ellipse cx="20" cy="158" rx="30" ry="14" fill="#8fae8a"/><ellipse cx="300" cy="160" rx="34" ry="15" fill="#8fae8a"/>' +
      '<path d="M0 186 L320 172" stroke="#bdb6a6" stroke-width="2"/>',
    // 浜：海の向こうの橋と、白い砂の曲線
    od_beach: '<rect width="320" height="220" fill="#dbe7ea"/><rect y="0" width="320" height="60" fill="#e8eef0"/><rect y="88" width="320" height="58" fill="#94bccf"/>' +
      odBridge(100, 70, 320) + '<rect x="0" y="92" width="60" height="8" fill="#a9b7bd"/>' +
      '<path d="M0 150 Q160 120 320 148 L320 220 L0 220 Z" fill="#efe3c3"/><path d="M20 176 Q160 154 300 172" stroke="#dccb9e" stroke-width="2" fill="none"/>' +
      '<path d="M0 146 Q160 116 320 144" stroke="#f7f4ec" stroke-width="3" fill="none"/>',
    // 浜のそばの芝生：お昼を広げる場所
    od_lawn: '<rect width="320" height="220" fill="#dfe9ea"/><rect y="78" width="320" height="40" fill="#9cc3d3"/>' + odBridge(90, 120, 320) +
      '<ellipse cx="40" cy="96" rx="44" ry="30" fill="#7f9f78"/><rect x="36" y="100" width="8" height="30" fill="#6b5640"/>' +
      '<rect y="118" width="320" height="102" fill="#a9c28c"/><path d="M0 150 L320 138" stroke="#98b37b" stroke-width="3"/>' +
      '<path d="M120 176 L230 168 L242 196 L128 206 Z" fill="#e9d9b0" opacity="0.9"/>',
    // 水上バスの乗り場：桟橋と白い船
    od_jetty: '<rect width="320" height="220" fill="#e0eaee"/><rect y="84" width="320" height="136" fill="#8db8cf"/>' + odBridge(96, 0, 180) +
      '<path d="M196 108 L300 108 L290 124 L204 124 Z" fill="#fbfbf8" stroke="#3e5d68" stroke-width="2"/><rect x="214" y="96" width="56" height="12" fill="#eef2f3" stroke="#3e5d68"/>' +
      '<path d="M0 172 L170 150 L176 164 L0 190 Z" fill="#b8a07a" stroke="#6b5640" stroke-width="2"/><rect x="136" y="118" width="8" height="36" fill="#6b5640"/>' +
      '<rect x="0" y="190" width="320" height="30" fill="#cfc8bb"/>',
    // 海沿いの園路：手すりと街灯、遠くの橋
    od_path: '<rect width="320" height="220" fill="#e1eaec"/><rect y="86" width="320" height="50" fill="#99c0d1"/>' + odBridge(98, 110, 320) +
      '<rect y="136" width="320" height="84" fill="#d6cfbf"/><path d="M0 132 L320 132" stroke="#6c7a7e" stroke-width="4"/>' +
      [10, 60, 110, 160, 210, 260, 310].map(function (x) { return '<path d="M' + x + ' 132 L' + x + ' 150" stroke="#6c7a7e" stroke-width="3"/>'; }).join('') +
      '<path d="M0 144 L320 144" stroke="#6c7a7e" stroke-width="2"/><rect x="40" y="70" width="5" height="70" fill="#5b5f60"/><circle cx="42" cy="68" r="7" fill="#f1e5b2"/>' +
      '<path d="M0 196 L320 178" stroke="#c4bba8" stroke-width="2"/>',
    // 像の見えるデッキ：たいまつを掲げた像と奥の橋、木の床
    od_statue: '<rect width="320" height="220" fill="#e2e9ec"/><rect y="104" width="320" height="46" fill="#9ac0d1"/>' + odBridge(112, 150, 320) +
      '<rect x="40" y="120" width="44" height="14" fill="#9a958c"/><rect x="48" y="104" width="28" height="18" fill="#b0aba1"/>' +
      '<path d="M54 104 L56 58 L68 58 L70 104 Z" fill="#7b978f"/><circle cx="62" cy="50" r="8" fill="#7b978f"/>' +
      '<path d="M56 64 L46 26" stroke="#7b978f" stroke-width="6" stroke-linecap="round"/><path d="M41 22 Q46 10 51 22 Z" fill="#e0a03a"/>' +
      '<rect y="150" width="320" height="70" fill="#c9a979"/>' + [30, 80, 130, 180, 230, 280].map(function (x) { return '<path d="M' + x + ' 150 L' + (x - 16) + ' 220" stroke="#a8875a" stroke-width="2"/>'; }).join(''),
    // 夕方のベンチ：海に向いた長いベンチと、灯りのともり始めた橋
    od_bench: '<rect width="320" height="220" fill="#e9c9a8"/><rect y="0" width="320" height="50" fill="#c9a6b6"/><rect y="50" width="320" height="40" fill="#e3b99a"/>' +
      '<rect y="90" width="320" height="56" fill="#6f8fa6"/>' + odBridge(102, 60, 300, '#3f4f60') +
      [90, 120, 150, 180, 210, 240].map(function (x) { return '<circle cx="' + x + '" cy="' + (98 + Math.abs(x - 165) / 12) + '" r="1.6" fill="#ffe9a8"/>'; }).join('') +
      '<rect y="146" width="320" height="74" fill="#b49a80"/><rect x="60" y="164" width="200" height="10" rx="3" fill="#6a5340"/>' +
      '<rect x="70" y="174" width="8" height="26" fill="#5a4535"/><rect x="242" y="174" width="8" height="26" fill="#5a4535"/><rect x="60" y="150" width="200" height="8" rx="3" fill="#7a6048"/>'
  };
  Object.keys(OD_SCENES).forEach(function (k) { SCENES[k] = OD_SCENES[k]; });

  // 作品ごとの名前の読み替え（同じ鍵名で別の絵）
  var SCENE_ALIAS = { yoimachi: { street: 'street_kyoto', shop: 'lantern_shop' } };

  // 既存の風景カード（到着画面の絵）を背景に転用する：調べる対象の印と説明用の小さな文字を外す
  var LABELS = ['海側の文字盤', '案内', '包み紙', '小窓', '告知', '竣工', 'の年', '北 二条', '南 三条'];
  function backdropFromLandmark(svg) {
    return String(svg).replace(/ data-obj="[^"]*"/g, '').replace(/<text[^>]*>([^<]*)<\/text>/g, function (m, t) {
      return LABELS.indexOf(t) >= 0 ? '' : m;
    });
  }

  root.HTB_READER_ART = { figures: FIGS, media: MEDIA, scenes: SCENES, sceneAlias: SCENE_ALIAS, backdropFromLandmark: backdropFromLandmark };
})(typeof self !== 'undefined' ? self : this);
