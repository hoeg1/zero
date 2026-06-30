import { stdin as input, stdout as output, exit } from "node:process";
import * as readline from "node:readline/promises";
import { parseArgs, styleText } from 'node:util';

import { Zero, Rand, Player, Te,
  get_sum, to_suit, to_rank,
  VER, TIT,
} from "./src/zero.js";

const COL = ['red','green','blue','yellow','magenta','white', 'dim'];

const card2str = card => styleText(COL[to_suit(card)],to_rank(card).toString());
const hand2str = hand => hand.reduce((s,c)=>`${s} ${card2str(c)}`,'');


class Human extends Player {
  constructor() {
    super("あなた", true);
    this.sort_mode = Player.sort_rank;
  }
  redraw_table(zero, msg) {
    console.clear();
    console.log(`   --- ${TIT} (Deal ${zero.deal_count}/${zero.np}) ---

 [ ${msg} ]

 場のカード: ${zero.knock_count==0?'':`(Knock ${zero.knock_count})`}
     ${hand2str(zero.ba)}
      Y U I O P

 あなたの手札（現在: ${get_sum(this.hand)}点）:
  ${hand2str(this.hand)}        m ... rank sort       N or n ... kNock
   A S D F G H J K L        M ... suit sort            q ... quit
`);
  }
  on_deal() {
    this.hand.sort(this.sort_mode);
  }
  parse_cmd(cmd, card_idx=0, swap_idx=0) {
    const msg = { err: '', card_idx:card_idx, swap_idx:swap_idx, knock:false };
    const key = ch => {
      switch (ch) {
        case 'y': case 'Y': msg.swap_idx=0; return true;
        case 'u': case 'U': msg.swap_idx=1; return true;
        case 'i': case 'I': msg.swap_idx=2; return true;
        case 'o': case 'O': msg.swap_idx=3; return true;
        case 'p': case 'P': msg.swap_idx=4; return true;
        //
        case 'a': case 'A': msg.card_idx=0; return true;
        case 's': case 'S': msg.card_idx=1; return true;
        case 'd': case 'D': msg.card_idx=2; return true;
        case 'f': case 'F': msg.card_idx=3; return true;
        case 'g': case 'G': msg.card_idx=4; return true;
        case 'h': case 'H': msg.card_idx=5; return true;
        case 'j': case 'J': msg.card_idx=6; return true;
        case 'k': case 'K': msg.card_idx=7; return true;
        case 'l': case 'L': msg.card_idx=8; return true;
        //
        default: return false;
      }
    };
    switch (cmd.charAt(0)) {
      case 'M': msg.err=styleText('red','以降、色で並べ替えます');
        this.sort_mode = Player.sort_suit;
        this.hand.sort(this.sort_mode);
        return msg;
      case 'm': msg.err=styleText('red','以降、数で並べ替えます');
        this.sort_mode = Player.sort_rank;
        this.hand.sort(this.sort_mode);
        return msg;
      case 'n': case 'N': msg.knock=true; return msg;
      case 'q': case 'Q': console.error('強制終了しました'); exit();
      default:
        if (key(cmd.charAt(0))) {
          break;
        } else {
          msg.err = styleText('red',`最初の '${cmd.charAt(0)}' を解釈できません`);
          return msg;
        }
    }
    if (cmd.length >= 2) {
      const ch = cmd.charAt(1);
      if (key(ch)) {
        return msg;
      } else {
        msg.err = styleText('red',`２文字目の '${ch}' を解釈できません`);
        return msg;
      }
    }
    return msg;
  }
  async think(zero) {
    let card_idx = -1;
    let swap_idx = -1;
    while (true) {
      const rl = readline.createInterface({ input, output });
      try {
        this.hand.sort(this.sort_mode);
        const cur_msg = `あなたの${zero.knock_count==2?'最後の':''}ターンです`;
        this.redraw_table(zero, cur_msg);
        const cmd = (await rl.question(' > ')).trim();
        if (cmd === '') continue;
        const msg = this.parse_cmd(cmd, card_idx, swap_idx);
        this.hand.sort(this.sort_mode);
        if (msg.err !== '') {
          this.redraw_table(zero, msg.err);
          await press_enter();
          continue;
        } else if (msg.knock) {
          return Te.knock();
        } else {
          card_idx = msg.card_idx;
          swap_idx = msg.swap_idx;
          if (card_idx != -1 && swap_idx != -1) {
            return new Te(this.hand[card_idx], zero.ba[swap_idx]);
          } else {
            // 手札と交換先を選ぶまでループ
            continue;
          }
        } // else
      } finally {
        rl.close();
      }
    } // while
  }
} // class Human


const sleep = ms => new Promise(res=>setTimeout(res, ms));
async function press_enter() {
  const rl = readline.createInterface({ input, output });
  try {
    await rl.question(styleText('dim', '[press Enter]\n'));
  } finally {
    rl.close();
  }
}

const draw_score = zero => {
  zero.players.forEach(pl => {
    console.log(`${pl.name}\n  ${styleText('red',`-${pl.score}`.padStart(3,' '))} ${styleText('dim', '@ '+pl.katen.toString().padEnd(2, ' '))}\t\t${hand2str(pl.hand.toSorted(Player.sort_rank))}`);
  });
};

async function game_loop(zero, human) {
  while (true) {
    const res = zero.deal(); // 最初の手札を配る
    switch (res.type) {
      case 'tenho':
        human.redraw_table(zero, `第 ${zero.deal_count} ディール`);
        await sleep(1000);
        console.log(styleText('red', '================ 天和 ================'));
        console.log('次のプレイヤーが初手でゼロを達成しました:');
        res.lst.forEach(pl => {
          console.log(`    ${pl.name}: ${hand2str(pl.hand)}`);
        });
        // 失点を計算
        zero.calc_score();
        console.log('---------------------------------------');
        draw_score(zero);
        await press_enter();
        break;
      case 'gameover':
        console.log(styleText('red', '================ ゲーム終了 ================'));
        console.log('勝者:');
        zero.get_winners().forEach(pl => {
          console.log(`    ${pl.name}: -${pl.score}pt`);
        });
        return;
      default: // 普通にディール開始
        human.redraw_table(zero, `第 ${zero.deal_count} ディール`);
        await sleep(1000);
        while (true) {
          const teban = zero.teban;
          human.redraw_table(zero,
            `${teban.name} の${zero.last_player != -1? ' 最後の ': ''}ターン`);
          const te = await zero.teban.think(zero);
          if (teban != human) await press_enter();
          const old_lp = zero.last_player;
          const ret = zero.play(te);
          if (teban == human) human.hand.sort(human.sort_mode);
          human.redraw_table(zero, te.is_knock? (
            old_lp == -1?
              `${teban.name} は ノック しました！ (${zero.knock_count} 回目)`:
              `${teban.name} は 最後のプレイを パス しました`):
            `${teban.name} は ${card2str(te.card)} を出して ${card2str(te.swap)} と交換`
          );
          if (ret) {
            // ディール継続
            await press_enter();
          } else {
            console.log(styleText('yellow', zero.is_zero?
              `================ ${zero.teban.name} が "Zero" を宣言！ ================`:
              '================ ディール終了 ================'));
            // 失点を計算
            zero.calc_score();
            draw_score(zero);
            await press_enter();
            break; // ディールのループを抜ける
          }
        } // while for deal
      // default(deal)
    } // switch: game state
  } // while for game
}



const show_usage = () => {
  console.log(`${TIT} v${VER}
--help, -h       ... このヘルプを表示。
--version, -v    ... バージョンのみ表示。
--rule, -r       ... 詳細なルールを表示。

--nplayers, -n N ... N 人で遊ぶ: N は 3, 4, 5 のどれかで、初期値は４人です。

[プレイの指示]
  ゲーム画面の '> ' のあとに、次のようにタイプします。

  YUIOP     ... テーブルの該当するカードを選択します。小文字でも同じです。
  ASDFGHJKL ... 手札の該当するカードを選択します。小文字でも同じです。

  上記の YUIOP/ASDFGHJKL は、２文字使って同時に指定してもよいし、１文字ずつ記入
することもできます。混乱するので２文字同時を推奨します。

  m or M ... 文字の大小を区別します。カードの並び順が変わります。
  n or N ... ノック（kNock）します。Kは手札の指定に使います。
  q or Q ... ゲームを強制終了させます。
`);
};

const show_rule = () => console.log(`${TIT}

[遊び方]
　Zero は ドイツのゲームデザイナー Reiner Knizia 博士が発明した麻雀ゲームです。
　プレイヤーは９枚の手札を場のカードと交換し、誰よりも *失点の少ない役* を
作れたと思ったらノックします。ただし最初のノックにはなんの意味もなく、２回目の
ノックがあった時にディールは終了します。特例として、手札の点数がゼロ点のときは
必ず「ゼロ」を宣言します。ゼロの宣言は強制的にディールを終了させます。
　各プレイヤーはディールごとに手札の失点を計算し、参加人数に等しいディールを
終えたあと最も失点の少なかったプレイヤーが優勝します。同点なら全員が勝者です。


・使う道具
　７色のカードがあり、それぞれに１から８のランクがあります。合計５６枚です。


・ディール
　３人から５人で遊びます。
　参加人数に関わらず、ディーラーは次のように手札を配ります。

　　各プレイヤーに　　...　９枚の手札
　　場のカードとして　...　５枚の表向きのカード

　配り残しのカードはこのディールでは使用しません。


・天和
　最初の手札が配られたとき、後述する得点ルールの「ゼロ」を満たす手札が配られた
プレイヤーはただちにそれを宣言します。ディールはそこで終了します。


・プレイ
　席順でディーラーの次のプレイヤーからゲームを始めます。
　手番は次のどちらかを必ずプレイしなければなりません。

１）テーブルをコツンとノックする。
　それがこのディールで最初のノックなら何も起きません。単なるパスと同じです。
　しかし全プレイヤーの通算で２回目のノックだったら、あなた以外の全員が１回だけ
プレイをしたあとディールが終了します。
　２回目のノックがされた以降もノックは可能で、その場合、ノックは単なるパスです。

　ノックの回数は全プレイヤー共通でカウントされることに注意してください。
　プレイヤーＡが最初のノックを宣言したあとプレイヤーＢがノックを宣言した場合、
ノック回数は「２」になります。

２）９枚の手札から１枚を選び、５枚ある場の１枚と交換する。
　交換した結果、後述の得点計算式で手札が「ゼロ」になったプレイヤーは必ず「ゼロ」
を宣言します。ゼロが宣言された場合、ディールはただちに終了します。


・得点計算
　上述の「２回目のノック」が起こってディールが終わるか、「ゼロ」が宣言されて
ディールが終わったら得点計算をします。

　すべてのプレイヤーは自分の９枚の手札について、まずは次のように計算します。

　　・あるランクが５枚以上あるなら、該当するカードすべてを０と数える
　　・あるスートが５枚以上あるなら、該当するカードすべてを０と数える

　以上の少なくとも１つを満たす手札は０失点として計算から除外されます。

　続いて、上記のルールを満たさなかった残りの手札について、次のように計算します。

　　・あるランクが２〜４枚あるなら、*１回だけ* そのランクを失点として数える。
　　・１枚だけのランクについてはそのランクを失点として計算する。

　以上の計算の合計点がこのディールの *失点* になります。


・失点が「ゼロ」のとき
　上記の失点ルールは、特別な状況のとき０点になり得ます。

　・たとえばランクが１の「１１１１」４枚と、赤の「１２３４５」が９枚あるとき、
　　赤の１は「１のランクが５枚あるから０点」かつ「赤いカードが５枚あるから０点」
　　であり、赤い１以外のカードについても、それが１なら「５枚あるから０点」だし
　　赤いカードなら「赤が５枚あるから０点」で、すべてのカードが０点になります。

　このような手札を「ゼロ」と呼び、手札がゼロのプレイヤーは、上述の通り *必ず*
ゼロを宣言します。アプリでは自動で宣言が行われます。
　ゼロが宣言された場合、ディールはただちに終了します。予期せぬゼロの宣言は、
他のプレイヤーに大量失点を与えるでしょう。


・ゲームの終わり
　ディールごとに席順でディーラーを交代し、全員がディーラーを務めたらゲーム終了
です。累計失点が少なかったプレイヤーの勝ちで、同点なら引き分けです。
`);


// main
(async function (){
  const { values } = parseArgs({
    options: {
      help: {
        type: 'boolean',
        short: 'h',
      },
      version: {
        type: 'boolean',
        short: 'v',
      },
      rule: {
        type: 'boolean',
        short: 'r',
      },
      nplayers: {
        type: 'string',
        short: 'n',
      },
      seed: {
        type: 'string',
        short: 's',
      },
    },
  });
  //////////////////////////////////////////////////////////////////////////
  let np = 4;
  let seed = Math.trunc(Math.random() * 123456789);
  //
  if (values.help) {
    show_usage();
    exit();
  } else if (values.version) {
    console.log(`${TIT} v${VER}`);
    exit();
  } else if (values.rule) {
    show_rule();
    exit();
  }
  if (values.nplayers !== undefined) {
    const n = parseInt(values.nplayers);
    if (n === NaN || n < 3 || n > 5) {
      console.error(`${n} 人では遊べません`);
      exit();
    } else {
      np = n;
    }
  }
  if (values.seed !== undefined) {
    const stxt = values.seed;
    const s = parseInt(stxt, /0x[a-fA-F0-9]+/.test(stxt)? 16: 10);
    if (s === NaN) {
      console.error(`'${stxt}' を解釈できません`);
      exit();
    } else {
      seed = s;
    }
  }

  ///////////////////////////////////

  const NAMES = [
  /*0*/ 'あまちゃん','ティファニア','まるお','アヤナミ',
  /*1*/ 'チェシャ猫','クーイ','名無し','ルイズ',
  /*2*/ 'レインマン','ゼロ','のん','レイ',
  /*3*/ 'ドーナツ','シューニャ','そら','ハイジ',
  /*4*/ 'ナッシ','ブランク','ナン','００７',
  /*5*/ 'タバサ','ニール','タイチー','平賀才人',
  ];

  const rnd = new Rand(seed);
  const names = rnd.shuffle(NAMES);
  const pl = [];
  for (let i = 0; i < np - 1; ++i) {
    pl.push(new Player(names[i], false));
  }
  const human = new Human();
  pl.push(human);
  const zero = new Zero(pl, rnd);
  //
  await game_loop(zero, human);
  // end
  console.log(styleText('dim', '\t\tSEED: 0x' + rnd.seed.toString(16).toUpperCase()));
})();


