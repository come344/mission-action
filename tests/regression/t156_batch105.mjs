// 第 105 批（v94.11）验收：载具弹道与准星一致；AI 不攻击无人/不可伤害载具；轻武器禁伤装甲载具。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const url = pathToFileURL(path.join(ROOT, '使命行动.html')).href;
let pass=0, fail=0; const fails=[];
const chk=(n,ok,info)=>{console.log((ok?'  PASS ':'  FAIL ')+n+(ok?'':' :: '+JSON.stringify(info)));ok?pass++:(fail++,fails.push(n));};
for (const cfg of [{w:1280,h:680,m:false,tag:'桌面'},{w:844,h:390,m:true,tag:'手机'}]) {
  const b=await launch({width:cfg.w,height:cfg.h,mobile:cfg.m});
  try {
    await b.nav(url);
    for(let i=0;i<240;i++){ if(await b.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await b.wait(100); }
    await b.ev(`(()=>{const g=G.Game; g.startBattle({mode:'armor',mapId:'armorfield',diff:1,ranked:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1;})()`);
    await b.wait(500);
    const r=JSON.parse(await b.ev(`JSON.stringify((()=>{
      const g=G.Game,p=g.player,tank=g.vehicles.find(v=>v.def.id==='tank');
      if(p.vehicle!==tank) g.enterVehicle(p,tank);
      p.yaw=0.37;p.pitch=-0.08;tank.aimYaw=0.37;tank.aimPitch=-0.08;tank.fireCd=0;tank.selWeapon=1;g.vehShots=[];
      g._vehFireSlot(tank,p,1,false);
      const sh=g.vehShots[g.vehShots.length-1],ap=g.vehicleAimPoint(tank);
      const dx=ap.x-sh.pos.x,dy=ap.y-sh.pos.y,dz=ap.z-sh.pos.z,L=Math.hypot(dx,dy,dz)||1;
      const dot=sh?((sh.dir.x*dx+sh.dir.y*dy+sh.dir.z*dz)/L):0;
      p.vehicle=null;tank.driver=null;tank.alive=true;tank.hp=tank.maxHp;const hp0=tank.hp;
      const rM4=g.damageVehicle(tank,26,p,{weapon:'m4a1',bullet:true}),hp1=tank.hp;
      const rM24=g.damageVehicle(tank,95,p,{weapon:'m24',bullet:true}),hp2=tank.hp;
      const rBar=g.damageVehicle(tank,150,p,{weapon:'barrett',bullet:true}),hp3=tank.hp;
      const rAt4=g.damageVehicle(tank,170,p,{weapon:'at4',bullet:false}),hp4=tank.hp;
      const heli=g.vehicles.find(v=>v.def.id==='heli');heli.alive=true;heli.hp=heli.maxHp;const hh=heli.hp;g.damageVehicle(heli,30,p,{weapon:'mp5',bullet:true});
      const jeep=g.vehicles.find(v=>v.def.id==='jeep');jeep.alive=true;jeep.hp=jeep.maxHp;const jh=jeep.hp;g.damageVehicle(jeep,26,p,{weapon:'m4a1',bullet:true});
      const fakeArmored=['apc','spaa','jet'].every(id=>{const v={def:G.VMAP[id],alive:true,hp:500,maxHp:500,pos:{x:0,y:0,z:0},driver:null,h:0};const h=v.hp;g.damageVehicle(v,99,p,{weapon:'ak47',bullet:true});return v.hp===h;});
      const bot=g.actors.find(a=>a.isBot&&a.team!==p.team);let botBlocked=false;
      if(bot){bot.weapon='m4a1';bot.wdef=G.WMAP.m4a1;bot.vehicle=tank;tank.driver=bot;bot.fireCd=0;const thp=tank.hp;try{bot.fireAt(bot,10);}catch(e){}botBlocked=tank.hp===thp;tank.driver=null;bot.vehicle=null;}
      return {hasAim:typeof g.vehicleAimPoint==='function',dot:+dot.toFixed(6),
        m4:rM4===false&&hp1===hp0,m24:rM24===false&&hp2===hp0,bar:rBar===false&&hp3===hp0,at4:rAt4===true&&hp4<hp0,
        heli:heli.hp===hh,jeep:jeep.hp<jh,fakeArmored,botBlocked,
        armorFlags:['tank','ifv','mlrs','heli','apc','spaa','jet'].every(x=>G.isArmoredVehicle(G.VMAP[x]))&&!G.isArmoredVehicle(G.VMAP.jeep)};
    })())`));
    const tag=cfg.tag;
    chk(tag+' 载具弹道从炮口精确指向准星落点 (dot=1)',r.hasAim&&r.dot>0.99999,r);
    chk(tag+' 步枪/轻狙/重狙子弹对坦克零伤害，火箭筒可伤害',r.m4&&r.m24&&r.bar&&r.at4,r);
    chk(tag+' 冲锋枪对武直零伤害；步枪仍可伤突击车；装甲类全员免疫步枪',r.heli&&r.jeep&&r.fakeArmored&&r.armorFlags,r);
    chk(tag+' AI 持步枪不对装甲载具乘员开火（fireAt 阻断）',r.botBlocked,r);
    chk(tag+' 全程无脚本错误',b.errors.length===0,b.errors.slice(0,3));
  } finally { await b.close(); }
}
console.log(`\n==== t156 第105批（v94.11）：${pass} PASS / ${fail} FAIL ====`);
process.exit(fail?1:0);
