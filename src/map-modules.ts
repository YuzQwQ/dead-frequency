import * as T from 'three';
import { assembleOutdoors, campusGridGeometry, hollowTubeGeometry, sandbagGeometry } from './outdoor-models.ts';
import type { OutdoorProp } from './outdoor-models.ts';
import { StudioAssets } from './studio-assets.ts';
import type { StudioAssetId } from './studio-placement.ts';
import type { AssetFactory } from './assets.ts';
import { containerSpecs } from './sector-layout.ts';
import type { ContainerKind } from './sector-layout.ts';
import { sectorEditables } from './sector-editables.ts';
import type { SectorEditable } from './sector-editables.ts';

type Category='家具'|'设施'|'植被'|'车辆'|'结构'|'容器';
export type MapModule = {id:string; name:string; category:Category} & (
  {source:'outdoor'; asset:OutdoorProp['kind']}|{source:'studio';asset:StudioAssetId}|
  {source:'container';asset:ContainerKind}|{source:'sector';asset:SectorEditable});

const outdoor=(asset:OutdoorProp['kind'],name:string,category:Category):MapModule=>
  ({id:asset,asset,name,category,source:'outdoor'});
const studio=(asset:StudioAssetId,name:string,category:Category):MapModule=>
  ({id:asset,asset,name,category,source:'studio'});

export const mapModules:readonly MapModule[]=[
  outdoor('foldTable','折叠桌','家具'),outdoor('chair','折叠椅','家具'),outdoor('bench','长椅','家具'),
  outdoor('bin','垃圾桶','设施'),outdoor('lamp','路灯','设施'),outdoor('sign','导向牌','设施'),
  outdoor('cabinet','户外电柜','设施'),outdoor('spool','线缆卷筒','设施'),outdoor('conduit','管线段','设施'),
  outdoor('sandbagWall','沙袋墙','设施'),outdoor('oilDrum','油桶','设施'),
  outdoor('crate','木箱','设施'),outdoor('pallet','木托盘','设施'),outdoor('drain','地面排水沟','设施'),
  outdoor('planter','花坛','植被'),outdoor('tree','针叶树','植被'),outdoor('shrub','灌木','植被'),
  outdoor('car','轿车','车辆'),outdoor('truck','货车','车辆'),outdoor('container','集装箱','设施'),
  outdoor('openContainer','开门集装箱','设施'),outdoor('forklift','叉车','车辆'),
  outdoor('boxTransformer','箱式变压器','设施'),outdoor('tireStack','废旧轮胎堆','设施'),
  outdoor('stackedCrates','堆叠木箱','设施'),outdoor('pipeBundle','钢管堆','设施'),
  outdoor('timberStack','木材堆','设施'),outdoor('floorJack','卧式千斤顶','设施'),
  outdoor('partsRack','零件架','设施'),outdoor('warningSign','电力警示牌','设施'),
  outdoor('grayboxBlock','灰盒结构块','结构'),outdoor('curb','混凝土路缘石','结构'),
  outdoor('campusFence','园区金属网格围栏','结构'),outdoor('campusFenceShort','园区短围栏','结构'),
  outdoor('campusFencePost','围栏端部立柱','结构'),outdoor('campusFenceCorner','围栏转角立柱','结构'),
  outdoor('campusVehicleGate','园区双开车门','结构'),outdoor('campusPedestrianGate','园区单开人行门','结构'),
  outdoor('campusFenceBase','围栏混凝土基座','结构'),outdoor('campusGardenWall','庭院矮墙','结构'),
  outdoor('planterSquare','小方花坛','植被'),outdoor('planterShort','短条花坛','植被'),
  outdoor('planterLong','长条花坛','植被'),outdoor('planterLarge','大型矩形花坛','植被'),
  outdoor('planterTree','独立树池','植被'),outdoor('planterHigh','高型混凝土花坛','植被'),
  outdoor('broadleafTree','阔叶树','植被'),outdoor('gardenShrub','园区低矮灌木','植被'),
  outdoor('moveFence','移动围栏','结构'),outdoor('barrier','混凝土路障','结构'),outdoor('stationWall','站牌墙','结构'),
  outdoor('booth','岗亭','结构'),outdoor('gate','车辆道闸','结构'),outdoor('bump','减速带','结构'),
  outdoor('flag','旗杆','设施'),outdoor('bridge','架空管廊','结构'),outdoor('berm','土坡','植被'),
  outdoor('shed','遮棚','结构'),outdoor('bikeShed','自行车棚','结构'),outdoor('platform','装卸台','结构'),
  outdoor('tent','临时帐篷','结构'),
  studio('market_gondola_bay','双面货架','家具'),studio('market_staff_locker','员工储物柜','家具'),
  studio('market_upright_cooler_bay','立式冷柜','家具'),studio('market_produce_island','果蔬岛台','家具'),
  studio('market_kitchen_prep_sink','厨房洗涤台','家具'),studio('market_checkout_lane','收银台','家具'),
  studio('market_cash_register','收银机','设施'),studio('market_shopping_cart','购物车','设施'),
  studio('market_pallet_rack','工业托盘货架','家具'),studio('market_pallet_jack','手动搬运车','设施'),
  studio('market_packing_bench','打包工作台','家具'),studio('market_office_desk','办公桌','家具'),
  studio('market_office_chair','办公椅','家具'),studio('market_filing_cabinet','多层文件柜','家具'),
  studio('market_kitchen_shelving','厨具置物柜','家具'),studio('market_maintenance_bench','维修工作台','家具'),
  studio('market_security_console','安保监控台','设施'),studio('market_service_counter','客服柜台','家具'),
  studio('market_deli_case','熟食展示柜','家具'),
  studio('sector_lab_bench','实验工作台','家具'),studio('sector_dorm_bed','宿舍床','家具'),
  studio('sector_patient_cot','医疗床','家具'),studio('sector_broadcast_console','广播控制台','设施'),
  studio('sector_broadcast_rack','广播机柜','设施'),studio('sector_breaker_cabinet','配电柜','设施'),
  studio('sector_pump_unit','水泵机组','设施'),
  ...(Object.keys(containerSpecs) as ContainerKind[]).map((asset):MapModule=>
    ({id:'container-'+asset,asset,source:'container',name:containerSpecs[asset].name,category:'容器'})),
  {id:'container-register',asset:'market_cash_register',source:'studio',name:'可搜刮收银机',category:'容器'},
  ...sectorEditables.map((asset):MapModule=>({id:asset.id,asset,source:'sector',name:asset.name,
    category:asset.building?'结构':asset.solids[0].building?'家具':'设施'})),
];
export const moduleById=new Map(mapModules.map(module=>[module.id,module]));

export class MapModuleLibrary {
  constructor(private readonly assets:AssetFactory) {}
  private readonly studio=new StudioAssets();
  private readonly geometry={
    box:new T.BoxGeometry(),barrel:new T.CylinderGeometry(.5,.5,1,8),
    wedge:new T.CylinderGeometry(.5,.5,1,3),shard:new T.OctahedronGeometry(.5),cone:new T.CylinderGeometry(.16,.5,1,8),
    sandbag:sandbagGeometry(),hollowTube:hollowTubeGeometry(),campusGrid:campusGridGeometry(),
  };
  private readonly materials=new Map<number,T.MeshStandardMaterial>();
  private readonly prototypes=new Map<string,{root:T.Group;size:T.Vector3}>();

  private material(color:number) {
    let material=this.materials.get(color);
    if (!material) {
      material=new T.MeshStandardMaterial({color,flatShading:true,roughness:.94});
      this.materials.set(color,material);
    }
    return material;
  }

  private get(id:string,tint?:number) {
    const module=moduleById.get(id);
    if (!module) throw Error('未知模块 '+id);
    const key=id+':'+(tint??'');
    let prototype=this.prototypes.get(key);
    if (!prototype) {
      const root=module.source==='studio' ? this.studio.model(module.asset) :
        module.source==='container' ? this.assets.placedContainer(module.asset,false) :
        module.source==='sector' ? this.assets.sectorEditable(module.asset) : new T.Group();
      if (module.source==='outdoor') {
        const {parts}=assembleOutdoors([{kind:module.asset,x:0,z:0,quarter:0,scale:1,color:tint}]);
        for (const [shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0] of parts) {
          const mesh=new T.Mesh(this.geometry[shape],this.material(color));
          mesh.position.set(x,y,z);
          mesh.scale.set(w,h,d);
          mesh.rotation.set(rx,ry,rz);
          root.add(mesh);
        }
      }
      const size=new T.Box3().setFromObject(root).getSize(new T.Vector3());
      prototype={root,size};
      this.prototypes.set(key,prototype);
    }
    return prototype;
  }

  model(id:string,tint?:number) { return this.get(id,tint).root.clone(); }
  size(id:string) { return this.get(id).size.toArray() as [number,number,number]; }

  dispose() {
    this.studio.dispose();
    Object.values(this.geometry).forEach(geometry=>geometry.dispose());
    this.materials.forEach(material=>material.dispose());
    this.prototypes.clear();
  }
}
