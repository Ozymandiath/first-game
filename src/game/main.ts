import { Boot } from './scenes/Boot';
import { GameOver } from './scenes/GameOver';
import { Game as MainGame } from './scenes/Game';
import { AUTO, Game, Scale } from 'phaser';
import { Preloader } from './scenes/Preloader';
import { Mission1Scene } from './scenes/chapter1/Mission1Scene';
import { Mission2Scene } from './scenes/chapter1/Mission2Scene';
import { Mission3Scene } from './scenes/chapter1/Mission3Scene';
import { Mission4Scene } from './scenes/chapter1/Mission4Scene';
import { Mission5Scene } from './scenes/chapter1/Mission5Scene';
import { Mission6BossScene } from './scenes/chapter1/Mission6BossScene';
import { Chapter1Preloader } from './scenes/chapter1/Chapter1Preloader';

const config: Phaser.Types.Core.GameConfig = {
    type: AUTO,
    width: 1024,
    height: 768,
    parent: 'game-container',
    backgroundColor: '#0f172a',
    physics: {
        default: 'arcade',
        arcade: {
            debug: false
        }
    },
    scale: {
        mode: Scale.FIT,
        autoCenter: Scale.CENTER_BOTH,
        width: 1024,
        height: 768,
    },
    scene: [
        Boot,
        Preloader,
        MainGame,
        Chapter1Preloader,
        Mission1Scene,
        Mission2Scene,
        Mission3Scene,
        Mission4Scene,
        Mission5Scene,
        Mission6BossScene,
        GameOver
    ]
};

const StartGame = (parent: string) => {
    const game = new Game({ ...config, parent });

    const refreshScale = (): void => {
        game.scale.refresh();
    };
    window.addEventListener('resize', refreshScale);
    window.addEventListener('orientationchange', refreshScale);
    game.events.once('destroy', () => {
        window.removeEventListener('resize', refreshScale);
        window.removeEventListener('orientationchange', refreshScale);
    });

    return game;
};

export default StartGame;
