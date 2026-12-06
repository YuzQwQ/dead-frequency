/* 物品图标：由 scripts/build-item-icons.mjs 从模型直接渲染，透明背景 PNG。
   这里静态 import 而不是运行时拼路径，是为了让离线单文件构建能内联成 base64——
   vite 的 assetsInlineLimit 只作用于构建期已知的静态引用。 */
import k9 from '../assets/icons/k9.png';
import ar56 from '../assets/icons/ar56.png';
import g36c from '../assets/icons/g36c.png';
import akm from '../assets/icons/akm.png';
import sks from '../assets/icons/sks.png';
import mp5 from '../assets/icons/mp5.png';
import uzi from '../assets/icons/uzi.png';
import scar from '../assets/icons/scar.png';
import mk47 from '../assets/icons/mk47.png';
import p12 from '../assets/icons/p12.png';
import med02 from '../assets/icons/med02.png';
import med03 from '../assets/icons/med03.png';
import relay from '../assets/icons/relay.png';
import elec01 from '../assets/icons/elec01.png';
import elec03 from '../assets/icons/elec03.png';
import elec02 from '../assets/icons/elec02.png';
import board from '../assets/icons/board.png';
import copper from '../assets/icons/copper.png';
import ind02 from '../assets/icons/ind02.png';
import ind03 from '../assets/icons/ind03.png';
import tape from '../assets/icons/tape.png';
import intel from '../assets/icons/intel.png';
import stationDutyRecord from '../assets/icons/station_duty_record.png';
import life02 from '../assets/icons/life02.png';
import art03 from '../assets/icons/art03.png';
import mil06 from '../assets/icons/mil06.png';
import life01 from '../assets/icons/life01.png';
import life06 from '../assets/icons/life06.png';
import life03 from '../assets/icons/life03.png';
import life08 from '../assets/icons/life08.png';
import life11 from '../assets/icons/life11.png';
import life33 from '../assets/icons/life33.png';
import crystal from '../assets/icons/crystal.png';
import core from '../assets/icons/core.png';
import ammo9 from '../assets/icons/9mm.png';
import ammo556 from '../assets/icons/556.png';
import ammo762sp from '../assets/icons/762x39sp.png';
import ammo12 from '../assets/icons/12g.png';
import vest from '../assets/icons/vest.png';
import plate from '../assets/icons/plate.png';
import bandage from '../assets/icons/bandage.png';
import medkit from '../assets/icons/medkit.png';
import medkitBlue from '../assets/icons/medkit_blue.png';
import medkitPurple from '../assets/icons/medkit_purple.png';
import helmetLight from '../assets/icons/helmetLight.png';
import helmetHeavy from '../assets/icons/helmetHeavy.png';
import knitCap from '../assets/icons/knitCap.png';
import workCap from '../assets/icons/workCap.png';
import headsetScout from '../assets/icons/headsetScout.png';
import headsetQuiet from '../assets/icons/headsetQuiet.png';
import rigLight from '../assets/icons/rigLight.png';
import rigStandard from '../assets/icons/rigStandard.png';
import rigUtility from '../assets/icons/rigUtility.png';
import packSmall from '../assets/icons/packSmall.png';
import packTactical from '../assets/icons/packTactical.png';
import packLegacy from '../assets/icons/packLegacy.png';
import med06 from '../assets/icons/med06.png';
import life04 from '../assets/icons/life04.png';
import elec05 from '../assets/icons/elec05.png';
import ind01 from '../assets/icons/ind01.png';
import antiq02 from '../assets/icons/antiq02.png';
import mil02 from '../assets/icons/mil02.png';
import intel06 from '../assets/icons/intel06.png';
import occ14 from '../assets/icons/occ14.png';
import odd02 from '../assets/icons/odd02.png';
import lux02 from '../assets/icons/lux02.png';
import sewHead from '../assets/icons/sewHead.png';
import typewriter from '../assets/icons/typewriter.png';
import valveBlock from '../assets/icons/valveBlock.png';
import gyro from '../assets/icons/gyro.png';
import diffEngine from '../assets/icons/diffEngine.png';
import vcr from '../assets/icons/vcr.png';
import datalogger from '../assets/icons/datalogger.png';
import signalAnalyzer from '../assets/icons/signalAnalyzer.png';
import ecg from '../assets/icons/ecg.png';
import heartValve from '../assets/icons/heartValve.png';
import heartSpecimen from '../assets/icons/heartSpecimen.png';
import signalLamp from '../assets/icons/signalLamp.png';
import nvg from '../assets/icons/nvg.png';
import thermal from '../assets/icons/thermal.png';
import cipherMachine from '../assets/icons/cipherMachine.png';
import surveyReport from '../assets/icons/surveyReport.png';
import preLockLog from '../assets/icons/preLockLog.png';
import mask from '../assets/icons/mask.png';
import musicBox from '../assets/icons/musicBox.png';
import waxSeal from '../assets/icons/waxSeal.png';
import scryingMirror from '../assets/icons/scryingMirror.png';
import codex from '../assets/icons/codex.png';
import hourglass from '../assets/icons/hourglass.png';
import microscope from '../assets/icons/microscope.png';
import ballscrew from '../assets/icons/ballscrew.png';
import wireReel from '../assets/icons/wireReel.png';
import odd15 from '../assets/icons/odd15.png';
import marketStockKey from '../assets/icons/marketStockKey.png';
import managerCollectionKey from '../assets/icons/managerCollectionKey.png';
import packPatrol from '../assets/icons/packPatrol.png';
import packExpedition from '../assets/icons/packExpedition.png';
import rigTactical from '../assets/icons/rigTactical.png';
import directorBadge from '../assets/icons/director_badge.png';
import directorReceiver from '../assets/icons/director_receiver.png';
import junkCase from '../assets/icons/junkCase.png';
import ammoCase from '../assets/icons/ammoCase.png';
import documentBag from '../assets/icons/documentBag.png';
import secureAtom from '../assets/icons/secureAtom.png';
import secureBrick from '../assets/icons/secureBrick.png';
import matAngleSteel from '../assets/icons/mat_angle_steel.png';
import matFasteners from '../assets/icons/mat_fasteners.png';
import matCanvas from '../assets/icons/mat_canvas.png';
import matMedicalSupplies from '../assets/icons/mat_medical_supplies.png';
import matMotor from '../assets/icons/mat_motor.png';
import toolRepairKit from '../assets/icons/tool_repair_kit.png';
import rationStock from '../assets/icons/loot_ration_stock.png';
import hideoutRation from '../assets/icons/hideout_ration.png';
import charmThiefHand from '../assets/icons/charm_thief_hand.png';
import charmRestlessHeart from '../assets/icons/charm_restless_heart.png';
import charmCravenTail from '../assets/icons/charm_craven_tail.png';
import charmBorrowedLung from '../assets/icons/charm_borrowed_lung.png';
import charmBurdenStone from '../assets/icons/charm_burden_stone.png';
import charmBloodLeech from '../assets/icons/charm_blood_leech.png';
import charmSleeplessEye from '../assets/icons/charm_sleepless_eye.png';
import charmScapegoat from '../assets/icons/charm_scapegoat.png';
import charmMolt from '../assets/icons/charm_molt.png';
import charmSilentTongue from '../assets/icons/charm_silent_tongue.png';
import charmGlutSac from '../assets/icons/charm_glut_sac.png';

export const itemIcons:Readonly<Record<string,string>> = {
  junkCase,ammoCase,documentBag,secureAtom,secureBrick,
  k9, ar56, g36c, p12, akm, sks, scar, mk47, mp5, uzi, med02, med03, relay, elec01, elec03, elec02, board, copper, ind02, ind03,
  tape, intel, station_duty_record:stationDutyRecord, life02, art03, mil06, life01, life06, life03, life08, life11, life33, crystal, core,
  vest, plate, bandage, medkit,medkit_blue:medkitBlue,medkit_purple:medkitPurple,
  helmetLight, helmetHeavy, knitCap, workCap, headsetScout, headsetQuiet,
  rigLight, rigStandard, rigUtility, rigTactical, packSmall, packTactical, packLegacy, packPatrol, packExpedition,
  med06, life04, elec05, ind01, antiq02, mil02, intel06, occ14, odd02, lux02,
  sewHead, typewriter, valveBlock, gyro, diffEngine, vcr, datalogger, signalAnalyzer, ecg, heartValve, heartSpecimen, signalLamp, nvg, thermal, cipherMachine, surveyReport, preLockLog, mask, musicBox, waxSeal, scryingMirror, codex, hourglass,
  microscope, ballscrew, wireReel, odd15, marketStockKey, managerCollectionKey,
  director_badge:directorBadge,director_receiver:directorReceiver,
  mat_angle_steel:matAngleSteel, mat_fasteners:matFasteners, mat_canvas:matCanvas,
  mat_medical_supplies:matMedicalSupplies, mat_motor:matMotor, tool_repair_kit:toolRepairKit,
  loot_ration_stock:rationStock, hideout_ration:hideoutRation,
  charm_thief_hand:charmThiefHand, charm_restless_heart:charmRestlessHeart,
  charm_craven_tail:charmCravenTail, charm_borrowed_lung:charmBorrowedLung,
  charm_burden_stone:charmBurdenStone, charm_blood_leech:charmBloodLeech, charm_sleepless_eye:charmSleeplessEye,
  charm_scapegoat:charmScapegoat, charm_molt:charmMolt, charm_silent_tongue:charmSilentTongue,
  charm_glut_sac:charmGlutSac,
};

/* 没有图标就退回代号，界面不会出现空洞 */
const extraIcons=import.meta.glob<string>(['../assets/icons/*_test_*.png','../assets/icons/optic_*.png','../assets/icons/muzzle_*.png','../assets/icons/handguard_*_modular.png','../assets/icons/foregrip_*.png','../assets/icons/reargrip_*.png','../assets/icons/stock_*.png','../assets/icons/loot_*.png','../assets/icons/ammo_*.png',
  '../assets/icons/armor_*.png','../assets/icons/helmet_*.png','../assets/icons/throwable_*.png','../assets/icons/med_*.png','../assets/icons/skin_*.png',
  '../assets/icons/aks74u.png','../assets/icons/ak12.png','../assets/icons/nl545gp.png',
  '../assets/icons/fal.png','../assets/icons/scarh.png','../assets/icons/ak308.png',
  '../assets/icons/aug.png','../assets/icons/hk416.png','../assets/icons/s12k*.png','../assets/icons/shotgun_*.png',
  '../assets/icons/mosin.png','../assets/icons/sv98.png','../assets/icons/svd.png'],{eager:true,query:'?url',import:'default'});
export function itemIcon(id:string):string | undefined {
  const direct=itemIcons[id]??extraIcons[`../assets/icons/${id}.png`];
  if (direct) return direct;
  if (isAmmo(id)) {
    const caliber=ammunition[id].caliber;
    return caliber==='556x45'?ammo556:caliber==='9x19'?ammo9:caliber==='12x70'?ammo12:ammo762sp;
  }
  const armor=armorDefinition(id);
  if (armor) return armor.slot==='helmet'?(armor.level>=2?helmetHeavy:helmetLight):(armor.level>=3?plate:vest);
}
import { ammunition, armorDefinition, isAmmo } from './ballistics-data.ts';
