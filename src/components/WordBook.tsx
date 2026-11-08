/**
 * 今天的本子：他拼出来的词一行一行印上去，满三行翻一页。
 *
 * 花是计数，本子是内容。做出来的东西留在纸上、越积越多——
 * 奖励变多不会带来满足感，自己做出的东西在长才会。
 */
const PER_PAGE = 3;

export function WordBook({ words, wide = false }: { words: readonly string[]; wide?: boolean }) {
  const page = wide ? 0 : Math.max(0, Math.floor((Math.max(words.length, 1) - 1) / PER_PAGE));
  const shown = wide ? words : words.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  return (
    <div className={wide ? 'wbook is-wide' : 'wbook'} aria-hidden>
      {/* key 换页就整页重挂一次：翻页动画靠它重放，不必自己记上一页是谁 */}
      <div className="wbook__leaf" key={page}>
        {shown.length === 0 ? <span className="wbook__empty">今天还没有词</span> : null}
        {shown.map((word, i) => (
          <span className="wbook__word" key={`${word}-${i}`}>
            {word}
          </span>
        ))}
      </div>
      {!wide && <span className="wbook__no">{page + 1}</span>}
    </div>
  );
}
