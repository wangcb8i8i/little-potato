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
  const { content, stationsIntroducedBy, TOTAL_SESSIONS, phaseFor } = await server.ssrLoadModule(
    '/src/learn/content.ts',
  );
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

    // 站牌报题量的台词是枚举出来的，超过枚举上限就会退回浏览器引擎
    for (const block of ['math', 'pinyin', 'char']) {
      const count = buildSession(n).filter((q) => q.block === block).length;
      if (count > 30) fail(`第 ${n} 次 ${block}：${count} 题，超过语音枚举上限 30`);
    }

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

  // 重做换题面、不换知识点：第二遍的题必须是同一批字、同一个站、同一组新算式，且不再摆演示卡
  const SECOND = { math: 2, pinyin: 2, char: 2 };
  const isTeach = (q) => q.kind === 'py-teach' || q.kind === 'char-teach';
  const byBlock = (list, block) => list.filter((q) => q.block === block);
  const judged = (list) => list.filter((q) => !isTeach(q));
  const charTargets = (list) =>
    judged(list)
      .filter((q) => q.kind === 'char-sound' || q.kind === 'char-icon')
      .map((q) => q.char)
      .sort()
      .join('');
  const mathKey = (q) => `${q.a}${q.op}${q.b}`;
  const kinds = (list) => judged(byBlock(list, 'pinyin')).map((q) => q.kind).join(',');

  for (let n = 1; n <= TOTAL_SESSIONS; n++) {
    const first = buildSession(n);
    const second = buildSession(n, [], undefined, SECOND);

    for (const block of ['math', 'pinyin', 'char']) {
      const [a, b] = [judged(byBlock(first, block)), judged(byBlock(second, block))];
      if (a.length !== b.length) {
        fail(`第 ${n} 次 ${block}：第二遍 ${b.length} 道判分题，与第一遍 ${a.length} 道不一致`);
      }
      if (JSON.stringify(a) === JSON.stringify(b)) {
        fail(`第 ${n} 次 ${block}：第二遍与第一遍一模一样，重做等于背答案`);
      }
      // 演示卡只在第一遍：重做时再摆一遍，就是白白占掉复做题的开头
      const teachFirst = byBlock(first, block).filter(isTeach).length;
      const teachSecond = byBlock(second, block).filter(isTeach).length;
      if (teachSecond !== 0) fail(`第 ${n} 次 ${block}：第二遍又摆了 ${teachSecond} 张演示卡`);
      if (block === 'pinyin' && teachFirst > 4) fail(`第 ${n} 次 ${block}：演示卡 ${teachFirst} 张，超过 4 张`);
    }

    if (charTargets(first) !== charTargets(second)) {
      fail(`第 ${n} 次 char：第二遍考的字与第一遍不是同一批`);
    }

    const phase = phaseFor(n);
    const node = content.arithmetic.nodes.find((item) => item.id === phase.id);
    const offset = (n - phase.start) * 6;
    const fresh = (node?.problems ?? []).slice(offset, offset + 6).map(mathKey);
    const inFirst = new Set(byBlock(first, 'math').map(mathKey));
    const inSecond = new Set(byBlock(second, 'math').map(mathKey));
    for (const key of fresh) {
      if (!inFirst.has(key) || !inSecond.has(key)) {
        fail(`第 ${n} 次 math：当天的新算式 ${key} 没有两遍都出`);
      }
    }

    if (kinds(first) !== kinds(second)) fail(`第 ${n} 次 pinyin：第二遍的题型序列变了`);
  }

  // 语音覆盖：代码里写死的台词与内容里的读音都得有预生成音频，
  // 缺一条就会退回浏览器引擎，换一把完全不同的嗓子。
  const { readdirSync, readFileSync } = await import('node:fs');
  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? walk(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`],
    );
  const speechCall = /(?:playOrSpeak|queueSpeak|sayQuestion)\(\s*'([^']+)'/g;
  const speechList = /(?:playOrSpeak|queueSpeak|sayQuestion|playSequence|queueSequence)\(\s*\[([^\]]*)\]/g;
  const quoted = /'([^']+)'/g;
  const dynamic = [];
  for (const file of walk('src').filter((path) => /\.(ts|tsx)$/.test(path))) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(speechCall)) {
      if (!hasClip(match[1])) fail(`语音覆盖：${file} 里的「${match[1]}」没有预生成音频`);
    }
    for (const match of source.matchAll(speechList)) {
      for (const inner of match[1].matchAll(quoted)) {
        if (!hasClip(inner[1])) fail(`语音覆盖：${file} 里的「${inner[1]}」没有预生成音频`);
      }
    }
    for (const match of source.matchAll(/(?:playOrSpeak|queueSpeak|sayQuestion)\(\s*`([^`]+)`/g)) {
      dynamic.push(`${file}: ${match[1]}`);
    }
  }
  for (const ch of content.chars) {
    if (!hasClip(ch.speak)) fail(`语音覆盖：识字「${ch.ch}」的读音 ${ch.speak} 没有预生成音频`);
  }
  if (dynamic.length) console.log(`动态拼出来的台词（生成器需枚举到，共 ${dynamic.length} 处）：\n${dynamic.join('\n')}`);

  console.log(`共 ${TOTAL_SESSIONS} 次课，拼音题 ${Object.values(counts).reduce((a, b) => a + b, 0)} 道：`, counts);
  if (failures.length) {
    console.error(`\n${failures.length} 处不合格：`);
    for (const message of failures.slice(0, 40)) console.error(` - ${message}`);
    if (failures.length > 40) console.error(` ...还有 ${failures.length - 40} 处`);
    process.exitCode = 1;
  } else {
    console.log('全部通过：题面有声音、选项不重复、调号对得上、不考没学的内容、重做换题不换知识点、台词都有音频');
  }
} finally {
  await server.close();
}
