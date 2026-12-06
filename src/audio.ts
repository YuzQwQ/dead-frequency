import type { WeaponId,LootKind } from './data.ts';
import { isAnomaly, weapons } from './data.ts';
import type { Point } from './sector.ts';
import { defaultHearing } from './inventory.ts';

type Cue = 'step'|'metalStep'|'reload'|'pump'|'bolt'|'empty'|'hit'|'hurt'|'armorBlock'|'armorBreak'|'open'|'zip'|'lock'|'grab'|'ping'|'extract'|'buzz'|'echo'|'scav'|'switch'
  |'knifeSwing'|'knifeThrust'|'knifeHit'|'sell'|'echoHum'|'echoGlide'|'echoSwing'|'echoHit'|'echoFade'
  |'drifterAlert'|'drifterCharge'|'drifterFire'|'drifterImpact';
type UiCue='click'|'tap'|'confirm'|'notify';
const sampleUrls=import.meta.glob<string>('./audio/*.wav',{eager:true,query:'?url',import:'default'});
/* 逐件搜索的循环底声：作为垫底层，比一次性的容器材质音轻三成。 */
const SEARCH_LOOP_GAIN=.24;
// Tide's short-tail profile, applied to each game's existing shot samples.
const suppressedPitch=2**(9/12);
const suppressedTail=.130;
const suppressedFilters=[
  ['highpass',180,0,.707],['lowshelf',380,-9,.707],['highshelf',2600,-4,.707],
  ['peaking',3400,5.5,1.4],['lowpass',9600,0,.707],
] as const;
const suppressedSampleGain:Partial<Record<WeaponId,number>>={akm:1.55,mp5:2.31,g36c:.88,mk47:4.06};

export class Audio {
  private ctx?:AudioContext;
  private output?:GainNode;
  private ambient?:GainNode;
  private rainGain?:GainNode;
  private rainFilter?:BiquadFilterNode;
  private rainLevel=0;
  private doorLoop?:AudioBufferSourceNode;
  private searchSource?:AudioBufferSourceNode;
  private searchGain?:GainNode;
  private searchPlaying=false;
  private reloadToken=0;
  private noise?:AudioBuffer;
  private samples=new Map<string,AudioBuffer>();
  /* 语音池的最短间隔（秒），避免混战里惨叫叠成一堵墙 —— 同一条池子全局计一次。 */
  private poolAt=new Map<string,number>();
  private volume=.55;
  private listener:Point={x:0,z:0};
  private yaw=0;
  private ambientLevel=0;
  private hearing=defaultHearing;
  private ring?:{osc:OscillatorNode;level:GainNode};
  private flashAmount=0;

  get sampleCount() { return this.samples.size; }

  wake() {
    try {
      if (!this.ctx) {
        const ctx=this.ctx=new AudioContext();
        const output=this.output=ctx.createGain();
        output.connect(ctx.destination);
        const noise=this.noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
        const samples=noise.getChannelData(0);
        for (let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
        const ambient=this.ambient=ctx.createGain();
        ambient.gain.value=.0;
        ambient.connect(output);
        const hum=ctx.createOscillator();
        hum.type='triangle';hum.frequency.value=49;hum.connect(ambient);hum.start();
        const staticSource=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), level=ctx.createGain();
        staticSource.buffer=noise;staticSource.loop=true;
        filter.type='lowpass';filter.frequency.value=205;
        level.gain.value=.54;
        staticSource.connect(filter).connect(level).connect(ambient);staticSource.start();
        output.gain.value=this.volume*.65;
        for (const [path,url] of Object.entries(sampleUrls)) {
          void fetch(url).then(response => {
            if (!response.ok) throw new Error('Sample unavailable');
            return response.arrayBuffer();
          }).then(bytes => ctx.decodeAudioData(bytes)).then(buffer => {
            const name=path.slice('./audio/'.length,-4);
            this.samples.set(name,buffer);
            /* 解码晚于起搜时补上循环，不退回合成噪声。 */
            if (name==='search_rustle' && this.searchPlaying) this.startSearchLoop();
          }).catch(() => {});
        }
      }
      void this.ctx.resume().catch(() => {});
    } catch {
      // Audio is optional when Web Audio is unavailable.
    }
  }

  setVolume(volume:number) {
    this.volume=volume;
    if (this.ctx && this.output) this.output.gain.setTargetAtTime(volume*.65,this.ctx.currentTime,.06);
  }

  setHearing(hearing:typeof defaultHearing) { this.hearing=hearing; }

  marketDoor(playing:boolean,source?:Point) {
    if (playing===Boolean(this.doorLoop)) return;
    if (!playing) { this.doorLoop?.stop();this.doorLoop=undefined;return; }
    const bus=this.bus(source);
    if (!bus || !this.noise) return;
    const {ctx,gain,pan}=bus;
    const noise=this.doorLoop=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    noise.buffer=this.noise;noise.loop=true;
    noise.playbackRate.value=.56;filter.type='bandpass';filter.frequency.value=235;filter.Q.value=1.35;
    gain.gain.value*=.42;
    noise.connect(filter).connect(gain);
    noise.onended=()=>{noise.disconnect();filter.disconnect();gain.disconnect();pan?.disconnect();};
    noise.start();
  }

  /* 逐件搜索的循环底声：采样循环替代原来的带通噪声，状态不变。 */
  searching(playing:boolean) {
    if (!this.ctx || this.searchPlaying===playing) return;
    this.searchPlaying=playing;
    if (playing) this.startSearchLoop();
    else this.stopSearchLoop();
  }

  private startSearchLoop() {
    const ctx=this.ctx, output=this.output;
    if (!ctx || !output || this.searchSource) return;
    const buffer=this.samples.get('search_rustle');
    if (!buffer) return;
    const source=ctx.createBufferSource();
    source.buffer=buffer;source.loop=true;
    source.playbackRate.value=.97+Math.random()*.06;
    const gain=ctx.createGain();
    const now=ctx.currentTime;
    gain.gain.setValueAtTime(0,now);
    gain.gain.linearRampToValueAtTime(SEARCH_LOOP_GAIN,now+.18);
    source.connect(gain).connect(output);
    source.start();
    this.searchSource=source;
    this.searchGain=gain;
  }

  private stopSearchLoop() {
    const ctx=this.ctx, source=this.searchSource, gain=this.searchGain;
    if (!ctx || !source || !gain) return;
    this.searchSource=undefined;
    this.searchGain=undefined;
    const now=ctx.currentTime, fade=.2;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value,now);
    gain.gain.linearRampToValueAtTime(0,now+fade);
    setTimeout(() => {
      try { source.stop(); } catch {}
      source.disconnect();
      gain.disconnect();
    },fade*1000+80);
  }

  /* 逐件搜索结算：r5/r6 用专属高稀有度音，其余沿用 tide 的拾取采样池。 */
  reveal(rarity:number) {
    if (rarity>=5 && this.sample(['loot_rare_reveal'],.45)) return;
    if (this.sample(['pickup_1','pickup_2','pickup_3','pickup_4'],.46)) return;
    if (rarity>=5) this.transient(.38,550,935,.13,.026,1700);
    else this.transient(.11,290,420,.055,.04,1400);
  }

  /* 容器搜索音：一个容器一个声（材质对位迁移自 TidalLine），
     交互那一刻只响一次，没配到采样的容器落回合成音。 */
  openContainer(kind:LootKind,cue:Cue,source?:Point) {
    const samples:Partial<Record<LootKind,string[]>>={
      trash:['search_paper'],corpse:['search_cloth'],duffel:['search_zipper'],
      file:['search_paper3'],tool:['search_toolbox'],medical:['search_toolbox2'],
      supply:['search_toolbox3'],gear:['search_toolbox2'],weapon:['search_lock'],
      sealed:['search_lock'],vault:['search_lock'],
    };
    const pool=samples[kind];
    if (pool && this.sample(pool,.52,source,1,.9)) return;
    this.play(cue,source);
  }

  /* 破解倒计时：合成器做的「滴」。方波过一道高通，留下干脆的高频脉冲，
     一秒一记；离得越远越轻（走 bus 的距离衰减），所以它也兼任「声音定位」。 */
  crackTick(source?:Point, urgent=false) {
    const bus=this.bus(source);
    if (!bus) return;
    const {ctx,gain,pan}=bus;
    const now=ctx.currentTime;
    const osc=ctx.createOscillator(), filter=ctx.createBiquadFilter(), level=ctx.createGain();
    /* 最后 5 秒升一个八度，耳朵比 HUD 更早反应过来该往回走了 */
    osc.type='square';
    osc.frequency.setValueAtTime(urgent ? 3136 : 1568,now);
    filter.type='highpass';filter.frequency.value=640;
    level.gain.setValueAtTime(.0001,now);
    level.gain.exponentialRampToValueAtTime(urgent ? .135 : .105,now+.005);
    level.gain.exponentialRampToValueAtTime(.0001,now+.075);
    osc.connect(filter).connect(level).connect(gain);
    osc.onended=()=>{gain.disconnect();pan?.disconnect();filter.disconnect();level.disconnect();};
    osc.start(now);osc.stop(now+.09);
  }

  /* 每 5 秒一记低一档的「嗒」，给附近的人一个听得出进度的心跳。 */
  crackStage(source?:Point) {
    this.transient(.15,214,88,.085,.075,1050,source);
  }

  /* 破解完成：一记闷响 + 两声上扬的短音，比倒计时的「滴」明显高一个层次。 */
  crackDone(source?:Point) {
    this.transient(.32,196,84,.115,.10,1200,source);
    const bus=this.bus(source);
    if (!bus) return;
    const {ctx,gain,pan}=bus, now=ctx.currentTime;
    [1244,1661].forEach((frequency,index) => {
      const osc=ctx.createOscillator(), level=ctx.createGain();
      const start=now+.10+index*.11;
      osc.type='triangle';osc.frequency.value=frequency;
      level.gain.setValueAtTime(.0001,start);
      level.gain.exponentialRampToValueAtTime(.062,start+.012);
      level.gain.exponentialRampToValueAtTime(.0001,start+.26);
      osc.connect(level).connect(gain);
      osc.start(start);osc.stop(start+.28);
      osc.onended=()=>level.disconnect();
    });
    setTimeout(() => {gain.disconnect();pan?.disconnect();},900);
  }

  /* 玩家自己背包的开合声：别人的箱子不该用同一段拉链。 */
  bagZip() { this.sample(['bag_zip'],.4); }

  gear(slot:string) {
    const pool=slot==='helmet' ? ['gear_helmet'] : slot==='armor' ? ['gear_armor']
      : slot==='backpack'||slot==='rig' ? ['gear_bag'] : null;
    if (pool && this.sample(pool,.5)) return;
    this.play('grab');
  }

  unlock(source?:Point) {
    if (this.sample(['unlock_key'],.5,source)) return;
    this.play('lock',source);
  }

  sell() {
    if (this.sample(['sell'],.45)) return;
    this.play('grab');
  }

  bulletHit(headshot:boolean) {
    if (this.sample([headshot ? 'headshot' : 'hit'],.5)) return;
    this.play('hit');
  }

  meleeHit() {
    if (this.sample(['melee_hit_stab'],.5)) return;
    this.play('knifeHit');
  }

  /* 回响体的受击与死亡音使用独立音色，人类敌人使用限频的语音池。 */
  enemyHurt(kind:string,source?:Point) {
    if (isAnomaly(kind)) {this.play('echoHit',source);return;}
    this.pool('hurtEnemy',['hurt_enemy_1','hurt_enemy_2'],.45,.45,source);
  }

  enemyDeath(kind:string,source?:Point) {
    if (kind==='drifter') {this.play('echoFade',source);return;}
    if (kind==='echo') {
      if (!this.sample(['echo_death'],.34,source)) this.play('echoFade',source);
      return;
    }
    this.pool('deathEnemy',['death_enemy_1','death_enemy_2','death_enemy_3','death_enemy_4','death_enemy_5','death_enemy_6','death_enemy_7','death_enemy_8'],.22,.5,source);
  }

  breath() { this.pool('breath',['breath_low'],3.2,.3); }

  /* 玩家死亡结算音。 */
  fallen() { this.sample(['death'],.5); }

  ui(cue:UiCue) {
    const pool={click:['ui_click'],tap:['ui_tap'],confirm:['ui_confirm'],notify:['ui_notify']}[cue];
    if (this.sample(pool,{click:.3,tap:.22,confirm:.45,notify:.4}[cue])) return;
    this.transient(.05,640,480,.05,.02,2400);
  }

  /* 池子播放：随机抽一条，同池两次触发之间隔 gap 秒（间隔期内直接吞掉）。 */
  private pool(key:string,ids:string[],gap:number,volume:number,source?:Point,rate=1) {
    const now=this.ctx?.currentTime;
    if (now===undefined) return false;
    if (now-(this.poolAt.get(key)??-gap)<gap) return true;
    this.poolAt.set(key,now);
    return this.sample(ids,volume,source,rate);
  }

  ambience(playing:boolean,inside=false,rain=0) {
    const muffle=1-this.flashAmount*.86;
    const level=playing ? (inside ? .054 : .035)*this.hearing.ambient*muffle : 0;
    if (!this.ctx || !this.ambient) return;
    if (level!==this.ambientLevel) {
      this.ambientLevel=level;
      this.ambient.gain.setTargetAtTime(level,this.ctx.currentTime,.22);
    }
    this.rainAmbience(playing?rain*(inside?.076:.23)*this.hearing.ambient*muffle:0,inside);
  }

  flashStatus(amount:number) {
    this.flashAmount=amount;
    const ctx=this.ctx,output=this.output;
    if (!ctx || !output) return;
    if (amount<.008) {
      if (this.ring) {
        const {osc,level}=this.ring;
        level.gain.setTargetAtTime(0,ctx.currentTime,.025);
        osc.stop(ctx.currentTime+.12);
        this.ring=undefined;
      }
      return;
    }
    if (!this.ring) {
      const osc=ctx.createOscillator(),level=ctx.createGain();
      osc.frequency.value=2290;level.gain.value=0;
      osc.connect(level).connect(output);
      osc.onended=()=>{osc.disconnect();level.disconnect();};
      osc.start();this.ring={osc,level};
    }
    this.ring.level.gain.setTargetAtTime(amount*.076,ctx.currentTime,.034);
  }

  throwableCue(kind:'blast'|'fire'|'flash'|'smoke',position:Point) {
    if (kind==='blast') this.transient(.52,105,33,.55,.66,980,position);
    else if (kind==='fire') this.transient(.25,330,105,.12,.40,2950,position);
    else if (kind==='flash') this.transient(.12,438,120,.18,.35,2200,position);
    else this.transient(.56,120,77,.03,.25,3150,position);
  }

  private rainAmbience(level:number,inside:boolean) {
    const ctx=this.ctx;
    if (!ctx||!this.output||!this.noise||level===this.rainLevel) return;
    if (!this.rainGain) {
      const source=ctx.createBufferSource();
      source.buffer=this.noise;source.loop=true;
      this.rainGain=ctx.createGain();this.rainGain.gain.value=0;
      this.rainFilter=ctx.createBiquadFilter();this.rainFilter.type='bandpass';this.rainFilter.Q.value=.46;
      source.connect(this.rainFilter).connect(this.rainGain).connect(this.output);
      source.start();
    }
    this.rainLevel=level;
    this.rainFilter!.frequency.setTargetAtTime(inside?670:1950,ctx.currentTime,.28);
    this.rainGain.gain.setTargetAtTime(level,ctx.currentTime,.35);
  }

  position(p:Point,yaw:number) {
    this.listener.x=p.x;this.listener.z=p.z;this.yaw=yaw;
  }

  private bus(source?:Point) {
    const ctx=this.ctx, output=this.output;
    if (!ctx || !output) return null;
    const gain=ctx.createGain();
    if (source) {
      const dx=source.x-this.listener.x,dz=source.z-this.listener.z;
      const distance=Math.hypot(dx,dz);
      gain.gain.value=1/(1+distance*.11/this.hearing.range);
      const pan=ctx.createStereoPanner();
      pan.pan.value=Math.max(-.9,Math.min(.9,(dx*Math.cos(this.yaw)-dz*Math.sin(this.yaw))/Math.max(3,distance)));
      gain.connect(pan).connect(output);
      return {ctx,gain,pan};
    }
    gain.connect(output);
    return {ctx,gain,pan:null};
  }

  private transient(time:number,freq:number,end:number,amount:number,noise:number,cut:number,source?:Point,rising=false) {
    const bus=this.bus(source);
    if (!bus || !this.noise) return;
    const {ctx,gain,pan}=bus;
    const now=ctx.currentTime;
    const osc=ctx.createOscillator(), oscGain=ctx.createGain();
    osc.type='triangle'; osc.frequency.setValueAtTime(freq,now);
    osc.frequency.exponentialRampToValueAtTime(end,now+time);
    oscGain.gain.setValueAtTime(Math.max(.001,amount*(rising?.10:1)),now);
    if (rising) oscGain.gain.exponentialRampToValueAtTime(amount,now+time*.86);
    oscGain.gain.exponentialRampToValueAtTime(.0001,now+time);
    osc.connect(oscGain).connect(gain);
    const src=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), level=ctx.createGain();
    src.buffer=this.noise;filter.type='lowpass';filter.frequency.value=cut;
    level.gain.setValueAtTime(Math.max(.001,noise*(rising?.14:1)),now);
    if (rising) level.gain.exponentialRampToValueAtTime(noise,now+time*.86);
    level.gain.exponentialRampToValueAtTime(.0001,now+time);
    src.connect(filter).connect(level).connect(gain);
    osc.onended=() => {gain.disconnect();pan?.disconnect();};
    osc.start();osc.stop(now+time+.01);src.start(now,Math.random()*.7);src.stop(now+time);
  }

  private sample(ids:string[],volume:number,source?:Point,rate=1,limit=Infinity,suppressed=false) {
    const buffer=this.samples.get(ids[Math.floor(Math.random()*ids.length)]);
    if (!buffer) return false;
    const bus=this.bus(source);
    if (!bus) return false;
    const {ctx,gain,pan}=bus;
    const clip=ctx.createBufferSource(), level=ctx.createGain();
    const started=ctx.currentTime;
    clip.buffer=buffer;
    clip.playbackRate.value=rate*(suppressed?suppressedPitch:1);
    level.gain.value=volume;
    if (suppressed) {
      const peak=volume*.64;
      limit=suppressedTail;
      level.gain.setValueAtTime(Math.max(.00001,peak*1.10),started);
      level.gain.linearRampToValueAtTime(Math.max(.00001,peak*1.20),started+.002);
      level.gain.exponentialRampToValueAtTime(Math.max(.00001,peak*.35),started+.018);
      level.gain.exponentialRampToValueAtTime(Math.max(.00001,peak*.06),started+.075);
      level.gain.linearRampToValueAtTime(0,started+limit);
    } else if (limit<buffer.duration/rate) {
      level.gain.setValueAtTime(volume,started+Math.max(.02,limit-.09));
      level.gain.linearRampToValueAtTime(0,started+limit);
    }
    clip.connect(level);
    let output:AudioNode=level;
    const filters:BiquadFilterNode[]=[];
    if (suppressed) for (const [type,frequency,db,q] of suppressedFilters) {
      const filter=ctx.createBiquadFilter();
      filter.type=type;filter.frequency.value=frequency;filter.gain.value=db;filter.Q.value=q;
      output.connect(filter);output=filter;filters.push(filter);
    }
    output.connect(gain);
    clip.onended=() => {gain.disconnect();pan?.disconnect();level.disconnect();filters.forEach(filter=>filter.disconnect());};
    clip.start();
    if (limit<buffer.duration/clip.playbackRate.value) clip.stop(started+limit+.01);
    return true;
  }

  /* 切出 / 切枪音：按 tide 的型号映射，霰弹枪走泵动上膛，刀走拔刃。
     真正切枪时顺手作废尚未响的换弹尾音，避免中途换枪后还补一记上膛。 */
  switchTo(target:WeaponId|'knife') {
    this.reloadToken++;
    const pool=target==='knife' ? ['switch_melee'] : target==='p12' ? ['shot_switch_shotgun']
      : target==='g36c' ? ['switch_g36c'] : target==='scar' ? ['switch_scar']
      : target==='mk47' ? ['switch_mk47'] : ['shot_switch'];
    const level=target==='knife' ? .46 : target==='p12' ? .5 : .42;
    if (this.sample(pool,level)) return;
    this.play('switch');
  }

  gun(weapon:WeaponId,source?:Point,suppressed=false) {
    const loud=this.hearing.loud;
    const sampleLevel=loud*(suppressed ? (suppressedSampleGain[weapon]??1) : 1);
    if (weapon==='akm' && this.sample(['shot_ak47'],(source ? .44 : .55)*sampleLevel,source,.97+Math.random()*.06,.42,suppressed)) return;
    if (weapon==='mp5' && this.sample(['shot_mp5'],(source ? .70 : .92)*sampleLevel,source,.955+Math.random()*.09,.18,suppressed)) return;
    if ((weapon==='ar56'||weapon==='hk416') && this.sample(['shot_spear'],(source ? .68 : .85)*sampleLevel,source,.96+Math.random()*.12,.33,suppressed)) return;
    if ((weapon==='g36c'||weapon==='aug') && this.sample(['shot_g36c'],(source ? .66 : .83)*sampleLevel,source,.99+Math.random()*.06,.30,suppressed)) return;
    /* SCAR-L：导气活塞 + 重型枪机，5.56 里最「干」的一枪。
       采样已按峰值 -1.0dBFS 对齐 g36c，所以音量系数直接沿用。 */
    if (weapon==='scar' && this.sample(['shot_scar'],(source ? .66 : .83)*sampleLevel,source,.96+Math.random()*.10,.56,suppressed)) return;
    /* MK47 Mutant：7.62×39 的 AR 平台，比 AKM 更干、尾巴更短。
       采样峰值已对齐 -1dBFS，音量系数沿用 g36c/scar。 */
    if (weapon==='mk47' && this.sample(['shot_mk47'],(source ? .66 : .83)*sampleLevel,source,.97+Math.random()*.06,.44,suppressed)) return;
    const synth=(time:number,start:number,end:number,body:number,noise:number,cut:number)=>{
      if (suppressed) this.transient(suppressedTail,start*suppressedPitch,end*suppressedPitch,body*loud*.19,noise*loud*.26,cut*1.45,source);
      else this.transient(time,start,end,body*loud,noise*loud,cut,source);
    };
    if (weapon==='k9') synth(.17,129,42,.44,.87,3100);
    else if (weapon==='ar56'||weapon==='hk416') synth(.19,158,45,.44,.97,4200);
    else if (weapon==='g36c'||weapon==='aug') synth(.16,171,53,.42,.93,4300);
    else if (weapon==='akm') synth(.23,124,38,.54,1.02,3450);
    else if (weapons[weapon].caliber==='545x39') synth(.17,160,49,.43,.94,4050);
    else if (weapons[weapon].caliber==='762x51') synth(.25,115,35,.57,1.04,3150);
    else if (weapons[weapon].caliber==='762x54r') synth(.28,109,32,.62,1.06,2950);
    /* SKS：同口径但枪管更长、没有导气箍的短促爆音，低频更沉、尾巴比 AKM 略长。
       潮汐线没有 SKS 的采样，这里按口径合成。 */
    else if (weapon==='sks') synth(.26,112,35,.50,.99,3300);
    else if (weapon==='mp5') synth(.12,148,57,.37,.79,3850);
    /* UZI：自由枪机的廉价冲压枪，比 MP5 更脆、低频更少、尾巴更短。
       潮汐线没有 UZI 的采样，这里按 9mm 口径合成。 */
    else if (weapon==='uzi') synth(.11,152,61,.33,.84,3600);
    else synth(.29,103,32,.62,1.08,2200);
  }

  play(cue:Cue,source?:Point) {
    const steps=source && (cue==='step'||cue==='metalStep') ? this.hearing.steps : 1;
    if (cue==='step' && this.sample(['step_stone_1','step_stone_2','step_stone_3','step_stone_4'],.47*steps,source,.89+Math.random()*.23)) return;
    if (cue==='grab' && this.sample(['pickup_1','pickup_2','pickup_3','pickup_4'],.46,source)) return;
    if (cue==='hurt' && this.sample(['hurt_player_1','hurt_player_2','hurt_player_3'],.54,source)) return;
    if (cue==='echo' && this.sample(['echo_engage'],.32,source,.93+Math.random()*.13,.76)) return;
    if (cue==='zip' && this.sample(['search_zipper'],.55,source,1.3,.78)) return;
    if (cue==='lock' && this.sample(['search_lock'],.54,source)) return;
    if (cue==='extract' && this.sample(['extract'],.48)) return;
    const sound:Record<Cue,[number,number,number,number,number,number]>={
      step:[.13,71,31,.035,.2,510],metalStep:[.13,139,54,.073,.19,1500],
      reload:[.17,368,87,.10,.26,2800],pump:[.25,198,85,.12,.35,1900],bolt:[.16,308,112,.13,.38,2600],empty:[.08,512,220,.18,.13,2600],
      switch:[.12,420,260,.06,.11,1800],
      hit:[.1,271,90,.12,.12,900],hurt:[.3,76,24,.24,.24,430],
      armorBlock:[.105,640,178,.095,.16,1800],armorBreak:[.18,420,86,.12,.25,1950],
      knifeSwing:[.12,370,146,.025,.24,2600],knifeThrust:[.16,218,82,.05,.31,1770],knifeHit:[.13,129,56,.16,.23,1020],
      open:[.24,180,40,.11,.25,1150],zip:[.25,260,36,.12,.20,1350],lock:[.29,230,71,.16,.24,1500],grab:[.14,388,232,.09,.14,1600],
      ping:[.31,880,640,.14,.05,2000],extract:[.58,471,915,.16,.07,1600],
      buzz:[.44,199,66,.1,.11,460],echo:[.38,162,53,.21,.20,670],scav:[.23,109,62,.071,.12,590],
      echoHum:[.68,104,84,.025,.036,300],echoGlide:[.50,144,82,.029,.087,490],
      echoSwing:[.24,220,91,.061,.24,780],echoHit:[.16,392,177,.060,.12,1040],echoFade:[.75,211,44,.055,.15,730],
      drifterAlert:[.27,165,330,.055,.09,650],drifterCharge:[.70,116,420,.083,.065,875],
      drifterFire:[.24,192,71,.10,.15,790],drifterImpact:[.20,365,122,.067,.21,1150],
      sell:[.22,760,560,.07,.05,1900],
    };
    const [time,start,end,amount,noise,cut]=sound[cue];
    this.transient(time,start,end,amount*steps,noise*steps,cut,source,cue==='drifterCharge');
  }

  /* 换弹尾段接一记该枪的切枪音，当作上膛；换弹被打断或中途切枪则不补响。 */
  cancelReload() { this.reloadToken++; }

  reload(id:WeaponId,duration:number) {
    const token=++this.reloadToken;
    if (id==='mp5' && this.sample(['reload_mp5'],.65)) return;
    const queued=(delay:number) => setTimeout(() => {
      if (this.reloadToken===token) this.switchTo(id);
    },delay*1000);
    /* G36C 的整段换弹录音，本地换弹时间只有 1.72s，升速后在第 1.7s 切掉，
       末尾补一记同源的切枪声当作拉栓复位（与 ar56 的处理一致）。 */
    if (id==='g36c' && this.sample(['reload_g36c'],.65,undefined,1.35,1.7)) {
      queued(1.72);
      return;
    }
    if (id==='ar56' && this.sample(['reload_6851'],.65,undefined,1.3,1.62)) {
      queued(1.64);
      return;
    }
    /* SCAR：整段录音拆成「卸 / 插弹匣」与「拉栓」两截。
       reload_scar 只保留前半段，升速 1.10 压进 1.75s；
       末尾那记拉栓走 switchTo，和主动切枪复用同一段 switch_scar。 */
    if (id==='scar' && this.sample(['reload_scar'],.65,undefined,1.10,1.745)) {
      queued(1.75);
      return;
    }
    /* MK47：Galil（同为 AK 弹匣平台）的整段换弹录音裁成两截。
       reload_mk47 只保留「退匣 / 插匣」主体（1.52s）；
       末尾那记拉栓走 switchTo，和主动切枪复用同一段 switch_mk47。 */
    if (id==='mk47' && this.sample(['reload_mk47'],.65,undefined,1.02,1.78)) {
      queued(1.78);
      return;
    }
    this.play('reload');
    queued(Math.max(.2,duration-.18));
  }

  dispose() { void this.ctx?.close().catch(() => {}); }
}
