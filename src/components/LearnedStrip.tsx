/**
 * 小土豆会的词：它每吃下一个词，这里就多一枚。
 *
 * 不做成"册子"：册子是孩子自己的收藏，这行字是**它**会的——
 * 孩子看到的是「我教它的东西在它身上攒起来了」。
 */
export function LearnedStrip({
  words,
  wide = false,
  fresh,
}: {
  words: readonly string[];
  wide?: boolean;
  /** 最新一枚的动画钥匙：变了就重放落定那一拍 */
  fresh?: number;
}) {
  if (!words.length) return null;
  return (
    <div className={wide ? 'learned is-wide' : 'learned'} aria-hidden>
      {words.map((word, i) => (
        <span
          className={i === words.length - 1 ? 'learned__word is-fresh' : 'learned__word'}
          key={`${word}-${i}-${i === words.length - 1 ? fresh : 0}`}
        >
          {word}
        </span>
      ))}
    </div>
  );
}
