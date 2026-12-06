import type { ModelPart, XY, XYZ } from '../model-parts.ts';
import type { WeaponRecipe } from './weapons.ts';

const group=(name:string,parts:readonly ModelPart[],at?:XYZ):ModelPart=>({kind:'group',name,parts,at});
const box=(name:string,material:string,at:XYZ,size:XYZ):ModelPart=>({kind:'box',name,material,at,size});
// The profile builder measures forward, while model-space Z decreases toward the muzzle.
const sideOutline=(outline:readonly XY[]):XY[]=>outline.map(([z,y])=>[-z,y]);
const shell=(name:string,material:string,depth:number,outline:readonly XY[],sideOffset?:number)=>
  ({kind:'profile',name,material,depth,outline:sideOutline(outline),sideOffset,bevel:.002} as const);
const tube=(name:string,material:string,z:number,length:number,width:number,y=.038):ModelPart=>
  ({kind:'barrel',name,material,at:[0,y,z],size:[width,length,width],rotation:[Math.PI/2,0,0]});

function roundedSlot(z:number,length:number,y:number,height:number):XY[] {
  const start=z-length/2,end=z+length/2,high=y+height/2,low=y-height/2,corner=Math.min(.005,height/3);
  return [[start,low+corner],[start+corner,low],[end-corner,low],[end,low+corner],
    [end,high-corner],[end-corner,high],[start+corner,high],[start,high-corner]];
}

const hands=(source:WeaponRecipe,right:XYZ,left:XYZ)=>source.parts.filter(part=>part.hand)
  .map(part=>({...part,at:part.name==='firing-hand'?right:left}));

export function scarHeavyRecipe(source:WeaponRecipe):WeaponRecipe {
  const move:Partial<Record<string,XYZ>>={
    'front-sight-assembly':[0,-.003,-.115], 'rear-sight-assembly':[0,-.003,-.057],
    'grip-assembly':[0,-.017,-.045], 'firing-hand':[0,.002,-.113], 'support-hand':[0,0,-.070],
  };
  const sharedParts=source.parts.flatMap(part=>{
    const offset=move[part.name];
    if (!offset) return [];
    const [x,y,z]=part.at??[0,0,0];
    const at:XYZ=[x+offset[0],y+offset[1],z+offset[2]];
    const shifted={...part,at};
    return [shifted.kind==='group'&&part.name==='grip-assembly'
      ? {...shifted,parts:shifted.parts.filter(node=>node.name.startsWith('grip'))} : shifted];
  });
  return {...source,concept:'SCAR-H · 长机匣、伸缩托与斜底直弹匣',muzzle:[0,.035,-1.858],sightHeight:.2104,
    materials:{...source.materials,sand:0x34383b,'sand-light':0x42484c,'sand-dark':0x2b2e31,
      'sand-polymer':0x2c2f31,polymer:0x26292b,'polymer-light':0x383b3d,
      'mag-finish':0x303337,'mag-press':0x383b3e,recess:0x1b1e21,poly:0x1e2124,edge:0x4a4f52},
    parts:[
      group('receiver-assembly',[
        shell('receiver','sand',.130,[[-1.330,.035],[-1.330,.116],[-1.320,.126],[-.465,.126],
          [-.448,.111],[-.451,.021],[-1.315,.022]]),
        shell('receiver-upper-edge','sand-light',.127,[[-1.322,.119],[-.457,.119],[-.454,.109],[-1.325,.109]]),
        shell('receiver-seam','sand-dark',.132,[[-1.326,.030],[-.450,.029],[-.451,.018],[-1.322,.019]]),
        shell('receiver-lower','sand-dark',.111,[[-.957,.021],[-.458,.022],[-.450,-.052],[-.478,-.056],
          [-.524,-.061],[-.545,-.079],[-.737,-.080],[-.745,-.143],[-.908,-.111],[-.923,-.089],[-.921,-.035],[-.943,-.016]]),
        shell('ejection-port','recess',.006,roundedSlot(-.754,.208,.045,.026),.065),
        shell('charging-track','recess',.006,roundedSlot(-.898,.312,.090,.014),.065),
        box('charging-handle','steel-dark',[.075,.049,-.714],[.025,.027,.053]),
        shell('receiver-track-stop','edge',.008,roundedSlot(-.982,.094,.046,.023),.065),
      ]),
      group('handguard-assembly',[
        ...[-1.265,-1.193,-1.121].map((z,i)=>shell(`handguard-vent-${i}`,'recess',.006,roundedSlot(z,.054,.089,.014),.065)),
        box('handguard-bottom-rail','poly',[0,.001,-1.152],[.104,.033,.354]),
        ...Array.from({length:18},(_,i)=>box(`handguard-bottom-tooth-${i}`,'steel-dark',[0,-.016,-1.316+i*.019],[.117,.012,.012])),
        group('foregrip-mount',[],[0,-.022,-1.13]),
        ...[-1,1].flatMap(side=>[
          box(`handguard-side-rail-${side}`,'poly',[side*.068,.044,-1.228],[.019,.038,.204]),
          ...Array.from({length:9},(_,i)=>box(`handguard-side-tooth-${side}-${i}`,'steel-dark',
            [side*.082,.044,-1.322+i*.023],[.014,.039,.013])),
        ]),
      ]),
      group('rail-assembly',[
        box('rail-base','sand-dark',[0,.125,-.896],[.075,.016,.864]),
        ...Array.from({length:38},(_,i)=>box(`rail-tooth-${i}`,'edge',[0,.133,-1.319+i*.023],[.079,.010,.013])),
      ]),
      group('stock-assembly',[
        shell('stock-hinge','sand-dark',.126,[[-.475,.108],[-.449,.100],[-.449,-.052],[-.489,-.052],[-.495,.077]]),
        {...shell('stock-body','sand-polymer',.100,[[-.474,.102],[-.411,.106],[-.212,.091],[-.146,.074],
          [.077,.074],[.088,-.205],[.063,-.220],[.028,-.217],[-.064,-.067],[-.080,-.054],[-.454,-.055],[-.482,-.038]]),
        holes:[sideOutline(roundedSlot(.028,.058,.058,.009))],bevel:.004},
        {...shell('stock-cheek','polymer-light',.111,[[-.455,.111],[-.386,.116],[-.233,.101],[-.163,.085],[-.157,.030],
          [-.184,.021],[-.451,.023]]),bevel:.005},
        shell('stock-step','sand-dark',.103,[[-.177,.022],[-.159,.017],[-.135,-.052],[-.150,-.052]]),
        {...shell('stock-buttpad','poly',.112,[[.072,.089],[.105,.087],[.101,.025],[.102,-.219],[.078,-.230],[.066,-.219],[.073,-.042]]),bevel:.005},
        ...Array.from({length:5},(_,i)=>box(`stock-notch-${i}`,'polymer-light',[0,-.092-i*.024,-.052+i*.014],[.085,.008,.010])),
      ]),
      group('magazine-assembly',[
        shell('magwell','sand',.118,[[-.926,-.045],[-.735,-.065],[-.739,-.136],[-.748,-.148],[-.919,-.113]]),
        shell('magwell-lip','sand-light',.121,[[-.919,-.104],[-.742,-.137],[-.745,-.148],[-.922,-.117]]),
        shell('magazine','mag-finish',.093,[[-.904,-.099],[-.742,-.127],[-.742,-.288],[-.748,-.297],[-.904,-.267]]),
        shell('magazine-front-press','mag-press',.006,[[-.895,-.119],[-.883,-.122],[-.884,-.265],[-.896,-.263]],.046),
        shell('magazine-rear-press','mag-press',.006,[[-.762,-.141],[-.751,-.143],[-.751,-.290],[-.762,-.287]],.046),
        {...shell('magazine-base','sand-dark',.102,[[-.908,-.264],[-.739,-.295],[-.738,-.308],
          [-.763,-.312],[-.907,-.311],[-.911,-.299]]),holes:[sideOutline([[-.900,-.274],[-.758,-.299],
          [-.791,-.304],[-.899,-.304]])]},
      ]),
      group('trigger-group',[
        {...shell('trigger-guard','sand-dark',.049,[[-.749,-.062],[-.585,-.064],[-.570,-.097],[-.579,-.133],
          [-.590,-.150],[-.726,-.149],[-.748,-.134]]),holes:[sideOutline([[-.732,-.078],[-.596,-.080],
          [-.585,-.100],[-.595,-.134],[-.720,-.135],[-.734,-.125]])]},
        shell('trigger','poly',.021,[[-.649,-.070],[-.620,-.071],[-.615,-.085],[-.622,-.107],
          [-.641,-.129],[-.649,-.129],[-.635,-.108],[-.631,-.088]]),
      ]),
      group('barrel-assembly',[
        tube('barrel','steel-dark',-1.545,.394,.033,.035),tube('gas-block','steel',-1.370,.086,.072,.043),
        box('front-sight-seat','steel-dark',[0,.079,-1.370],[.064,.024,.056]),
        tube('muzzle-collar','steel-dark',-1.751,.032,.045,.035),
        {...shell('muzzle-device','poly',.056,[[-1.858,.013],[-1.858,.057],[-1.757,.057],[-1.752,.049],
          [-1.752,.019],[-1.757,.013]]),holes:[sideOutline(roundedSlot(-1.821,.037,.035,.022))]},
        tube('muzzle-crown','bore',-1.856,.005,.027,.035),
      ]),
      ...sharedParts,
    ],
  };
}

export function falRecipe(source:WeaponRecipe):WeaponRecipe {
  const vents=[-1.295,-1.219,-1.143].map(z=>sideOutline([
    [z-.028,.067],[z-.023,.075],[z+.023,.075],[z+.028,.070],
    [z+.028,.061],[z+.023,.055],[z-.023,.055],[z-.028,.060],
  ]));
  return {concept:'FAL（SA-58） · 三孔细护木、曲线固定枪托与斜底直弹匣',muzzle:[0,.038,-1.955],sightHeight:.145,viewDepth:.12,
    materials:{...source.materials,steel:0x383b3d,dark:0x292c2e,edge:0x484c4e,
      poly:0x242527,guard:0x37383a,mag:0x292c2f,'mag-press':0x323539,recess:0x1d1e20},
    parts:[
      group('receiver-assembly',[
        shell('receiver','steel',.114,[[-.876,.090],[-.826,.101],[-.354,.101],[-.280,.082],[-.280,-.026],
          [-.485,-.038],[-.637,-.040],[-.815,-.030],[-.849,.001],[-.880,.010]]),
        shell('dust-cover','edge',.094,[[-.832,.078],[-.813,.102],[-.795,.105],[-.354,.105],[-.325,.091],[-.319,.079]]),
        shell('receiver-lower','dark',.104,[[-.829,.006],[-.719,.009],[-.646,-.015],[-.585,-.007],[-.511,.019],
          [-.315,.018],[-.277,-.026],[-.291,-.037],[-.484,-.040],[-.601,-.061],[-.625,-.039],[-.815,-.038]]),
        shell('receiver-side-crease','edge',.006,[[-.836,.064],[-.812,.052],[-.572,.052],[-.547,.063],[-.563,.071],[-.819,.070]],.057),
        shell('ejection-port','recess',.006,[[-.743,.043],[-.590,.043],[-.608,.016],[-.743,.016]],.059),
        box('charging-track','dark',[-.061,.046,-.695],[.015,.016,.253]),
        box('receiver-rear-collar','dark',[0,.023,-.292],[.118,.139,.050]),
      ]),
      group('stock-assembly',[
        {...shell('stock','poly',.105,[[-.308,.080],[-.265,.073],[-.226,.047],[-.160,.030],[-.086,.025],
          [.107,.025],[.137,.038],[.167,.044],[.256,.044],[.232,-.189],[.204,-.188],[.100,-.144],
          [-.011,-.098],[-.126,-.053],[-.187,-.037],[-.247,-.033],[-.309,-.032]]),bevel:.010},
        {...shell('stock-buttpad','recess',.112,[[.245,.046],[.273,.045],[.279,.038],[.246,-.203],[.211,-.194]]),bevel:.005},
        shell('stock-buttpad-rim','dark',.113,[[.249,.044],[.256,.044],[.223,-.196],[.216,-.195]]),
      ]),
      group('handguard-assembly',[
        {...shell('handguard','guard',.119,[[-1.385,.033],[-1.370,.094],[-1.352,.106],[-.899,.107],
          [-.889,.101],[-.890,-.005],[-1.351,-.003],[-1.373,.004]]),holes:vents,bevel:.004},
        shell('handguard-lower-fold','dark',.122,[[-1.380,.028],[-1.348,.021],[-.892,.017],[-.891,.005],[-1.357,.007],[-1.380,.017]]),
        shell('handguard-front-seat','dark',.109,[[-1.421,.077],[-1.368,.077],[-1.371,.005],[-1.399,.008],[-1.422,.033]]),
        shell('handguard-rear-seat','edge',.127,[[-.909,.104],[-.883,.098],[-.877,.010],[-.901,-.003]]),
      ]),
      group('grip-assembly',[
        {...shell('grip','poly',.088,[[-.496,-.047],[-.457,-.039],[-.378,-.037],[-.411,-.061],[-.420,-.080],
          [-.409,-.105],[-.381,-.132],[-.291,-.206],[-.279,-.218],[-.370,-.250],[-.394,-.224],[-.473,-.132],[-.495,-.088]]),bevel:.006},
        shell('grip-panel','guard',.006,[[-.476,-.081],[-.450,-.090],[-.425,-.132],[-.335,-.219],
          [-.370,-.232],[-.403,-.194],[-.455,-.128]],.044),
      ]),
      group('trigger-group',[
        {...shell('trigger-guard','dark',.045,[[-.591,-.041],[-.507,-.040],[-.484,-.064],[-.481,-.091],
          [-.496,-.117],[-.518,-.123],[-.558,-.123],[-.580,-.115],[-.596,-.090],[-.601,-.060]]),
        holes:[sideOutline([[-.582,-.048],[-.514,-.048],[-.494,-.069],[-.490,-.090],[-.501,-.110],
          [-.520,-.115],[-.556,-.115],[-.574,-.108],[-.586,-.089],[-.592,-.064]])]},
        shell('trigger','edge',.022,[[-.520,-.044],[-.504,-.044],[-.499,-.063],[-.505,-.085],[-.518,-.101],
          [-.524,-.102],[-.516,-.087],[-.513,-.071]]),
      ]),
      group('magazine-assembly',[
        shell('magwell','dark',.105,[[-.826,-.013],[-.636,-.015],[-.621,-.034],[-.629,-.059],[-.804,-.060],[-.822,-.040]]),
        shell('magazine','mag',.076,[[-.802,-.045],[-.650,-.049],[-.646,-.279],[-.651,-.287],[-.805,-.258]]),
        shell('magazine-base','recess',.079,[[-.805,-.251],[-.647,-.280],[-.647,-.288],[-.654,-.291],[-.805,-.263]]),
        shell('magazine-front-press','mag-press',.005,[[-.796,-.060],[-.781,-.061],[-.782,-.255],[-.796,-.252]],.037),
        shell('magazine-center-press','mag-press',.005,[[-.735,-.060],[-.723,-.064],[-.722,-.266],[-.735,-.264]],.037),
        shell('magazine-rear-press','mag-press',.005,[[-.667,-.060],[-.658,-.062],[-.656,-.279],[-.666,-.277]],.037),
      ]),
      group('barrel-assembly',[
        tube('barrel','steel',-1.625,.529,.027),tube('gas-block','dark',-1.430,.093,.057),
        tube('barrel-collar','edge',-1.519,.041,.041),tube('muzzle-device','dark',-1.873,.160,.043),
        tube('muzzle-crown','recess',-1.953,.004,.029),
      ]),
      group('sights',[
        box('rear-sight-base','dark',[0,.109,-.327],[.063,.031,.068]),
        box('rear-sight-ear-left','edge',[-.024,.138,-.318],[.013,.030,.031]),
        box('rear-sight-ear-right','edge',[.024,.138,-.318],[.013,.030,.031]),
        shell('front-sight-base','dark',.064,[[-1.466,.076],[-1.459,.106],[-1.407,.106],[-1.390,.091],[-1.380,.008],[-1.453,.007]]),
        shell('front-sight-wing','edge',.010,[[-1.454,.090],[-1.454,.132],[-1.446,.141],[-1.430,.141],[-1.419,.131],[-1.418,.094]],.028),
        box('front-sight-post','edge',[0,.123,-1.438],[.012,.044,.016]),
      ]),
      ...hands(source,[0,.091,-.104],[0,.057,-.327]),
    ],
  };
}

export function ak308Recipe(source:WeaponRecipe):WeaponRecipe {
  return {concept:'AK-308 · 石墨黑机匣、短护木、镂空伸缩托与双列压筋直弹匣',
    muzzle:[0,.038,-1.917],sightHeight:.175,viewDepth:.14,
    materials:{...source.materials,steel:0x2e3134,edge:0x404549,cover:0x282b2e,guard:0x383b3e,
      'guard-edge':0x464a4d,poly:0x292c2f,mag:0x323539,'mag-press':0x3d4144,recess:0x1a1c1e},
    parts:[
      group('receiver-assembly',[
        shell('receiver','steel',.139,[[-.857,-.029],[-.859,.122],[-.823,.128],[-.306,.129],[-.239,.084],
          [-.213,.055],[-.207,-.058],[-.231,-.071],[-.366,-.065],[-.557,-.054],[-.755,-.043]]),
        {...shell('dust-cover','cover',.116,[[-.850,.080],[-.833,.129],[-.784,.138],[-.304,.137],
          [-.278,.127],[-.235,.075],[-.243,.067],[-.849,.068]]),bevel:.005},
        shell('receiver-seam','edge',.141,[[-.846,.080],[-.245,.077],[-.232,.062],[-.846,.065]]),
        shell('receiver-side-panel','cover',.006,[[-.838,-.019],[-.838,.038],[-.679,.042],[-.667,.015],
          [-.686,-.029],[-.804,-.033]],.070),
        shell('ejection-port','recess',.007,roundedSlot(-.684,.222,.054,.030),.071),
        box('charging-handle','edge',[.079,.044,-.666],[.027,.027,.047]),
        ...[-.806,-.565,-.460,-.367,-.258].map((z,i):ModelPart=>({kind:'barrel',name:`receiver-pin-${i}`,
          material:i%2?'edge':'cover',at:[0,i===4?-.006:-.021,z],size:[.019,.145,.019],rotation:[0,0,Math.PI/2]})),
      ]),
      group('stock-assembly',[
        tube('stock-extension','edge',-.139,.164,.067,-.011),
        {...shell('stock-comb','poly',.108,[[-.209,.032],[-.186,.036],[.190,.038],[.205,.026],
          [.206,-.044],[-.177,-.042],[-.205,-.035]]),bevel:.008},
        {...shell('stock-frame','poly',.104,[[-.180,-.033],[.200,-.030],[.212,-.258],[.125,-.265],
          [.099,-.253],[-.124,-.120],[-.160,-.111],[-.180,-.073]]),
        holes:[sideOutline([[-.115,-.114],[-.099,-.085],[.053,-.093],[.116,-.083],[.157,-.094],
          [.159,-.183],[.143,-.194],[.045,-.199],[-.058,-.142]]),
          sideOutline([[.092,-.226],[.156,-.215],[.155,-.247],[.123,-.244]])],bevel:.005},
        shell('stock-adjustment-latch','guard',.109,[[-.153,-.064],[.064,-.061],[.060,-.103],[-.048,-.090],[-.124,-.108],[-.151,-.091]]),
        {...shell('stock-buttpad','recess',.118,[[.173,.041],[.226,.037],[.235,.027],[.224,-.252],
          [.212,-.268],[.169,-.264],[.182,-.188]]),bevel:.005},
      ]),
      group('handguard-assembly',[
        {...shell('handguard','guard',.129,[[-1.249,.115],[-1.228,.133],[-.861,.134],[-.849,.124],
          [-.849,-.020],[-.874,-.025],[-1.222,-.016],[-1.249,.002]]),
        holes:[sideOutline(roundedSlot(-1.066,.060,.065,.014)),sideOutline(roundedSlot(-.990,.060,.065,.014))],bevel:.004},
        shell('handguard-side-bevel','guard-edge',.006,[[-1.230,.044],[-.910,.045],[-.859,.052],[-.882,.031],
          [-1.204,.031],[-1.229,.036]],.065),
        ...Array.from({length:6},(_,i)=>shell(`handguard-vent-${i}`,'recess',.006,
          roundedSlot(-1.083+i*.026,.012,.106,.026),.065)),
        shell('handguard-front-fastener','recess',.008,roundedSlot(-1.216,.024,.106,.023),.065),
        shell('handguard-side-fastener','recess',.008,roundedSlot(-1.136,.023,.104,.023),.065),
        box('handguard-bottom-rail','poly',[0,-.015,-1.057],[.070,.021,.365]),
        ...Array.from({length:16},(_,i)=>box(`handguard-bottom-tooth-${i}`,'cover',[0,-.024,-1.231+i*.023],[.078,.010,.012])),
        group('foregrip-mount',[],[0,-.029,-1.07]),
      ]),
      group('rail-assembly',[
        box('rail-front-base','cover',[0,.132,-1.050],[.068,.014,.379]),
        box('rail-base','cover',[0,.133,-.563],[.068,.014,.514]),
        ...Array.from({length:16},(_,i)=>box(`rail-front-tooth-${i}`,'edge',[0,.141,-1.227+i*.023],[.074,.012,.013])),
        ...Array.from({length:21},(_,i)=>box(`rail-tooth-${i}`,'edge',[0,.141,-.806+i*.024],[.074,.012,.013])),
      ]),
      group('grip-assembly',[
        {...shell('grip','poly',.090,[[-.389,-.056],[-.261,-.061],[-.264,-.094],[-.254,-.128],
          [-.230,-.177],[-.212,-.226],[-.210,-.307],[-.337,-.324],[-.348,-.305],[-.343,-.278],
          [-.358,-.254],[-.356,-.235],[-.371,-.212],[-.365,-.187],[-.382,-.164],[-.377,-.142],[-.394,-.122]]),bevel:.005},
        shell('grip-panel','cover',.006,[[-.355,-.127],[-.281,-.125],[-.254,-.196],[-.243,-.276],
          [-.318,-.293],[-.330,-.246],[-.344,-.194]],.045),
      ]),
      group('trigger-group',[
        {...shell('trigger-guard','steel',.054,[[-.552,-.051],[-.368,-.052],[-.383,-.109],[-.415,-.133],
          [-.503,-.134],[-.539,-.125]]),holes:[sideOutline([[-.535,-.063],[-.385,-.063],[-.397,-.102],
          [-.420,-.122],[-.500,-.123],[-.523,-.115]])]},
        shell('trigger','edge',.022,[[-.470,-.053],[-.454,-.052],[-.447,-.075],[-.456,-.097],
          [-.476,-.119],[-.481,-.115],[-.468,-.092],[-.466,-.071]]),
      ]),
      group('magazine-assembly',[
        shell('magwell','cover',.127,[[-.770,-.024],[-.552,-.036],[-.540,-.059],[-.552,-.080],[-.766,-.070]]),
        shell('magazine','mag',.097,[[-.751,-.039],[-.546,-.055],[-.590,-.350],[-.606,-.398],
          [-.642,-.394],[-.807,-.356],[-.811,-.345]]),
        shell('magazine-center-press','mag-press',.005,[[-.676,-.057],[-.663,-.058],[-.726,-.373],[-.742,-.369]],.048),
        ...Array.from({length:9},(_,row)=>{
          const y=-.090-row*.029,shift=row*.006;
          return [shell(`magazine-front-rib-${row}`,'mag-press',.006,roundedSlot(-.720-shift,.047,y,.013),.048),
            shell(`magazine-rear-rib-${row}`,'mag-press',.006,roundedSlot(-.613-shift,.077,y-.006,.013),.048)];
        }).flat(),
        shell('magazine-base','recess',.102,[[-.808,-.343],[-.606,-.392],[-.606,-.403],[-.632,-.401],[-.811,-.358]]),
      ]),
      group('barrel-assembly',[
        tube('barrel','steel',-1.473,.478,.032),
        tube('upper-tube','cover',-1.351,.246,.031,.100),
        tube('barrel-collar','poly',-1.473,.069,.054),
        tube('front-band','edge',-1.646,.024,.066),
        group('muzzle-device',[
          tube('muzzle-body','cover',-1.813,.204,.048),tube('muzzle-crown','recess',-1.915,.004,.030),
          ...Array.from({length:5},(_,i)=>tube(`muzzle-ring-${i}`,'steel',-1.906+i*.016,.005,.050)),
        ]),
      ]),
      group('sights',[
        box('rear-sight-base','poly',[0,.150,-.362],[.064,.015,.166]),
        shell('rear-sight-ear','edge',.012,[[-.424,.156],[-.393,.166],[-.343,.166],[-.340,.178],[-.311,.178],[-.313,.154]],.027),
        shell('front-sight-base','poly',.060,[[-1.513,.031],[-1.491,.127],[-1.451,.134],[-1.433,.113],[-1.427,.032]]),
        shell('front-sight-wing','edge',.012,[[-1.489,.111],[-1.489,.166],[-1.477,.179],[-1.455,.177],[-1.445,.162],[-1.446,.110]],.024),
        box('front-sight-post','edge',[0,.146,-1.467],[.011,.058,.019]),
      ]),
      ...hands(source,[0,.019,-.025],[0,.068,-.30]),
    ],
  };
}
