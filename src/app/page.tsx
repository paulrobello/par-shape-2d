import { GameCanvas } from '@/components/game/GameCanvas';

import { gameStructuredData } from './metadata';
import { UpdateNotice } from '@/components/launch/UpdateNotice';

export default function Home() {
  return (
    <main className="game-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(gameStructuredData) }} />
      <GameCanvas />
      <UpdateNotice />
    </main>
  );
}
