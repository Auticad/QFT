const S = require('./widget.js');
function exact(N,a,maxMult){
  const Q=S.chooseQ(N); const d=S.distribution(N,a,Q);
  let sum=0, pr=0, pm1=0, pfact=0;
  for(let y=0;y<Q;y++){ sum+=d.P[y];
    const rec=S.recoverR(y,Q,a,N,maxMult);
    if(rec.r===d.r){ pr+=d.P[y]; if(rec.m===1) pm1+=d.P[y]; if(S.postprocess(a,rec.r,N).ok) pfact+=d.P[y]; }
  }
  return {Q,r:d.r,sum,pm1,pr,pfact,P:d.P};
}
for (const [N,a] of [[15,7],[21,2],[35,3],[63,5]]) {
  const e=exact(N,a,6); console.log(N,a,'Q',e.Q,'r',e.r,'sum',e.sum.toFixed(12),'m=1',e.pm1.toFixed(4),'any m',e.pr.toFixed(4),'fact',e.pfact.toFixed(4));
}
const e21=exact(21,2,6); console.log([0,84,85,86,170,171,256,340,341,342,426,427].map(y=>y+':'+e21.P[y].toFixed(4)).join(' '));
// sums for every valid N and coprime a
let bad=0, cnt=0;
for(let N=15;N<=63;N++){ if(S.checkN(N)) continue;
  for(let a=2;a<N;a++){ if(S.gcd(a,N)!==1) continue; const Q=S.chooseQ(N); const d=S.distribution(N,a,Q);
    let s=0; for(let y=0;y<Q;y++) s+=d.P[y]; cnt++; if(Math.abs(s-1)>1e-9) {bad++; console.log('sum bad',N,a,s);} } }
console.log('checked',cnt,'bad',bad);
console.log([14,15,16,21,25,27,33,64,17].map(n=>n+':'+S.checkN(n)));
// y=427, 171, 341 traces
for (const y of [427,171,341,85,86]) { const r=S.recoverR(y,512,2,21,6); console.log(y,JSON.stringify(r.cf),r.cv.map(c=>c.h+'/'+c.k).join(' '),'cand',r.cand&&r.cand.k,'m',r.m,'r',r.r); }
for (const y of [64,128,192,0]) { const r=S.recoverR(y,256,7,15,6); console.log('N15',y,JSON.stringify(r.cf),'cand',r.cand&&r.cand.k,'m',r.m,'r',r.r); }
