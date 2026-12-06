import { coastalWeather, weatherForecast } from './coastal-weather.ts';
import type { WeatherState } from './coastal-weather.ts';
import { worldTimeText } from './game-time.ts';

export function forecastRows(state:WeatherState,seconds:number) {
  return weatherForecast(state,seconds).filter((segment,index,rows)=>index===0||segment.type!==rows[index-1].type)
    .map((segment,index)=>`<li><span>${index===0?'当前':worldTimeText(segment.startAt)}</span><strong>${coastalWeather[segment.type].label}</strong></li>`).join('');
}
