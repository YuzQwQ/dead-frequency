type MapBounds = {minX:number;maxX:number;minZ:number;maxZ:number};

export const briefingMapSize={width:768,height:480};

export function briefingProjection(canvas:HTMLCanvasElement,bounds:MapBounds) {
  const {width,height}=canvas;
  const {minX,maxX,minZ,maxZ}=bounds;
  const scale=Math.min((width-88)/(maxX-minX),(height-86)/(maxZ-minZ));
  return {
    scale,
    x:(value:number)=>width/2+(value-(minX+maxX)/2)*scale,
    z:(value:number)=>height/2-5+(value-(minZ+maxZ)/2)*scale,
  };
}
