// 第 106 批（v94.12）验收：角色防闪烁（共面件修正）；移动端高清贴图性能优化（128²/4x、地面256²、LRU64）；
// 载具专属高清贴图（装甲迷彩/铆钉/散热槽/轮胎纹，不与建筑贴图共用）。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(ROOT, '使命行动.html'), url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass=0, fail=0; const fails=[];
const chk=(n,ok,info)=>{console.log((ok?'  PASS ':'  FAIL ')+n+(ok?'':' :: '+JSON.stringify(info)));ok?pass++:(fail++,fails.push(n));};
chk('源码：角色共面闪烁修正标记齐全（重型胸板/护肩/行军包底卷/二次元头顶与后发/兜帽）',
  /重型胸板嵌入背心面/.test(HTML) && /护肩进深 0\.28/.test(HTML) && /底部睡袋卷加宽加深/.test(HTML) && /避免与 bob\/ahoge\/wolf/.test(HTML) && /后发加厚外包/.test(HTML) && /兜帽前缘后移 5mm/.test(HTML));
chk('源码：载具专属 vehicle 贴图分支（Q0 履带纹 / Q1 顶面装甲板散热槽 / Q2 侧甲迷彩铆钉 / Q3 阵营识别条）且车辆构造统一走 VS',
  /style === 'vehicle'/.test(HTML) && /载具专属贴图/.test(HTML) && /载具顶面\/机翼蒙皮/.test(HTML) && /载具侧面\/炮塔\/车轮/.test(HTML) && /载具阵营识别条/.test(HTML)
  && /const VS = 'vehicle'/.test(HTML) && /pixelBox\(w, h, d, c, k \|\| 'panel', VS\)/.test(HTML));
chk('源码：移动端高清贴图性能优化（128²/4x 自适应、地面 256²、缓存保持 96 不抖动）',
  /PIX_Q_SIZE_EFF = _PIX_TOUCH \? 128 : 256/.test(HTML) && /PIX_ANISO_EFF = _PIX_TOUCH \? 4 : 8/.test(HTML) && /_skyPowerSave\(\) \|\| _PIX_TOUCH/.test(HTML) && /const PIX_CACHE_MAX = 96/.test(HTML));

for (const cfg of [{w:1280,h:680,m:false,tag:'桌面'},{w:844,h:390,m:true,tag:'手机'}]) {
  const b=await launch({width:cfg.w,height:cfg.h,mobile:cfg.m});
  try {
    await b.nav(url);
    for(let i=0;i<240;i++){ if(await b.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await b.wait(100); }
    await b.ev(`(()=>{const g=G.Game; g.startBattle({mode:'armor',mapId:'armorfield',diff:1,ranked:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1;})()`);
    await b.wait(450);
    const r=JSON.parse(await b.ev(`JSON.stringify((()=>{
      const g=G.Game, touch=!!g.isTouch;
      const tank=g.vehicles.find(v=>v.def.id==='tank')||g.vehicles[0];
      const vset=G.pixelSet(0x67714f,'vehicle'), bset=G.pixelSet(0x67714f,'industrial'), bset2=G.pixelSet(0x67714f,'brick');
      const vmat=vset.mats[2], bmat=bset.mats[2];
      let usesVehicle=false, usesBuilding=false, mats=new Set();
      tank.group.traverse(o=>{ if(o.isMesh && o.material){ mats.add(o.material); if(o.material===vmat) usesVehicle=true; if(o.material===bmat||o.material===bset2.mats[2]) usesBuilding=true; } });
      const cvHash=m=>{ const im=m.map.image; const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; c.getContext('2d').drawImage(im,0,0); return c.toDataURL(); };
      const vhash=cvHash(vmat), bhash=cvHash(bmat);
      // 取车体贴图所有颜色，统计每张与建筑贴图是否完全不同
      let total=0, distinct=0;
      for(const m of mats){ if(m && m.map && m.map.image){ total++; } }
      const gm=g.map.ground&&g.map.ground.material&&g.map.ground.material.map;
      return { touch, qw:vset.mats[0].map.image.width, qh:vset.mats[0].map.image.height, aniso:vmat.map.anisotropy,
        gndW:gm?gm.image.width:0, gndAniso:gm?gm.anisotropy:0,
        usesVehicle, usesBuilding, vDiff:vhash!==bhash, sameObj:vset===bset,
        vhashLen:vhash.length, bhashLen:bhash.length, vehMats:total,
        vMatsN:vset.mats.length, allMats:!!vset.mats.every(m=>m&&m.map&&m.map.image&&m.map.image.width===vset.mats[0].map.image.width),
        opAniso:(()=>{ let a=-1; const bm=g.actors.find(x=>x.isBot&&x.mesh); if(bm) bm.mesh.traverse(o=>{ if(a<0&&o.isMesh&&o.material&&!Array.isArray(o.material)&&o.material.map&&o.material.map.anisotropy) a=o.material.map.anisotropy; }); return a; })() };
    })())`));
    const tag=cfg.tag;
    const expectW = r.touch ? 128 : 256, expectA = r.touch ? 4 : 8;
    chk(tag+' 贴图自适应：'+expectW+'² / 各向异性 '+expectA+'x；地面 '+(r.touch?256:512)+'² / '+expectA+'x',
      r.qw===expectW && r.qh===expectW && r.aniso===expectA && r.gndW===(r.touch?256:512) && r.gndAniso===expectA && r.allMats, r);
    chk(tag+' 载具全部使用专属 vehicle 贴图，不引用建筑 industrial/brick 贴图，像素内容与建筑不同',
      r.usesVehicle && !r.usesBuilding && r.vDiff && !r.sameObj && r.vehMats>=3, r);
    chk(tag+' 角色材质贴图各向异性随端自适应', r.opAniso===expectA, r);
    chk(tag+' 全程无脚本错误', b.errors.length===0, b.errors.slice(0,3));
  } finally { await b.close(); }
}
console.log(`\n==== t157 第106批（v94.12）：${pass} PASS / ${fail} FAIL ====`);
process.exit(fail?1:0);
