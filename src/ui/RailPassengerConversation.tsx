import type { ReactNode } from 'react';
import { ambientTopics } from '../content/npcDialogue';
import type { RailPassenger } from '../content/railJourneyState';
import { EventCardBody } from './EventCard';
import { ConversationWindow } from './ConversationWindow';

export function RailPassengerConversation({ passenger, origin, destination, day, onClose, children }: {
  passenger: RailPassenger;
  origin: string;
  destination: string;
  day: number;
  onClose: () => void;
  children?: ReactNode;
}) {
  const title = passenger.role === 'vendor' ? 'Travelling vendor' : 'Fellow traveller';
  const topics = ambientTopics(passenger.id, {
    road: true, culture: null, biome: 'plains', standing: 'stranger', warm: false, familiar: false,
    allowedLines: ['first-road-greeting', 'exchange']
  }, day, {}, { id: 'rail-destination', text: `Your fellow traveller is bound for ${destination}. They boarded at ${origin}.` })
    .map(topic => ({ ...topic, label: topic.id === 'news' ? 'Ask about their destination'
      : topic.id === 'work' ? 'Ask about travelling light' : topic.label }));
  return <ConversationWindow label={title} onClose={onClose}>
    <EventCardBody framed
      event={{
        id: 'rail-passenger-talk', subjectId: passenger.id, title, occasion: 'road', prose: '',
        conditions: { shelter: [], fieldMaps: [], fromDay: 0, requires: [], pois: [], camps: [] },
        topics: [...topics.filter(topic => topic.id === 'greeting'), ...topics.filter(topic => topic.id !== 'greeting')],
        choices: [], once: false
      }}
      holds={[]} onChoose={onClose} onClose={onClose}
      alternatives={<div className="activity-choices">{children}
        <button type="button" className="activity-choice folio-stone" data-stone="slate" onClick={onClose}>Back</button>
      </div>}
    />
  </ConversationWindow>;
}
