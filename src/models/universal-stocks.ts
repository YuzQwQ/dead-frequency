import type { ModelRecipe } from '../model-parts.ts';

// Side profiles use forward/up coordinates. The receiver is at the right edge of each profile.
const materials={polymer:0x414b4e,pad:0x252d30,edge:0x303a3e};

const stable:ModelRecipe={materials,parts:[
  {kind:'profile',name:'stock-collar',material:'edge',depth:.102,
    outline:[[.010,.069],[.002,.117],[-.047,.120],[-.085,.103],[-.077,.057],[.002,.055]]},
  {kind:'loft',name:'stock-shell',material:'polymer',
    sections:[[0,.086,.044,.091,.069],[0,.048,.175,.116,.139],[0,.008,.455,.141,.225]]},
  {kind:'profile',name:'stock-shoulder-pad',material:'pad',depth:.153,bevel:.012,
    outline:[[-.443,.114],[-.481,.114],[-.498,.088],[-.498,-.086],[-.479,-.112],[-.457,-.112]]},
]};

const light:ModelRecipe={materials,parts:[
  {kind:'profile',name:'stock-collar',material:'edge',depth:.092,
    outline:[[.010,.073],[.002,.117],[-.044,.122],[-.086,.104],[-.080,.063],[.002,.057]]},
  {kind:'profile',name:'stock-frame',material:'polymer',depth:.095,bevel:.012,
    outline:[[-.045,.106],[-.118,.121],[-.432,.121],[-.467,.095],[-.469,-.084],
      [-.439,-.106],[-.410,-.101],[-.139,.037],[-.049,.058]],
    holes:[[[-.171,.069],[-.400,.073],[-.420,.051],[-.420,-.047],[-.397,-.051]]]},
  {kind:'profile',name:'stock-shoulder-pad',material:'pad',depth:.110,bevel:.009,
    outline:[[-.449,.109],[-.480,.112],[-.496,.087],[-.496,-.081],[-.479,-.112],[-.453,-.111]]},
]};

const reinforced:ModelRecipe={materials,parts:[
  {kind:'profile',name:'stock-frame',material:'polymer',rimMaterial:'edge',depth:.110,bevel:.007,
    outline:[[.008,.109],[-.030,.124],[-.446,.124],[-.477,.104],[-.467,-.110],[-.449,-.125],
      [-.408,-.117],[-.174,.005],[-.141,.029],[-.001,.033]],
    holes:[[[-.183,.044],[-.415,.046],[-.432,.032],[-.427,-.071],[-.411,-.078],[-.207,.019]],
      [[-.078,.075],[-.150,.075],[-.150,.092],[-.078,.092]],
      [[-.332,.075],[-.402,.075],[-.402,.092],[-.332,.092]]]},
  {kind:'profile',name:'stock-shoulder-pad',material:'pad',depth:.126,bevel:.005,
    outline:[[-.454,.125],[-.484,.124],[-.498,.105],[-.484,-.102],[-.467,-.128],[-.448,-.127]]},
  {kind:'profile',name:'stock-frame-lever',material:'edge',depth:.052,bevel:.003,
    outline:[[-.166,.061],[-.249,.057],[-.321,.023],[-.313,.010],[-.221,.027],[-.187,.035]]},
]};

const compact:ModelRecipe={materials:{...materials,polymer:0x465254},parts:[
  {kind:'profile',name:'stock-collar',material:'edge',depth:.091,bevel:.004,
    outline:[[.008,.066],[.008,.110],[-.072,.111],[-.101,.092],[-.096,.059],[-.069,.047],[.001,.048]]},
  {kind:'profile',name:'stock-shell',material:'polymer',depth:.098,bevel:.009,
    outline:[[-.065,.108],[-.361,.112],[-.392,.095],[-.391,-.085],[-.368,-.119],[-.316,-.118],
      [-.290,-.095],[-.270,-.029],[-.215,.033],[-.087,.041],[-.065,.060]]},
  {kind:'profile',name:'stock-shoulder-pad',material:'pad',depth:.112,bevel:.006,
    outline:[[-.374,.110],[-.402,.107],[-.416,.088],[-.414,-.064],[-.396,-.107],[-.375,-.122],[-.353,-.118]]},
  {kind:'profile',name:'stock-inset',material:'edge',depth:.006,sideOffset:.049,bevel:.001,
    outline:[[-.287,.024],[-.353,.024],[-.353,-.022],[-.328,-.022]]},
]};

const heavy:ModelRecipe={materials:{...materials,polymer:0x3d464a,cheek:0x50595d},parts:[
  {kind:'profile',name:'stock-shell',material:'polymer',depth:.128,bevel:.009,
    outline:[[.006,.110],[-.052,.126],[-.427,.125],[-.465,.104],[-.469,-.099],[-.445,-.129],
      [-.200,-.113],[-.178,-.077],[-.167,-.019],[-.111,.034],[.003,.039]]},
  {kind:'profile',name:'stock-cheek',material:'cheek',depth:.149,bevel:.007,
    outline:[[-.100,.124],[-.131,.138],[-.359,.138],[-.392,.121],[-.361,.063],[-.328,.031],[-.167,.031]]},
  {kind:'profile',name:'stock-shoulder-pad',material:'pad',depth:.146,bevel:.008,
    outline:[[-.448,.121],[-.482,.121],[-.505,.102],[-.501,-.108],[-.478,-.135],[-.444,-.132]]},
  {kind:'profile',name:'stock-cheek-inset',material:'edge',depth:.005,sideOffset:.064,bevel:.002,
    outline:[[-.215,-.020],[-.379,-.020],[-.389,-.034],[-.376,-.048],[-.220,-.048]]},
]};

const race:ModelRecipe={materials:{...materials,polymer:0x515a5c},parts:[
  {kind:'profile',name:'stock-collar',material:'edge',depth:.085,bevel:.005,
    outline:[[.009,.065],[.009,.111],[-.060,.115],[-.077,.102],[-.079,.058],[-.062,.044],[.003,.045]]},
  {kind:'profile',name:'stock-frame',material:'polymer',rimMaterial:'edge',depth:.083,bevel:.005,
    outline:[[-.047,.110],[-.090,.117],[-.267,.091],[-.451,.091],[-.470,.075],[-.469,-.111],
      [-.448,-.128],[-.290,-.128],[-.266,-.108],[-.215,.000],[-.187,.024],[-.052,.058]],
    holes:[[[-.253,.062],[-.426,.062],[-.438,.049],[-.437,-.028],[-.423,-.040],[-.289,-.040],[-.276,-.032]],
      [[-.302,-.059],[-.426,-.060],[-.437,-.070],[-.437,-.097],[-.425,-.105],[-.320,-.105],[-.304,-.094]]]},
  {kind:'profile',name:'stock-shoulder-pad',material:'pad',depth:.099,bevel:.005,
    outline:[[-.451,.092],[-.481,.091],[-.496,.074],[-.495,-.113],[-.479,-.131],[-.448,-.130]]},
]};

// The reference is mirrored: positive profile X joins the receiver, and the pad is at the negative end.
const hybrid:ModelRecipe={materials:{...materials,polymer:0x465053,cheek:0x565f60},parts:[
  {kind:'profile',name:'stock-frame',material:'polymer',rimMaterial:'edge',depth:.103,bevel:.005,
    outline:[[.006,.094],[-.020,.109],[-.437,.109],[-.466,.087],[-.465,-.121],
      [-.449,-.135],[-.418,-.127],[-.306,-.031],[-.271,-.018],[-.056,.015],[-.013,.035]],
    holes:[[[-.056,.071],[-.423,.071],[-.434,.051],[-.429,-.081],[-.417,-.086],
      [-.321,-.006],[-.287,.008],[-.075,.039]]]},
  {kind:'loft',name:'stock-cheek',material:'cheek',
    sections:[[0,.089,.012,.088,.059],[0,.099,.055,.125,.073],[0,.099,.435,.131,.073],
      [0,.093,.462,.110,.061]]},
  {kind:'profile',name:'stock-shoulder-pad',material:'pad',depth:.136,bevel:.007,
    outline:[[-.449,.124],[-.483,.125],[-.501,.108],[-.499,-.109],[-.483,-.137],[-.449,-.137]]},
  {kind:'profile',name:'stock-frame-lever',material:'edge',depth:.044,bevel:.003,
    outline:[[-.222,.078],[-.267,.069],[-.355,.053],[-.376,.036],[-.369,.022],[-.306,.033],[-.222,.057]]},
]};

export const universalStocks={
  stock_test_01:stable,stock_test_02:light,stock_reinforced:reinforced,stock_compact:compact,
  stock_heavy:heavy,stock_race:race,stock_hybrid:hybrid,
};
