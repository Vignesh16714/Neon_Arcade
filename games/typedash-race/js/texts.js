/* Dynamic Dash - sentence pools for each difficulty.
 *  easy   : short sentences, lowercase letters only (no punctuation, no digits)
 *  medium : longer sentences, lowercase letters only (no punctuation, no digits)
 *  hard   : capitals + lowercase + punctuation
 *  super  : capitals + lowercase + punctuation + numbers
 * Add your own sentences to any list; keep to the rules above for that level. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {};

  var POOLS = {
    easy: [
      'the sun is up and the road is clear',
      'i like to run fast on a warm day',
      'the red car is next to the blue car',
      'we can see a big hill from here',
      'my dog sat on the mat in the sun',
      'keep your eyes on the road and go',
      'the wind is soft and the sky is blue',
      'a small bird sat on the old fence',
      'we ate hot bread and drank cold milk',
      'the bus came late but we did not mind',
      'put the bag on the seat and sit down',
      'she can jump high and run very far',
      'the moon is up so it is time to rest',
      'all of us love to play in the park',
      'my hat fell off but i kept on going',
      'turn left at the big tree and stop',
      'the cat likes to nap on the warm roof',
      'we go up the hill and then come down',
      'he had a red kite and a long string',
      'the boat is fast and the lake is calm'
    ],
    medium: [
      'the fishing boats drifted home as the harbor lights flickered on one by one',
      'a good typist watches the words ahead and lets her fingers find their own way',
      'maya packed a map and two sandwiches then followed the creek upstream into the hills',
      'rain tapped against the window of the night train while the passengers dozed',
      'the bakery on the corner opens before sunrise and the whole street smells of warm bread',
      'speed comes from accuracy so slow down enough to hit every key cleanly',
      'our robot vacuum spent the afternoon arguing with a sock and in the end the sock won',
      'at the edge of the desert the road simply stops and a sign reminds travelers to carry water',
      'the old lighthouse keeper poured himself a cup of tea before climbing the long spiral stairs',
      'a gentle breeze moved through the orchard and shook the ripe mangoes from the highest branches',
      'every morning the market fills with farmers who arrive early to arrange their baskets of vegetables',
      'she opened the window and listened to the distant rumble of a train crossing the river',
      'the engineers tested the new engine all night and finally heard it purr like a sleeping cat',
      'clouds gathered over the mountain and the hikers hurried down the narrow path before the storm',
      'he practiced every evening until the keyboard felt like an extension of his own hands',
      'children chased their shadows across the playground while the sunset painted the sky orange'
    ],
    hard: [
      'Wait, was that the final turn? No, the checkered flag is still ahead!',
      '"Keep your hands steady," said Maya, "and let the rhythm carry you."',
      "Rain, wind, and thunder couldn't stop the Chennai Express from arriving on time.",
      "Don't panic when the road bends; breathe, aim, and keep typing.",
      "Captain Ravi's boat, the Silver Gull, sailed past the lighthouse at dawn.",
      'Is it brave to race the storm, or simply foolish? Ask the driver in red!',
      'First, check the mirrors; second, grip the wheel; third, floor it!',
      'Anika whispered, "Almost there," as the crowd roared along the final stretch.',
      'In Mumbai, the monsoon arrives late; in Kerala, it never seems to leave.',
      'The engine coughed, sputtered, and then roared; Leo grinned from ear to ear.',
      "Though the track was slick, Priya's tires held firm, and she took the lead.",
      "Good typists don't rush: they stay calm, keep rhythm, and let accuracy win.",
      '"Faster!" shouted the pit crew. "No, smoother," replied the coach.',
      "Beyond the bridge lies the Old Harbor, where Captain Joe's stories never end."
    ],
    super: [
      'Lap 3 of 5: Driver #42 hit 187 km/h at 10:45 and set a new record!',
      'On June 9, 2026, the team ordered 1,250 tires, 36 spoilers & 8 engines.',
      'Car No. 7 finished in 2 min 31.4 sec, beating the 2019 record by 0.8 seconds.',
      'Dial 555-0199 before 6:30 PM to book Pit Stop #12 for $48.50.',
      'The Silver Gull covered 12.5 km in 18 minutes, averaging 41.7 km/h.',
      'Room 404 holds 16 trophies, 3 medals & a 1-of-1 chrome helmet.',
      'At 7:15 AM, Priya posted a 96% score; by 9:00 AM, 250 fans had replied!',
      'Route 66 stretches 2,448 miles, so pack 4 snacks, 2 maps & 1 spare tire.',
      "Team 9 scored 88 points, while Team 14 trailed by just 3 (that's 85!).",
      'Ticket #3081 admits 2 adults & 1 child; gates open at 5:45 PM sharp.',
      'Gear 1 to 6 in 4.2 seconds? Impossible... yet Driver 27 did it twice!',
      'Our lap time fell from 1:58.3 to 1:52.7, a gain of 5.6 seconds.'
    ]
  };

  /* An endless stream of sentences (never the same one twice in a row). */
  function stream(diffKey) {
    var cfg = TD.DIFFICULTY[diffKey] || TD.DIFFICULTY.easy;
    var pool = POOLS[cfg.textKey];
    var bag = [], last = null;
    return {
      next: function () {
        if (!bag.length) {
          bag = pool.slice();
          for (var i = bag.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var t = bag[i]; bag[i] = bag[j]; bag[j] = t;
          }
          if (bag[bag.length - 1] === last && bag.length > 1) bag.unshift(bag.pop());
        }
        last = bag.pop();
        return last.split(' ');
      }
    };
  }

  TD.Texts = { POOLS: POOLS, stream: stream };
})(typeof window !== 'undefined' ? window : globalThis);
