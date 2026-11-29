(function () {
  'use strict';
  const copy = value => JSON.parse(JSON.stringify(value));
  const presetOld = {
    temperature: 0.85, top_p: 0.95, openai_max_tokens: 2048,
    prompts: [
      { identifier: 'main', name: '叙事风格', role: 'system', content: '你是一位细腻的故事讲述者。\n用动作和对话推动情节。\n每次回复控制在 300 字以内。' },
      { identifier: 'dialogue', name: '对话规则', role: 'system', content: '保持角色说话方式一致。\n不要替用户决定行动。' },
      { identifier: 'setting', name: '场景描写', role: 'system', content: '适度描写环境，避免重复。' },
      { identifier: 'legacy', name: '旧版格式约定', role: 'system', content: '每段开头添加星号。' }
    ],
    prompt_order: [{ character_id: 100001, order: [{ identifier: 'main', enabled: true }, { identifier: 'dialogue', enabled: true }, { identifier: 'setting', enabled: false }, { identifier: 'legacy', enabled: true }] }]
  };
  const presetNew = copy(presetOld);
  presetNew.temperature = 0.7;
  presetNew.openai_max_tokens = 4096;
  presetNew.prompts[0].content = '你是一位细腻的故事讲述者。\n用动作、对话和细节推动情节。\n为用户留出回应和选择的空间。\n每次回复控制在 500 字以内。';
  presetNew.prompts = [presetNew.prompts[1], presetNew.prompts[0], presetNew.prompts[2], { identifier: 'continuity', name: '情节连续性', role: 'system', content: '记住已经发生的事。\n人物不知道未曾见证的信息。' }];
  presetNew.prompt_order[0].order = [{ identifier: 'main', enabled: true }, { identifier: 'setting', enabled: true }, { identifier: 'dialogue', enabled: true }, { identifier: 'continuity', enabled: true }];
  const worldOld = {
    name: '雾港见闻', description: '用于演示的原创世界书',
    entries: {
      0: { uid: 0, comment: '雾港', key: ['雾港', '港口'], content: '雾港常年被海雾笼罩。\n午夜后渡船停止运营。', order: 100, disable: false, constant: false },
      1: { uid: 1, comment: '旧灯塔', key: ['灯塔'], content: '旧灯塔位于北岸，塔顶的灯已熄灭多年。', order: 90, disable: false, constant: false },
      2: { uid: 2, comment: '潮汐节', key: ['潮汐节'], content: '每年秋天的第三个满月举行潮汐节。', order: 80, disable: false, constant: false }
    }
  };
  const worldNew = copy(worldOld);
  worldNew.entries = {
    8: { ...copy(worldOld.entries[1]), uid: 8, key: ['灯塔', '守塔人'], content: '旧灯塔位于北岸。\n最近，塔顶每晚都会亮起一盏蓝灯。', order: 95 },
    0: copy(worldOld.entries[0]),
    3: { uid: 3, comment: '守塔人', key: ['守塔人', '林舟'], content: '林舟在雾港长大，负责修复旧灯塔。\n他随身携带一本不能沾水的航海日志。', order: 85, disable: false, constant: false }
  };
  globalThis.PresetDiffDemo = {
    preset: { left: { data: presetOld, name: '叙事预设_v1.json' }, right: { data: presetNew, name: '叙事预设_v2.json' } },
    lorebook: { left: { data: worldOld, name: '雾港见闻_v1.json' }, right: { data: worldNew, name: '雾港见闻_v2.json' } }
  };
})();
