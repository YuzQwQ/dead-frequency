export const coastalWeather={
  clear:{label:'晴朗',vision:1},
  overcast:{label:'阴天',vision:1},
  rain:{label:'降雨',vision:.84},
  fog:{label:'雾天',vision:.65},
} as const;

export type CoastalWeatherId=keyof typeof coastalWeather;
export type WeatherSegment={startAt:number;endAt:number;type:CoastalWeatherId;intensity:number};
export type WeatherState={regionId:'coast';seed:number;rngState:number;segments:WeatherSegment[]};

const hours=3600;
const types=Object.keys(coastalWeather) as CoastalWeatherId[];
export const weatherConfig={
  minDuration:2*hours,maxDuration:6*hours,forecastSeconds:24*hours,
  transitions:{clear:[50,35,5,10],overcast:[30,25,35,10],rain:[10,45,35,10],fog:[35,35,10,20]},
} as const;

function uint32(value:unknown):value is number {
  return typeof value==='number' && Number.isInteger(value) && value>=0 && value<=0xffffffff;
}

function random(state:WeatherState) {
  state.rngState=(Math.imul(state.rngState,1664525)+1013904223)>>>0;
  return state.rngState/0x100000000;
}

function append(state:WeatherState,startAt:number,type:CoastalWeatherId) {
  const duration=weatherConfig.minDuration+Math.floor(random(state)*(weatherConfig.maxDuration-weatherConfig.minDuration+1));
  state.segments.push({startAt,endAt:startAt+duration,type,intensity:.55+random(state)*.45});
}

export function newWeather(worldTime:number,seed=crypto.getRandomValues(new Uint32Array(1))[0]) {
  const state:WeatherState={regionId:'coast',seed,rngState:seed,segments:[]};
  append(state,worldTime,'clear');
  return state;
}

export function readWeather(value:unknown,worldTime:number):WeatherState {
  const state=value as Partial<WeatherState>|null;
  if (state?.regionId!=='coast'||!uint32(state.seed)||!uint32(state.rngState)||!Array.isArray(state.segments)||
      !state.segments.length||state.segments.length>64) return newWeather(worldTime);
  const segments=state.segments;
  if (!segments.every((s,i)=>s && Object.hasOwn(coastalWeather,s.type)&&Number.isFinite(s.startAt)&&s.startAt>=0&&
      Number.isFinite(s.endAt)&&s.endAt-s.startAt>=weatherConfig.minDuration-1e-6&&s.endAt-s.startAt<=weatherConfig.maxDuration+1e-6&&
      Number.isFinite(s.intensity)&&s.intensity>=.55&&s.intensity<=1&&(!i||segments[i-1].endAt===s.startAt))||
      worldTime<segments[0].startAt) return newWeather(worldTime,state.seed);
  return {regionId:'coast',seed:state.seed,rngState:state.rngState,
    segments:segments.map(({type,intensity,startAt,endAt})=>({type,intensity,startAt,endAt}))};
}

export function fillWeather(state:WeatherState,worldTime:number) {
  const until=worldTime+weatherConfig.forecastSeconds;
  let last=state.segments[state.segments.length-1];
  while (last.endAt<=until) {
    let roll=random(state)*100;
    const weights=weatherConfig.transitions[last.type];
    const index=weights.findIndex(weight=>(roll-=weight)<0);
    append(state,last.endAt,types[index]);
    last=state.segments[state.segments.length-1];
    if (state.segments[1]?.endAt<=worldTime) state.segments.shift();
  }
  while (state.segments[1]?.endAt<=worldTime) state.segments.shift();
}

export function weatherAt(state:WeatherState,seconds:number) {
  return state.segments.find(segment=>segment.endAt>seconds)??state.segments[state.segments.length-1];
}

export function weatherForecast(state:WeatherState,seconds:number) {
  return state.segments.filter(segment=>segment.endAt>seconds&&segment.startAt<seconds+weatherConfig.forecastSeconds);
}
