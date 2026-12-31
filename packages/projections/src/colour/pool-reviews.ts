/**
 * Lively commentary, player reviews (ADR 053). Format as in pool-wickets.ts. Every line here has a name in it, so it is
 * read and never recorded; those to be heard are in pool-match.ts. {ump} is the umpire at the bowler's end, {side} the side that chose. No line says which way a
 * decision went unless its section does.
 */
export const REVIEW_LINES = {
  "review.won": `
B: Overturned! {side} were right! | D: And {ump} has to do it all again, backwards, in front of everybody.
D: {ump} got that one wrong. It happens. I once gave my own brother out and I was only fetching the drinks.
B: What a review! {side} never doubted it! | D: They doubted it for fourteen seconds, Barney. I counted.
D: That's what the reviews are for. {ump} will have a quiet cup of tea and think about it.
B: Take that back, {ump}! | D: Politely, Barney. {ump} still has your hat.
D: Good review from {side}. The camera sees everything. I'm very glad they hadn't got one when I was playing.`,
  "review.lost": `
B: Oh, they've wasted it! | D: {ump} had it right all along. Look at that face. Not a flicker. Lovely.
D: {side} have burnt a review there. That was hope, not evidence.
B: They were so sure! | D: Everybody's sure, Barney. {ump} was sure and correct, which is rarer.
D: {ump}, one. {side}, nil. You can put the television away.
B: {side} will want that one back! | D: They can want. It's gone. It's like a biscuit in tea.
D: Never review because the bowler asked you to. {side} have just paid for that lesson.`,
  "review.call": `
B: Umpire's call! What does that mean, Dot? | D: It means {ump} was allowed to think so, and {side} keep the review.
D: By a whisker. {ump} said it, so it stands, and {side} are allowed to be cross and keep their review.
B: It's touching! It's not touching! | D: It's {ump}'s call, Barney. That's the whole idea of having {ump}.
D: Half a ball in it. {side} aren't wrong, {ump} isn't wrong, and nobody's happy. Perfect.`,
  "review.missed": `
B: Hang on, look at that! {ump} got it wrong! | D: And nobody asked. You could hear a pin drop, if anybody had been listening for one.
D: The cameras say {ump} was wrong, and {side} have let it go. That'll be a long bus ride home.
B: Should have reviewed it! | D: Easy from up here, {ump} says one thing, your heart says another, and you've fifteen seconds.
D: {side} will see that replay at tea and somebody will drop a sandwich.
B: They never asked! | D: No. {ump} got away with one, and {side} didn't.`,
  "review.none": `
B: That was wrong! Review it! | D: They can't, Barney. {side} have none left. {ump} can sleep easy.
D: And there it is. {ump} got it wrong and {side} had nothing left to ask with. That's why you don't throw them away.
B: It's not fair! | D: It's perfectly fair. {side} had two and spent them. {ump} just had the luck of it.`,
} as const;
