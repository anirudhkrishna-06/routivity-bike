import type { NowActivity, TripNowState } from "./trip-now";

export type LiveAudience = "traveler" | "parent";
type CopyContext = { audience: LiveAudience; state: TripNowState; place?: string; stay?: NowActivity };
type CopyTemplate = string;

const traveler = {
  preTrip: [
    "Tomorrow, the road gets its first story.",
    "The bags are almost packed. The adventure is warming up.",
    "One more sleep, then the map becomes real.",
    "The route is waiting patiently for its riders.",
    "Tonight is for checking straps, chargers, and dreams.",
    "The starting line is close. Let the anticipation linger.",
    "A fresh horizon is already calling your name.",
    "The bikes rest tonight. Tomorrow, they sing.",
    "Pack light, dream big, and sleep well tonight.",
    "The helmets are by the door and the road is in your head.",
    "Tomorrow’s kilometres are already looking forward to you.",
    "Fuel tanks full, hearts fuller. The morning is close.",
    "A last look at the map, then a long, easy sleep.",
    "Everything you need is packed. Everything you want is ahead.",
    "The engine is quiet tonight, but not for long.",
    "Tomorrow’s sunrise has your route circled.",
  ],
  travel: [
    "Ride easy — the good roads are ahead.",
    "Highways ahead, stories behind. Keep the rhythm smooth.",
    "The road is moving beneath you. Ride safe and stay curious.",
    "Throttle steady, spirits high, horizons wide.",
    "The next view is earned one beautiful kilometre at a time.",
    "Wind on the helmet, a whole day unfolding ahead.",
    "The road has the wheel for now. Enjoy the ride.",
    "Keep the convoy close and let the landscape do the talking.",
    "Smooth turns, open skies, and no hurry to arrive.",
    "The kilometres are adding up beautifully. Keep going.",
    "Let the horizon pull you forward at its own pace.",
    "A long road, a good rhythm, and nowhere you’d rather be.",
    "Stay relaxed, stay visible, and enjoy the stretch ahead.",
    "The miles are quiet company. Ride on.",
    "Another bend, another view. The road keeps its promises.",
    "Check the mirrors, then check the scenery. Both look good.",
  ],
  stay: [
    "A soft landing for the next chapter.",
    "Home base found. Time to put your feet up.",
    "The room is ready, the road can wait.",
    "Tonight’s little pause has a place and a view.",
    "Parked, unpacked, and exactly where you need to be.",
    "The day has found its resting place.",
    "A warm stop between two great stretches of road.",
    "Settle in — tomorrow has another horizon in store.",
    "The saddle can rest. The evening is yours.",
    "Boots off, bags down — the day has earned its calm.",
    "A good night’s sleep is the next stop on the map.",
    "The road will keep until morning.",
    "Enjoy the quiet; tomorrow’s route is already on its way.",
    "A comfortable corner at the end of a long day.",
    "Dinner, stories, and a very good pillow await.",
    "The journey pauses here, and that’s perfectly fine.",
  ],
  event: [
    "This is the bit you’ll remember.",
    "A new little story is unfolding right here.",
    "The route made room for something wonderful.",
    "Pause here. Take it in. This place is part of the journey.",
    "A good detour has officially become the plan.",
    "The day’s best chapter may be happening now.",
    "Some places deserve more than a quick photograph.",
    "The map says stop. Your curiosity says stay.",
    "Slow down here. The best views don’t rush.",
    "This stop wasn’t just on the route, it became the highlight.",
    "Wander a little. The details are the good part.",
    "Not every great moment happens on the road.",
    "A place worth the detour, and then some.",
    "Take the long look. You’ll want it later.",
    "Curiosity found a destination today.",
    "Some stops end up being the whole story.",
  ],
  other: [
    "The journey is finding its rhythm.",
    "There is still plenty of road left to collect.",
    "The day is moving at exactly its own pace.",
    "Every good trip needs a little breathing room.",
    "A quiet stretch in an otherwise colourful trip.",
    "The day is open, and there’s no wrong way to spend it.",
    "Plans are made of small moments like these.",
    "Somewhere between the highlights, the trip finds its heart.",
    "The road is patient, and so is the day.",
    "Take a breath. The next chapter is coming.",
  ],
} satisfies Record<string, CopyTemplate[]>;

const parent = {
  preTrip: [
    "Tomorrow, their journey begins.",
    "The bags are nearly ready and the road is waiting.",
    "One more night before their next big story.",
    "The route is set. Now comes the lovely anticipation.",
    "They are close to the starting line.",
    "Tonight is preparation; tomorrow is adventure.",
    "A new horizon is waiting for the riders.",
    "The bikes rest tonight before the memories begin.",
    "Tomorrow, the riders set off on something special.",
    "The last bits are being packed and the excitement is building.",
    "They’re a sleep away from the first kilometre.",
    "Everything is ready for the road to begin.",
    "The helmets are lined up and the maps are open.",
    "A quiet evening before the adventure begins.",
    "The riders are nearly off. Tomorrow’s story starts early.",
    "All that’s left is the first twist of the throttle.",
  ],
  travel: [
    "They’re riding safe toward {place}.",
    "The riders are on the highway, carrying the day forward.",
    "The road is open and the journey is moving smoothly.",
    "They’re making kilometres and collecting views.",
    "The convoy is rolling toward its next story.",
    "Helmets on, spirits high, and the next stop ahead.",
    "They’re out on the road — the landscape is doing the welcoming.",
    "The ride is underway. Their next horizon is {place}.",
    "They’re on their way to {place}, taking it one bend at a time.",
    "The riders are cruising along, with {place} getting closer.",
    "Another stretch done, with {place} still ahead.",
    "They’re riding steady and the road to {place} looks kind.",
    "The kilometres are rolling by on the way to {place}.",
    "They’re out on the open road, headed for {place}.",
    "Safe and steady — the riders are making good progress.",
    "The day’s ride is in full swing.",
  ],
  stay: [
    "They’ve found a place to rest.",
    "They are settled in at {place}.",
    "The riders have reached their little pause in the journey.",
    "The bikes are parked and the evening can begin.",
    "They’ve checked in, slowed down, and found their base.",
    "The road is resting with them tonight.",
    "A safe stop has turned into tonight’s home.",
    "They’re tucked in at {place}, ready for what comes next.",
    "They’ve arrived at {place} and are winding down.",
    "The riders are resting at {place} after a good day.",
    "Bags are down and {place} is home for tonight.",
    "They’re comfortable at {place}, ready for a calm evening.",
    "The day’s ride is done. They’re all settled in.",
    "The riders have found their bed for the night.",
    "Tonight, {place} is their little corner of the trip.",
    "They’ve parked up, unpacked, and slowed right down.",
  ],
  event: [
    "They are at {place}! The day’s story is unfolding there.",
    "They’ve reached {place} — a lovely chapter of the trip.",
    "The riders are exploring {place}.",
    "They found something worth stopping for.",
    "A little adventure is happening at {place}.",
    "They’re taking in the sights and making the kind of memories maps cannot show.",
    "The route has led them somewhere special.",
    "They are exactly where the journey gets interesting.",
    "They’re spending a little time at {place}.",
    "The riders have stopped at {place} to take it all in.",
    "{place} has their attention right now.",
    "They’re enjoying {place}, exactly as planned.",
    "The group is out exploring around {place}.",
    "A good moment is happening at {place}.",
    "They’ve paused to enjoy {place}.",
    "The riders are busy making memories at {place}.",
  ],
  other: [
    "Their journey is finding its rhythm.",
    "The day is unfolding gently for the riders.",
    "There is more road, more laughter, and more story ahead.",
    "The trip is moving at its own beautiful pace.",
    "The trip is moving along nicely.",
    "All is well. The riders are simply enjoying the day.",
    "A calm moment in the middle of their journey.",
    "They’re taking the day as it comes.",
    "The riders are in no hurry, and that’s the best part.",
    "Their adventure carries on, one gentle moment at a time.",
  ],
} satisfies Record<string, CopyTemplate[]>;

function hash(value: string) { let result = 0; for (let index = 0; index < value.length; index += 1) result = (result * 31 + value.charCodeAt(index)) | 0; return Math.abs(result); }
function choose(list: CopyTemplate[], seed: string) { return list[hash(seed) % list.length]; }
function replacePlace(text: string, place: string) { return text.replaceAll("{place}", place); }

export function getLiveCopy(context: CopyContext) {
  const { state, audience } = context;
  const library = audience === "parent" ? parent : traveler;
  let category: keyof typeof traveler = "other";
  if (state.kind === "day-before") category = "preTrip";
  else if (state.kind === "before") category = "preTrip";
  else if (state.activity?.type === "TRAVEL" || state.kind === "travelling") category = "travel";
  else if (state.activity?.type === "STAY" || state.kind === "stay") category = "stay";
  else if (state.activity || state.kind === "exploring" || state.kind === "free" || state.kind === "morning") category = "event";
  const place = context.place || context.stay?.location || state.activity?.location || state.activity?.destination || "the next stop";
  const title = replacePlace(choose(library[category], `${audience}:${category}:${state.date}:${state.activity?.id || state.nextActivity?.id || "none"}`), place);
  const detail = state.activity?.type === "TRAVEL" ? `${state.activity.origin || "The last stop"} → ${state.activity.destination || place}` : state.activity?.location || state.activity?.title || state.nextActivity?.title || "The next moment is waiting.";
  return { title, description: detail };
}
