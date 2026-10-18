type Props = {
  text: string;
};

export function EncouragementCard({ text }: Props) {
  return (
    <section className="parent-card encouragement-card">
      <h2 className="parent-card__title">可以这样说</h2>
      <p className="subhead">{text}</p>
    </section>
  );
}
