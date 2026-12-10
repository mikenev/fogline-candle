import './style.css';
import { FoglineAudio } from './audio';
import { FoglineGame } from './game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui-layer') as HTMLElement;

const audio = new FoglineAudio();
const game = new FoglineGame(canvas, uiRoot, audio);
game.start();
