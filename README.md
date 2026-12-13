# 小土豆

幼小衔接（5–7 岁）用的学习应用。一个单页站点，四科：**拼音 / 识字 / 算术 / 英语**，
一共 95 关。孩子在屏幕上听、看、点、拼、写，错了有一句「差在哪」，走完还有一页词要读。

没有账号、没有后端、没有联网——所有内容和音频都随代码走。

## 跑起来

```bash
npm install
npm run dev            # http://localhost:5173
```

Node 需要 `^20.19.0 || >=22.12.0`（Vite 8 的要求）。

手机上打开同一个页面：`npm run dev -- --host`，然后用局域网地址访问；
想省掉手敲 IP，可以 `node tools/qr.mjs http://192.168.x.x:5173` 把地址画成二维码。

## 命令

| 命令 | 作用 |
|---|---|
| `npm run dev` | 起开发服务器（5173） |
| `npm run build` | `tsc --noEmit` + `vite build` → `dist/` |
| `npm run preview` | 预览 `dist/` |
| `npm run verify` | 内容自检 145 项：数据契约 + 判定内核 |
| `npm run audio` | 预生成朗读音频（联网 + 需要 `ffmpeg`） |
| `npm run pages` | 生成每关的「一页词」→ `src/learn/data/pages.json` |
| `npm run content` | 生成 `chars / families / syllables.json` |
| `npm run font` | 生成字形子集（需要 `python3` + `fonttools` `brotli`） |

另外两个脚本没挂 npm script，直接跑：

```bash
node tools/build-math.mjs          # 算术题池 → mathPool.json
node tools/build-char-levels.mjs   # 识字关卡 → charLevels / compose / words.json
```

### 关于这几个生成脚本

入库的是**生成结果**（`src/learn/data/*.json`、`public/audio/*.m4a`、字体子集），
**原始输入不入库**——教材识字表、拼音表、IDS 拆字表、源字体都在 `.scratch/` 下，是本地素材。

所以：clone 下来可以 `dev` / `build` / `verify`，但 `content` / `char-levels` / `audio` / `font`
这几步需要自己补齐输入，不是开箱即用的。`verify` 断言的是「入库的数据自洽」，不依赖那些原始输入。

## 内容规模

| | |
|---|---|
| 拼音 | 8 关（拼读起步 / 标调 / 复韵母 / 鼻韵母 / 三拼 / 听清它 / 一个音几个字 / 注音） |
| 识字 | 72 关，字表 689 字 / 279 音节 / 687 词；每关教 3 个字 × 2 个词（216 字 / 432 词，每个词配一句意思） |
| 算术 | 6 关，题池 481 题（进位退位、凑十、数位、应用题）；退位减每趟先摆一屏「平十 / 破十」两条路（20 以内与 100 以内两关都有） |
| 英语 | 21 关，一关一个场合（见面 / 要吃 / 不要 / 找东西 / 要走 / 疼了 / 数数 / 客气 / 洗手 / 穿鞋 / 打不开 / 怕 / 轮到我 / 收起来 / 起床 / 问名字 / 下雨 / 洗澡 / 分给你 / 看我 / 睡前），每关 3 句要开口的话 + 3 轮对话；听清、听懂、说三个动作（**说这一屏不录音、不验发音**）；**英文各压一行中文**（顺带把字再认一遍），选项只出声不出现字 |
| 朗读音频 | 3533 条，预生成，运行时零联网 |
| 描红 | 6 个汉字 17 笔；拼音的 33 个符号（6 单韵母 + 4 调号 + 23 声母）各有一套四线格笔顺 |

## 目录

```
src/
  main.tsx  App.tsx        入口与路由
  pages/
    Home/                  首页：四个科目入口
    Catalog/               关卡目录（四科分级）
    Lesson2/               上课：出题、判定、反馈、收尾
    Library/               词书
  learn/
    lesson.ts              Item 联合类型——一屏题目的形状
    charLesson.ts          识字出题
    mathLesson.ts          算术出题
    enScene.ts enLevels.ts enPlan.ts  英语：场合 / 内容 / 出题
    levels/pinyin.ts       拼音关卡
    judge/index.ts         判定内核
    review.ts progress.ts  回炉与进度
    hints.ts narrow.ts     提示语、答错后划掉候选
    summary.ts             收尾给家长的那一句
    data/                  入库的内容数据
  speech/                  朗读、音效、数字读法
  components/              豆子（角色）、花、字格、图
  styles/
public/
  audio/                   3166 条预生成 m4a
  fonts/wenkai-subset.woff2
tools/                     内容生成与自检
```

## 几处刻意的取舍

- **没有语音识别，就不判发音。** 孩子念得好不好听是只有人能判的事，代码只判听、看、选、拼、写。
- **音频预生成，运行时零联网。** 代价是内容一改就得重跑 `npm run audio`，好处是断网也能用、换个引擎不会临时换一把嗓子。
- **字形走自带子集字体。** 字怎么写是教学内容本身，不能交给系统字体决定；新增字之后要重跑 `npm run font`。
- **每个错都有一句「差在哪」，家长另有一句。** 同一份诊断，两种说法。
