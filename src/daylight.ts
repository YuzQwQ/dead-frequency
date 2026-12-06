const hourSeconds=3600;
const daySeconds=24*hourSeconds;

export const daylightConfig={
  dawn:5,
  day:8,
  dusk:17,
  night:20,
  nightSight:.60,
  nightFireRange:.65,
} as const;

const mix=(from:number,to:number,weight:number)=>from+(to-from)*weight;

function smooth(from:number,to:number,value:number) {
  const x=Math.min(1,Math.max(0,(value-from)/(to-from)));
  return x*x*(3-2*x);
}

export function worldHour(seconds:number) {
  return (seconds%daySeconds)/hourSeconds;
}

export function lightPeriod(seconds:number) {
  const hour=worldHour(seconds);
  if (hour<daylightConfig.dawn||hour>=daylightConfig.night) return '夜晚';
  if (hour<daylightConfig.day) return '清晨';
  if (hour<daylightConfig.dusk) return '白昼';
  return '黄昏';
}

export function daylightAt(seconds:number) {
  const hour=worldHour(seconds);
  const {dawn,day,dusk,night,nightSight,nightFireRange}=daylightConfig;
  const sun=smooth(dawn,day,hour)*(1-smooth(dusk,night,hour));
  const dark=1-sun;
  const warm=4*sun*dark;
  const angle=(hour-6)*Math.PI/12;
  const altitude=Math.sin(angle);
  const sunX=-Math.cos(angle);
  return {
    dark,warm,sunX,sunY:altitude,
    ambient:mix(1,.23,dark),
    directional:mix(1,.16,dark),
    lightX:mix(sunX,-sunX,dark)*90,
    lightY:26+68*Math.abs(altitude),
    lightZ:57,
    sight:mix(1,nightSight,dark),
    fireRange:mix(1,nightFireRange,dark),
  };
}

export type Daylight=ReturnType<typeof daylightAt>;
