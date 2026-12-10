import './style.css';
import { FoglineGame } from './game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui-layer') as HTMLElement;

const game = new FoglineGame(canvas, uiRoot);
game.start();
