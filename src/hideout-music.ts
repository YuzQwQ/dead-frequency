import afterTheEbb from './audio/bgm_base.ogg?url';
import noOneAnswers from './audio/bgm_no_one_answers.ogg?url';
import beyondTheGrey from './audio/bgm_beyond_the_grey.ogg?url';
import businessAsUsual from './audio/bgm_business_as_usual.ogg?url';

type Scene='hideout'|'shop';
const playlist=[afterTheEbb,noOneAnswers,beyondTheGrey];
const MUSIC_GAIN=.36;

export class HideoutMusic {
  private scene:Scene|null=null;
  private activated=false;
  private volume=.55;
  private track=0;
  private players:Partial<Record<Scene,HTMLAudioElement>>={};

  setScene(scene:Scene|null) {
    if (this.scene===scene) return;
    if (this.scene) this.players[this.scene]?.pause();
    this.scene=scene;
    this.play();
  }

  wake() {
    this.activated=true;
    this.play();
  }

  setVolume(volume:number) {
    this.volume=volume;
    for (const player of Object.values(this.players)) player.volume=volume*MUSIC_GAIN;
  }

  dispose() {
    this.setScene(null);
    for (const player of Object.values(this.players)) {
      player.removeAttribute('src');
      player.load();
    }
    this.players={};
  }

  private play() {
    const scene=this.scene;
    if (!scene||!this.activated) return;
    const player=this.players[scene]??this.createPlayer(scene);
    if (player.paused) void player.play().catch(()=>{});
  }

  private createPlayer(scene:Scene) {
    const player=this.players[scene]=document.createElement('audio');
    player.preload='none';
    player.volume=this.volume*MUSIC_GAIN;
    player.loop=scene==='shop';
    player.src=scene==='shop'?businessAsUsual:playlist[this.track];
    if (scene==='hideout') player.addEventListener('ended',()=>{
      this.track=(this.track+1)%playlist.length;
      player.src=playlist[this.track];
      this.play();
    });
    return player;
  }
}
