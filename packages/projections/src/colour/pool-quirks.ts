/**
 * Dot and Barney on the quirks of the thirteen cricketers of owner request 20, three exchanges each. Kept apart and not
 * used in any match yet: the players are being built on another branch. The name is part of the line, so each can be
 * recorded, and no line uses a pronoun for the player.
 *
 * Every line is about the habit and never about the last ball, so it is true whenever the player is doing what `when` says:
 *   "facing"   on strike          "batting"  at either end        "waiting"  at the non-striker's end
 *   "bowling"  bowling this over  "fielding" the side is in the field, whoever bowls
 *   "keeping"  keeping wicket     "playing"  in the side, at any time in the match
 */
export type QuirkWhen = "facing" | "batting" | "waiting" | "bowling" | "fielding" | "keeping" | "playing";

export const QUIRK_LINES: Readonly<Record<string, { readonly when: QuirkWhen; readonly lines: string }>> = {
  "Stan McDougal": { when: "facing", lines: `
B: Why does Stan McDougal tap the crease seven times, Dot? | D: Because six didn't feel right, and eight would be silly.
D: Seven taps of the crease before every ball, that's Stan McDougal. Cough at five, and it's back to one. I know which fielders have got a cough.
B: I like to count along with Stan McDougal! One, two, three... | D: Not out loud, Barney! That's an interruption. We'll be here till Thursday.
` },
  "John Elias": { when: "bowling", lines: `
D: John Elias hums while bowling. If the tune speeds up, there's a wicket about. I'd want my pads on by the second verse.
B: What's John Elias humming, Dot? | D: I can't place it. But if it turns into a polka, somebody's in trouble.
D: You'd think a batter would listen to what John Elias is humming. It's the only bowler I know who gives you a warning, and it's got a chorus.
` },
  "Regenald Kemp": { when: "fielding", lines: `
B: Regenald Kemp jogs to the boundary and back between overs, Dot! | D: To stay loose. I used to stay loose by not doing that.
D: I get a stitch just looking at Regenald Kemp's idea of a rest. It's out to the rope and home again, every over, like somebody who's left the gas on.
B: Does Regenald Kemp ever get tired? | D: The grass does. There's a path out there now. Horrie wants to put a gate on it.
` },
  "Drew Yodel": { when: "batting", lines: `
D: Drew Yodel doesn't call "yes" for a run. Drew Yodel yodels. The poor partner has to work out if that was one, or two, or an avalanche.
B: I love it when Drew Yodel yodels for a run! | D: So do the goats, Barney. We had three on the outfield last time.
B: How do you say "no" in yodel, Dot? | D: I've made a study of Drew Yodel, and I think it's the same, but sadder.
` },
  "Bobby Dazzler": { when: "facing", lines: `
B: Bobby Dazzler gives both boots a polish before facing a ball! | D: I've been to weddings where the groom didn't go to that much trouble.
D: Bobby Dazzler wears sunglasses at night. I asked why, once. I was told it was the boots.
B: You could see your face in Bobby Dazzler's boots! | D: You could, Barney. That's why I'd sooner look at the bat.
` },
  "Tone Baley": { when: "keeping", lines: `
D: Tone Baley commentates on the match from behind the stumps. It's all right for some. We had to bring sandwiches and sit an exam.
B: Tone Baley's doing our job down there, Dot! | D: With a better view, and gloves on, and nobody spilling anything. I'd watch your back.
B: Do you think Tone Baley's any good at commentary? | D: I've no idea. But the batters have to listen to it, and I've seen what it does to them.
` },
  "Callum Haggis": { when: "playing", lines: `
B: Callum Haggis has a hot haggis roll sent out at every drinks break! | D: And everybody else gets a squash, and has to stand downwind.
D: There's somebody in that kitchen whose only job is Callum Haggis's haggis roll. It's got to be hot, and it's got to be on time. I've known captains with less support.
B: I asked Callum Haggis for a bite of that roll once! | D: What happened? | B: I was shown the menu! | D: What was on it? | B: "No"!
` },
  "Craze Parnham": { when: "bowling", lines: `
D: Craze Parnham changes plan halfway through the run-up. Every time. The batter doesn't know what's coming, and there's no use asking the bowler.
B: What's Craze Parnham going to bowl, Dot? | D: Ask me at the start of the run-up, and I'll tell you what it won't be.
D: The keeper's got signals for everything Craze Parnham bowls. The keeper's given up on them. There's just a shrug now, and a very wide pair of gloves.
` },
  "Scott Headbutt": { when: "fielding", lines: `
B: Scott Headbutt heads the ball back to mid-off! With the HEAD, Dot! | D: There's two good arms there, going to waste.
D: Mid-off's a funny job when Scott Headbutt's on your side. Everybody else gets a throw. You get something with a bit of forehead on it.
B: Doesn't it hurt, heading a cricket ball like Scott Headbutt? | D: I'd ask, but I don't think you'd get much sense out of the answer.
` },
  "Chris Thommo": { when: "bowling", lines: `
D: Chris Thommo says sorry to the stumps after hitting them. Never to the batter, mind. Just to the stumps.
B: Is it true Chris Thommo apologises to the stumps, Dot? | D: Every time. Very sincerely. And then it's back to the mark, to try and do it again.
D: If you were a stump, you'd have mixed feelings about Chris Thommo. You'd get knocked flat, but you'd get a lovely apology.
` },
  "Neil Newton": { when: "fielding", lines: `
B: When a catch goes up, Neil Newton explains gravity to the batter! | D: It's a short lesson, and the ending's always the same.
D: Don't hit it up in the air with Neil Newton about. It's bad enough being caught without being taught.
B: Do you follow it, Dot, when Neil Newton does the bit about gravity? | D: I follow it down, Barney. That's all you need.
` },
  "Gene Pahiry": { when: "bowling", lines: `
D: Gene Pahiry wears odd socks, and swaps them over after an over without a wicket. You can tell how the day's going by which foot's the stripy one.
B: Does it work, Gene Pahiry swapping the socks? | D: It must do. There's always a wicket in the end. You've just got to not mind who takes it.
B: I tried odd socks, like Gene Pahiry! | D: You've still got them on, Barney. And one of them's a glove.
` },
  "Jimmy Temple": { when: "waiting", lines: `
D: Whenever it's somebody else's turn to bat, Jimmy Temple stands at the other end and meditates. In my day that was called nodding off, and you were fined for it.
B: Shh! Jimmy Temple's meditating! | D: You're the only thing out of tune for miles, Barney.
B: What do you think Jimmy Temple thinks about, at that end? | D: Nothing at all. It takes years to learn. You were born with it.
` },
};
