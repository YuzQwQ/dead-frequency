import camoCity from './skins/camo-city.png?url';
import redTiger from './skins/red-tiger.svg?url';
import desert from './skins/desert.svg?url';
import woodland from './skins/woodland.svg?url';
import iceShards from './skins/ice-shards.svg?url';
import violetProtocol from './skins/violet-protocol.svg?url';
import candyRiot from './skins/candy-riot.svg?url';
import { skinArtSources } from './skins.ts';

/* 贴图 URL 单独放在浏览器入口里注册：skins.ts 只留纯数据，
   否则 Node 侧测试导入 assets.ts 时会因为 .png 无法解析而挂掉。 */
Object.assign(skinArtSources,{city:camoCity,'red-tiger':redTiger,desert,woodland,'ice-shards':iceShards,'violet-protocol':violetProtocol,'candy-riot':candyRiot});
