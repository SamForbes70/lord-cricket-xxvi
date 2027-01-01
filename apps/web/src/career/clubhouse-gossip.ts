/** The gossip in the clubhouse bar (ClubhouseGossip.tsx): what it may say is held by tests/unit/commentary-adult.test.ts. */

/** A prime number of them, so that matches a fixed number of days apart still go through the whole list. */
export const GOSSIP: readonly string[] = [
  "The kit man asks whoever borrowed the sponsor's car to bring back the other half of it.",
  "The annual dinner finished at four in the morning. The committee thanks the fire brigade. The fire brigade thanks the committee for the whisky.",
  "The bar manager reports that takings are up and the piano is in the car park.",
  "The treasurer has been asked to explain forty-one bottles of rum entered in the accounts as pitch treatment.",
  "The scorer and the tea lady are no longer speaking. The scorer's wife is no longer speaking to either of them.",
  "There has been a complaint about the language coming from the roller shed. The groundsman says the complaint is bollocks.",
  "The club secretary was found asleep behind the sight screen on Sunday. He says he was checking it for holes.",
  "Karaoke night is off until the neighbours drop the charges.",
  "Whoever photocopied their arse in the club office may collect it from the notice board. Nobody has recognised it so far.",
  "The mascot costume is back from the dry cleaners, who ask that it never be sent there again.",
  "The driver of the supporters' coach would like it known that he is not a marriage counsellor.",
  "The physio has ordered more ice. The barman would like some of it back.",
  "The hot tub stays shut until the committee can agree on what happened in it.",
  "The vice-chairman's speech thanked two women by name. Neither of them was the vice-chairman's wife, who was at the front.",
  "The supporters' quiz team has been banned from the Dog and Duck after a full and frank exchange over question nine.",
  "The chairman's hairpiece blew off the balcony on Friday. The club dog has buried it and will not say where.",
  "Lost property has a set of false teeth, a garter and a signed confession. Owners may apply in confidence.",
  "The flaming cocktail night ended early, along with the bar manager's eyebrows.",
  "Somebody has filled the biggest cup in the trophy cabinet with beer again. Somebody has drunk it again.",
  "The hearing about the club's late licence was put off because both of the club's witnesses turned up pissed.",
  "The sauna rota has changed, after the business with the club president, the visiting president and the one towel.",
  "The laundry has sent back a nightdress. The kit man says it is his own bloody business.",
  "A romantic weekend for two was won in the raffle by the treasurer and his secretary. His wife had bought the ticket.",
];

/** `turn` is any whole number that goes up from one match to the next. */
export const gossipFor = (turn: number): string => GOSSIP[((turn % GOSSIP.length) + GOSSIP.length) % GOSSIP.length]!;
/** The days since a fixed day, for a career that goes by the date ("2027-05-14"). */
export const dayNumber = (date: string): number => Math.floor(Date.parse(`${date.slice(0, 10)}T00:00:00Z`) / 86_400_000) || 0;
