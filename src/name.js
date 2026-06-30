const seikaku = name => name.split().reduce((a, ch) => a + ch.charCodeAt(0), 0) % 6;

const lst = [
/*0*/ 'あまちゃん','ティファニア','まるお','アヤナミ',
/*1*/ 'チェシャ猫','クーイ','名無し','ルイズ',
/*2*/ 'レインマン','ゼロ','のん','レイ',
/*3*/ 'ドーナツ','シューニャ','そら','ハイジ',
/*4*/ 'ナッシ','ブランク','ナン','００７',
/*5*/ 'タバサ','ニール','タイチー','平賀才人',
];

const nlst = [[],[],[],[],[],[],];
console.log('len:',lst.length);
lst.forEach(n=>{
  const p = seikaku(n);
  nlst[p].push(n);
});
nlst.forEach((n, i)=>console.log(`${i}: ${n}`));

