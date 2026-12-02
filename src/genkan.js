// 玄関（試作 v2）：答えを見せない。家族の反応から、自分で作法に気づく。
//  ・目的だけははっきり見せる（お父さんの待つ和室まで、いい印象で上がる）。線・数字・正解の言葉は出さない。
//  ・ボタンは「できること」だけ（お辞儀・話す・上がる・向きを変える・持ち物・渡す・しゃがむ・歩く・一歩・スリッパ）。
//    ボタンの名前から答えが読めないようにする（ふざけた選択肢・答えの書いてある選択肢を置かない）。
//  ・訪問 1〜7：1＝あいさつだけ・2＝靴まで・3＝和室まで、と少しずつ増え、4〜7は条件がちがう（手本なし・手土産・はだし・総しあげ）。合格するまで同じ訪問をくり返す。
//    くり返すたびに、お母さんの間・美咲さんの靴の位置・言葉の並びが少し変わる（覚えた順番だけでは通らない）。
//  ・「がまん」が4つ切れると、お父さんに追い返される（その日はそこで終わり）。
//  ・まちがえると、その人が大げさに叫ぶ（反応）。反応は図鑑に集まる。見ていない反応は「？」のまま。
//    同じ反応は言い回しが変わり、2回目からは短い。押すと飛ばせる。
//  ・作法は「よく言われる一例」。家や地域で違う。家族の台詞はゲームのための作り話。
import * as THREE from 'three';
import { ROOM, GENKAN } from './env.js';
import { STEPS } from './sceneA.js';
import { T, setLang, ensureProps, hideAll, socks, resetActors } from './party.js';
import { makeBag } from './props.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PI = Math.PI, G = GENKAN.y, CY = 0.07;
const yawErr = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const J = (en, ja) => ({ en, ja });
// くじ：ふだんは毎回ちがう。「今日のお題」は日付から決まる（同じ日は、だれが遊んでも同じ条件）
let rand = Math.random;
const seeded = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const todayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const rnd = (a, b) => a + rand() * (b - a);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const GAMAN = 4;          // がまん（4つ切れたら追い返される）

// ================= 気づける作法 =================
export const RULES = [
  { id: 'bowDepth', name: J('Bow depth', 'お辞儀の深さ'),
    why: J('For a first visit, bow about 30°. A small nod (15°) feels casual; deeper than 45° reads as an apology.', 'はじめての家のあいさつは30度くらい。15度は軽い会釈、45度より深いと「おわび」の形になる。') ,
    src: [['岐阜県 接客研修テキスト（あいさつと姿勢）', 'https://www.pref.gifu.lg.jp/uploaded/attachment/77968.pdf'], ['nippon.com 由来からひもとく礼儀作法：お辞儀（小笠原流総師範 監修）', 'https://www.nippon.com/ja/guide-to-japan/gu020001/']], note: J('Angles are a rule of thumb. Business etiquette says 15/30/45°; some etiquette schools treat 45° as the everyday bow.', '角度は目安。接客の型は15・30・45度。礼法の流派では、ふだんのあいさつを45度とするところもある。') },
  { id: 'bowLift', name: J('When to straighten up', '頭を上げるタイミング'),
    why: J('Bow when they bow, and straighten up when they do. If you stay down, they can’t come up either.', '相手と一緒に下げ、同じくらいで上げる。下げたままだと、相手も頭を上げられない。') ,
    src: [['nippon.com 由来からひもとく礼儀作法：お辞儀', 'https://www.nippon.com/ja/guide-to-japan/gu020001/'], ['マイナビニュース 会釈とお辞儀の違い', 'https://news.mynavi.jp/article/20201217-1590396/']], note: J('Sources describe breathing through the bow so movements match; “come up together” is our simplification.', '息に合わせて下げ上げすると動きが合う、という説明はある。「一緒に上げる」はゲーム用にまとめた言い方。') },
  { id: 'shortHello', name: J('Short hello, with your name', '玄関では短く、名前を言う'),
    why: J('At the door, just “Nice to meet you, I’m ___.” Say your name. The proper greeting comes later, seated in the room.', '玄関では「はじめまして、〇〇と申します」と短く、名前を言う。ちゃんとしたあいさつは、部屋に通されて座ってから。') ,
    src: [['nippon.com 靴を脱ぐ「玄関」は家の結界！', 'https://www.nippon.com/ja/guide-to-japan/gu020004/'], ['tsunagu Japan 訪問マナー', 'https://www.tsunagujapan.com/ja/wow_02461/']], note: J('For a short visit, everything may happen at the door.', '短い訪問では、玄関で用事が終わることもある。') },
  { id: 'waitDozo', name: J('Wait for “dōzo”', '「どうぞ」を待って上がる'),
    why: J('In Japanese homes, the floor is one step above the entryway. Wait for “Dōzo, agatte” (“Please, come in”) before stepping up, and say “Ojama shimasu” (“Sorry to intrude”).', '家の人に「どうぞ、上がって」と言われてから上がる。そのとき「お邪魔します」。') ,
    src: [['LIVE JAPAN 日本人宅を訪問する際の10の心得', 'https://livejapan.com/ja/article-a0000693/'], ['tsunagu Japan 訪問マナー', 'https://www.tsunagujapan.com/ja/wow_02461/']] },
  { id: 'faceFront', name: J('Step up facing forward', '前を向いて上がる'),
    why: J('Stepping up backwards turns your back (and your butt) on your host. Face forward, then kneel and turn your shoes around.', 'うしろ向きで上がると、出迎えた人にお尻を向けてしまう。前を向いて上がり、あとでひざをついて靴を直す。') ,
    src: [['nippon.com 靴を脱ぐ「玄関」は家の結界！', 'https://www.nippon.com/ja/guide-to-japan/gu020004/'], ['美的.com 靴を脱ぐのが下品？', 'https://www.biteki.com/life-style/feature/231861']], note: J('If you can’t crouch, sitting sideways on the step is fine.', 'しゃがめない人は、上がりかまちに斜めに座って直してもよい。') },
  { id: 'shoes', name: J('Shoes: toes to the door, off to the side', '靴は、つま先を外へ・はしに'),
    why: J('Kneel, turn your shoes so the toes face the door, and move them to the side. The middle is the walkway.', 'ひざをついて、靴のつま先を戸へ向け、はしに寄せる。真ん中は人が通る道。') ,
    src: [['nippon.com 靴を脱ぐ「玄関」は家の結界！', 'https://www.nippon.com/ja/guide-to-japan/gu020004/'], ['LIVE JAPAN 日本人宅を訪問する際の10の心得', 'https://livejapan.com/ja/article-a0000693/']] },
  { id: 'shikii', name: J('Don’t step on the threshold', '敷居をふまない'),
    why: J('Step over the wooden threshold (shikii) into the room. It traditionally marks the family’s boundary, and stepping on it wears it down. The same goes for the edges of tatami (straw floor mats).', '部屋の入口の木（敷居）は、ふまずにまたぐ。家の境とされ、ふむと傷む。畳のふちも同じ。') ,
    src: [['PRESIDENT Online（小笠原流礼法 宗家の本より）', 'https://president.jp/articles/-/17253'], ['和樂web 畳のへりを踏むなの理由', 'https://intojapanwaraku.com/lifestyle/308473/']], note: J('Not stepping on the threshold is solid. Tatami edges: opinions differ (the Ogasawara school head says it isn’t a formal rule).', '敷居をふまないは確か。畳のへりは説が分かれる（小笠原流の宗家は礼法の決まりではないと言う）。') },
  { id: 'slippers', name: J('Slippers off before tatami', 'スリッパは畳の前でぬぐ'),
    why: J('Slippers are for the hallway. Take them off before a tatami (straw-mat) room and go in wearing socks.', 'スリッパは廊下まで。畳の部屋には、ぬいで靴下で入る。') ,
    src: [['nippon.com スリッパ', 'https://www.nippon.com/ja/japan-glances/jg00129/'], ['LIVE JAPAN 日本人宅を訪問する際の10の心得', 'https://livejapan.com/ja/article-a0000693/']] },
  { id: 'gift', name: J('When to hand over a gift', '手土産をわたす時'),
    why: J('Normally you give a gift in the room, after the formal greeting. The exception is anything cold or perishable, like ice cream: hand it over at the door (“It’s cold, so…”) so it can go straight in the freezer.', 'ふつうは部屋に通され、ちゃんとあいさつしてから渡す。アイスや生ものなど冷やすものだけは、玄関で「冷たいものなので」と先に渡す。') ,
    src: [['大丸松坂屋 彼氏の家への手土産', 'https://www.daimaru-matsuzakaya.jp/special/temiyage/contents11/'], ['nippon.com 靴を脱ぐ「玄関」は家の結界！', 'https://www.nippon.com/ja/guide-to-japan/gu020004/']], note: J('Some say to avoid frozen gifts if you don’t know the host’s freezer space.', '相手の冷凍庫の事情がわからないなら、冷凍品は避けるほうが無難、という意見もある。') },
  { id: 'socks', name: J('No bare feet indoors', 'はだしで上がらない'),
    why: J('Going barefoot into someone’s home is considered rude. On a sandal day, bring socks and put them on at the door before you step up.', 'よその家に、はだしで上がるのは失礼とされる。サンダルの日は靴下を持って行き、上がる前に玄関ではく。') ,
    src: [['ゼクシィ 夏の親あいさつマナークイズ（岩下宣子 監修）', 'https://zexy.net/article/app002007021/'], ['nippon.com 靴を脱ぐ「玄関」は家の結界！', 'https://www.nippon.com/ja/guide-to-japan/gu020004/']] },
  // ---- 和室（訪問8） ----
  { id: 'zabuton', name: J('The cushion: wait, and never step on it', '座布団は、すすめられてから・ふまない'),
    why: J('A floor cushion (zabuton) is set out for you — but don’t use it yet. Sit on the tatami near the door, greet, and move onto it only when they offer. Never stand or walk on it.', '座布団があっても、すぐには使わない。入口に近い畳に座ってあいさつし、「どうぞ」とすすめられてから上がる。座布団は、ふまない・上に立たない。'),
    src: [['ゼクシィ 訪問先での「礼儀作法」と「立ち居振る舞い」', 'https://zexy.net/newlife/manual/mns_okuri/chapter3.html'], ['日常のマナー 和室の席次と振る舞い（kpc.or.jp）', 'https://www.kpc.or.jp/manner/manner201505/']],
    note: J('Some guides say to wait beside the cushion. If they tell you to use it right away, it’s fine to.', '座布団の横で待つ、という説明もある。すぐ使うように言われたら、使ってよい。') },
  { id: 'seatedGreet', name: J('The real greeting: seated, in full', 'ちゃんとしたあいさつは、座ってから'),
    why: J('At the door you kept it short. Now, kneeling on the tatami, give the full greeting: your name, and thanks for having you.', '玄関では短く。部屋では、畳に座ってから、名前と、招いてもらったお礼をきちんと言う。'),
    src: [['ゼクシィ 訪問先での「礼儀作法」と「立ち居振る舞い」', 'https://zexy.net/newlife/manual/mns_okuri/chapter3.html'], ['MOTTAINAI 日常のマナー 訪問編④「和室に通されたら」', 'https://www.mottainai.info/posts/20160726/']] },
  { id: 'seatedBow', name: J('A seated bow, off the cushion', '座ったお辞儀は、畳の上で'),
    why: J('Kneeling, put your hands on the tatami and bow. Do it on the tatami — bowing while sitting on the cushion is considered rude.', '正座のまま、両手を畳について頭を下げる。座布団に乗ったままのお辞儀は失礼とされる。'),
    src: [['日常のマナー 和室の席次と振る舞い（kpc.or.jp）', 'https://www.kpc.or.jp/manner/manner201505/'], ['ゼクシィ 訪問先での「礼儀作法」と「立ち居振る舞い」', 'https://zexy.net/newlife/manual/mns_okuri/chapter3.html']] },
  { id: 'giftHand', name: J('Gift: out of the bag, front facing them', '手土産は袋から出し、正面を相手へ'),
    why: J('The paper bag is only for carrying. Take the gift out, turn it so the front faces them, and offer it with both hands. The bag goes home with you.', '紙袋は持ち運び用。中から出して、相手から正面が見える向きに回し、両手で差し出す。袋は持ち帰る。'),
    src: [['All About 手土産の渡し方', 'https://allabout.co.jp/gm/gc/220718/'], ['ゼクシィ 結婚挨拶の手土産の渡し方', 'https://zexy.net/article/app002110012/']] },
];
const BASE = ['bowDepth', 'bowLift', 'shortHello', 'waitDozo', 'faceFront', 'shoes', 'shikii', 'slippers'];
const ROOM_RULES = ['zabuton', 'seatedGreet', 'seatedBow', 'giftHand'];

// ================= 訪問（日ごとの条件） =================
const DOOR = ['bowDepth', 'bowLift', 'shortHello', 'waitDozo'];
const NOTE_ALONE = J('Misaki went in ahead. This time, you’re on your own.', '美咲さんは先に家の中。今日はひとりで。');
const NOTE_BARE = J('A hot day. You came barefoot in sandals.', '暑い日。はだしにサンダルで来た。');
// 少しずつ増える：1＝玄関のあいさつだけ → 2＝靴まで → 3＝和室まで → 4〜7＝条件が変わる
//  upto：その日はどこまで（up＝上がるまで・shoes＝靴まで・なし＝和室まで）
export const VISITS = [
  { n: 1, name: J('Hello at the door', '玄関であいさつ'), note: J('Misaki is with you. Watch her.', '美咲さんと一緒。美咲さんをよく見て。'), demo: true, upto: 'up', rules: DOOR,
    goal: J('GOAL: Greet Misaki’s mom — and get invited in.', '目的：お母さんにあいさつして、家に上がる') },
  { n: 2, name: J('Your shoes', '靴をそろえる'), note: J('Today: up to what you do with your shoes.', '今日は、上がったあとの靴まで。'), demo: true, upto: 'shoes', rules: [...DOOR, 'faceFront', 'shoes'],
    goal: J('GOAL: Step up into the house — shoes and all, done right.', '目的：家に上がって、靴まできちんと') },
  { n: 3, name: J('To the tatami room', '和室まで'), note: J('Today: all the way to the room where her dad is waiting.', '今日は、お父さんの待つ和室まで。'), demo: true },
  { n: 4, name: J('Nobody to copy', '美咲さんは先に中へ'), note: NOTE_ALONE, demo: false },
  { n: 5, name: J('A gift in hand', '手土産を持って'), note: null, demo: true, gift: true },
  { n: 6, name: J('Summer sandals', '夏・はだしにサンダル'), note: NOTE_BARE, demo: true, bare: true },
  { n: 7, name: J('Everything at once', '総しあげ'), note: null, demo: false, gift: true, bare: true },
  { n: 8, name: J('The tatami room', '和室であいさつ'), note: J('You made it into the room. Now comes the greeting that really counts.', '和室に通された。ここからが本番のあいさつ。'), demo: true, room: true, gift: true,
    goal: J('GOAL: Greet Misaki’s parents properly in the tatami room.', '目的：和室で、ご両親にきちんとあいさつする') },
];
export const VISIT_FREE = { n: VISITS.length + 1, name: J('Random day', 'おまかせの日'), note: null, free: true };
export const VISIT_DAILY = { n: VISITS.length + 1, name: J('Today’s challenge', '今日のお題'), note: J('Same conditions for everyone today. Changes every day.', '今日は、だれが遊んでも同じ条件。毎日かわる。'), free: true, daily: true };
export const visitRules = v => v.room ? ROOM_RULES : [...(v.rules || BASE), ...(v.gift ? ['gift'] : []), ...(v.bare ? ['socks'] : [])];

// 失敗したときの大きな叫び（同じ反応は、くり返すたびに言い回しが変わる）
export const SHOUT = {
  shallow: { who: 'mother', rule: 'bowDepth', ic: '🙇', tip: J('A first visit calls for more than a quick nod.', 'はじめての家は、会釈より深く'), v: [J('THAT’S IT?!', 'かるっ！！'), J('JUST A NOD?!', '会釈ーっ！？')] },
  deep: { who: 'mother', rule: 'bowDepth', ic: '🙇', tip: J('That deep is the shape of an apology.', 'そこまで深いと「おわび」の形'), v: [J('WHAT DID YOU DO?!', '謝りに来たの！？'), J('TOO DEEP!!', '深すぎーっ！！')] },
  bonk: { who: 'mother', rule: 'bowDepth', ic: '💥', tip: J('Too deep, too close — heads collide.', '深すぎて近すぎると、ごっつん'), v: [J('OWWW!!', 'いったーい！！'), J('BONK!!', 'ごっつーん！！')] },
  noBow: { who: 'mother', rule: 'bowDepth', ic: '🙇', tip: J('Before anything else: a bow.', 'まずはお辞儀から'), v: [J('NO BOW?!', 'お辞儀はーっ！？'), J('JUST WALKED IN?!', 'すっと入ったーっ！！')] },
  stuck: { who: 'mother', rule: 'bowLift', ic: '⏳', tip: J('Stay down, and she can’t come up either.', '下げたままだと、相手も上げられない'), v: [J('LIFT YOUR HEAD!', '顔を上げなさーい！'), J('STILL DOWN THERE?!', 'いつまでーっ！？')] },
  pingpong: { who: 'mother', rule: 'bowLift', ic: '🔁', tip: J('Bow with her, not after her.', '相手と同時に下げる。遅れるとまた下げられる'), v: [J('IT NEVER ENDS!', '終わらなーい！'), J('ANOTHER BOW?!', 'まだ下げるのーっ！？')] },
  long: { who: 'mother', rule: 'shortHello', ic: '🚪', tip: J('Keep it short at the door. Save the speech for the room.', '玄関では短く。長いあいさつは部屋で'), v: [J('WRAP IT UP! I’M FREEZING!', '長ーい！ 寒ーい！'), J('SAVE IT FOR INSIDE!', 'それ部屋でーっ！！')] },
  noName: { who: 'mother', rule: 'shortHello', ic: '📛', tip: J('Say your name.', '名前を名乗る'), v: [J('SAY YOUR NAME!', '名乗りなさーい！'), J('WHO ARE YOU?!', 'だれーっ！？')] },
  noDozo: { who: 'mother', rule: 'waitDozo', ic: '✋', tip: J('Wait until you’re invited up.', '「どうぞ」と言われてから上がる'), v: [J('I DIDN’T SAY DŌZO!', '「どうぞ」って言ってなーい！'), J('NOT YET!!', 'まだーっ！！')] },
  back: { who: 'mother', rule: 'faceFront', ic: '🍑', tip: J('Don’t turn your back on your host.', '迎えてくれた人に、背中を向けない'), v: [J('BUTT FIRST?!', 'お尻ーーっ！！'), J('BACK FIRST?!', '背中ーーっ！！')] },
  shoesLeft: { who: 'mother', rule: 'shoes', ic: '👞', tip: J('Leave your shoes as they fall, and someone else has to fix them.', 'ぬぎっぱなしの靴は、だれかが直すことになる'), v: [J('YOUR SHOES!!', '靴ーーっ！！'), J('JUST LEAVING THEM THERE?!', 'ぬぎっぱなしーっ！！')] },
  shoesIn: { who: 'mother', rule: 'shoes', ic: '👞', tip: J('Toes out, so they’re ready when you leave.', 'つま先は外へ。帰りにすぐはける'), v: [J('WRONG WAY!!', '逆ーーっ！！'), J('THEY’RE FACING IN?!', '家に向いてるーっ！！')] },
  shoesMid: { who: 'mother', rule: 'shoes', ic: '👞', tip: J('The middle is everyone’s path.', '真ん中は、みんなの通り道'), v: [J('NOT THE MIDDLE!', '真ん中ーっ！'), J('THAT’S THE WALKWAY!', '通れなーい！！')] },
  shoesSide: { who: 'mother', rule: 'shoes', ic: '👞', tip: J('Line them up straight, toes to the door.', 'まっすぐ、つま先を戸へ'), v: [J('SIDEWAYS?!', '横ーっ！？'), J('WHAT ANGLE IS THAT?!', 'なにその向きーっ！？')] },
  shikii: { who: 'father', rule: 'shikii', ic: '🚪', tip: J('Step over the threshold, not on it.', '敷居は、ふまずにまたぐ'), v: [J('NOT THE THRESHOLD!!', '敷居をふむなーっ！！'), J('CREEEAK!!', 'ぎしっ！！')] },
  slippers: { who: 'father', rule: 'slippers', ic: '🩴', tip: J('Slippers stay in the hallway.', 'スリッパは廊下まで'), v: [J('SLIPPERS!!!', 'スリッパーーーっ！！'), J('MY TATAMI!!', '畳ーーっ！！')] },
  giftEarly: { who: 'mother', rule: 'gift', ic: '🎁', tip: J('Most gifts are given in the room.', 'ふつうの手土産は、部屋で渡す'), v: [J('TOO EARLY!!', 'まだ早ーい！！'), J('AT THE DOOR?!', '玄関でーっ！？')] },
  melt: { who: 'mother', rule: 'gift', ic: '🍦', tip: J('Cold gifts go to the host right away.', '冷たい手土産は、すぐ渡す'), v: [J('IT’S MELTING!!', 'とけるーーっ！！'), J('THE ICE CREAM!!', 'アイスーーっ！！')] },
  bare: { who: 'mother', rule: 'socks', ic: '🧦', tip: J('Sandal day? Bring socks.', 'サンダルの日は、靴下を持って'), v: [J('BARE FEET?!', 'はだしーーっ！！'), J('TOES?! ON MY FLOOR?!', '足ーーっ！！')] },
  cushionStep: { who: 'father', rule: 'zabuton', ic: '🟫', tip: J('Never step on a cushion.', '座布団は、ふまない'), v: [J('NOT ON THE CUSHION!!', '座布団をふむなーっ！！'), J('YOU’RE STANDING ON IT?!', '乗ってるーっ！？')] },
  cushionSit: { who: 'mother', rule: 'zabuton', ic: '⏳', tip: J('Wait until they offer the cushion.', '座布団は、すすめられてから'), v: [J('ALREADY SITTING?!', 'もう座ってるーっ！？'), J('MAKING YOURSELF AT HOME?!', 'くつろいでるーっ！？')] },
  standGreet: { who: 'father', rule: 'seatedGreet', ic: '🧍', tip: J('In the room, sit down before you greet.', '部屋のあいさつは、座ってから'), v: [J('FROM UP THERE?!', '立ったままーっ！？'), J('SIT DOWN FIRST!!', 'まず座れーっ！！')] },
  shortGreet: { who: 'father', rule: 'seatedGreet', ic: '🙊', tip: J('This is the time for the full greeting — thanks included.', '部屋では、お礼まできちんと'), v: [J('THAT’S ALL?!', 'それだけーっ！？'), J('AND…?!', '……で！？')] },
  zaShallow: { who: 'father', rule: 'seatedBow', ic: '🙇', tip: J('Hands on the tatami — a real bow.', '手を畳について、しっかり下げる'), v: [J('A NOD?! SITTING DOWN?!', '座って会釈ーっ！？'), J('LOWER!!', 'もっと下ーっ！！')] },
  noZarei: { who: 'father', rule: 'seatedBow', ic: '🙇', tip: J('Add a bow to your greeting.', 'あいさつには、お辞儀を添えて'), v: [J('NO BOW?!', 'お辞儀はーっ！？'), J('JUST WORDS?!', '言葉だけーっ！？')] },
  cushionBow: { who: 'mother', rule: 'seatedBow', ic: '🟫', tip: J('Bow on the tatami, not on the cushion.', 'お辞儀は、座布団の上ではなく畳で'), v: [J('ON THE CUSHION?!', '座布団の上でーっ！？'), J('GET OFF FIRST!', 'おりてからーっ！')] },
  giftBag: { who: 'mother', rule: 'giftHand', ic: '🛍', tip: J('Take the gift out of the bag.', '手土産は、袋から出して'), v: [J('BAG AND ALL?!', '袋ごとーっ！？'), J('THE PAPER BAG TOO?!', '紙袋ーっ！？')] },
  giftBack: { who: 'father', rule: 'giftHand', ic: '🔄', tip: J('Turn the front toward them.', '正面を、相手に向けて'), v: [J('IT’S BACKWARDS!!', '逆だーっ！！'), J('I CAN’T READ IT!', '読めーん！！')] },
  giftForgot: { who: 'mother', rule: 'giftHand', ic: '🎁', tip: J('Hand over your gift before you settle in.', '手土産は、くつろぐ前に渡す'), v: [J('THE GIFT?!', '手土産はーっ！？'), J('STILL HOLDING IT?!', '持ったままーっ！？')] },
  phone: { who: 'mother', rule: null, ic: '📱', tip: J('No phone while someone is greeting you.', 'あいさつ中に、スマホは見ない'), v: [J('PHONE?! NOW?!', 'スマホーーっ！！'), J('RIGHT NOW?!', 'いま見るーっ！？')],
    why: J('Looking at your phone while someone is greeting you feels like you’re ignoring them.', 'あいさつされている時にスマホを見ると、相手を無視しているように見える。') },
  kaere: { who: 'father', rule: null, v: [J('GO HOME!!', '帰りなさーーい！！'), J('ENOUGH! GO HOME!!', 'もういい、帰りなさーい！！')],
    why: J('When all four “patience” marks are gone, you get sent home.', '「がまん」が4つ切れると、追い返される。') },
  joyM: { who: 'mother', rule: null, joy: true, v: [J('OH, WHAT A GEM!', 'まあ、なんていい子！'), J('WELCOME, WELCOME!', 'よく来たわね〜！')],
    why: J('Only when you get every one of the day’s manners right (on a short visit).', 'その日の作法を全部できた時だけ（短い訪問の日）。') },
  joy: { who: 'father', rule: null, joy: true, v: [J('…IMPRESSIVE!', '……やるじゃないか！'), J('…WELL DONE!', '……見事だ！')],
    why: J('Only when you get every one of the day’s manners right.', 'その日の作法を全部できた時だけ。') },
};
export const SHOUT_KEYS = Object.keys(SHOUT);
const NAME = { father: J('Dad', 'お父さん'), mother: J('Mom', 'お母さん'), partner: J('Misaki', '美咲'), player: J('You', 'あなた') };
const UI = {
  goal: J('GOAL: Reach the room where Misaki’s dad is waiting — and make a good impression.', '目的：お父さんの待つ和室まで、いい印象で上がる'),
  visit: v => J(`VISIT ${v.n}`, `訪問${v.n}`),
  day: (v, n) => v.daily ? J(`Today’s challenge · Try ${n}`, `今日のお題・${n}回目`) : J(`${v.free ? 'Random day' : 'Visit ' + v.n} · Day ${n}`, `${v.free ? 'おまかせ' : '訪問' + v.n}・${n}日目`),
  dayOnly: n => J(`Day ${n}`, `${n}日目`),
  loop: J('(…Somehow, it’s the same day again. Same door.)', '（……なぜか、またこの日の玄関に立っている）'),
  giftNote: t => t === 'ice' ? J('Today’s gift: ice cream.', '今日の手土産：アイスクリーム') : J('Today’s gift: yōkan (sweet bean jelly).', '今日の手土産：ようかん'),
  start: J('START', 'スタート'), startHint: J('Click or press Space', 'クリック／スペースキー'),
  bow: J('Bow', 'お辞儀'), talk: J('Talk', '話す'), up: J('Step up', '上がる'), turn: J('Turn around', '向きを変える'),
  items: J('Your things', '持ち物'), give: J('Hand over', '渡す'), back: J('Never mind', 'やめる'),
  rot: J('Turn', '回る'), pip: J('Side view', '横から'),
  best: J('PERFECT!', '見事！'), good: J('Good', 'よい'), sync: J('IN SYNC!', 'ピタッ！'),
  iSocks: J('Socks', '靴下'), iHanky: J('Handkerchief', 'ハンカチ'), iPhone: J('Phone', 'スマホ'),
  kneel: J('Kneel down', 'しゃがむ'), goIn: J('Go on in', '奥へ進む'),
  rotL: J('Turn', '回す'), rotR: J('Turn', '回す'), movL: J('Move', '動かす'), movR: J('Move', '動かす'), put: J('Set down', '置く'),
  walk: J('Walk', '歩く'), step1: J('Take a step', '一歩'), slip: J('Slippers', 'スリッパ'),
  newShout: J('NEW! Added to your Reaction Book', 'NEW！ 反応図鑑に追加'),
  sit: J('Sit', '座る'), gift: J('Gift', '手土産'), cushion: J('Onto the cushion', '座布団へ'),
  out: J('Take it out', '袋から出す'), spin: J('Turn it', '回す'), offer: J('Offer it', '差し出す'),
};

// ================= 物語：結婚のゆるしをもらいに行く。いまどこまで来たか =================
export const ROAD = [J('Genkan', '玄関'), J('Tatami room', '和室'), J('The meal', '食事'), J('Seeing you off', '見送り'), J('Their blessing', 'ゆるし')];
export const ROAD_READY = 2;   // 遊べるのは、玄関と和室まで
export const roadAt = v => v && v.room ? 1 : 0;
export function roadHTML(at, cleared, en) {
  const T2 = o => en ? o.en : o.ja;
  return `<span class="gk-road"><small>${en ? 'The road to their blessing' : '「結婚のゆるし」までの道'}</small>` + ROAD.map((r, i) => {
    const cls = i === at ? 'now' : i < cleared ? 'done' : i >= ROAD_READY ? 'soon' : '';
    return `${i ? '<i>›</i>' : ''}<span class="${cls}">${esc(T2(r))}${i >= ROAD_READY ? `<em>${en ? 'coming soon' : '準備中'}</em>` : ''}</span>`;
  }).join('') + '</span>';
}
// 家族（作り話）：お母さんはおしゃべり、お父さんは無口で、気に入らないと眼鏡をふく
export const CAST = [
  { who: J('Mom · Kazuko', 'お母さん・和子'), line: J('Chatty. Always says “Ara ara!”', 'おしゃべり。口ぐせは「あらあら」') },
  { who: J('Dad · Makoto', 'お父さん・誠'), line: J('Says almost nothing but “Mm.” Wipes his glasses when he’s not pleased.', '無口で「うむ」だけ。気に入らないと、だまって眼鏡をふく') },
  { who: J('Misaki', '美咲さん'), line: J('Your partner. Today you’re asking her parents for their blessing.', 'あなたの恋人。今日は、結婚のゆるしをもらいに来た') },
];
export const castHTML = en => `<p class="gk-cast">${CAST.map(c => `<span><b>${esc(en ? c.who.en : c.who.ja)}</b>${esc(en ? c.line.en : c.line.ja)}</span>`).join('')}</p>`;

// あいさつ（「話す」を押している間だけ話しつづける。どこで止めるかが腕前）
//  はじめまして → 名前 → （少し間）→ 本日はお招きいただき…… と、押しつづけると長いあいさつになる
const GREET = {
  ja: [['はじめまして。', 0, 0.8], ['高橋と申します。', 0.8, 1.0], ['本日はお招きいただき、', 2.25, 1.1], ['誠にありがとうございます。', 3.35, 1.1], ['わたくし、美咲さんとは——', 4.45, 1.2]],
  en: [['Nice to meet you. ', 0, 0.8], ['I’m Takahashi. ', 0.8, 1.0], ['Thank you so much for ', 2.25, 1.1], ['inviting me today. ', 3.35, 1.1], ['Misaki and I have been— ', 4.45, 1.2]],
};
const NAME_END = 1.8, LONG_AT = 2.75, GREET_END = 5.65;
const greetText = (L, t) => GREET[L].map(([s, a, d]) => t <= a ? '' : s.slice(0, Math.ceil(s.length * Math.min(1, (t - a) / d)))).join('');
// 腕前（0＝まちがい、1＝ふつう、2＝よい、3＝見事）
export const GRADE_NAME = [J('Miss', 'まちがい'), J('OK', 'ふつう'), J('Good', 'よい'), J('Perfect', '見事')];

// ================= 手土産の袋（名前が両面に書いてある） =================
let BAGS = null;
function makeBags(ctx) {
  if (BAGS) return BAGS;
  const mk = (type) => {
    const g = makeBag();
    if (type === 'ice') g.traverse(o => { if (o.isMesh && o.material && o.material.color && o.geometry.type === 'PlaneGeometry') { o.material = o.material.clone(); o.material.color.set('#4d9be0'); } });
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 256; const c = cv.getContext('2d');
    c.fillStyle = type === 'ice' ? '#eaf6ff' : '#f6ecd8'; c.fillRect(0, 0, 320, 256);
    c.fillStyle = type === 'ice' ? '#1f6fb8' : '#6b3a1a'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 86px "Hiragino Maru Gothic ProN","M PLUS Rounded 1c",sans-serif';
    c.fillText(type === 'ice' ? 'アイス' : 'ようかん', 160, 100);
    c.font = '800 54px sans-serif'; c.fillText(type === 'ice' ? '❄ ICE ❄' : '羊羹', 160, 190);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.19), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); m.position.set(0, 0.15, s * 0.0615); if (s < 0) m.rotation.y = PI; g.add(m); }
    ctx.R.scene.add(g); g.visible = false; return g;
  };
  BAGS = { ice: mk('ice'), sweets: mk('sweets') };
  return BAGS;
}

// ================= 画面（目的・日・がまん・頭の上の記号・できること） =================
function gkHud(ctx) {
  const root = document.getElementById('gk');
  const q = s => root.querySelector(s);
  // キーも、押した瞬間に覚えておく（動きの途中で押しても、あとで受け取る）
  const onKey = e => {
    if (root.hidden || e.repeat || document.body.classList.contains('gk-react') || document.body.classList.contains('gk-wait')) return;
    const k = e.key === ' ' ? ' ' : (e.key || '').toLowerCase(), v = H.list.find(x => !x.hold && x.key === k);
    if (v) H.tapped = v.id;
  };
  addEventListener('keydown', onKey); ctx.onAbort(() => removeEventListener('keydown', onKey));
  const H = {
    held: new Set(), tapped: null, list: [],
    show(on) { root.hidden = !on; document.body.classList.toggle('genkan', on); },
    goal(text) { q('.gk-goal').textContent = text || ''; },
    day(text) { q('.gk-day').textContent = text || ''; },
    gaman(left, hit, heal) {
      const el = q('.gk-gaman'); if (!el) return;
      el.innerHTML = `<small>${esc(T(J('Patience', 'がまん')))}</small>` + Array.from({ length: GAMAN }, (_, i) => `<i class="${i < left ? '' : 'x'}${hit && i === left ? ' hit' : ''}${heal && i === left - 1 ? ' heal' : ''}">♨</i>`).join('');
    },
    // はじめの画面：訪問・日・目的・今日の条件・スタート。押すまで始まらない
    async start(ctx, big, sub, goal, note, label, hint, extra = '') {
      const el = q('.gk-start');
      el.innerHTML = `<p class="d">${esc(big)}</p><p class="sub">${esc(sub)}</p><p class="g">${esc(goal)}</p>${note ? `<p class="n">${esc(note)}</p>` : ''}${extra}<p class="s"><b>${esc(label)}</b></p><p class="h">${esc(hint)}</p>`;
      el.hidden = false; document.body.classList.add('gk-wait');
      let go = false;
      const fire = e => { if (e.type === 'keydown' && (![' ', 'Enter'].includes(e.key) || e.repeat)) return; if (e.type === 'keydown') e.preventDefault(); go = true; };
      el.addEventListener('pointerdown', fire); addEventListener('keydown', fire);
      const off = () => { el.removeEventListener('pointerdown', fire); removeEventListener('keydown', fire); el.hidden = true; document.body.classList.remove('gk-wait'); };
      ctx.onAbort(off);
      window.__shosa.gk.waitStart = true;
      try { await ctx.until(() => go); } finally { off(); window.__shosa.gk.waitStart = false; }
      ctx.input.down.delete(' '); ctx.input.pressed.delete(' ');
      ctx.sfx.play('kira', 0.6);
    },
    // できること（ボタン）。hold は押している間。key はキーボード
    verbs(list) {
      // 少し前に押したボタンが、新しい一覧にもあれば残す（話し終わりの短い間に押しても、なくさない）
      const keep = H.tapped && (list || []).some(v => v.id === H.tapped && !v.hold) ? H.tapped : null;
      const box = q('.gk-verbs'); box.innerHTML = ''; H.held.clear(); H.tapped = keep; H.list = list || []; box.classList.toggle('many', H.list.length >= 6);
      window.__shosa.gk && (window.__shosa.gk.verbs = H.list.map(v => v.id));
      for (const v of H.list) {
        const b = document.createElement('button'); b.className = 'vb' + (v.hold ? ' hold' : '');
        const kn = v.key === ' ' ? 'Space' : v.key.toUpperCase();
        b.innerHTML = `<kbd>${kn}</kbd>${v.icon ? `<i>${v.icon}</i>` : ''}${esc(T(v.label))}`;
        b.dataset.id = v.id;
        b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (_) { /* */ } b.classList.add('on'); if (v.hold) H.held.add(v.id); else H.tapped = v.id; });
        const up = () => { b.classList.remove('on'); H.held.delete(v.id); };
        b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', e => e.preventDefault());
        box.appendChild(b);
      }
    },
    isHeld(id) { const v = H.list.find(x => x.id === id); return !!v && (H.held.has(id) || ctx.input.key(v.key)); },
    takeTap() {
      let id = H.tapped; H.tapped = null;
      if (document.body.classList.contains('gk-react')) return null;
      if (!id) for (const v of H.list) if (!v.hold && ctx.input.hit(v.key)) { id = v.id; break; }
      if (id) for (const v of H.list) if (!v.hold) ctx.input.pressed.delete(v.key);   // 同じ1回の押しを、2回に数えない
      return id;
    },
    // 頭の上の記号（マンガの記号）：! ? … ♪ 💦
    mark(actor, sym, sec = 1.8) {
      const el = document.createElement('span'); el.className = 'gk-mk'; el.textContent = sym;
      q('.gk-marks').appendChild(el);
      let t = 0;
      const stop = ctx.every(dt => {
        t += dt;
        const p = actor.headPos().add(V3(0, 0.3, 0)).project(ctx.R.camera);
        el.style.left = ((p.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - p.y) / 2 * innerHeight) + 'px';
        el.style.opacity = p.z < 1 ? Math.min(1, (sec - t) * 3) : 0;
        if (t >= sec) { stop(); el.remove(); }
      });
      ctx.onAbort(() => el.remove());
    },
    // ほめ言葉（見事・よい）：頭の上から、ふわっと上がって消える
    word(actor, text, kind = 'good', sec = 1.4) {
      const el = document.createElement('span'); el.className = 'gk-word ' + kind; el.textContent = text;
      q('.gk-marks').appendChild(el);
      let t = 0;
      const stop = ctx.every(dt => {
        t += dt;
        const p = actor.headPos().add(V3(0, 0.34 + t * 0.12, 0)).project(ctx.R.camera);
        el.style.left = ((p.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - p.y) / 2 * innerHeight) + 'px';
        el.style.opacity = p.z < 1 ? Math.min(1, (sec - t) * 3) : 0;
        if (t >= sec) { stop(); el.remove(); }
      });
      ctx.onAbort(() => el.remove());
    },
  };
  return H;
}

// ================= マンガの湯気（白いもくもく・ふち線つき） =================
let STEAM = null;
function steamPool(ctx) {
  if (STEAM) return STEAM;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  const blobs = [[64, 70, 30], [40, 74, 22], [88, 74, 22], [52, 50, 22], [78, 50, 20]];
  c.fillStyle = '#2a1608'; for (const [x, y, r] of blobs) { c.beginPath(); c.arc(x, y, r + 5, 0, PI * 2); c.fill(); }
  c.fillStyle = '#ffffff'; for (const [x, y, r] of blobs) { c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill(); }
  c.fillStyle = '#e6eef5'; for (const [x, y, r] of blobs) { c.beginPath(); c.arc(x + r * 0.25, y + r * 0.3, r * 0.55, 0, PI * 2); c.fill(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  STEAM = [];
  for (let i = 0; i < 6; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })); m.visible = false; m.userData.noToon = true; ctx.R.scene.add(m); STEAM.push(m); }
  return STEAM;
}

// ================= 花びら（見事の時に舞う） =================
let PETALS = null;
function petals(ctx, at, n = 26) {
  if (!PETALS) {
    PETALS = [];
    const geo = new THREE.PlaneGeometry(0.035, 0.024);
    const cols = ['#ffc6d6', '#ffb0c8', '#fff2a8', '#ffd9e4'];
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide, transparent: true, toneMapped: false, depthWrite: false }));
      m.userData.noToon = true; m.material.userData.outlineParameters = { visible: false }; m.visible = false; ctx.R.scene.add(m); PETALS.push(m);
    }
  }
  const live = PETALS.slice(0, n).map((m, i) => {
    const a = Math.random() * PI * 2, sp = 0.5 + Math.random() * 0.9;
    m.position.copy(at); m.visible = true; m.material.opacity = 1;
    return { m, v: V3(Math.cos(a) * sp * 0.6, 0.6 + Math.random() * 0.9, Math.sin(a) * sp * 0.6), w: V3(Math.random() * 9, Math.random() * 9, Math.random() * 9), t: 0 };
  });
  let t = 0;
  const stop = ctx.every(dt => {
    t += dt;
    for (const p of live) { p.v.y -= 1.6 * dt; p.v.multiplyScalar(1 - 1.8 * dt); p.v.y = Math.max(p.v.y, -0.35); p.m.position.addScaledVector(p.v, dt); p.m.position.x += Math.sin(t * 5 + p.w.x) * 0.002; p.m.rotation.set(t * p.w.x, t * p.w.y, t * p.w.z); p.m.material.opacity = Math.max(0, Math.min(1, (2.2 - t) * 1.5)); }
    if (t > 2.2) { stop(); live.forEach(p => { p.m.visible = false; }); }
  });
  ctx.onAbort(() => { stop(); live.forEach(p => { p.m.visible = false; }); });
}

// ================= 横から見た自分（お辞儀の間だけ、小窓に出る） =================
function pipView(ctx) {
  const R = ctx.R, cam = new THREE.PerspectiveCamera(34, 1.4, 1.95, 9);   // 近くの壁は切って、中の人だけ見る
  const frame = document.querySelector('#gk .gk-pip');
  let on = 0;
  const api = {
    update(dt, show, player, other) {
      on = show ? 1 : Math.max(0, on - dt * 1.6);
      if (!R.toon || on <= 0) { R.pip = null; if (frame) frame.hidden = true; return; }
      const mid = player.pos.clone().lerp(other ? other.pos : player.pos, other ? 0.5 : 0);
      const f = V3(Math.sin(player.yaw), 0, Math.cos(player.yaw)), side = V3(f.z, 0, -f.x);
      cam.position.copy(mid).addScaledVector(side, -2.6).add(V3(0, 1.0, 0));
      cam.lookAt(mid.x, mid.y + 0.85, mid.z);
      const w = Math.round(Math.min(280, innerWidth * 0.26)), h = Math.round(w / 1.4);
      const gm = document.querySelector('#gk .gk-gaman'), x = innerWidth - w - 18, yTop = Math.round(Math.max(innerHeight * 0.16, gm ? gm.getBoundingClientRect().bottom + 8 : 0));   // がまんの下に出す（重ねない）
      cam.aspect = w / h; cam.updateProjectionMatrix();
      R.pip = { cam, x, y: innerHeight - yTop - h, w, h };
      if (frame) { frame.hidden = false; Object.assign(frame.style, { left: x + 'px', top: yTop + 'px', width: w + 'px', height: h + 'px', opacity: Math.min(1, on * 2) }); }
    },
    off() { R.pip = null; if (frame) frame.hidden = true; on = 0; },
  };
  ctx.onAbort(() => api.off());
  return api;
}

class SentOff extends Error {}
class DayEnd extends Error {}     // その日は、ここまで（訪問1・2）

// ================= 本体（1日ぶん） =================
//  api: { lang, day, visit, seen: {反応: 回数} }
export async function runGenkan(ctx, api) {
  setLang(api.lang); const L = api.lang === 'ja' ? 'ja' : 'en';
  const K = ensureProps(ctx);
  const H = gkHud(ctx); H.show(true);
  const day = api.day || 1;
  // 今日の条件（おまかせの日は、毎回くじ）
  let V = api.visit && api.visit.n ? api.visit : VISITS[0];
  rand = V.daily ? seeded(+todayKey().replace(/-/g, '')) : Math.random;
  if (V.free) V = { ...(V.daily ? VISIT_DAILY : VISIT_FREE), demo: rand() < 0.5, gift: rand() < 0.6, bare: rand() < 0.5 };
  const RIDS = visitRules(V);
  const vary = day > 1 || V.n > 1;                                    // 2回目からは、細かいところが毎回ちがう
  const giftType = V.room ? 'sweets' : V.gift ? (rand() < 0.5 ? 'ice' : 'sweets') : null;
  const pSide = vary && rand() < 0.5 ? -1 : 1;                 // 美咲さんが靴を寄せる側（+1＝靴箱の側）
  const seen = { ...(api.seen || {}) }, newSeen = [];
  const st = window.__shosa.gk = { day, visit: V.n, phase: 'intro', verbs: [], rec: {}, gift: giftType, bare: !!V.bare, demo: !!V.demo, pSide, gaman: GAMAN, upto: V.upto || null };
  ctx.onAbort(() => { H.show(false); H.verbs(null); });
  const A = ctx.actors, { player, partner, mother, father } = A;
  const { shoeL, shoeR, pshoeL, pshoeR } = ctx.props;
  const rec = {}, bonus = [];
  let gaman = GAMAN, sentOff = false;
  H.gaman(gaman);
  // 1つの動きで、がまんが2つ減らないようにする（お辞儀の深さと上げる間は、同じお辞儀）
  const GROUP = { bowDepth: 'bow', bowLift: 'bow' }, lost = new Set();
  const record = (id, ok, who, en, ja, shout, g = 2, quiet = false) => {
    if (rec[id] || sentOff || !RIDS.includes(id)) return; rec[id] = { ok, g: ok ? g : 0, who, voice: J(en, ja) }; st.rec = rec;
    if (!ok) { if (shout) react(who, shout); const grp = GROUP[id] || id; if (!lost.has(grp)) { lost.add(grp); loseGaman(); } }
    if (ok && !quiet && !queued) praise(who, g);
  };
  // うまくできた時：見事＝スロー・花びら・高い音・大きな字。よい＝ほめ言葉。ふつう＝うなずき
  const praise = (who, g, word) => {
    const a = A[who]; a.s.smile = Math.max(a.s.smile, g >= 2 ? 0.8 : 0.5); a.gesture('nod', 0.9);
    if (g >= 3) {
      ctx.slowmo(0.4, 0.5); ctx.sfx.play('best', 0.9); ctx.sfx.music && ctx.sfx.music.lift();
      { const r = ctx.rig, f0 = r.goalFov; r.goalFov = f0 - 5; setTimeout(() => { if (r.goalFov === f0 - 5) r.goalFov = f0; }, 650); }   // ぐっと寄る
      petals(ctx, player.headPos().lerp(a.headPos(), 0.5).add(V3(0, 0.25, 0)));
      H.word(a, word || T(UI.best), 'best', 1.6);
    } else if (g === 2) { ctx.sfx.play('good', 0.7); H.word(a, word || T(UI.good) + '♪', 'good', 1.3); }
    else { ctx.sfx.play('good', 0.4); H.mark(a, '♪', 1.1); }
  };
  const loseGaman = () => {
    if (sentOff) return;
    gaman = Math.max(0, gaman - 1); st.gaman = gaman; H.gaman(gaman, true); if (ctx.sfx.music) ctx.sfx.music.setMode(gaman <= 2 ? 'tense' : 'calm');
    if (gaman === 0) { sentOff = true; st.sentOff = true; react('father', 'kaere', false, true); }
    // はじめて減った時だけ、何が起きたかを言う（右上の♨が何か、ここで覚える）
    else { let tip = false; try { tip = !localStorage.getItem('shosa.gkGamanTip'); if (tip) localStorage.setItem('shosa.gkGamanTip', '1'); } catch (_) { /* */ }
      if (tip) reactQ.then(() => { if (!sentOff) aside(`(Patience −1 — top right. Lose all ${GAMAN} and you’re sent home. A new scene gives one back.)`, `（右上の「がまん」が1つ減った。${GAMAN}つ切れると追い返される。場面が変わると1つ戻る）`, 3.2); }); }
  };
  // 場面が変わると、がまんが1つ戻る（はじめての人も、先の作法まで見られるように）
  const heal = () => {
    if (sentOff || gaman >= GAMAN) return;
    gaman += 1; st.gaman = gaman; H.gaman(gaman, false, true); ctx.sfx.play('chimeLo', 0.4); if (ctx.sfx.music) ctx.sfx.music.setMode(gaman <= 2 ? 'tense' : 'calm');
  };
  const chk = () => { if (sentOff) throw new SentOff(); };
  const U = f => ctx.until(dt => sentOff || f(dt));

  // ---- 大きな反応：その人の顔のアップ → まっ赤 → 頭がふくらむ → 集中線と叫び → 湯気 ----
  let reactQ = Promise.resolve(), reacting = false, skip = false;
  const shoutEl = document.querySelector('#gk .gk-shout'), newEl = document.querySelector('#gk .gk-new');
  let skipTalk = false;
  const onSkip = e => {
    if (!reacting) { // 台詞は、画面（ボタン以外）を押すか Enter で飛ばせる
      if (e.type === 'keydown' ? e.key === 'Enter' && !e.repeat : !(e.target && e.target.closest && e.target.closest('button,.vb,#pauseBtn'))) skipTalk = true;
      return;
    }
    if (e.type === 'keydown' && (e.repeat || ![' ', 'Enter'].includes(e.key))) return; if (e.target && e.target.closest && e.target.closest('#pauseBtn')) return; skip = true; };
  addEventListener('pointerdown', onSkip, true); addEventListener('keydown', onSkip, true);
  ctx.onAbort(() => { removeEventListener('pointerdown', onSkip, true); removeEventListener('keydown', onSkip, true); });
  // カメラの向きを選ぶ：壁・戸・靴箱・人でさえぎられない向きを、斜めの順にためす
  const ray = new THREE.Raycaster(); ray.camera = ctx.R.camera; const roots = new Set(Object.values(A).map(a => a.root));
  const blocker = o => { if (!o.isMesh || o.isSkinnedMesh || o.isSprite || !o.visible) return false; for (let q = o; q; q = q.parent) { if (roots.has(q)) return false; if (!q.visible) return false; } return true; };
  const clear = (from, to) => { const d = to.clone().sub(from), Ln = d.length(); ray.set(from, d.normalize()); ray.far = Ln + 0.05; return !ray.intersectObjects(ctx.R.scene.children, true).some(h => blocker(h.object) && h.distance > 0.12); };
  const others = actor => Object.values(A).filter(a => a !== actor && a.root.visible);
  const camDir = (actor, head, f0, right, sg) => {
    const tries = sg ? [0.55, 0.3, 0.8, 0, -0.3, -0.55] : [0.55, -0.55, 0.3, -0.3, 0, 0.8, -0.8];
    for (const a of tries) {
      const f = f0.clone().multiplyScalar(Math.cos(a)).addScaledVector(right, -(sg || 1) * Math.sin(a));
      const near = head.clone().addScaledVector(f, 1.25).add(V3(0, 0.12, 0)), far = head.clone().addScaledVector(f, 1.7).add(V3(0, 0.16, 0));
      const hid = others(actor).some(o => { const hp = o.headPos(), d = near.clone().sub(head), t = Math.max(0, Math.min(1, hp.clone().sub(head).dot(d) / d.lengthSq())); return head.clone().addScaledVector(d, t).distanceTo(hp) < 0.22 && t > 0.08; });
      if (!hid && clear(head, near) && clear(head, far)) return f;
    }
    return f0.clone();
  };
  const oops = async () => {
    const hd = player.headPos(), fw = V3(Math.sin(player.yaw), 0, Math.cos(player.yaw)), rt = V3(fw.z, 0, -fw.x);
    const f = camDir(player, hd, fw, rt, 0);
    const lw0 = player.s.lookW, lk0 = player.s.look; player.lookAt(V3(hd.x + f.x, hd.y - 0.05, hd.z + f.z), 1);
    const w0 = player.s.worry; player.s.worry = 1; player.s.smile = 0;
    ctx.shot(hd.clone().addScaledVector(f, 0.85).add(V3(0, 0.05, 0)).toArray(), hd.clone().add(V3(0, 0.02, 0)).toArray(), { fov: 36, cut: true });
    H.mark(player, '💦', 0.9); ctx.sfx.play('awk', 0.6);
    let t = 0; await ctx.until(dt => (t += dt) > 0.75 || (skip && t > 0.2));
    player.s.worry = w0; player.lookAt(lk0, lw0);
  };
  const bigReact = async (actor, key) => {
    const S = SHOUT[key]; if (!actor || !actor.cartoon || !S) return;
    const joy = !!S.joy, n = seen[key] || 0, first = !n, again = (st.shown = st.shown || {})[key];
    seen[key] = n + 1; st.shown[key] = (st.shown[key] || 0) + 1; if (first) newSeen.push(key);
    const text = S.v[n % S.v.length];
    const short = !!again && key !== 'kaere';                       // 同じ日に2回目なら短く
    const DUR = short ? 1.0 : 1.75, DEC = DUR - 0.3, PEAK = short ? 1.45 : 1.75;
    reacting = true; skip = false; st.reacting = true; document.body.classList.add('gk-react'); if (ctx.sfx.music) { ctx.sfx.music.duck(true); if (joy) ctx.sfx.music.lift(8); } clearTimeout(tipT); if (tipEl) tipEl.className = 'gk-tip';
    const rig = ctx.rig, prev = { pos: rig.goalPos.clone(), look: rig.goalLook.clone(), fov: rig.goalFov, follow: rig.follow, speed: rig.speed };
    const head = actor.headPos(), f0 = V3(Math.sin(actor.yaw), 0, Math.cos(actor.yaw));
    const right = V3(f0.z, 0, -f0.x), toP = player.pos.clone().sub(actor.pos), sg = actor === player ? 0 : Math.sign(toP.dot(right)) || 1;
    const f = camDir(actor, head, f0, right, sg);
    const look0 = actor.s.look, lookW0 = actor.s.lookW; actor.lookAt(V3(head.x + f.x, head.y, head.z + f.z), 1);
    const lk = head.clone().add(V3(0, 0.06, 0));
    ctx.shot(head.clone().addScaledVector(f, 1.7).add(V3(0, 0.16, 0)).toArray(), lk.toArray(), { fov: 40, cut: true });
    rig.shot(head.clone().addScaledVector(f, 1.25).add(V3(0, 0.12, 0)).toArray(), lk.toArray(), { fov: 38, speed: 9 });
    const Gh = actor.cartoon.G, s0 = Gh.scale.clone(), skin = Gh.children[0].material, c0 = skin.color.clone(), red = new THREE.Color(joy ? '#ffb7a4' : '#ff3a26');
    ctx.sfx.play(joy ? 'kira' : 'ban', 1); if (!joy) setTimeout(() => ctx.sfx.play('boing', 0.7), 120);
    actor.gesture(joy ? 'nod' : 'shake', 1.3); actor.s.worry = 0; actor.s.anger = joy ? 0 : 1; actor.s.smile = joy ? 1 : 0; const tk0 = ctx.talking; ctx.talking = actor.name;
    shoutEl.className = 'gk-shout' + (joy ? ' joy' : ''); void shoutEl.offsetWidth;
    shoutEl.innerHTML = `<b>${esc(T(text))}</b>`;
    { const tx = T(text), w = L === 'ja' ? [...tx].length : tx.length * 0.62; shoutEl.firstChild.style.fontSize = `min(124px, 9vw, ${Math.max(4, Math.floor(84 / Math.max(1, w)))}vw)`; }   // 長い叫びも1行に shoutEl.className = 'gk-shout show' + (joy ? ' joy' : '') + (key === 'kaere' ? ' big' : '');
    if (first && newEl) { newEl.textContent = T(UI.newShout); newEl.className = 'gk-new'; void newEl.offsetWidth; newEl.className = 'gk-new show'; }
    // 切り抜き動画（見せたい順：追い返し＞ほめ＞ごっつん＞はじめて見た反応＞その他）と、図鑑の写真
    const clip = api.clip, rank = key === 'kaere' ? 5 : joy ? 4 : key === 'bonk' ? 3 : first ? 2 : 1;
    if (clip && !short) clip.start(key, T(text), joy, rank);
    let snapped = !(api.onSnap && clip && first);
    const puffs = joy ? [] : steamPool(ctx);
    puffs.forEach((p, i) => { p.visible = true; p.userData.t = -i * 0.12; p.material.opacity = 0; });
    // 反応ごとの体の動き（指さす・のけぞる・地団駄・頭をかかえる・眼鏡がずれる・どん）
    const ANIM = { shallow: 'point', noBow: 'point', noName: 'point', shoesLeft: 'point', shoesIn: 'point', shoesMid: 'point', shoesSide: 'point', phone: 'point', deep: 'lean', pingpong: 'lean', giftEarly: 'lean', bare: 'lean', stuck: 'stomp', noDozo: 'stomp', bonk: 'head', back: 'face', long: 'shiver', melt: 'head', shikii: 'glasses', slippers: 'slam', kaere: 'slam', cushionStep: 'glasses', giftBack: 'glasses', standGreet: 'stomp', shortGreet: 'lean', zaShallow: 'point', noZarei: 'point', cushionSit: 'lean', cushionBow: 'point', giftBag: 'head', giftForgot: 'point' };
    const anim = ANIM[key] || (joy ? 'joy' : 'point'), y0a = actor.pos.y, cg = actor.cartoon;
    const side = V3(Math.cos(actor.yaw), 0, -Math.sin(actor.yaw));
    if (anim === 'point') actor.reach('R', player.headPos().add(V3(0, -0.15, 0)));
    if (anim === 'head') { actor.reach('L', actor.headPos().addScaledVector(side, 0.12).add(V3(0, 0.08, 0))); actor.reach('R', actor.headPos().addScaledVector(side, -0.12).add(V3(0, 0.08, 0))); }
    if (anim === 'face') { actor.reach('L', actor.headPos().addScaledVector(side, 0.05).add(V3(0, -0.02, 0)).addScaledVector(f0, 0.12)); actor.reach('R', actor.headPos().addScaledVector(side, -0.05).add(V3(0, -0.02, 0)).addScaledVector(f0, 0.12)); }
    let t = 0;
    await ctx.until(dt => {
      t += dt; if (skip && t > 0.35 && t < DEC) t = DEC;
      if (!joy && t < 0.6 && ctx.sfx.voice) ctx.sfx.voice(actor.name, 2.2);   // 叫ぶ声（言葉に聞こえない）
      const u = Math.min(1, t / 0.18), pop = u < 1 ? 1 + (PEAK - 1) * Math.sin(u * PI / 2) : PEAK + Math.sin(t * 22) * 0.05 * Math.max(0, 1 - t);
      Gh.scale.copy(s0).multiplyScalar(t < DEC ? pop : 1 + (PEAK - 1) * Math.max(0, 1 - (t - DEC) / 0.25));
      skin.color.copy(c0).lerp(red, Math.min(1, t / 0.25) * (t < DEC ? 1 : Math.max(0, 1 - (t - DEC) / 0.25)));
      if (!joy) rig.shake = Math.max(rig.shake, t < 0.5 ? 0.045 : 0.01);
      const hp = actor.headPos();
      puffs.forEach((p, i) => { p.userData.t += dt; const qq = p.userData.t; if (qq < 0) return; p.position.set(hp.x + (i % 2 ? 0.14 : -0.14) * (1 + qq) + Math.sin(qq * 5 + i) * 0.03, hp.y + 0.22 + qq * 0.42, hp.z); p.scale.setScalar(0.12 + qq * 0.16); p.material.opacity = Math.max(0, Math.min(1, qq * 6) * (1 - qq * 0.75)); });
      const env = t < DEC ? Math.min(1, t / 0.15) : Math.max(0, 1 - (t - DEC) / 0.25);
      if (anim === 'lean') actor.s.lean = -0.32 * env;
      if (anim === 'stomp' || anim === 'slam') actor.pos.y = y0a + Math.abs(Math.sin(t * (anim === 'slam' ? 10 : 15))) * (anim === 'slam' ? 0.06 : 0.035) * env;
      if (anim === 'slam' && t < 0.15) rig.shake = Math.max(rig.shake, 0.06);
      if (anim === 'shiver') actor.s.wobble = env;
      if (anim === 'glasses' && cg && cg.glasses) cg.glasses.forEach((m, k) => { m.position.y = cg.glassesY[k] - 0.034 * env; });
      if (anim === 'joy') actor.pos.y = y0a + Math.max(0, Math.sin(t * 9)) * 0.03 * env;
      if (!snapped && t > 0.6) { snapped = true; const img = clip.snap(T(text), joy); if (img) api.onSnap(key, img); }
      return t >= DUR;
    });
    if (clip) clip.stop();
    Gh.scale.copy(s0); skin.color.copy(c0); puffs.forEach(p => { p.visible = false; });
    actor.pos.y = y0a; actor.s.lean = 0; actor.s.wobble = 0; actor.reach('L', null); actor.reach('R', null);
    if (cg && cg.glasses) cg.glasses.forEach((m, k) => { m.position.y = cg.glassesY[k]; });
    // 自分の「しまった」顔を一瞬（失敗の笑いが倍になる）。同じ日の2回目からは出さない
    if (!joy && !short && key !== 'kaere' && actor !== player && !skip) await oops();
    shoutEl.className = 'gk-shout'; shoutEl.innerHTML = ''; if (newEl) newEl.className = 'gk-new';
    actor.lookAt(look0, lookW0); actor.s.anger = 0; actor.s.worry = joy ? 0 : 0.4; actor.s.smile = joy ? 0.6 : 0; if (ctx.talking === actor.name) ctx.talking = tk0 || null;
    if (prev.follow) { rig.follow = prev.follow; rig.speed = prev.speed; rig.goalFov = prev.fov; }
    else rig.shot(prev.pos.toArray(), prev.look.toArray(), { fov: prev.fov, cut: true });
    document.body.classList.remove('gk-react'); reacting = false; skip = false; st.reacting = false; if (ctx.sfx.music) ctx.sfx.music.duck(false);
    if (S.tip && n < 2) tipQ.push([S.ic, T(S.tip)]);     // はじめの2回だけ、なぜかを1行で（遊びは止めない）
    if (queued <= 1 && tipQ.length) { showTip(tipQ.slice(-3)); tipQ.length = 0; }   // 反応が続く時は、全部終わってからまとめて
  };
  const tipQ = [];
  const tipEl = document.querySelector('#gk .gk-tip'); let tipT = null;
  const showTip = list => {
    if (!tipEl) return; clearTimeout(tipT);
    tipEl.innerHTML = list.map(([ic, text]) => `<p><i>${ic || ''}</i><b>${esc(text)}</b></p>`).join('');
    tipEl.className = 'gk-tip'; void tipEl.offsetWidth; tipEl.className = 'gk-tip show';
    st.tip = list.map(x => x[1]).join(' / '); tipT = setTimeout(() => { tipEl.className = 'gk-tip'; }, 2600 + list.length * 900);
  };
  ctx.onAbort(() => { clearTimeout(tipT); if (tipEl) tipEl.className = 'gk-tip'; });
  let queued = 0;
  const react = (who, key, _j, force) => { if (sentOff && !force) return reactQ; queued++; reactQ = reactQ.then(() => bigReact(A[who], key)).finally(() => { queued--; }); return reactQ; };
  ctx.onAbort(() => { document.body.classList.remove('gk-react'); if (shoutEl) shoutEl.innerHTML = ''; });
  // しゃべり音：台詞の長さぶん、その人の高さで鳴らす
  let vWho = null, vLeft = 0;
  ctx.every(dt => { if (vLeft > 0 && vWho && !reacting) { vLeft -= dt; if (Math.random() < 0.75) ctx.sfx.voice && ctx.sfx.voice(vWho); } });
  const say = (who, en, ja, sec = 2.2) => { ctx.hud.say(T(NAME[who]), L === 'ja' ? ja : en, sec + 0.3); ctx.talking = who; vWho = who; vLeft = Math.min(sec * 0.85, L === 'ja' ? ja.length * 0.075 : en.length * 0.032); };
  const talk = async (who, en, ja, sec = 2.2) => {
    say(who, en, ja, sec); skipTalk = false; let t = 0;
    await ctx.until(dt => (t += dt) >= sec || (skipTalk && t > 0.3));
    skipTalk = false; if (ctx.talking === who) ctx.talking = null;
  };
  const aside = (en, ja, sec = 2.2) => ctx.hud.aside(L === 'ja' ? ja : en, sec);
  const result = (extra = {}) => {
    const ok = RIDS.filter(id => rec[id] && rec[id].ok).length;
    const miss = RIDS.length - ok;
    const score = RIDS.reduce((s, id) => s + (rec[id] ? rec[id].g : 0), 0), best = RIDS.filter(id => rec[id] && rec[id].g === 3).length;
    return { day, visit: V, rules: RIDS, rec, bonus, ok, total: RIDS.length, miss, sentOff, score, maxScore: RIDS.length * 3, best, pass: !sentOff && miss <= 1, seen, newSeen, giftType, ...extra };
  };

  // ---------- まちがいの結果を、目で見せる ----------
  const scroll = ctx.R.scene.getObjectByName('kakejiku'); if (scroll) scroll.rotation.z = 0;
  const tiltScroll = () => { if (!scroll) return; let t = 0; const stop = ctx.every(dt => { t += dt; scroll.rotation.z = 0.16 * (1 - Math.exp(-t * 3)) + Math.sin(t * 9) * 0.1 * Math.exp(-t * 2.2); if (t > 3) stop(); }); };
  ctx.onAbort(() => { if (scroll) scroll.rotation.z = 0; });
  // 足あと・しずく（床に残るしみ）
  const marks = [];
  const markMat = { foot: new THREE.MeshBasicMaterial({ color: '#4a2e14', transparent: true, opacity: 0.55, depthWrite: false }), drip: new THREE.MeshBasicMaterial({ color: '#8fd0ff', transparent: true, opacity: 0.7, depthWrite: false }) };
  for (const m of Object.values(markMat)) m.userData.outlineParameters = { visible: false };
  const stamp = (kind, x, y, z, yaw = 0, sc = 1) => {
    const geo = kind === 'foot' ? new THREE.CircleGeometry(0.06, 14) : new THREE.CircleGeometry(0.03, 12);
    const m = new THREE.Mesh(geo, markMat[kind]); m.userData.noToon = true; m.rotation.set(-PI / 2, 0, yaw); m.scale.set(kind === 'foot' ? 0.55 * sc : sc, sc, 1); m.position.set(x, y + 0.003, z); ctx.R.scene.add(m); marks.push(m); return m;
  };
  ctx.onAbort(() => { marks.forEach(m => ctx.R.scene.remove(m)); });
  // しずく：袋から落ちる青いつぶ
  const dripBall = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), markMat.drip); dripBall.userData.noToon = true; dripBall.visible = false; ctx.R.scene.add(dripBall);
  ctx.onAbort(() => ctx.R.scene.remove(dripBall));
  // お母さんが、あなたの靴でつまずいて、直す
  const momFixShoes = async (trip) => {
    const home = mother.pos.clone(), hy = mother.yaw;
    mother.lookAt(shoeL.obj);
    await ctx.walkTo(mother, -0.18, 0.16, 0.9); mother.yaw = PI;
    if (trip) { ctx.sfx.play('thud', 0.6); mother.gesture('flinch', 0.7); mother.s.wobble = 1; H.mark(mother, '💦', 1.2); await ctx.wait(0.5); mother.s.wobble = 0; }
    await ctx.tween(0.3, u => { mother.s.bow = 58 * u; });
    const ex = pSide > 0 ? [-0.6, -0.48] : [0.24, 0.36];
    ctx.sfx.play('set', 0.5);
    const from = [shoeL.pos.clone(), shoeR.pos.clone()], y0 = [shoeL.obj.rotation.y, shoeR.obj.rotation.y];
    await ctx.tween(0.35, u => { [[shoeL, 0], [shoeR, 1]].forEach(([sh, i]) => { sh.pos.lerpVectors(from[i], V3(ex[i], G, -0.24), u); sh.obj.rotation.y = y0[i] + (PI - y0[i]) * u; }); });
    await ctx.tween(0.3, u => { mother.s.bow = 58 * (1 - u); });
    mother.pos.copy(home); mother.yaw = hy; mother.lookAt(player);
  };

  // ---------- 舞台：玄関 ----------
  STEPS.A1.setup(ctx); hideAll(ctx); resetActors(ctx);
  const bags = makeBags(ctx); bags.ice.visible = bags.sweets.visible = false;
  if (V.room) {
    // 和室：お父さんとお母さんは座布団に。あなたと美咲さんは、部屋の入口に立っている（靴下）
    socks(ctx, {});
    ctx.place(player, -0.36, 0, 2.14, 0, 0);
    ctx.place(partner, 0.42, 0, 2.08, 0, 0);
    ctx.place(mother, 0.42, CY, 4.62, PI, 1);
    ctx.place(father, -0.36, CY, 4.62, PI, 1);
    ctx.shot([-1.5, 1.6, 2.1], [0.0, 0.32, 3.5], { fov: 54, cut: true });
  } else {
  socks(ctx, { player: false, partner: false });
  ctx.place(player, 0.04, G, -0.42, 0, 0);
  ctx.place(partner, 0.4, G, -0.66, 0, 0);
  ctx.place(mother, -0.28, 0, 0.45, PI, 0);
  ctx.place(father, -0.36, CY, 4.62, PI, 1);
  ctx.shot([-0.8, 1.62, -1.45], [-0.18, 0.9, 0.4], { fov: 50, cut: true });   // 手にさげた手土産まで入るように、少し下を見る
  }
  partner.root.visible = !!V.demo;
  ctx.onAbort(() => { partner.root.visible = true; });
  // 手土産：右手にさげる
  const bag = giftType ? bags[giftType] : null;
  let bagHeld = !!bag;
  const stopBag = ctx.every(() => { if (!bag || !bagHeld) return; const h = player.handPos('R'); bag.position.set(h.x, h.y - 0.3, h.z); bag.rotation.set(0, player.yaw + PI / 2, 0); bag.visible = true; });
  ctx.onAbort(() => { if (bag) bag.visible = false; });
  H.goal(T(V.goal || UI.goal)); H.day(T(UI.day(V, day)));   // 手土産は、手にさげた袋そのもので見せる（字で書かない）
  const notes = [V.note && T(V.note), giftType && T(UI.giftNote(giftType)), (V.free || V.n === 7) && V.bare && T(NOTE_BARE), (V.free || V.n === 7) && !V.demo && T(NOTE_ALONE)].filter(Boolean);
  await H.start(ctx, T(V.daily ? VISIT_DAILY.name : V.free ? VISIT_FREE.name : UI.visit(V)), V.daily ? `${todayKey()}　${T(J(`Try ${day}`, `${day}回目`))}` : `${V.free ? '' : T(V.name) + '　'}${T(UI.dayOnly(day))}`, T(V.goal || UI.goal), notes.join(' ／ '), T(UI.start), T(UI.startHint), `<p class="pr">${esc(T(V.room || V.upto ? J(`${RIDS.length} manners today. Pass: miss 1 at most.`, `今日の作法は${RIDS.length}つ。合格は、まちがい1つまで`) : J(`Pass: miss 1 at most · lose all ${GAMAN} patience marks and you’re sent home`, `合格は、まちがい1つまで ／ がまん♨が${GAMAN}つ切れると、追い返される`)))}</p>` + roadHTML(roadAt(V), (api.cleared || 0) >= 8 ? 2 : (api.cleared || 0) >= 7 ? 1 : 0, L !== 'ja') + (day === 1 && (V.n === 1 || V.room) ? castHTML(L !== 'ja') : ''));
  const music = ctx.sfx.music; if (music) { music.setMode('calm'); music.start(); ctx.onAbort(() => music.stop(0.3)); }
  if (day > 1) aside(UI.loop.en, UI.loop.ja, 2.0);
  if (!V.room) {
    mother.lookAt(player); player.lookAt(mother); if (V.demo) partner.lookAt(mother);
    ctx.sfx.play('door');
    await ctx.wait(0.25);
    say('mother', 'Welcome! Thank you for coming all this way.', 'いらっしゃい。よく来てくれたわね。', 2.0);
  }

  // ================= 和室（訪問8）：座布団・座ってのあいさつ・座ったお辞儀・手土産 =================
  //  答えは出さない。ボタンは「歩く・座る・話す・お辞儀・手土産・座布団へ」だけ。
  let roomRes = null;
  const RGREET = {
    ja: [['改めまして、', 0, 0.7], ['高橋と申します。', 0.7, 1.0], ['本日は、お招きいただき、', 1.95, 1.0], ['ありがとうございます。', 2.95, 1.0], ['どうぞ、よろしくお願いいたします。', 4.15, 1.3]],
    en: [['Allow me to introduce myself properly — ', 0, 0.7], ['I’m Takahashi. ', 0.7, 1.0], ['Thank you so much for ', 1.95, 1.0], ['having me today. ', 2.95, 1.0], ['I’m very glad to meet you both.', 4.15, 1.3]],
  };
  const R_FULL = 3.95, R_END = 5.45;
  const rText = t => RGREET[L].map(([s2, a, d]) => t <= a ? '' : s2.slice(0, Math.ceil(s2.length * Math.min(1, (t - a) / d)))).join('');
  // お父さんの癖：気に入らないと、だまって眼鏡をふく
  const wipeGlasses = async () => {
    const cg = father.cartoon; if (!cg || !cg.glasses) return;
    const hp = father.headPos(), f = V3(Math.sin(father.yaw), 0, Math.cos(father.yaw));
    father.reach('R', hp.clone().addScaledVector(f, 0.14).add(V3(0, 0.02, 0))); father.reach('L', hp.clone().addScaledVector(f, 0.14).add(V3(0.05, 0.0, 0)));
    let t = 0; await ctx.until(dt => { t += dt; cg.glasses.forEach((m, k) => { m.position.y = cg.glassesY[k] - 0.03 * Math.min(1, t * 4) * (t < 1.1 ? 1 : 0); }); return t > 1.3; });
    cg.glasses.forEach((m, k) => { m.position.y = cg.glassesY[k]; }); father.reach('R', null); father.reach('L', null);
  };
  const roomDay = async () => {
    st.phase = 'room';
    const ZC = 2.86, HALF = 0.33, ZMAX = 3.2, TABLE_Y = 0.33;
    const box = K.giftA; box.visible = false;
    let seated = false, onCush = false, invited = false, greeted = false, bowed = false, gave = false, out = false, boxYaw = PI, stood = 0, idle = 0, wiped = false, sitZ = 2.4;
    bagHeld = true;
    father.lookAt(player); mother.lookAt(player); player.lookAt(father);
    ctx.sfx.play('set', 0.3);
    await talk('mother', 'Come in, come in. This is my husband.', 'あらあら、さあどうぞ。主人です。', 2.0); chk();
    father.gesture('nod'); await talk('father', 'Mm.', 'うむ。', 1.0); chk();
    // 美咲さん：入口に近い畳に座って待つ（座布団には乗らない）。すすめられてから乗る
    const pdemo = V.demo ? (async () => { await ctx.wait(0.6); await ctx.walkTo(partner, 0.42, 2.4, 0.45); partner.yaw = 0; partner.lookAt(father); partner.s.seatedTarget = 1; })() : Promise.resolve();
    const standVerbs = () => H.verbs([{ id: 'walk', label: UI.walk, key: ' ', hold: true }, { id: 'talk', label: UI.talk, key: '1', hold: true }, { id: 'sit', label: UI.sit, key: '2' }]);
    const seatVerbs = () => H.verbs([{ id: 'bow', label: UI.bow, key: ' ', hold: true }, { id: 'talk', label: UI.talk, key: '1', hold: true },
      ...(!gave ? [{ id: 'gift', label: UI.gift, key: '2' }] : []), ...(!onCush ? [{ id: 'cushion', label: UI.cushion, key: '3' }] : [])]);
    standVerbs();
    // 持っている手土産：立っている間は手に、座ったら横の畳に
    const bagSeat = () => { bagHeld = false; if (bag && !gave) { bag.visible = true; bag.position.set(player.pos.x + 0.26, 0, player.pos.z + 0.02); bag.rotation.set(0, PI / 2, 0); } };
    const holdBox = ctx.every(() => { if (!out || gave) return; const p = player.pos; box.position.set(p.x, p.y + 0.3, p.z + 0.26); box.rotation.set(0, boxYaw, 0); box.visible = true; });
    ctx.onAbort(() => { box.visible = false; holdBox(); });
    // あいさつ（押している間だけ話す）
    const greetR = async () => {
      let t = 0, len = -1; ctx.talking = 'player';
      await U(dt => { if (reacting) return false; if (!H.isHeld("talk")) return true; t = Math.min(R_END, t + dt); st.talkT = t; const s2 = rText(t); if (s2.length !== len) { if (s2.length > len && len >= 0) ctx.sfx.voice && ctx.sfx.voice('player'); len = s2.length; ctx.hud.say(T(NAME.player), esc(s2), 1.8); } return false; });
      chk(); ctx.talking = null; st.talkT = t;
      if (t < 0.25) { ctx.hud.clearSay(); return; }
      if (!seated) { record('seatedGreet', false, 'father', '…He’s greeting me standing up?', '……立ったまま、あいさつか。', 'standGreet'); greeted = greeted || t >= R_FULL; return; }
      if (t < R_FULL) { H.mark(father, '…', 1.4); record('seatedGreet', false, 'father', 'His name, and… that’s it?', '名前だけで、終わりか……。', 'shortGreet'); return; }
      greeted = true; father.gesture('nod');
      record('seatedGreet', true, 'father', onCush ? 'A proper greeting. (From the cushion, though.)' : 'Kneeling on the tatami, name and thanks. Proper.', onCush ? 'きちんとしたあいさつだ。（座布団の上から、だが）' : '畳に座って、名前とお礼。きちんとしておる。', null, onCush ? 2 : 3);
    };
    // 座ったお辞儀
    let ep = null;
    const evalZarei = () => {
      const d = ep.max; ep = null;
      if (d < 14) { record('seatedBow', false, 'father', 'A little nod, sitting down…', '座ったまま、ちょこんと会釈……。', 'zaShallow'); return; }
      bowed = true;
      if (onCush) { record('seatedBow', false, 'mother', 'He bowed — still on the cushion.', '座布団に乗ったまま、お辞儀したわね。', 'cushionBow'); return; }
      const g = d >= 24 && d <= 55 && greeted ? 3 : 2;
      record('seatedBow', true, 'father', g === 3 ? 'Hands on the tatami, a deep bow after his words. Hmm!' : 'Hands on the tatami. A proper bow.', g === 3 ? '言葉のあと、手をついて深く。ほう。' : '手をついて、きちんと下げたな。', null, g);
    };
    const needGreetBow = () => {
      if (!greeted && !rec.seatedGreet) record('seatedGreet', false, 'father', '…Not a word of greeting.', '……あいさつも、なしか。', 'shortGreet');
      if (!bowed && !rec.seatedBow) record('seatedBow', false, 'father', 'Words, but no bow.', '言葉だけで、お辞儀はなしか。', 'noZarei');
    };
    let inviteT = 0, giftWait = 0, done = false;
    const stopRoom = ctx.every(dt => {
      st.myBow = player.s.bow; st.z = player.pos.z; st.invited = invited; st.seated = seated; st.onCush = onCush;
      if (reacting || sentOff || done) { player.s.speed = 0; return; }
      if (!seated) {
        if (H.isHeld('walk')) {
          const v = 0.5; player.pos.z = Math.min(ZMAX, player.pos.z + v * dt); player.s.speed = v; idle = 0;
          if ((stood += v * dt) > 0.34) { stood = 0; ctx.sfx.play('step', 0.4); }
          if (Math.abs(player.pos.z - ZC) < HALF - 0.04 && !rec.zabuton) { ctx.sfx.play('thud', 0.5); H.mark(mother, '！？', 1.0); record('zabuton', false, 'father', 'He walked right over the cushion.', '座布団を、ふんで歩いた……。', 'cushionStep'); }
        } else { player.s.speed = 0; idle += dt; }
      } else {
        const held = H.isHeld('bow');
        player.s.bow = held ? Math.min(70, player.s.bow + 48 * dt) : Math.max(0, player.s.bow - 55 * dt);
        if (!ep && player.s.bow > 4) ep = { max: 0 };
        if (ep) { ep.max = Math.max(ep.max, player.s.bow); if (!held && player.s.bow < 2) evalZarei(); }
        father.s.bow = player.s.bow > 20 ? Math.min(14, father.s.bow + 30 * dt) : Math.max(0, father.s.bow - 30 * dt);
        if (V.demo && partner.s.seated > 0.5 && !onCushP) partner.s.bow = player.s.bow > 20 ? Math.min(32, partner.s.bow + 45 * dt) : Math.max(0, partner.s.bow - 45 * dt);
        idle += dt;
        // すすめる：あいさつとお辞儀がすんだら、お母さんが座布団をすすめる
        if (!invited && greeted && bowed && !ctx.talking && (inviteT += dt) > 1.2) { invited = true; mother.s.smile = 0.6; say('mother', 'Please — have a cushion.', 'どうぞ、お座布団をお当てになって。', 2.2); }
        if (onCush && invited && !gave && (giftWait += dt) > 9 && !rec.giftHand) { record('giftHand', false, 'mother', '(…The gift is still sitting in the bag beside him.)', '（……手土産、横に置いたままね）', 'giftForgot'); }
      }
      // 長く何もしないと、お父さんが眼鏡をふく（だまって不満）
      if (idle > 11 && !wiped) { wiped = true; H.mark(father, '…', 1.6); wipeGlasses(); }
    });
    let onCushP = false;
    const moveOnCushion = async () => {
      // 一礼してから、ひざで座布団へ
      busy2 = true;
      await ctx.tween(0.35, u => { player.s.bow = 18 * Math.sin(u * PI); });
      const z0 = player.pos.z;
      await ctx.tween(0.6, u => { player.pos.z = z0 + (ZC - z0) * u; player.pos.y = CY * u; });
      onCush = true; busy2 = false;
      if (!invited) { record('zabuton', false, 'mother', 'Onto the cushion before anyone offered it…', 'すすめる前に、座布団に乗ったわね……。', 'cushionSit'); }
      else record('zabuton', true, 'mother', sitZ > 2.25 && sitZ < ZC - HALF ? 'He waited on the tatami until we offered. Lovely.' : 'He waited until we offered the cushion.', sitZ > 2.25 && sitZ < ZC - HALF ? '座布団の手前の畳で、すすめるまで待ってくれた。' : 'すすめるまで、座布団を使わなかったわね。', null, sitZ > 2.25 && sitZ < ZC - HALF ? 3 : 2);
      // 美咲さんも、すすめられたら座布団へ
      if (V.demo && invited && !onCushP) { onCushP = true; const pz = partner.pos.z; ctx.tween(0.6, u => { partner.pos.z = pz + (ZC - pz) * u; partner.pos.y = CY * u; }); }
    };
    let busy2 = false;
    while (true) {
      let tap = null;
      await U(() => { tap = H.takeTap(); if (!tap && !busy2 && H.isHeld('talk')) tap = 'talk'; if (seated && onCush && invited && (gave || rec.giftHand)) tap = 'END'; return !!tap; });
      chk();
      if (tap === 'END') break;
      idle = 0;
      if (tap === 'talk') { await greetR(); continue; }
      if (tap === 'sit' && !seated) {
        H.verbs([]); seated = true; sitZ = player.pos.z; player.s.speed = 0; player.s.seatedTarget = 1; ctx.sfx.play('rustle', 0.5);
        if (Math.abs(player.pos.z - ZC) < HALF) {
          await ctx.tween(0.4, u => { player.pos.y = CY * u; }); onCush = true;
          record('zabuton', false, 'mother', 'He sat right down on the cushion. Before we even offered.', 'すすめる前に、さっと座布団に座ったわね。', 'cushionSit');
        } else if (player.pos.z > ZC + HALF - 0.02) {
          aside('(You knelt past the cushion. Odd spot…)', '（座布団を通りこして座った。へんな場所……）', 1.6);
        }
        bagSeat(); await ctx.wait(0.5); await reactQ; chk();
        if (V.demo && !rec.zabuton && partner.s.seated > 0.5) partner.lookAt(player);
        seatVerbs(); continue;
      }
      if (tap === 'cushion' && seated && !onCush) { H.verbs([]); needGreetBow(); await reactQ; chk(); await moveOnCushion(); await reactQ; chk(); seatVerbs(); continue; }
      if (tap === 'gift' && seated && !gave) {
        const menu = () => H.verbs([...(!out ? [{ id: 'out', label: UI.out, key: '1' }] : [{ id: 'spin', label: UI.spin, key: '1', icon: '⟳' }]), { id: 'offer', label: UI.offer, key: '2' }, { id: 'back', label: UI.back, key: '3' }]);
        menu();
        while (true) {
          let c = null; await U(() => (c = H.takeTap())); chk();
          if (c === 'back') break;
          if (c === 'out') {
            H.verbs([]); ctx.sfx.play('rustle', 0.6); player.reach('R', bag.position.clone().add(V3(0, 0.15, 0)));
            await ctx.wait(0.5); out = true; boxYaw = PI; player.reach('R', null);
            bag.visible = false;    // 袋は、たたんで自分のかばんへ
            aside('(You took it out and folded the bag away.)', '（中から出して、袋はたたんでしまった）', 1.6);
            menu(); continue;
          }
          if (c === 'spin') { ctx.sfx.play('set', 0.3); const y0 = boxYaw; await ctx.tween(0.25, u => { boxYaw = y0 + PI / 2 * u; }); continue; }
          if (c === 'offer') {
            H.verbs([]); needGreetBow(); await reactQ; chk();
            player.s.lean = 0.25;
            await talk('player', 'Just a small something — I hope you like it.', 'ほんの気持ちですが、お口に合えば。', 1.8);
            gave = true; st.gave = true;
            const p0 = (out ? box.position : bag.position).clone(), p1 = V3(-0.36, TABLE_Y + (out ? 0.03 : 0.0), 3.98);
            const obj = out ? box : bag; if (!out) { bag.visible = true; }
            await ctx.tween(0.6, u => { obj.position.lerpVectors(p0, p1, u); obj.position.y += Math.sin(u * PI) * 0.08; if (out) obj.rotation.set(0, boxYaw, 0); });
            player.s.lean = 0;
            father.reach('R', obj.position.clone().add(V3(0, 0.05, 0)));
            if (!out) { record('giftHand', false, 'mother', 'He handed it over… paper bag and all.', '紙袋ごと、渡したわね……。', 'giftBag'); }
            else if (yawErr(boxYaw, 0) > 0.5) {
              record('giftHand', false, 'father', 'The front was facing him, not me. I turned it myself.', '正面が、向こう向きだった。自分で回したわ。', 'giftBack'); await reactQ;
              const y0 = boxYaw; await ctx.tween(0.7, u => { box.rotation.y = y0 + (Math.round((0 - y0) / (PI * 2)) * PI * 2 - y0) * u; });
            } else record('giftHand', true, 'father', invited ? 'Out of the bag, front facing me. Well done.' : 'Out of the bag, front toward me, both hands. Fine manners.', invited ? '袋から出して、正面をこちらへ。よろしい。' : '袋から出して、正面をこちらに、両手で。行き届いておる。', null, 3);
            await ctx.wait(0.4); father.reach('R', null);
            mother.s.smile = Math.max(mother.s.smile, 0.5); await talk('mother', 'Oh, how kind of you!', 'まあ、ご丁寧に。', 1.4);
            break;
          }
        }
        await reactQ; chk(); seatVerbs(); continue;
      }
    }
    done = true; stopRoom(); holdBox(); H.verbs([]);
    await reactQ; chk(); await Promise.race([pdemo, ctx.wait(0.5)]);
    // おしまい：お父さん
    st.phase = 'end';
    ctx.shot([-0.62, 1.05, 3.1], [-0.36, 0.86, 4.62], { fov: 40, speed: 3 });
    const r0 = result();
    father.s.smile = r0.miss <= 1 ? 0.6 : 0;
    await ctx.wait(0.4);
    if (r0.miss === 0) { await bigReact(father, 'joy'); await talk('father', 'Mm. …Make yourself comfortable.', 'うむ。……楽にしなさい。', 2.2); }
    else if (r0.miss <= 1) await talk('father', 'Mm. Make yourself comfortable.', 'うむ。楽にしなさい。', 2.0);
    else { await wipeGlasses(); await talk('father', '……Mm.', '…………うむ。', 2.0); }
    aside('(Next up: the meal — coming soon.)', '（このあとは、食事の場面——準備中）', 2.0);
    await ctx.wait(1.4);
    roomRes = result();
  };

  let res = null;
  try {
    if (V.room) { await roomDay(); throw new DayEnd(); }
    // ---------- 場面1：土間（お辞儀・話す・上がる・向きを変える・持ち物・渡す） ----------
    st.phase = 'doma';
    let Tm = 0, dozo = false, dozoAt = null, greeted = null, named = false, stepped = false, bowAllowed = true, facingBack = false, sockOn = !V.bare, sockAt = null, gave = false, phoned = false, busy = false, turnedSeen = false, nudged = false;
    const momStart = vary ? rnd(1.4, 2.6) : 1.9, dozoWait = vary ? rnd(2.2, 3.6) : 2.8;
    const mb = { st: 'wait', depth: vary ? rnd(26, 34) : 30, t: 0, downAt: null, upAt: null, doneAt: null, again: false };
    st.momStart = momStart; st.nameEnd = NAME_END;
    let ep = null, epDone = false, bonked = false;
    const pip = pipView(ctx);
    // お辞儀の評価：深さ（30度前後が見事）と、お母さんと一緒に下げて一緒に上げたか（ずれが小さいほど見事）
    const evalBow = () => {
      if (epDone || !ep) return; epDone = true;
      const d = ep.max, gd = Math.abs(d - 30) <= 6 ? 3 : Math.abs(d - 30) <= 11 ? 2 : 1;
      const sDiff = mb.downAt == null ? 9 : Math.abs(ep.t0 - mb.downAt), lDiff = mb.upAt == null || ep.upAt == null ? 9 : Math.abs(ep.upAt - mb.upAt);
      const gl = sDiff <= 0.6 && lDiff <= 0.45 ? 3 : 2;
      st.bowSync = { sDiff, lDiff, depth: d };
      let okD = false, okL = false;
      if (ep.away) record('bowDepth', false, 'mother', '…He bowed to the door? Not to me?', '……戸のほうに、お辞儀？', 'back');
      else if (bonked) record('bowDepth', false, 'mother', 'Ouch… You didn’t have to go THAT deep.', 'あいたっ……そんなに深く下げなくても。');
      else if (d < 14) record('bowDepth', false, 'mother', '…Was that a nod? A bit casual.', '……今の、会釈？ ずいぶん軽いのね。', 'shallow');
      else if (d > 46) record('bowDepth', false, 'mother', 'So deep… Did he come to apologize for something?', 'そんなに深く……何か謝りに来たのかしら。', 'deep');
      else { okD = true; record('bowDepth', true, 'mother', gd === 3 ? 'What a beautiful bow. Not too shallow, not too deep.' : 'Oh, a proper bow. Nicely done.', gd === 3 ? 'きれいなお辞儀。軽すぎず、重すぎず。' : 'あら、きちんとしたお辞儀。', null, gd, true); mother.s.smile = 0.5; }
      if (ep.stuck) record('bowLift', false, 'mother', 'If you don’t come up, I can’t come up either…', '頭を上げてくれないと、こっちも上げられないわ……。');
      else if (ep.late) record('bowLift', false, 'mother', 'He bowed late, so I ended up bowing all over again.', '遅れて下げるから、つられてもう一回下げちゃった。');
      else { okL = true; record('bowLift', true, 'mother', gl === 3 ? 'Down together, up together — like we’d practiced it.' : 'Down together, up together. Nice timing.', gl === 3 ? '一緒に下げて、一緒に上げて。息がぴったり。' : '一緒に下げて、一緒に上げて。いい間ね。', null, gl, true); }
      // ほめ方：2つとも見事なら「ピタッ！」（スロー・花びら）
      if (okD && okL && !queued) praise('mother', Math.min(gd, gl) >= 3 ? 3 : Math.max(2, Math.min(gd, gl)), gd === 3 && gl === 3 ? T(UI.sync) : null);
    };
    let rustleAt = 0;
    const camA = V3(-0.8, 1.62, -1.45), camB = V3(-0.62, 1.52, -1.18);
    const stopHook = ctx.every(dt => {
      if (reacting || sentOff) { pip.update(dt, false, player); return; }
      if (!ctx.rig.follow && !stepped) ctx.rig.goalPos.lerpVectors(camA, camB, Math.min(1, Tm / 12)), ctx.rig.speed = 1.2;   // ゆっくり寄っていく
      Tm += dt; st.dozo = dozo; st.momBow = mother.s.bow; st.myBow = player.s.bow; st.mb = mb.st; st.Tm = Tm;
      if (mb.st === 'wait' && Tm >= momStart) { mb.st = 'down'; mb.downAt = Tm; }
      if (mb.st === 'down') { mother.s.bow = Math.min(mb.depth, mother.s.bow + 45 * dt); if (mother.s.bow >= mb.depth) { mb.st = 'hold'; mb.t = 0; } }
      if (mb.st === 'hold') { mb.t += dt; if (mb.t > 1.0 && !(ep && !ep.upAt && ep.max > 12 && mb.t < 1.6)) { mb.st = 'up'; mb.upAt = mb.upAt ?? Tm; } }
      if (!mb.mirror && player.s.bow > 46 && (mb.st === 'hold' || mb.st === 'down')) { mb.mirror = true; mb.depth = Math.max(mb.depth, 56); mb.st = 'down'; H.mark(mother, '！？', 1.0); }   // 深すぎると、お母さんもつられて深く
      if (mb.st === 'up') { mother.s.bow = Math.max(0, mother.s.bow - 40 * dt); if (mother.s.bow <= 0.5) { mother.s.bow = 0; mb.st = 'done'; mb.doneAt = Tm; } }
      const held = bowAllowed && !busy && H.isHeld('bow');
      const b0 = player.s.bow;
      if (held) player.s.bow = Math.min(80, player.s.bow + 52 * dt); else player.s.bow = Math.max(0, player.s.bow - 60 * dt);
      // 体で感じる：深くなるほど低い衣ずれの音（10度ごと）。横から見た自分を小窓に出す
      if (Math.floor(player.s.bow / 10) !== Math.floor(b0 / 10) && Tm - rustleAt > 0.08) { rustleAt = Tm; ctx.sfx.play('rustle', 0.25 + player.s.bow / 200, 1.25 - player.s.bow / 140); }
      pip.update(dt, held || player.s.bow > 3, player, mother);
      // 回る（押している間）。うしろを向いたら、お母さんが「？」
      if (!busy && !stepped) {
        const r = (H.isHeld('rotL') ? 1 : 0) - (H.isHeld('rotR') ? 1 : 0);
        if (r) { player.yaw += r * 2.6 * dt; if (Math.random() < dt * 4) ctx.sfx.play('step', 0.2); }
        const back = yawErr(player.yaw, 0) > 1.9;
        if (back !== facingBack) { facingBack = back; st.facingBack = back; if (back) { player.lookAt(null, 0); if (!turnedSeen) { turnedSeen = true; H.mark(mother, '？', 1.2); } } else player.lookAt(mother); }
        st.yaw = player.yaw;
      }
      if (!epDone) {
        if (!ep && player.s.bow > 4) ep = { t0: Tm, max: 0, late: mb.st === 'done' && Tm - mb.doneAt > 0.3, away: facingBack };
        if (ep) {
          ep.max = Math.max(ep.max, player.s.bow);
          if (!ep.upAt && !held && ep.max > 6) ep.upAt = Tm;
          if (!bonked && !ep.away && player.s.bow > 52 && mother.s.bow > 12) { bonked = true; ctx.sfx.play('bonk'); ctx.rig.shake = 0.03; mother.gesture('flinch', 0.8); player.gesture('flinch', 0.8); bonus.push('bonk'); react('mother', 'bonk'); }
          if (ep.late && !mb.again && player.s.bow > 14) { mb.again = true; mb.st = 'down'; mb.depth = 22; react('mother', 'pingpong'); }
          if (!ep.stuck && mb.st === 'done' && player.s.bow > 12 && Tm - mb.doneAt > 2.2) { ep.stuck = true; react('mother', 'stuck'); }
          if (player.s.bow < 2 && ep.max > 5) evalBow();
        }
      }
      if (!dozo && !stepped && mb.st === 'done' && !ctx.talking && !busy && player.s.bow < 8 && (greeted ? Tm - greeted > 0.6 : Tm - mb.doneAt > dozoWait)) {
        dozo = true; dozoAt = Tm; mother.s.smile = Math.max(mother.s.smile, 0.4); say('mother', 'Now, dōzo — please, come on up.', 'さあ、どうぞ上がって。', 2.2);
      }
    });
    const domaVerbs = () => H.verbs([
      { id: 'bow', label: UI.bow, key: ' ', hold: true }, { id: 'talk', label: UI.talk, key: '1', hold: true }, { id: 'up', label: UI.up, key: '2' },
      { id: 'items', label: UI.items, key: '3' },
      ...(bag && bagHeld ? [{ id: 'give', label: UI.give, key: '4' }] : []),
      ...(RIDS.includes('faceFront') ? [{ id: 'rotL', label: UI.rot, key: 'q', hold: true, icon: '⟲' }, { id: 'rotR', label: UI.rot, key: 'e', hold: true, icon: '⟳' }] : []),
    ]);
    domaVerbs();
    // あいさつ：「話す」を押している間だけ話す。名前のあとで離すと短いあいさつ。押しつづけると長いあいさつ
    const greet = async () => {
      let t = 0, len = -1;
      ctx.talking = 'player'; skipTalk = false;
      await U(dt => {
        if (reacting) return false;
        if (!H.isHeld('talk')) return true;
        t += dt; st.talkT = t;
        const s = greetText(L, t);
        if (s.length !== len) { if (s.length > len && len >= 0) ctx.sfx.voice && ctx.sfx.voice('player'); len = s.length; ctx.hud.say(T(NAME.player), esc(s), 1.6); }
        return t >= LONG_AT;
      });
      chk();
      st.talkT = t;
      if (t < 0.25) { ctx.talking = null; ctx.hud.clearSay(); return; }        // ちょっと触っただけ
      if (t < NAME_END) {
        ctx.talking = null; greeted = greeted || Tm; H.mark(mother, '？', 1.4);
        await ctx.wait(0.5);
        await talk('mother', '…And you are?', '……ええと、お名前は？', 1.4);
        if (!named) record('shortHello', false, 'mother', 'He never said his name. Just “nice to meet you”…', '「はじめまして」だけで、名前を言わなかったわね。', 'noName');
        return;
      }
      if (t < LONG_AT) {
        ctx.talking = null;
        const g = t < GREET[L][2][1] ? 3 : 2;
        await ctx.wait(0.5);
        if (!named) { named = true; greeted = greeted || Tm; mother.gesture('nod'); record('shortHello', true, 'mother', g === 3 ? 'Short, clear, and he said his name. I like him.' : 'He said his name — then almost started a speech. Close one.', g === 3 ? 'はきはきして、名前もちゃんと。感じがいいわ。' : '名前は言えたけど、あいさつが長くなりかけたわね。', null, g); }
        return;
      }
      // 長いあいさつ：止まらずに最後まで言い、お母さんが困る
      busy = true;
      await U(dt => { t += dt; const s = greetText(L, t); if (s.length !== len) { if (s.length > len) ctx.sfx.voice && ctx.sfx.voice('player'); len = s.length; ctx.hud.say(T(NAME.player), esc(s), 1.6); } return t >= GREET_END; });
      chk(); ctx.talking = null; H.mark(mother, '…', 1.8);
      await talk('mother', 'Ah— um… why don’t you come in first?', 'あ、あの……まずは、上がって？', 1.8);
      dozo = true; dozoAt = Tm; greeted = greeted || Tm; named = true;
      record('shortHello', false, 'mother', 'A whole speech in the doorway… and it’s cold out here.', '玄関で長々と……寒いのに。', 'long');
      busy = false;
    };
    let nudge = 0;
    while (!stepped) {
      let tap = null;
      await U(dt => { tap = H.takeTap(); if (!tap && !busy && H.isHeld('talk')) tap = 'talk'; if (dozo && !stepped) nudge += dt; return !!tap || (nudge > 9 && !ctx.talking); });
      chk();
      if (!tap) { nudge = -20; nudged = true; if (V.demo) say('partner', '(…She said come on in.)', '（……上がって、だって）', 1.8); else say('mother', '(…Please, come in?)', '（……どうぞ、上がって？）', 1.8); continue; }
      if (tap === 'talk') { await greet(); continue; }
      if (tap === 'items') {
        busy = true;
        const its = shuffle(['iSocks', 'iHanky', 'iPhone']);
        H.verbs([...its.map((id, i) => ({ id, label: UI[id], key: String(i + 1) })), { id: 'back', label: UI.back, key: '4' }]);
        let c = null; await U(() => (c = H.takeTap())); chk();
        H.verbs([]);
        if (c === 'iSocks') {
          if (sockOn) { aside('(You’re already wearing socks.)', '（靴下は、もうはいている）', 1.6); await ctx.wait(1.0); }
          else {
            ctx.sfx.play('rustle', 0.6); player.lookAt(null, 0);
            await ctx.tween(0.4, u => { player.s.bow = 40 * u; }); await ctx.wait(0.6);
            sockOn = true; sockAt = Tm; socks(ctx, { partner: false, player: true }); ctx.sfx.play('rustle', 0.5);
            await ctx.tween(0.4, u => { player.s.bow = 40 * (1 - u); }); player.lookAt(mother);
            if (V.bare) { mother.s.smile = Math.max(mother.s.smile, 0.4); H.mark(mother, '…♪', 1.2); }
          }
        } else if (c === 'iHanky') {
          ctx.sfx.play('rustle', 0.4); player.gesture('lookdown', 0.9); await ctx.wait(0.9);
          if (V.bare) await talk('mother', 'Hot out, isn’t it?', '暑かったでしょう。', 1.4);
          else aside('(You dabbed your forehead.)', '（ひたいをふいた）', 1.4);
        } else if (c === 'iPhone') {
          player.lookAt(null, 0); player.gesture('lookdown', 1.6); ctx.sfx.play('tick', 0.5);
          await ctx.wait(0.7);
          if (!phoned) { phoned = true; bonus.push('phone'); H.mark(mother, '💢', 1.2); react('mother', 'phone'); loseGaman(); await reactQ; chk(); }
          player.lookAt(mother);
        }
        busy = false; domaVerbs(); continue;
      }
      if (tap === 'give' && bag && bagHeld) {
        busy = true; H.verbs([]);
        if (yawErr(player.yaw, 0) > 0.2) { const y0 = Math.atan2(Math.sin(player.yaw), Math.cos(player.yaw)); await ctx.tween(0.4, u => { player.yaw = y0 * (1 - u); }); facingBack = false; player.lookAt(mother); }
        player.reach('R', mother.headPos().add(V3(0, -0.5, -0.25)));
        if (giftType === 'ice') await talk('player', 'It’s ice cream, so here — before it melts.', '冷たいものなので、先にお渡しします。', 1.8);
        else await talk('player', 'This is just a little something…', 'つまらないものですが……', 1.6);
        bagHeld = false; gave = true; st.gave = true; player.reach('R', null);
        const p0 = bag.position.clone(), p1 = mother.handPos('R').add(V3(0, -0.28, 0));
        mother.reach('R', p0.clone().add(V3(0, 0.3, 0)));
        await ctx.tween(0.45, u => { bag.position.lerpVectors(p0, p1, u); });
        mother.reach('R', null);
        if (giftType === 'ice') { record('gift', true, 'mother', 'Ice cream, handed over at the door so it won’t melt. Thoughtful!', 'アイスを玄関で先に渡してくれた。気がきくわね。', null, dozo ? 2 : 3); await talk('mother', 'Oh, how kind! Into the freezer it goes.', 'まあ、助かるわ。冷凍庫に入れとくわね。', 1.6); }
        else { H.mark(mother, '！？', 1.2); record('gift', false, 'mother', 'A gift… right here at the door, before we even sat down?', '玄関で、座る前に手土産……？', 'giftEarly'); await reactQ; await talk('mother', 'Oh… thank you. (Already?)', 'あら……ありがとう（もう？）', 1.6); }
        bag.visible = false;
        busy = false; domaVerbs(); continue;
      }
      if (tap === 'up') {
        H.verbs([]);
        stepped = true; bowAllowed = false;
        await U(() => player.s.bow < 2); chk(); evalBow();
        if (!ep) record('bowDepth', false, 'mother', 'Not even a bow… he just walked right in.', 'お辞儀もなしに、すっと……。', 'noBow');
        if (!named) record('shortHello', false, 'mother', 'He came in without even saying his name.', '名前も言わずに上がってきたわ。', 'noName');
        if (!dozo) { record('waitDozo', false, 'mother', 'I hadn’t even said “dōzo” yet…', 'まだ「どうぞ」って言ってないのに……。', 'noDozo'); await reactQ; chk(); say('mother', 'Oh— d-dōzo…', 'あ……ど、どうぞ。', 1.4); }
        else record('waitDozo', true, 'mother', nudged ? 'He waited for “dōzo”… and then kept waiting.' : 'He waited until I said “dōzo”.', nudged ? '「どうぞ」は待てたけど、そのあと立ったままだったわね。' : '「どうぞ」を待ってくれたわね。', null, nudged ? 1 : dozoAt != null && Tm - dozoAt <= 3.5 ? 3 : 2);
        if (V.bare) {
          if (!sockOn) record('socks', false, 'mother', 'Bare feet… straight onto our floor.', 'はだしのまま、うちの床に……。', 'bare');
          else record('socks', true, 'mother', 'He brought socks and put them on. Well done.', '靴下を持ってきて、はいたのね。えらいわ。', null, sockAt != null && (dozoAt == null || sockAt < dozoAt) ? 3 : 2);
        }
        if (bag) {
          if (giftType === 'ice' && !gave) { H.mark(mother, '！', 1.0); record('gift', false, 'mother', 'Is that… ice cream in the bag? It’ll melt!', 'その袋……アイス？ とけちゃう！', 'melt'); }
          else if (giftType === 'sweets' && !gave) record('gift', true, 'mother', 'He’s saving the gift for the room. Very proper.', '手土産は、部屋に通ってから。きちんとしてる。', null, 3);
        }
        dozo = true;
        await reactQ; chk();
        await ctx.wait(0.3);
        say('player', 'Ojama shimasu. (Sorry to intrude.)', 'お邪魔します。', 1.4);
        const z0 = player.pos.z, dev = yawErr(player.yaw, 0), yN = Math.atan2(Math.sin(player.yaw), Math.cos(player.yaw));
        player.yaw = yN;
        if (facingBack) {
          await ctx.tween(0.7, u => { player.pos.z = z0 + (0.25 - z0) * u; player.pos.y = G + (0 - G) * Math.min(1, u * 1.4) + Math.sin(u * PI) * 0.05; });
          socks(ctx, { partner: false, player: sockOn });
          for (const [s, x] of [[shoeL, -0.18], [shoeR, -0.06]]) { s.obj.visible = true; s.free = false; s.pos.set(x, G, -0.12); s.obj.rotation.set(0, PI, 0); }
          H.mark(mother, '…', 2); mother.s.worry = 0.4;
          aside('(Your backside, right in Mom’s face.)', '（お母さんの目の前に、あなたのお尻……）', 2.2);
          record('faceFront', false, 'mother', 'Oh. He’s coming up butt-first…', 'あら、お尻を向けて上がるのね……。', 'back');
          await ctx.wait(1.0); await reactQ; chk();
          await ctx.tween(0.45, u => { player.yaw = yN * (1 - u); }); facingBack = false;
        } else {
          await ctx.tween(0.7, u => { player.pos.z = z0 + (0.25 - z0) * u; player.pos.y = G + (0 - G) * Math.min(1, u * 1.4) + Math.sin(u * PI) * 0.05; player.s.speed = 0.5; player.yaw = yN * (1 - u); });
          player.s.speed = 0;
          socks(ctx, { partner: false, player: sockOn });
          shoeL.obj.visible = shoeR.obj.visible = true; shoeL.free = shoeR.free = false;
          shoeL.pos.set(-0.2, G, -0.18); shoeL.obj.rotation.set(0, 0.25, 0);
          shoeR.pos.set(-0.05, G, -0.24); shoeR.obj.rotation.set(0, -0.2, 0);
          ctx.tween(0.25, u => { shoeL.pos.y = G + (1 - u) * 0.06; shoeR.pos.y = G + Math.max(0, 1 - u * 1.3) * 0.06; }).then(() => ctx.sfx.play('step', 0.4));
          record('faceFront', true, 'mother', 'He came up facing me. Nice and natural.', '前を向いて、すっと上がったわね。', null, dev < 0.35 ? 3 : 2);
        }
      }
    }
    await reactQ; chk();
    stopHook(); pip.off(); mother.s.bow = 0;
    if (V.upto === 'up') throw new DayEnd();

    // ---------- 場面2：上がり口（靴をどうする？） ----------
    st.phase = 'shoes'; heal();
    ctx.shot([0.12, 1.25, -1.32], [-0.02, 0.2, 0.05], { fov: 56, speed: 3 });
    player.lookAt(null, 0); player.turnTo(-0.12, -0.3); player.yaw = PI * 0.92;
    // 美咲さんは、前を向いて上がり、ひざをついて靴を直し、はしに寄せる（見ていれば手本になる）
    const px = pSide > 0 ? [0.36, 0.48] : [-0.6, -0.48];
    const pdemo = V.demo ? (async () => {
      await ctx.wait(1.2);
      partner.lookAt(null, 0);
      await ctx.tween(0.7, u => { partner.pos.z = -0.62 + (0.32 + 0.62) * u; partner.pos.x = 0.32 + 0.08 * u; partner.pos.y = G + (0 - G) * Math.min(1, u * 1.4); partner.s.speed = 0.5; });
      partner.s.speed = 0; socks(ctx, { player: sockOn });
      for (const [s, x] of [[pshoeL, 0.33], [pshoeR, 0.46]]) { s.obj.visible = true; s.free = false; s.pos.set(x, G, -0.2); s.obj.rotation.set(0, 0, 0); }
      partner.yaw = PI - 0.5; partner.s.seatedTarget = 1;
      await ctx.wait(0.8);
      // 手で靴を持って、くるっと回して、はしへ（瞬間移動しない）
      partner.reach('R', V3(0.4, G + 0.05, -0.2));
      const pf = [pshoeL.pos.clone(), pshoeR.pos.clone()];
      await ctx.tween(0.55, u => { const e = u * u * (3 - 2 * u); [[pshoeL, 0], [pshoeR, 1]].forEach(([sh, i]) => { sh.pos.lerpVectors(pf[i], V3(px[i], G, -0.24), e); sh.pos.y = G + Math.sin(u * PI) * 0.05; sh.obj.rotation.set(0, PI * e, 0); }); });
      ctx.sfx.play('set', 0.5); partner.reach('R', null);
      await ctx.wait(0.3); partner.s.seatedTarget = 0;
      await ctx.wait(0.6); partner.yaw = 0.3;
    })() : Promise.resolve();
    if (!V.demo) for (const [s, x] of [[pshoeL, px[0]], [pshoeR, px[1]]]) { s.obj.visible = true; s.free = false; s.pos.set(x, G, -0.24); s.obj.rotation.set(0, PI, 0); }
    await ctx.wait(0.6);
    say('mother', 'Here, slippers for you.', 'スリッパ、どうぞ。', 1.6);
    K.slipA.visible = true; K.slipA.position.set(-0.12, 0, 0.62); K.slipA.rotation.set(0, 0, 0);
    if (V.demo) { K.slipB.visible = true; K.slipB.position.set(0.44, 0, 0.62); K.slipB.rotation.set(0, 0, 0); }
    ctx.sfx.play('set', 0.4);
    H.verbs([{ id: 'kneel', label: UI.kneel, key: '1' }, { id: 'go', label: UI.goIn, key: '2' }]);
    let sc = null;
    await U(() => (sc = H.takeTap())); chk();
    H.verbs([]);
    const judgeShoes = (yaw, x) => {
      const e = yawErr(yaw, PI), out = e < 0.6, inward = yawErr(yaw, 0) < 0.8, side = Math.abs(x + 0.1) > 0.24;
      const g = e < 0.15 && Math.abs(x + 0.1) > 0.34 ? 3 : e < 0.35 ? 2 : 1;
      if (out && side) { record('shoes', true, 'mother', g === 3 ? 'Perfectly straight, right at the edge. Who taught him?' : 'Toes out, tucked to the side. Raised well, this one.', g === 3 ? 'まっすぐ、ぴしっと、はしに。どなたに習ったのかしら。' : 'まあ、はしにきちんと。いいお家で育ったのね。', null, g); mother.s.smile = 0.6; return true; }
      if (out) record('shoes', false, 'mother', 'Right direction… but the middle is where people walk.', '向きはいいけど、真ん中は通り道なのよね。', 'shoesMid');
      else if (inward) record('shoes', false, 'mother', '…He knelt down and left them pointing INTO the house?', '……しゃがんだのに、家のほうを向いたまま？', 'shoesIn');
      else record('shoes', false, 'mother', 'Sideways… interesting.', '横向き……？', 'shoesSide');
      return false;
    };
    let shoesOk = false;
    if (sc === 'kneel') {
      // ひざをついて、靴を回して、左右に動かして、置く（向き・場所の目安は出さない）
      st.phase = 'fixShoes';
      player.yaw = PI; player.s.seatedTarget = 1;
      // 手土産は、いったん横に置く（靴を直す手と顔が、袋で隠れないように）
      const bagWas = bagHeld; if (bag && bagHeld) { bagHeld = false; bag.visible = true; bag.position.set(player.pos.x - 0.3, 0, player.pos.z + 0.08); bag.rotation.set(0, PI / 2, 0); }
      ctx.onAbort(() => { bagHeld = bagWas; });
      // 顔・手・靴が1枚に入るように、少し引いて上を向く
      ctx.shot([-0.05, 1.12, -1.5], [-0.1, 0.34, -0.06], { fov: 56, speed: 3 });
      const c = V3((shoeL.pos.x + shoeR.pos.x) / 2, G, -0.22);
      let yaw = (shoeL.obj.rotation.y + shoeR.obj.rotation.y) / 2;
      const setPair = () => { for (const [s, dx] of [[shoeL, -0.06], [shoeR, 0.06]]) { s.pos.set(c.x + Math.cos(yaw) * dx, G, c.z - Math.sin(yaw) * dx); s.obj.rotation.set(0, yaw, 0); } };
      setPair(); ctx.sfx.play('rustle', 0.5);
      const stopReach = ctx.every(() => { player.reach('R', V3(c.x, G + 0.06, c.z)); });
      // カメラは戸の側から家の中を見ている：画面の左＝+x（靴箱の側）、右＝-x
      H.verbs([{ id: 'rotL', label: UI.rotL, key: 'q', hold: true, icon: '⟲' }, { id: 'rotR', label: UI.rotR, key: 'e', hold: true, icon: '⟳' },
        { id: 'movL', label: UI.movL, key: 'a', hold: true, icon: '◀' }, { id: 'movR', label: UI.movR, key: 'd', hold: true, icon: '▶' },
        { id: 'put', label: UI.put, key: '1' }]);
      const XMIN = -0.66, XMAX = 0.42;
      await U(dt => {
        const r = (H.isHeld('rotL') ? 1 : 0) - (H.isHeld('rotR') ? 1 : 0);
        if (r) { yaw += r * 2.0 * dt; setPair(); }
        const m = (H.isHeld('movL') ? 1 : 0) - (H.isHeld('movR') ? 1 : 0);
        if (m) { c.x = Math.max(XMIN, Math.min(XMAX, c.x + m * 0.5 * dt)); setPair(); }
        window.__shosa.gk.shoeYaw = yaw; window.__shosa.gk.shoeX = c.x;
        return H.takeTap() === 'put';
      });
      chk();
      H.verbs([]);
      ctx.sfx.play('set', 0.6); stopReach(); player.reach('R', null);
      shoesOk = judgeShoes(yaw, c.x);
      await ctx.wait(0.4); player.s.seatedTarget = 0; bagHeld = bagWas;
      if (!shoesOk) { await reactQ; chk(); await momFixShoes(Math.abs(c.x + 0.1) <= 0.24); } else await ctx.wait(0.4);
    } else {
      const yaw = shoeL.obj.rotation.y, x = (shoeL.pos.x + shoeR.pos.x) / 2;
      if (yawErr(yaw, PI) < 0.6) judgeShoes(yaw, x);
      else { record('shoes', false, 'mother', 'Just left them where they fell… I’ll straighten them later.', '靴はそのまま……あとで直しておきましょ。', 'shoesLeft'); }
      await reactQ; chk();
      if (!(rec.shoes && rec.shoes.ok)) { aside('(Mom fixes your shoes for you…)', '（お母さんが、あなたの靴を直している……）', 2.0); await momFixShoes(Math.abs(x + 0.1) <= 0.24); }
    }
    await reactQ; chk(); await pdemo;
    if (V.upto === 'shoes') throw new DayEnd();

    // ---------- 場面3：廊下 → 和室（歩く・一歩・スリッパ） ----------
    st.phase = 'hall'; heal();
    if (!shoesOk && !(rec.shoes && rec.shoes.ok)) {
      const ex = pSide > 0 ? [-0.6, -0.48] : [0.24, 0.36];
      for (const [s, x] of [[shoeL, ex[0]], [shoeR, ex[1]]]) { s.pos.set(x, G, -0.24); s.obj.rotation.set(0, PI, 0); }
    }
    player.yaw = 0; player.s.seatedTarget = 0; player.pos.set(-0.12, 0, 0.62);
    if (V.demo) ctx.place(partner, 0.42, 0, 0.62, 0, 0);
    let slipOn = true; K.slipA.position.set(-0.12, 0, 0.62);
    K.slipB.visible = false;
    ctx.place(mother, -0.55, 0, 1.0, 0, 0);
    ctx.rig.followActor(player, [0.16, 1.95, -1.05], [0, 0.1, 1.15], { fov: 50 });
    say('mother', 'This way. My husband is waiting.', 'こちらへどうぞ。主人が待ってるわ。', 2.0);
    const mwalk = ctx.walkTo(mother, -0.62, 1.6, 0.6, 0.2).then(() => { mother.turnTo(-0.1, 1.9); mother.lookAt(player); });
    const pgo = V.demo ? (async () => {
      await ctx.wait(0.8);
      await ctx.walkTo(partner, 0.42, 1.8, 0.5);
      partner.yaw = 0; await ctx.wait(0.3);
      K.slipB.visible = true; K.slipB.position.set(0.42, 0, 1.8); K.slipB.rotation.set(0, 0, 0); ctx.sfx.play('set', 0.4);
      await ctx.wait(0.4);
      const z0 = partner.pos.z; await ctx.tween(0.42, u => { partner.pos.z = z0 + 0.5 * u; partner.pos.y = Math.sin(u * PI) * 0.08; });
      partner.pos.y = 0; ctx.sfx.play('step', 0.5);
      await ctx.walkTo(partner, 0.42, 2.42, 0.45);
      partner.turnTo(-0.36, 4.62);
    })() : Promise.resolve();
    father.lookAt(player);
    H.verbs([{ id: 'walk', label: UI.walk, key: ' ', hold: true }, { id: 'step1', label: UI.step1, key: '1' }, { id: 'slip', label: UI.slip, key: '2' }]);
    let footSide = 1, dripT = 0;
    let hop = 0, hopFrom = 0, hopTo = 0, stepAcc = 0, idleT = 0, hallNudge = 0, steppedOn = false, crossed = false, slipOffZ = null, hopClean = false;
    const Z0 = ROOM.z0, ZEND = 2.46;
    await U(dt => {
      if (reacting) { player.s.speed = 0; return false; }
      const tap = H.takeTap();
      if (tap === 'slip' && hop === 0) {
        slipOn = !slipOn; ctx.sfx.play('set', 0.5);
        if (!slipOn) { slipOffZ = player.pos.z; K.slipA.position.set(player.pos.x, 0, player.pos.z - 0.05); K.slipA.rotation.set(0, 0, 0); } else slipOffZ = null;
      }
      if (tap === 'step1' && hop === 0) { hop = 1; hopFrom = player.pos.z; hopTo = Math.min(ZEND, hopFrom + 0.48); hopClean = Z0 - hopFrom > 0.12 && hopTo - Z0 > 0.12; ctx.sfx.play('whoosh', 0.4); }
      const zPrev = player.pos.z;
      if (hop > 0) {
        hop = Math.max(0, hop - dt / 0.42); const u = 1 - hop;
        player.pos.z = hopFrom + (hopTo - hopFrom) * u; player.pos.y = Math.sin(u * PI) * 0.08; player.s.speed = 0.4;
        if (hop === 0) { player.pos.y = 0; ctx.sfx.play('step', 0.7); if (Math.abs(player.pos.z - Z0) < 0.05) steppedOn = true; }
        idleT = 0;
      } else if (H.isHeld('walk')) {
        const v = 0.55; player.pos.z = Math.min(ZEND, player.pos.z + v * dt); player.s.speed = v; idleT = 0;
        stepAcc += v * dt; if (stepAcc > 0.34) { stepAcc = 0; ctx.sfx.play('step', 0.45); if (V.bare && !sockOn) { footSide = -footSide; stamp('foot', player.pos.x + footSide * 0.07, player.pos.z > Z0 ? 0.0 : 0, player.pos.z); } }
        if (zPrev < Z0 - 0.02 && player.pos.z >= Z0 - 0.02) steppedOn = true;
      } else { player.s.speed = 0; idleT += dt; }
      if (slipOn) { K.slipA.position.set(player.pos.x, player.pos.y, player.pos.z); K.slipA.rotation.set(0, player.yaw, 0); }
      // とけたアイス：袋からしずくが落ちて、床に残る
      if (giftType === 'ice' && bagHeld && bag) { dripT += dt; if (dripT > 0.45) { dripT = 0; stamp('drip', bag.position.x + (Math.random() - 0.5) * 0.04, 0, bag.position.z + (Math.random() - 0.5) * 0.04, 0, 0.7 + Math.random() * 0.6); ctx.sfx.play('tick', 0.15); } }
      if (steppedOn && !rec.shikii) {
        ctx.sfx.play('creak'); mother.gesture('flinch', 0.6);
        aside('(Creeeak.)', '（ぎしっ）', 1.2);
        if (!rec.shikii) tiltScroll();
        record('shikii', false, 'father', '…Right on the threshold. Creak.', '……敷居を、ぎしっと。', 'shikii');
      }
      if (!crossed && player.pos.z > Z0 + 0.04 && hop === 0) {
        crossed = true;
        if (!rec.shikii) record('shikii', true, 'father', hopClean ? 'Stepped clean over the threshold. Hmm!' : 'He stepped over the threshold. Hmm, not bad.', hopClean ? '敷居を、すっとまたいだ。ほう。' : '敷居をまたいだな。ふむ。', null, hopClean ? 3 : 2);
        if (slipOn) record('slippers', false, 'father', 'Slippers on the tatami. On MY tatami.', 'スリッパのまま、畳に上がってきおった。', 'slippers');
        else { const near = slipOffZ != null && Z0 - slipOffZ < 0.55; record('slippers', true, 'father', near ? 'Slippers off right at the edge of the room. Neatly done.' : 'Socks only on the tatami. He knows his stuff.', near ? '部屋の手前で、すっとスリッパをぬいだな。' : 'ちゃんとスリッパをぬいできたな。', null, near ? 3 : 2); }
      }
      if (idleT > 8 && hallNudge < 1) { hallNudge++; if (V.demo) say('partner', '(Come on in.)', '（おいでよ）', 1.6); else say('mother', '(Please, go on in.)', '（どうぞ、奥へ）', 1.6); }
      window.__shosa.gk.z = player.pos.z; window.__shosa.gk.slipOn = slipOn;
      return player.pos.z >= ZEND - 0.03 && hop === 0;
    });
    await reactQ; chk();
    H.verbs([]); player.s.speed = 0;
    if (slipOn) { slipOn = false; K.slipA.position.set(player.pos.x, 0, player.pos.z); }
    await ctx.walkTo(player, -0.36, 2.42, 0.45);
    player.turnTo(-0.36, 4.62); player.s.seatedTarget = 1;
    await Promise.race([pgo, ctx.wait(1.0)]); await Promise.race([mwalk, ctx.wait(1.0)]);
    // ---------- おしまい：お父さん ----------
    st.phase = 'end';
    ctx.shot([-0.62, 1.05, 3.1], [-0.36, 0.86, 4.62], { fov: 40, speed: 3 });
    if (bag && bagHeld) { bagHeld = false; bag.visible = false; aside('(Once in the room, you handed over the gift.)', '（和室で、手土産を渡した）', 1.8); }
    const r0 = result();
    father.s.smile = r0.miss <= 1 ? 0.6 : 0; father.s.worry = r0.ok <= r0.total / 2 ? 0.6 : 0;
    await ctx.wait(0.4);
    if (r0.miss === 0) { await bigReact(father, 'joy'); await talk('father', 'Mm. Have a seat.', 'うむ。まあ、座りなさい。', 2.0); }
    else if (r0.miss <= 1) await talk('father', 'Mm. Have a seat.', 'うむ。まあ、座りなさい。', 2.0);
    else if (r0.ok > r0.total / 2) { await wipeGlasses(); await talk('father', '…Have a seat.', '……まあ、座りなさい。', 2.0); }
    else { await wipeGlasses(); await talk('father', '…Sit.', '…………座りなさい。', 2.0); }
    await ctx.wait(0.4);
    res = result();
  } catch (e) {
    if (e instanceof DayEnd && V.room) res = roomRes;
    else if (e instanceof DayEnd) {
      // 早く終わる日：お母さんが奥へ通してくれて、おしまい（お父さんは次の訪問で）
      await reactQ; st.phase = 'end'; H.verbs([]);
      const r0 = result();
      mother.lookAt(player); player.lookAt(mother);
      // あいさつの時と同じ向き（2人とも入る）。上がったあとの主人公の頭が、カメラの前をふさがないように
      const endCam = () => ctx.shot([-0.8, 1.62, -1.45], [-0.1, 1.0, 0.5], { fov: 46, speed: 3 });
      endCam();
      await ctx.wait(0.5);
      if (r0.miss === 0) { await bigReact(mother, 'joyM'); endCam(); }
      if (r0.miss <= 1) await talk('mother', 'Come in, come in! My husband’s waiting in the back.', 'あらあら、さあ奥へどうぞ。主人が待ってるわ。', 2.2);
      else await talk('mother', '…Well. Come on in.', '……まあ、どうぞ奥へ。', 2.0);
      aside('(To be continued on the next visit…)', '（つづきは、次の訪問で……）', 1.8);
      await ctx.wait(1.2);
      res = result();
    } else {
    if (!(e instanceof SentOff)) throw e;
    // 追い返された：お父さんの「帰りなさい」が終わるまで待つ
    await reactQ;
    st.phase = 'sentOff';
    H.verbs([]);
    aside('(…You were sent home.)', '（……追い返されてしまった）', 2.0);
    await ctx.wait(1.6);
    res = result();
    }
  }
  stopBag(); if (bag) bag.visible = false; partner.root.visible = true; if (music) music.stop(1.2);
  removeEventListener('pointerdown', onSkip, true); removeEventListener('keydown', onSkip, true);
  H.verbs(null); H.show(false);
  return res;
}
