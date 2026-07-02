
export const VER = '0.0.1';
export const TIT = "Reiner Knizia's ZERO";

/**
 * 乱数クラス
 */
export class Rand {
  constructor(seed=Math.trunc(Math.random() * 12345678)+1) {
    this.seed = seed;
    this.x = 123456789;
    this.y = 362436069;
    this.z = 521288629;
    this.w = seed;
  }
  /**
   * 整数の乱数を返す
   * @returns {number} - 0~INT_MAX
   */
  next() {
    const t = this.x ^ (this.x << 11);
    this.x = this.y;
    this.y = this.z;
    this.z = this.w;
    this.w = (this.w ^ (this.w >>> 19)) ^ (t ^ (t >>> 8));
    return (this.w >>> 0) - 1;
  }
  /**
   * 実数の乱数を返す
   * @returns {number} - 0~1
   */
  random() {
    return this.next() / 0xffffffff;
  }
  /**
   * 整数nまでの乱数を返す
   * @param {number} n - 正の整数
   * @returns {number} - 0~n
   */
  rand(n) {
    return this.next() % n;
  }
  /**
   * 配列を破壊的にシャッフルする
   * @param {Array} ary - ターゲットの配列
   * @returns {Array} - シャッフルした ary
   */
  shuffle(ary) {
    for (let i = ary.length - 1; i > 0; --i) {
      const r = this.rand( i + 1 );
      [ary[i], ary[r]]  =  [ary[r], ary[i]];
    }
    return ary;
  }
  /**
   * 配列をコピーし、コピーしたそれをシャッフルして返す
   * @param {Array} ary - ターゲットの配列
   * @returns {Array} - ary とは別のシャッフルした配列
   */
  to_shuffled(orig_ary) {
    return this.shuffle([...orig_ary]);
  }
}

/**
 * 新しいカード（実態はただの整数）を返す
 * @param {number} suit - 0 ~ 6 の数値
 * @param {number} rank - 1 ~ 8 の数値
 * @returns {number} card - 結果のカード
 */
export const new_card = (suit, rank) => (suit << 4) | rank;
/**
 * カードからスートを取り出す
 * @param {number} card - そのカード
 * @returns {number} - スート(0-6)
 */
export const to_suit = card => card >> 4;
/**
 * カードからランクを取り出す
 * @param {number} card - そのカード
 * @returns {number} - ランク(1-8)
 */
export const to_rank = card => card & 0b1111;
/**
 * カードからスートとランクを取り出す
 * @param {number} card - そのカード
 * @returns {[number, number]} - [suit, rank]
 */
export const to_sr = card => [card >> 4, card & 0b1111];

/**
 * 新しいデッキを作る
 * @param {Rand} rnd - 乱数生成オブジェクト
 * @return {Array<number>} - card の配列
 */
export const new_deck = rnd => {
  const d = [];
  for (let s = 0; s < 7; ++s) {
    for (let r = 1; r <= 8; ++r) {
      d.push(new_card(s, r));
    }
  }
  for (let i = 55 /* d.length - 1 */; i > 0; --i) {
    const r = rnd.rand(i + 1);
    [d[i], d[r]] = [d[r], d[i]];
  }
  return d;
};

/**
 * 長さと初期値を与えて配列をつくる。fillより早いことがあるらしい
 * @param {number} len - 長さ
 * @param {Any} def - 初期値
 * @returns {Array<def>}
 */
export const new_ary = (len, def) => {
  const ret = []
  for (let i = 0; i < len; ++i) { ret.push(def); }
  return ret;
};

/**
 * Zero のルールで手札の点数を計算
 * @param {Array<number>} hand - 手札
 * @returns {number} - 点数
 */
export const get_sum = hand => {
  const rr = [0,0,0,0,0,0,0,0];
  const ss = [0,0,0,0,0,0,0];
  for (let card of hand) {
    const [s, r] = to_sr(card);
    rr[r - 1] += 1;
    ss[s] += 1;
  }
  const h2 = hand.filter(card => {
    const [s, r] = to_sr(card);
    return !(rr[r - 1] >= 5 || ss[s] >= 5);
  });
  if (h2.length == 0) return 0;
  const rf = [false,false,false,false,false,false,false,false];
  for (let card of h2) {
    rf[ to_rank(card) - 1 ] = true;
  }
  return rf.reduce((acc, f, i) => acc + (f? i + 1: 0), 0);
};

/**
 * 手を表現
 */
export class Te {
  /**
   * ノックを作る
   */
  static knock() {
    return new Te(0, 0);
  }
  /**
   * @param {number} card - 選択した手札
   * @param {number} swap - 選択した場札
   */
  constructor(card, swap) {
    this.card = card;
    this.swap = swap;
  }
  /**
   * ノックか？
   * @returns {boolean}
   */
  get is_knock() {
    return this.card == 0 || this.swap == 0;
  }
  /**
   * 合法な手といえるか
   * @param {Array<number>} hand - 手札
   * @param {Array<number>} ba   - 場札
   * @returns {boolean}
   */
  is_legal(hand, ba) {
    return this.is_knock || (hand.includes(this.card) && ba.includes(this.swap));
  }
}

/**
 * プレイヤー
 * CPUも人間もこれを継承
 */
export class Player {
  static sort_rank(a, b) {
    const [ar, br] = [to_rank(a), to_rank(b)];
    if (ar == br) {
      return to_suit(a) - to_suit(b);
    } else {
      return ar - br;
    }
  }
  static sort_suit(a, b) {
    const [as, bs] = [to_suit(a), to_suit(b)];
    if (as == bs) {
      return to_rank(a) - to_rank(b);
    } else {
      return as - bs;
    }
  }
  /**
   * プレイヤーを定義する
   * @param {String} name - このプレイヤーの名前
   * @param {boolean} is_human - 人間か？
   */
  constructor(name, is_human) {
    this.name = name;
    this.is_human = is_human;
    this.hand = undefined;
    this.score = 0;
    this.katen = 0;
  }
  /**
   * 得点を記録。内部で「今回の得点」も記録
   * @param {number} s - 得点
   */
  add_score(s) {
    this.score += s;
    this.katen = s;
  }
  /**
   * 手札をセット
   * 思考用に on_deal を呼ぶ
   * @param {Array<number>} hand
   */
  set_hand(hand) {
    this.hand = hand.toSorted(Player.sort_rank);
    this.on_deal();
  }
  // Rand と場から適当に手札を作る
  // Zero でも Rand と同じふるまいをさせられる
  random_play(rnd, ba) {
    const hr = rnd.rand(9);
    const sr = rnd.rand(ba.length);
    return new Te(this.hand[hr], ba[sr]);
  }
  // 継承先で上書き
  on_deal() { }
  async think(zero) {
    return this.random_play(zero, zero.ba);
  }
}

export class CPU extends Player {
  constructor(name) {
    super(name, false);
    // あるディールの何回目のプレイかを数える
    this.count = 0;
    // 名前から６種類の性格（０〜５の数値）を決める
    this.seikaku = name.split().reduce((a, ch) => a + ch.charCodeAt(0), 0) % 6;
  }
  /**
   * 交換したら点数が最小になる手を返す
   * @param {Array<number>} ba - 場札
   * @param {number} cur_min - 現在の目標点
   * @returns {Te, boolean, number} - 最小の手と、その手を出して損か否か, この手の点
   */
  saisho(ba, cur_min=999) {
    let min = cur_min;
    let card = 0;
    let swap = 0;
    let best_rank = 0;
    // 45回総当たり。1ms程度。
    for (let i = 0; i < 9; ++i) {
      const cur = this.hand[i];
      const cur_rank = to_rank(cur);
      const hsub = this.hand.toSpliced(i, 1);
      for (let bi = 0; bi < 5; ++bi) {
        const s = ba[bi];
        const h = [...hsub, s];
        const sum = get_sum(h);
        if (sum < min) {
          min = sum;
          card = cur;
          swap = s;
        } else if (sum == min && best_rank < cur_rank) {
          // 結果が同じなら高ランクから捨てる
          card = cur;
          swap = s;
        }
      }
    }
    return {
      te: new Te(card, swap),
      son: cur_min <= min,
      ten: cur_min,
    };
  }
  on_deal() {
    this.count = 0;
  }
  async think(zero) {
    this.count += 1;
    const sum = get_sum(this.hand);
    const obj = this.saisho(zero.ba, sum);
    // ゼロになるなら絶対交換
    if (obj.ten === 0) return obj.te;
    // まだほとんど交換していない状態で点数が低いなら、
    // 交換したほうが得で無い限りノック（適当に３点を目安とする）
    if (this.count <= 3 && sum <= 9 && sum - obj.ten >= 3) {
      //console.log(`1. ${this.name}(${this.seikaku}), cnt: ${this.count}, sum: ${sum}`);
      return Te.knock();
    }
    if (obj.son) { // 交換しても変わらないか損になるとき
      if (zero.knock_count == 2) {
        // ２回ノックされているなら、交換しても損になる以上「パス」しかない
        //console.log(`pass. ${this.name}(${this.seikaku}), cnt: ${this.count}, sum: ${sum}`);
        return Te.knock();
      }
      // ノックしたらこれ以上手を交換できないときを含め、
      //    手札が 5 + 性格 以下ならノック(最大で10点以下のときノック)
      // ＝＞性格は小さいほどじっくり待つ
      if (sum <= 5 + this.seikaku) {
        //console.log(`2. ${this.name}(${this.seikaku}), cnt: ${this.count}, sum: ${sum}`);
        return Te.knock();
      }
      // まだ誰もノックしていないとき：
      // seikaku は値が大きいほど短気と考える
      //   たくさん交換しているなら(countが大きいなら)
      //     他のプレイヤーの手札は小さくなっているはずで、
      //     自分のスコアもかなり小さくないといけない
      //     -> 損でも交換して次に期待する
      //   たくさん交換していないなら(countが小さいなら)
      //     交換しても損になるのでノックしても良さそう
      //   countが「まだ少ない」とみなすしきい値は性格で決める
      //   => しかし、さすがに手札が１５以下くらいはほしい?
      if (zero.knock_count == 0 && /*sum <= 15 &&*/ this.count < this.seikaku + 1) {
        //console.log(`3. ${this.name}(${this.seikaku}), cnt: ${this.count}, sum: ${sum}`);
        return Te.knock();
      }
    }
    return obj.te;
  }
}

/**
 * ゲームのルールを管理するクラス
 */
export class Zero {
  constructor(players, rnd) {
    this.np = players.length;
    this.players = players;
    this.rand = n => rnd.rand(n);
    //
    this.knock_count = 0; // ノックされた回数
    this.deal_count = 0;
    this.start_player = rnd.rand(this.np);
  }
  /**
   * スタートプレイヤーを変更し手札を配る
   * @returns {type}
   * { type: str } を返す:
   * { type: 'gameover' } ゲーム終了, カードは配られない
   * { type: 'tenho', lst: [player...]} 天和がいたのでその全員をリストで返す
   * { type: 'start' } 特になにもなかったので手番をスタートしてよい
   */
  deal() {
    this.ba = [];
    this.deal_count += 1;
    if (this.deal_count > this.np) return { type: 'gameover' };
    this.start_player = this.next_turn(this.start_player);
    this.turn = this.start_player;
    //
    this.knock_count = 0; // ノックされた回数
    this.last_player = -1; // ２回目のノックがあったら、その手番の直前の idx に
    this.is_zero = false; // ゲームがZeroで終わったか
    //
    const tenho = [];
    const d = [];
    for (let s = 0; s < 7; ++s) {
      for (let r = 1; r <= 8; ++r) {
        d.push(new_card(s, r));
      }
    }
    for (let i = 55 /* d.length - 1 */; i > 0; --i) {
      const r = this.rand(i + 1);
      [d[i], d[r]] = [d[r], d[i]];
    }
    //
    for (let pl of this.players) {
      let h = [];
      for (let i = 0; i < 9; ++i) h.push( d.pop() );
      pl.set_hand(h);
      if (get_sum(h) == 0) {
        tenho.push(pl);
        this.is_zero = true;
      }
    }
    //
    for (let i = 0; i < 5; ++i) this.ba.push( d.pop() );
    //
    // 天和だったプレイヤーのリスト
    if (tenho.length != 0) return { type: 'tenho', lst: tenho };
    return { type: 'start' };
  }
  /**
   * this.npを考慮して「tの次」を返す
   * @param {number} t
   * @returns {number} - (t + 1) % this.np
   */
  next_turn(t) {
    return t + 1 == this.np? 0: t + 1;
  }
  /**
   * @return {Player} 現在の手番を返す
   */
  get teban() {
    return this.players[this.turn];
  }
  /**
   * 手札をプレイする。
   * @param {Te} te
   * @returns {boolean} - 続行なら真、終了なら偽
   */
  play(te) {
    const hand = this.teban.hand;
    if (te.is_legal(hand, this.ba)) {
      if (te.is_knock) {
        if (this.knock_count < 2) {
          this.knock_count += 1;
          if (this.knock_count == 2) {
            this.last_player = this.turn == 0? this.np - 1: this.turn - 1;
          }
        }
      } else {
        const s = this.ba.indexOf(te.swap);
        const c = hand.indexOf(te.card);
        [this.ba[s], hand[c]] = [hand[c], this.ba[s]];
        //
        // 結果が Zero なら即座に公開するとルールにある
        //
        if (get_sum(hand) == 0) {
          this.is_zero = true;
          // 手番を変えずリターン
          return false;
        }
      }
      // 次の手番がある？
      if (this.turn == this.last_player) {
        return false;
      } else {
        this.turn = this.next_turn(this.turn);
        return true;
      }
    } else {
      throw new Error(`解釈できない選択です: ${te}`);
    }
  }
  /**
   * 全員の得点を計算
   * play が偽を返すか、tenhoで呼ぶ
   */
  calc_score() {
    for (let pl of this.players) {
      pl.add_score(get_sum(pl.hand));
    }
  }
  /**
   * ゲームが終わったら呼ぶ
   * @returns {Array<Player>} - 勝者
   */
  get_winners() {
    return this.players.reduce((o, pl) => {
      if (o.min > pl.score) {
        o.min = pl.score;
        o.lst = [pl];
      } else if (o.min == pl.score) {
        o.lst.push(pl);
      }
      return o;
    }, { min: 999, lst: [] }).lst;
  }
}


