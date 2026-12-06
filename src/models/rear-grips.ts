import type { ModelPart, ModelRecipe, XY } from '../model-parts.ts';

// Profile coordinates go toward the muzzle and up. Finger scallops face positive profile X.
const materials={polymer:0x41484a,edge:0x2c3336,pad:0x505b5d};
const body=(depth:number,outline:readonly XY[]):ModelPart=>({
  kind:'profile',name:'rear-grip-body',material:'polymer',rimMaterial:'edge',depth,bevel:.006,outline,
});
const sidePanel=(sideOffset:number,outline:readonly XY[]):ModelPart=>({
  kind:'profile',name:'rear-grip-side-panel',material:'pad',depth:.004,sideOffset,outline,
});

export const rearGrips={
  reargrip_polymer:{materials,parts:[
    body(.088,[[-.040,.005],[.049,.004],[.054,-.032],[.040,-.055],[.042,-.085],
      [.027,-.102],[.030,-.130],[.015,-.146],[.018,-.173],[.004,-.188],[.005,-.221],
      [-.010,-.239],[-.076,-.232],[-.096,-.218],[-.091,-.185],[-.055,-.079],[-.047,-.037]]),
    sidePanel(.044,[[-.026,-.071],[.021,-.063],[.017,-.107],[-.007,-.201],[-.020,-.216],[-.068,-.208],[-.070,-.183]]),
  ]},
  reargrip_light:{materials:{...materials,polymer:0x495254},parts:[
    body(.074,[[-.053,.018],[-.029,.008],[.050,.004],[.054,-.033],[.041,-.055],
      [.012,-.217],[-.003,-.233],[-.067,-.226],[-.084,-.211],[-.067,-.114],[-.043,-.053],[-.046,-.021]]),
    sidePanel(.037,[[-.029,-.065],[.028,-.063],[.004,-.197],[-.010,-.207],[-.057,-.202]]),
    {kind:'profile',name:'rear-grip-endcap',material:'edge',depth:.076,
      outline:[[-.081,-.201],[.013,-.212],[.012,-.221],[-.002,-.234],[-.071,-.224],[-.086,-.213]]},
  ]},
  reargrip_textured:{materials:{...materials,polymer:0x363e40,pad:0x48575a},parts:[
    body(.101,[[-.061,.018],[-.043,.022],[-.020,.008],[.051,.005],[.057,-.041],
      [.041,-.056],[.038,-.092],[.022,-.110],[.026,-.139],[.008,-.155],[.014,-.188],[.005,-.222],
      [-.018,-.240],[-.082,-.235],[-.104,-.217],[-.099,-.176],[-.077,-.107],[-.054,-.064],[-.050,-.025]]),
    sidePanel(.0505,[[-.038,-.066],[.031,-.057],[.025,-.101],[-.008,-.203],
      [-.024,-.223],[-.075,-.212],[-.080,-.179],[-.060,-.111]]),
  ]},
  reargrip_palm_rest:{materials:{...materials,polymer:0x3c4448,pad:0x556267},parts:[
    body(.094,[[-.063,.021],[-.042,.024],[-.020,.007],[.048,.006],[.053,-.038],
      [.040,-.055],[.037,-.088],[.023,-.106],[.019,-.143],[.008,-.166],[.004,-.207],[-.011,-.228],
      [-.084,-.221],[-.096,-.205],[-.093,-.166],[-.077,-.104],[-.053,-.059],[-.048,-.022]]),
    sidePanel(.047,[[-.033,-.063],[.024,-.055],[.015,-.097],[-.014,-.200],[-.024,-.213],[-.069,-.205],[-.072,-.170]]),
    {kind:'profile',name:'rear-grip-palm-shelf',material:'edge',depth:.123,bevel:.006,
      outline:[[-.125,-.204],[.027,-.205],[.037,-.223],[.023,-.240],[-.108,-.246],[-.130,-.229]]},
  ]},
} satisfies Record<string,ModelRecipe>;
