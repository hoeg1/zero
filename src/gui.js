import { Zero, Rand, Player, CPU, Te, to_sr, get_sum } from "./zero.js";

const sleep = ms => new Promise(res=>setTimeout(res, ms));

class Human extends Player {
  constructor() {
    super("あなた", true);
    this.sel_card  = null;
    this.swap_card = null;
    this.play_ans  = null;
    this.sprites   = [];
    this.sort_mode = Player.sort_rank;
  }
  on_hand_clicked(e) {
    if (this.sprites.length == 0) return;
    if (this.sel_card != null) {
      this.sel_card.style.borderColor = 'white';
    }
    this.sel_card = e.target;
    this.sel_card.style.borderColor = 'lightskyblue';
    this.chg();
  }
  on_ba_clicked(e) {
    if (this.sprites.length == 0) return;
    if (this.swap_card != null) {
      this.swap_card.style.borderColor = 'white';
    }
    this.swap_card = e.target;
    this.swap_card.style.borderColor = 'lightskyblue';
    this.chg();
  }
  chg() {
    if (this.play_ans != null && this.swap_card != null && this.sel_card != null) {
      const te = new Te(this.sel_card.card, this.swap_card.card);
      this.sel_card.style.borderColor = 'white';
      this.swap_card.style.borderColor = 'white';

      this.sel_card  = null;
      this.swap_card = null;
      // resolve
      this.play_ans(te);
    }
  }
  toggled_sort() {
    this.sort_mode = this.sort_mode === Player.sort_rank?
      Player.sort_suit: Player.sort_rank;
    return this.sort_mode;
  }
  sort_hand() {
    this.hand.sort(this.toggled_sort());
    for (let i = 0; i < 9; ++i) {
      this.sprites[i].card = this.hand[i];
    }
  }
}


class Game {
  constructor(nplayers) {
    const NAMES = [
    /*0*/ 'あまちゃん','ティファニア','まるお','アヤナミ',
    /*1*/ 'チェシャ猫','クーイ','名無し','ルイズ',
    /*2*/ 'のび太','ゼロ','のん','レイ',
    /*3*/ 'ドーナツ','シューニャ','そら','ハイジ',
    /*4*/ 'ナッシ','ブランク','ナン','貞子',
    /*5*/ 'タバサ','ニール','タイチー','平賀才人',
    ];
    const rnd = new Rand();
    console.log(`seed: ${rnd.seed}, np: ${nplayers}`);
    const names = rnd.shuffle(NAMES);
    //
    const pl = [];
    for (let i = 0; i < nplayers - 1; ++i) {
      pl.push(new CPU(names[i], false));
    }
    this.human = new Human();
    pl.push(this.human);
    this.zero = new Zero(pl, rnd);
    //
    this.ba_sprites   = [];
    this.name_doms    = [];
    this.can_sort     = false;
    this.can_knock    = false;
    this.knock_action = null;
  }

  /**
   * domをリストに取得＆イベント設定
   */
  init_hands() {
    this.ba_sprites = [];
    this.can_sort   = false;
    this.can_knock  = false;
    this.knock_action = null;
    const hsp = [];
    for (let i = 0; i < 9; ++i) {
      const sprite = document.getElementById(`human-hand-${i}`);
      this.hide_face(sprite);
      sprite.addEventListener('click', this.human.on_hand_clicked.bind(this.human))
      hsp.push(sprite);
      if (i < 5) {
        const sprite = document.getElementById(`ba-card-${i}`);
        this.hide_face(sprite);
        sprite.addEventListener('click', this.human.on_ba_clicked.bind(this.human))
        this.ba_sprites.push(sprite);
      }
      if (i < 4) {
        const cpu_s = [];
        for (let j = 0; j < 9; ++j) {
          const sp = document.getElementById(`cpu-${i}-hand-${j}`);
          this.hide_face(sp);
          cpu_s.push(sp);
        }
        const info = document.getElementById(`cpu-${i}-info`);
        const box = document.getElementById(`cpu-${i}-hand`);
        if (i < this.zero.np - 1) {
          this.zero.players[i].sprites = cpu_s;
          info.textContent = this.zero.players[i].name;
          info.style.visibility = 'visible';
          box.style.visibility = 'visible';
          this.name_doms.push(info);
        } else {
          info.style.visibility = 'hidden';
          box.style.visibility = 'hidden';
        }
      }
    }
    this.human.sprites = hsp;
    const pi = document.getElementById('human-info');
    pi.textContent = 'あなた 0pt';
    this.name_doms.push(pi);
    // sum
    document.getElementById('cur_sum').textContent = '- ? -';
    // sort
    document.getElementById('sort_button').addEventListener('click',
      this.on_sort.bind(this));
    // KNOCK
    const knock = document.getElementById('knock_button');
    knock.textContent = 'START';
    knock.addEventListener('click', this.on_knock.bind(this));
    //
    // 表示
    //
    this.mes('START で始めます');
    const ic = document.getElementById('rule_cont');
    ic.style.display = 'none';
    const mc = document.getElementById('main_cont');
    mc.style.display = 'flex';
    // wait
    this.can_knock = true;
    return new Promise(re=>{ this.knock_action = re; });
  }

  /**
   * メッセージエリアにテキストを表示
   * @param {string} msg - そのテキスト
   */
  mes(msg) {
    document.getElementById('mes').textContent = msg;
  }

  /**
   * カードを表向きにする
   * @param {DOM} sprite - 表示を変えるDom
   */
  show_face(sprite) {
    const [s, r] = to_sr(sprite.card);
    sprite.classList.remove('r1','r2','r3','r4','r5','r6','r7','r8',
      'c0','c1','c2','c3','c4','c5','c6','ura');
    sprite.classList.add(`c${s}`, `r${r}`);
  }

  /**
   * カードを裏向きにする
   * @param {DOM} sprite - 表示を変えるDom
   */
  hide_face(sprite) {
    sprite.classList.remove('r1','r2','r3','r4','r5','r6','r7','r8',
      'c0','c1','c2','c3','c4','c5','c6');
    sprite.classList.add('ura');
  }

  // ソートボタンが押されたら
  on_sort(e) {
    if (!this.can_sort) return;
    this.human.sort_hand();
    for (let i = 0; i < 9; ++i) {
      this.show_face(this.human.sprites[i], false);
    }
    e.target.textContent = this.human.sort_mode === Player.sort_rank? 'R Sort': 'S Sort';
  }

  /**
   * ノックボタンを押したとき
   * this.knock_action が null でないなら何かする
   */
  on_knock() {
    if (!this.can_knock || this.knock_action == null) return;
    this.can_knock = false;
    this.knock_action();
    this.knock_action = null;
  }

  // ディールしたら、スプライトに手札や場をセットして表示
  show_hands() {
    this.can_sort = false;
    this.can_knock = false;
    for (let pl of this.zero.players) {
      for (let i = 0; i < 9; ++i) {
        pl.sprites[i].card = pl.hand[i];
        if (pl.is_human) {
          this.show_face(pl.sprites[i], false);
          if (i < 5) {
            this.ba_sprites[i].card = this.zero.ba[i];
            this.show_face(this.ba_sprites[i], false);
          }
        } else {
          // cpuの手札はすべて伏せる
          this.hide_face(pl.sprites[i], true);
        }
      }
    }
    this.can_sort = true;
    document.getElementById('cur_sum').textContent = `- ${get_sum(this.human.hand)} -`;
  }

  async update_hand(teban) {
    if (teban.is_human) {
      teban.hand.sort( teban.sort_mode );
      for (let i = 0; i < 9; ++i) {
        teban.sprites[i].card = teban.hand[i];
        this.show_face(teban.sprites[i], false);
        teban.sprites[i].style.borderColor = 'white';
      }
      document.getElementById('cur_sum').textContent = `- ${get_sum(teban.hand)} -`;
    } else {
      this.hide_face(teban.sprites[8], true);
    }
    // 場を再表示
    for (let i = 0; i < 5; ++i) {
      this.ba_sprites[i].card = this.zero.ba[i];
      this.show_face(this.ba_sprites[i], false);
      this.ba_sprites[i].style.borderColor = 'white';
    }
    sleep(100);
  }

  human_wait(resolve) {
    this.human.play_ans = resolve;
    this.knock_action = () => { resolve(Te.knock()); };
    this.can_knock = true;
  }

  async cpu_wait(cpu) {
    const te = await cpu.think(this.zero);
    if (!te.is_knock) {
      cpu.sprites[8].card = te.card;
      this.show_face(cpu.sprites[8], true);
      const idx = this.zero.ba.findIndex(b => b === te.swap);
      if (idx == -1) throw new Error(`${te} is not found`);
      this.ba_sprites[idx].style.borderColor = 'lightskyblue';
    }
    await sleep(1000);
    return te;
  }

  draw_ba_info() {
    const bi = document.getElementById('ba_info');
    bi.textContent =
      `Deal ${this.zero.deal_count}/${this.zero.np} - Knock ${this.zero.knock_count}`;
  }

  async deal_loop() {
    this.mes(`第 ${this.zero.deal_count} ディール`);
    this.show_hands();
    this.draw_ba_info();
    await sleep(1000);
    while (true) {
      const teban = this.zero.teban;
      const is_last = this.zero.last_player != -1;
      this.can_knock = false;
      this.knock_action = null;
      // 考えさせる
      this.mes(`${teban.name} の${is_last?'最後の':''}ターン`);
      const te = await (teban.is_human?
        new Promise(this.human_wait.bind(this)):
        this.cpu_wait(teban)
      );
      this.can_knock = false;
      this.knock_action = null;
      // 手をうつ
      const ret = this.zero.play(te);
      if (te.is_knock) {
        this.draw_ba_info();
        if (this.zero.knock_count == 2 && !is_last) {
          this.mes(`${teban.name} が２回目のノック！`);
        } else if (is_last) {
          this.mes(`${teban.name} は パス しました`);
        } else {
          this.mes(`${teban.name} は ノック しました`);
        }
        await sleep(1000);
      } else {
        // 手札を更新
        await this.update_hand(teban);
      }
      // ディール終了？
      if (! ret) {
        if (this.zero.is_zero) {
          alert(`${teban.name} が ZERO を宣言！`);
        } else {
          await sleep(1000);
        }
        this.mes(`第 ${this.zero.deal_count} ディール終了 - push NEXT -`);
        return this.on_deal_end();
      }
    }
  }

  // 天和なら
  async on_tenho(lst) {
    this.draw_ba_info(); // 現在の場を表示しとく
    const nlst = lst.map(p=>p.name);
    this.mes('天和！ (' + nlst.join(', ') + ')');
    return this.on_deal_end();
  }

  // 天和かディール終了のとき、最後に呼ぶ
  on_deal_end() {
    // 得点してから
    this.zero.calc_score();
    // 手札をすべて公開
    for (let [idx, pl] of this.zero.players.entries()) {
      if (!pl.is_human) pl.hand.sort(Player.sort_rank);
      for (let i = 0; i < 9; ++i) {
        pl.sprites[i].card = pl.hand[i];
        this.show_face(pl.sprites[i], !pl.is_human);
      }
      // 得点を表示
      this.name_doms[idx].textContent = `${pl.name} -${pl.score}pt @ ${pl.katen}`;
    }
    //
    const knock_btn = document.getElementById('knock_button');
    knock_btn.textContent = 'NEXT';
    this.can_knock = true;
    return new Promise(resolve=>{
      this.knock_action = () => {
        // 加点を消す
        for (let [idx, p] of this.zero.players.entries()) {
          if (p.is_human || this.zero.deal_count == this.zero.np) {
            this.name_doms[idx].textContent = `${p.name} -${p.score}pt`;
          } else {
            // CPU は名前だけにする
            this.name_doms[idx].textContent = p.name;
          }
        }
        resolve();
      };
    });
  }

  async game_loop() {
    while (true) {
      document.getElementById('knock_button').textContent = 'KNOCK';
      this.knock_action = null;
      this.can_knock = false;
      this.can_sort = false;
      const ret = this.zero.deal();
      if (ret.type === 'gameover') {
        // 全ディールが終わったとき
        return this.on_gameover();
      } else if (ret.type === 'tenho') {
        await this.on_tenho(ret.lst);
      } else {
        // ふつうにディール開始
        await this.deal_loop();
      }
    }
  }

  // ゲームが終わったら呼ぶ
  on_gameover() {
    // イベントを取り除いてクリック不可能にする
    for (let i = 0; i < 9; ++i) {
      this.human.sprites[i].removeEventListener('click', this.human.on_hand_clicked);
      if (i < 5) {
        this.ba_sprites[i].removeEventListener('click', this.human.on_ba_clicked);
      }
    }
    this.can_sort = false;
    document.getElementById('sort_button').removeEventListener('click',
      this.on_sort);
    //
    const winners = this.zero.get_winners();
    const txt = winners.map(p=>p.name).join(', ');
    console.log('winner:', txt);
    this.mes(`ゲーム終了！ ${txt} の勝ち`);
    // return
    this.can_knock = true;
    const knock_btn = document.getElementById('knock_button');
    knock_btn.textContent = 'NEW GAME';
    //
    return new Promise(resolve => {
      this.knock_action = () => {
        knock_btn.removeEventListener('click', this.on_knock);
        resolve();
      };
    });
  }

  async start() {
    await this.init_hands();
    await this.game_loop();
    // 戻る
    const ic = document.getElementById('rule_cont');
    ic.style.display = 'block';
    const mc = document.getElementById('main_cont');
    mc.style.display = 'none';
  }
}

//////////////////////////////////////////////////////////////////////////////
window.onload = () => {
  for (let i = 2; i <= 5; ++i) {
    const but = document.getElementById(`play-${i}`);
    but.addEventListener('click', async () => {
      const g = new Game(i);
      await g.start();
    });
  }
};

