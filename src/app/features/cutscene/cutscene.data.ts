// ─────────────────────────────────────────────────────────────────────────────
// CUTSCENE DATA
// Данные всех кат-сцен игры.
// ─────────────────────────────────────────────────────────────────────────────
import { Cutscene } from '../../shared/models/dialog.model';

// ─────────────────────────────────────────────────────────────────────────────
// РЕЕСТР КАТ-СЦЕН ИГРЫ
// Все кат-сцены определены здесь — CutsceneComponent получает id и ищет здесь
// ─────────────────────────────────────────────────────────────────────────────
export const CUTSCENES: Record<string, Cutscene> = {

    // ── Вступительная кат-сцена (показывается новому игроку из MainMenu) ──────
    'intro': {
      id: 'intro',
      titleKey: 'cutscene.intro.title',
      autoPlay: true,
      autoPlayIntervalMs: 4000,
      skippable: true,
      background: 'loading_bg',
      music: 'main_menu_theme',
      lines: [
        {
          speakerId: 'narrator',
          speakerNameKey: 'character.narrator.name',
          textKey: 'cutscene.intro.line1',
          emotion: 'neutral',
          position: 'center',
        },
        {
          speakerId: 'narrator',
          speakerNameKey: 'character.narrator.name',
          textKey: 'cutscene.intro.line2',
          emotion: 'neutral',
          position: 'center',
        },
        {
          speakerId: 'narrator',
          speakerNameKey: 'character.narrator.name',
          textKey: 'cutscene.intro.line3',
          emotion: 'neutral',
          position: 'center',
        },
        {
          speakerId: 'murlok',
          speakerNameKey: 'character.murlok.name',
          textKey: 'cutscene.intro.murlok_line',
          emotion: 'determined',
          position: 'bottom',
        },
      ],
      onComplete: {
        type: 'navigate_to_chapter',
        chapterId: 1,
      },
    },
  
    // ── Финальная кат-сцена Главы 1 (после победы над Древним Стражем) ────────
    'chapter1_end': {
      id: 'chapter1_end',
      titleKey: 'cutscene.chapter1_end.title',
      autoPlay: false,
      skippable: true,
      background: 'chapter1/arena_forest_edge',
      music: 'victory_fanfare',
      lines: [
        {
          speakerId: 'narrator',
          speakerNameKey: 'character.narrator.name',
          textKey: 'cutscene.chapter1_end.line1',
          emotion: 'neutral',
          position: 'center',
        },
        {
          speakerId: 'oskar',
          speakerNameKey: 'character.oskar.name',
          textKey: 'cutscene.chapter1_end.oskar_line1',
          emotion: 'happy',
          position: 'bottom',
          side: 'right',
        },
        {
          speakerId: 'murlok',
          speakerNameKey: 'character.murlok.name',
          textKey: 'cutscene.chapter1_end.murlok_line1',
          emotion: 'ironic',
          position: 'bottom',
          side: 'left',
        },
      ],
      onComplete: {
        type: 'unlock_chapter',
        chapterId: 2,
      },
    },
  };
  