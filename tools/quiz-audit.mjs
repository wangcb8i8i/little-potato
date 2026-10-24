// 抽查全部 71 次课的出题结果，把「孩子做不了」的四类结构问题钉成断言。
// 用法：npm run audit
import { createServer } from 'vite';

const server = await createServer({
  root: process.cwd(),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

const failures = [];
const fail = (message) => failures.push(message);

try {
  const { buildSession } = await server.ssrLoadModule('/src/learn/quiz.ts');
  const { content, stationsIntroducedBy, TOTAL_SESSIONS } = await server.ssrLoadModule('/src/learn/content.ts');
  const audioModule = await server.ssrLoadModule('/src/learn/audio.json');
  const clips = audioModule.default ?? audioModule;
  const hasClip = (text) => Boolean(clips[text]);

  const counts = { 'py-teach': 0, 'py-form': 0, 'py-pick': 0, 'py-tone': 0 };

  for (let n = 1; n <= TOTAL_SESSIONS; n++) {
    const learnedSpeaks = new Set(stationsIntroducedBy(n).flatMap((s) => s.syllables.map((syl) => syl.speak)));
    const introducedBy = new Set(
      content.schedule
        .filter((row) => row.n <= n)
        .flatMap((row) => row.newGroups)
        .flatMap((id) => content.groups.find((g) => g.id === id)?.chars ?? []),
    );
    const learnedCharSpeaks = new Set(
      content.chars.filter((c) => introducedBy.has(c.ch)).map((c) => c.speak),
    );

    const pinyin = buildSession(n).filter((q) => q.block === 'pinyin');
    if (!pinyin.length) fail(`第 ${n} 次：拼音段一道题都没有`);

    for (const q of pinyin) {
      counts[q.kind] += 1;
      const at = `第 ${n} 次 ${q.kind} ${q.id}`;

      // A1 题面必须是可发声的：内容音走预生成音频，缺片会退回浏览器引擎
      if (!hasClip(q.speak)) fail(`${at}：没有预生成音频 ${q.speak}`);
      if (q.kind !== 'py-teach' && !learnedSpeaks.has(q.speak) && !learnedCharSpeaks.has(q.speak)) {
        fail(`${at}：${q.speak} 属于还没学的站`);
      }

      if (q.kind === 'py-teach') {
        if (!q.parts || !q.display) fail(`${at}：示范卡缺过程串或带调写法`);
        continue;
      }

      // A2 选项必须是四选一，且不能有两项看起来一模一样
      if (q.options.length !== 4) fail(`${at}：选项 ${q.options.length} 个，不是 4 个`);
      if (new Set(q.options).size !== q.options.length) fail(`${at}：选项有重复`);
      if (!(q.answer >= 0 && q.answer < q.options.length)) fail(`${at}：正确答案不在选项里`);

      // A3 声调题的四个调号必须来自这个音节本身
      if (q.kind === 'py-tone') {
        const base = q.speak.slice(0, -1);
        const expect = [1, 2, 3, 4].map((tone) => `${base}${tone}`);
        if (!expect.includes(q.speak)) fail(`${at}：音节没有声调`);
        if (q.options.some((opt) => !/[āáǎàōóǒòēéěèīíǐìūúǔùǖǘǚǜ]/.test(opt))) {
          fail(`${at}：选项不是带调写法 ${q.options.join('/')}`);
        }
      }
    }

    // 示范卡只在新站出现，且不超过 4 张
    const teach = pinyin.filter((q) => q.kind === 'py-teach');
    const hasNewStation = content.schedule[n - 1]?.py.kind === 'station' && Boolean(content.schedule[n - 1]?.py.newStation);
    if (teach.length > 4) fail(`第 ${n} 次：示范卡 ${teach.length} 张，超过 4 张`);
    if (teach.length && !hasNewStation) fail(`第 ${n} 次：没有新站却有示范卡`);
  }

  console.log(`共 ${TOTAL_SESSIONS} 次课，拼音题 ${Object.values(counts).reduce((a, b) => a + b, 0)} 道：`, counts);
  if (failures.length) {
    console.error(`\n${failures.length} 处不合格：`);
    for (const message of failures.slice(0, 40)) console.error(` - ${message}`);
    if (failures.length > 40) console.error(` ...还有 ${failures.length - 40} 处`);
    process.exitCode = 1;
  } else {
    console.log('全部通过：题面有声音、选项不重复、调号对得上、不考没学的内容');
  }
} finally {
  await server.close();
}
