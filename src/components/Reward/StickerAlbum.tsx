import { Buddy } from '@/components/Buddy/Buddy';
import { Button } from '@/components/common/Button';
import { Icon } from '@/components/Icon/Icon';
import type { IconName } from '@/types';

type Props = {
  collected: { id: string; name: string; icon: IconName }[];
  onBack: () => void;
};

export function StickerAlbum({ collected, onBack }: Props) {
  return (
    <div className="parent-page">
      <div className="parent-header">
        <Button variant="ghost" onClick={onBack}>
          ← 返回首页
        </Button>
        <h1 className="headline">我的贴纸</h1>
      </div>

      {collected.length === 0 ? (
        <div className="screen">
          <Buddy mood="neutral" size={130} />
          <p className="subhead">还没有贴纸。做完一件事，就有一张。</p>
        </div>
      ) : (
        <div className="album__grid">
          {collected.map((sticker) => (
            <div className="album__item" key={sticker.id}>
              <Icon name={sticker.icon} size={44} />
              <span className="album__name">{sticker.name}</span>
            </div>
          ))}
        </div>
      )}
      <p className="note">共 {collected.length} 张</p>
    </div>
  );
}
