import type { ModelRecipe } from '../model-parts.ts';

const materials={polymer:0x40484a,mount:0x30383b};

const vertical:ModelRecipe={materials,parts:[
  {kind:'profile',name:'foregrip-clamp',material:'mount',depth:.071,bevel:.005,
    outline:[[-.047,.006],[.046,.006],[.052,-.005],[.044,-.024],[-.041,-.024],[-.053,-.012]]},
  {kind:'loft',name:'foregrip-handle',material:'polymer',
    sections:[[0,-.019,0,.048,.052],[0,-.053,0,.048,.051],
      [0,-.105,0,.060,.059],[0,-.110,0,.066,.065],[0,-.119,0,.060,.059],
      [0,-.130,0,.059,.058],[0,-.135,0,.064,.063],[0,-.145,0,.058,.057],
      [0,-.157,0,.057,.056],[0,-.170,0,.046,.045]]},
]};

// Profile X runs toward the muzzle. The clamp extension is forward of the rear triangle.
const angled:ModelRecipe={materials,parts:[
  {kind:'profile',name:'foregrip-rail-extension',material:'mount',depth:.062,bevel:.004,
    outline:[[.014,.006],[.160,.006],[.165,-.005],[.163,-.032],[.149,-.033],[.138,-.018],[.014,-.018]]},
  {kind:'profile',name:'foregrip-rear-triangle',material:'polymer',depth:.058,bevel:.005,
    outline:[[-.114,.004],[-.008,.004],[.076,-.010],[.073,-.023],[.031,-.033],[-.072,-.101],
      [-.091,-.104],[-.098,-.092],[-.123,-.014]],
    holes:[[[-.106,-.020],[.012,-.020],[.021,-.025],[-.077,-.082],[-.088,-.079]]]},
]};

// In the muzzle-left side view, the sloped brace rises forward and the hooked heel sits behind it.
const skeleton:ModelRecipe={
  materials:{metal:0x494e54,edge:0x353b42,mount:0x62686d},
  parts:[
    {kind:'profile',name:'foregrip-skeleton-frame',material:'metal',rimMaterial:'edge',depth:.054,bevel:.005,
      outline:[[-.142,.004],[.145,.004],[.144,-.026],[.044,-.092],[.024,-.100],[-.004,-.097],
        [-.024,-.102],[-.029,-.118],[-.016,-.144],[-.020,-.154],[-.069,-.139],
        [-.103,-.108],[-.136,-.093],[-.126,-.057],[-.130,-.039],[-.141,-.026]],
      holes:[[[-.106,-.028],[.087,-.028],[.091,-.037],[.035,-.078],[.020,-.082],[-.014,-.078],
        [-.035,-.086],[-.047,-.103],[-.047,-.122],[-.057,-.128],[-.092,-.098],[-.119,-.083]]]},
    {kind:'box',name:'foregrip-front-mount',material:'mount',at:[0,.006,-.084],size:[.049,.013,.039]},
    {kind:'box',name:'foregrip-rear-mount',material:'mount',at:[0,.006,.081],size:[.049,.013,.039]},
  ],
};

const reinforced:ModelRecipe={materials:{polymer:0x45494a,mount:0x343b3f,trim:0x535c60},parts:[
  {kind:'profile',name:'foregrip-clamp',material:'mount',depth:.076,bevel:.004,
    outline:[[-.058,.007],[.056,.007],[.060,-.006],[.046,-.023],[-.047,-.023],[-.061,-.010]]},
  {kind:'loft',name:'foregrip-handle',material:'polymer',
    sections:[[0,-.017,0,.064,.066],[0,-.037,0,.052,.054],[0,-.056,0,.061,.065],
      [0,-.064,0,.069,.072],[0,-.072,0,.061,.065],[0,-.088,0,.065,.069],
      [0,-.096,0,.073,.077],[0,-.104,0,.065,.069],[0,-.120,0,.064,.068],
      [0,-.128,0,.072,.076],[0,-.136,0,.064,.068],[0,-.151,0,.061,.065],
      [0,-.159,0,.067,.071],[0,-.167,0,.059,.061],[0,-.184,0,.043,.045]]},
  {kind:'barrel',name:'foregrip-side-knob',material:'trim',size:[.036,.013,.036],at:[.041,-.010,.014],
    rotation:[0,0,Math.PI/2]},
]};

const compact:ModelRecipe={materials:{polymer:0x474e50,mount:0x566066},parts:[
  {kind:'profile',name:'foregrip-clamp',material:'mount',depth:.063,bevel:.004,
    outline:[[-.060,.007],[.060,.007],[.061,-.008],[.046,-.016],[.033,-.017],
      [.022,-.034],[-.025,-.034],[-.036,-.018],[-.059,-.014]]},
  {kind:'loft',name:'foregrip-handle',material:'polymer',
    sections:[[0,-.028,0,.049,.055],[0,-.037,0,.051,.060],[0,-.054,0,.043,.052],
      [0,-.061,0,.053,.061],[0,-.075,0,.044,.053],[0,-.082,0,.052,.061],
      [0,-.097,0,.043,.052],[0,-.104,0,.051,.060],[0,-.115,0,.049,.058],
      [0,-.122,0,.040,.047]]},
  {kind:'barrel',name:'foregrip-side-pin',material:'polymer',size:[.019,.008,.019],at:[.032,-.006,0],
    rotation:[0,0,Math.PI/2]},
]};

const heavy:ModelRecipe={materials:{polymer:0x303436,mount:0x42494d,plate:0x4c5254},parts:[
  {kind:'profile',name:'foregrip-clamp',material:'mount',depth:.073,bevel:.005,
    outline:[[-.067,.007],[.063,.007],[.069,-.005],[.061,-.019],[.044,-.033],[-.049,-.033],[-.069,-.016]]},
  {kind:'profile',name:'foregrip-handle',material:'polymer',depth:.068,bevel:.007,
    outline:[[-.049,-.026],[.041,-.026],[.041,-.054],[.029,-.171],[.021,-.185],
      [-.060,-.185],[-.069,-.174],[-.056,-.051]]},
  {kind:'profile',name:'foregrip-side-plate',material:'plate',depth:.005,sideOffset:.034,bevel:.002,
    outline:[[-.040,-.060],[.025,-.060],[.014,-.158],[.005,-.169],[-.048,-.168],[-.050,-.151]]},
  {kind:'profile',name:'foregrip-heel',material:'mount',depth:.071,bevel:.004,
    outline:[[-.063,-.169],[.025,-.167],[.028,-.184],[.019,-.191],[-.061,-.191],[-.072,-.183]]},
]};

const canted:ModelRecipe={materials:{polymer:0x43494c,mount:0x596368,heel:0x30383b},parts:[
  {kind:'profile',name:'foregrip-clamp',material:'mount',depth:.073,bevel:.004,
    outline:[[-.043,.007],[.045,.007],[.049,-.008],[.038,-.027],[-.037,-.027],[-.048,-.014]]},
  // -X points toward the first-person support hand. Only the handle is tilted.
  {kind:'group',name:'foregrip-canted-handle',at:[0,-.017,0],rotation:[0,0,-Math.PI/4],parts:[
    {kind:'loft',name:'foregrip-handle',material:'polymer',
      sections:[[0,.005,0,.060,.059],[0,-.018,0,.053,.052],[0,-.037,0,.055,.054],
        [0,-.043,0,.064,.062],[0,-.051,0,.055,.054],[0,-.067,0,.055,.054],
        [0,-.073,0,.063,.061],[0,-.081,0,.054,.053],[0,-.097,0,.054,.053],
        [0,-.103,0,.062,.060],[0,-.111,0,.053,.052],[0,-.136,0,.054,.054]]},
    {kind:'loft',name:'foregrip-heel',material:'heel',
      sections:[[0,-.129,0,.062,.062],[0,-.144,0,.062,.062],[0,-.153,0,.053,.053]]},
  ]},
]};

const ergonomic:ModelRecipe={materials:{body:0x4a5053,trim:0x343c40,pad:0x606769},parts:[
  {kind:'profile',name:'foregrip-frame',material:'body',rimMaterial:'trim',depth:.062,bevel:.005,
    outline:[[-.136,.006],[.140,.006],[.146,-.009],[.143,-.038],[.112,-.041],
      [.103,-.025],[.069,-.026],[.053,-.045],[.054,-.064],[.063,-.088],[.052,-.112],[.026,-.140],
      [.002,-.150],[-.024,-.145],[-.084,-.134],[-.106,-.120],[-.136,-.075],[-.143,-.043]],
    holes:[[[-.114,-.030],[.010,-.030],[.024,-.043],[.021,-.071],[.005,-.096],[-.016,-.113],
      [-.064,-.107],[-.080,-.098],[-.109,-.059]]]},
  {kind:'profile',name:'foregrip-palm-pad',material:'pad',depth:.007,sideOffset:.030,bevel:.002,
    outline:[[.046,-.055],[.034,-.056],[.027,-.081],[.015,-.103],[-.003,-.120],
      [.010,-.133],[.023,-.128],[.048,-.100],[.051,-.086]]},
  {kind:'box',name:'foregrip-clamp-spine',material:'trim',size:[.052,.012,.260],at:[0,.004,0]},
]};

export const foregrips={
  foregrip_test_01:vertical,foregrip_test_02:angled,foregrip_skeleton:skeleton,
  foregrip_reinforced:reinforced,foregrip_compact:compact,foregrip_heavy:heavy,
  foregrip_canted:canted,foregrip_ergonomic:ergonomic,
};
