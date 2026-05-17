// ─────────────────────────────────────────────────────────────────────────────
// CHAPTER 1 DIALOGS DATA
// Данные диалогов всех миссий Главы 1.
// ─────────────────────────────────────────────────────────────────────────────
import { MissionDialogs } from '@app/shared/models/dialog.model';

// ─────────────────────────────────────────────────────────────────────────────
// ДИАЛОГИ МИССИЙ ГЛАВЫ 1
// Все диалоги всех миссий в одном месте — импортируются в соответствующих
// Mission компонентах: mission1.component.ts использует CHAPTER1_DIALOGS[1]
// ─────────────────────────────────────────────────────────────────────────────
export const CHAPTER1_DIALOGS: Record<number, MissionDialogs> = {

    // ── Миссия 1: "Первый след" ───────────────────────────────────────────────
    1: {
      intro: {
        id: 'ch1_m1_intro',
        context: 'mission_intro',
        skippable: true,
        lines: [
          {
            speakerId: 'oskar',
            speakerNameKey: 'character.oskar.name',
            textKey: 'dialog.ch1_m1.intro.oskar1',
            emotion: 'scared',
            side: 'right',
          },
          {
            speakerId: 'oskar',
            speakerNameKey: 'character.oskar.name',
            textKey: 'dialog.ch1_m1.intro.oskar2',
            emotion: 'worried',
            side: 'right',
          },
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m1.intro.murlok1',
            emotion: 'determined',
            side: 'left',
          },
        ],
      },
      outro: {
        id: 'ch1_m1_outro',
        context: 'mission_outro',
        skippable: true,
        lines: [
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m1.outro.murlok1',
            emotion: 'determined',
            side: 'left',
          },
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m1.outro.murlok2',
            emotion: 'ironic',
            side: 'left',
          },
        ],
      },
    },
  
    // ── Миссия 2: "Деревня теней" ────────────────────────────────────────────
    2: {
      intro: {
        id: 'ch1_m2_intro',
        context: 'mission_intro',
        skippable: true,
        lines: [
          {
            speakerId: 'narrator',
            speakerNameKey: 'character.narrator.name',
            textKey: 'dialog.ch1_m2.intro.narrator1',
            emotion: 'neutral',
            position: 'center',
          },
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m2.intro.murlok1',
            emotion: 'worried',
            side: 'left',
          },
        ],
      },
      outro: {
        id: 'ch1_m2_outro',
        context: 'mission_outro',
        skippable: true,
        lines: [
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m2.outro.murlok1',
            emotion: 'sad',
            side: 'left',
          },
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m2.outro.murlok2',
            emotion: 'determined',
            side: 'left',
          },
        ],
      },
      // Реплика во время боя — когда Мурлок находит дневник жителя
      inGame: {
        'diary_found': {
          id: 'ch1_m2_diary',
          context: 'in_game',
          skippable: true,
          lines: [
            {
              speakerId: 'narrator',
              speakerNameKey: 'character.narrator.name',
              textKey: 'dialog.ch1_m2.ingame.diary',
              emotion: 'neutral',
              position: 'top',
            },
          ],
        },
      },
    },
  
    // ── Миссия 3: "Корни тьмы" ───────────────────────────────────────────────
    3: {
      intro: {
        id: 'ch1_m3_intro',
        context: 'mission_intro',
        skippable: true,
        lines: [
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m3.intro.murlok1',
            emotion: 'worried',
            side: 'left',
          },
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m3.intro.murlok2',
            emotion: 'determined',
            side: 'left',
          },
        ],
      },
      outro: {
        id: 'ch1_m3_outro',
        context: 'mission_outro',
        skippable: true,
        lines: [
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m3.outro.murlok1',
            emotion: 'ironic',
            side: 'left',
          },
        ],
      },
      // Реплика при появлении мини-босса
      inGame: {
        'miniboss_spawn': {
          id: 'ch1_m3_miniboss',
          context: 'in_game',
          skippable: true,
          lines: [
            {
              speakerId: 'murlok',
              speakerNameKey: 'character.murlok.name',
              textKey: 'dialog.ch1_m3.ingame.miniboss',
              emotion: 'surprised',
              position: 'top',
              soundEffect: 'sfx/boss_roar',
            },
          ],
        },
      },
    },
  
    // ── Миссия 4: "Ловушка" ──────────────────────────────────────────────────
    4: {
      intro: {
        id: 'ch1_m4_intro',
        context: 'mission_intro',
        skippable: true,
        lines: [
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m4.intro.murlok1',
            emotion: 'neutral',
            side: 'left',
          },
          {
            speakerId: 'narrator',
            speakerNameKey: 'character.narrator.name',
            textKey: 'dialog.ch1_m4.intro.narrator1',
            emotion: 'neutral',
            position: 'center',
          },
        ],
      },
      outro: {
        id: 'ch1_m4_outro',
        context: 'mission_outro',
        skippable: true,
        lines: [
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m4.outro.murlok1',
            emotion: 'determined',
            side: 'left',
          },
        ],
      },
      // Реплика когда Мурлок находит алтарь
      inGame: {
        'altar_discovered': {
          id: 'ch1_m4_altar',
          context: 'in_game',
          skippable: true,
          lines: [
            {
              speakerId: 'murlok',
              speakerNameKey: 'character.murlok.name',
              textKey: 'dialog.ch1_m4.ingame.altar',
              emotion: 'surprised',
              position: 'top',
            },
          ],
        },
      },
    },
  
    // ── Миссия 5: "Алтарь силы" ──────────────────────────────────────────────
    5: {
      intro: {
        id: 'ch1_m5_intro',
        context: 'mission_intro',
        skippable: true,
        lines: [
          {
            speakerId: 'narrator',
            speakerNameKey: 'character.narrator.name',
            textKey: 'dialog.ch1_m5.intro.narrator1',
            emotion: 'neutral',
            position: 'center',
          },
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m5.intro.murlok1',
            emotion: 'determined',
            side: 'left',
          },
        ],
      },
      outro: {
        id: 'ch1_m5_outro',
        context: 'mission_outro',
        skippable: true,
        lines: [
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m5.outro.murlok1',
            emotion: 'determined',
            side: 'left',
          },
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m5.outro.murlok2',
            emotion: 'ironic',
            side: 'left',
          },
        ],
      },
      // Реплика при получении благословения
      inGame: {
        'blessing_received': {
          id: 'ch1_m5_blessing',
          context: 'in_game',
          skippable: true,
          lines: [
            {
              speakerId: 'narrator',
              speakerNameKey: 'character.narrator.name',
              textKey: 'dialog.ch1_m5.ingame.blessing',
              emotion: 'neutral',
              position: 'top',
            },
          ],
        },
      },
    },
  
    // ── Миссия 6: "Битва с Древним Стражем" ──────────────────────────────────
    6: {
      intro: {
        id: 'ch1_m6_intro',
        context: 'mission_intro',
        skippable: true,
        lines: [
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m6.intro.murlok1',
            emotion: 'determined',
            side: 'left',
          },
          {
            speakerId: 'ancient_guardian',
            speakerNameKey: 'character.ancient_guardian.name',
            textKey: 'dialog.ch1_m6.intro.guardian1',
            emotion: 'angry',
            side: 'right',
            soundEffect: 'sfx/boss_roar',
          },
        ],
      },
      outro: {
        id: 'ch1_m6_outro',
        context: 'mission_outro',
        skippable: true,
        lines: [
          {
            speakerId: 'narrator',
            speakerNameKey: 'character.narrator.name',
            textKey: 'dialog.ch1_m6.outro.narrator1',
            emotion: 'neutral',
            position: 'center',
          },
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m6.outro.murlok1',
            emotion: 'sad',
            side: 'left',
          },
          {
            speakerId: 'murlok',
            speakerNameKey: 'character.murlok.name',
            textKey: 'dialog.ch1_m6.outro.murlok2',
            emotion: 'ironic',
            side: 'left',
          },
        ],
      },
      // Реплики при смене фаз босса
      inGame: {
        'boss_phase2': {
          id: 'ch1_m6_phase2',
          context: 'in_game',
          skippable: true,
          lines: [
            {
              speakerId: 'ancient_guardian',
              speakerNameKey: 'character.ancient_guardian.name',
              textKey: 'dialog.ch1_m6.ingame.phase2',
              emotion: 'angry',
              position: 'top',
              soundEffect: 'sfx/boss_roar',
            },
          ],
        },
        'boss_phase3': {
          id: 'ch1_m6_phase3',
          context: 'in_game',
          skippable: true,
          lines: [
            {
              speakerId: 'ancient_guardian',
              speakerNameKey: 'character.ancient_guardian.name',
              textKey: 'dialog.ch1_m6.ingame.phase3',
              emotion: 'angry',
              position: 'top',
              soundEffect: 'sfx/boss_roar',
            },
            {
              speakerId: 'murlok',
              speakerNameKey: 'character.murlok.name',
              textKey: 'dialog.ch1_m6.ingame.murlok_phase3',
              emotion: 'determined',
              position: 'top',
            },
          ],
        },
      },
    },
  };