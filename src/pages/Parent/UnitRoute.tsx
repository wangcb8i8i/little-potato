import type { UnitProgress } from '@/engine/units';

type Props = {
  route: UnitProgress;
};

export function UnitRoute({ route }: Props) {
  return (
    <section className="parent-card unit-route">
      <h2 className="parent-card__title">这阵子在练什么</h2>
      <p className="unit-route__goal">{route.unit.goalParent}</p>
      <p className="unit-route__progress">
        本单元 {route.total} 件，已完成 {route.done} 件。
      </p>
    </section>
  );
}
