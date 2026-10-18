import { Button } from '@/components/common/Button';

type Props = {
  onBack: () => void;
};

export function ParentPlaceholder({ onBack }: Props) {
  return (
    <div className="screen">
      <h1 className="headline">家长页正在准备中</h1>
      <p className="subhead">稍后可以在这里看进度、导出备份。</p>
      <Button variant="secondary" onClick={onBack}>
        回到首页
      </Button>
    </div>
  );
}
