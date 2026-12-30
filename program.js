// Alex's 8-week program: 5 sessions a week, low-impact cardio only.
// `old` is the plan from The Block, kept so sessions logged with it still read correctly.
// `now` is the weight-loss plan: 3 days of short lifting plus incline walking, 2 days of bike intervals.
// Each lift: name, equipment, sets by phase [sets, low reps, high reps], and swaps to offer first.
(function (root) {
  const pick = (days, d, k) => days[d].ex[k];
  const L = (n, k, inc, rest, a, d, i, t, alt, main) => ({ n, k, inc, rest, ph: { a, d, i, t }, alt: alt.split('|').map(x => { const [m, e] = x.split('/'); return { n: m, k: e }; }), main });
  const Z = [0, 0, 0];
  const P = root.PROG = {
    pct: { squat: [0, .75, .775, .80, .60, .85, .875, .90, .92], bench: [0, .75, .775, .80, .60, .85, .875, .90, .92], dead: [0, .70, .725, .75, .60, .82, .85, .875, .95] },
    phase: ['', 'a', 'a', 'a', 'd', 'i', 'i', 'i', 't'],
    phaseName: { a: 'Build', d: 'Easy week', i: 'Heavy', t: 'Test week' },
    old: { cardioMin: 25, lift: 20, days: [
      { n: 'Lower, power', ex: [
        L('Barbell back squat', 'Barbell', 10, 120, [3, 5, 5], [2, 5, 5], [3, 3, 3], [1, 3, 3], 'Smith machine squat/Smith|Leg press/Machine|Hack squat/Machine', 'squat'),
        L('Romanian deadlift', 'Barbell', 10, 75, [2, 8, 10], [2, 8, 8], [2, 6, 8], Z, 'Dumbbell Romanian deadlift/Dumbbells|Smith Romanian deadlift/Smith|45° back extension/Machine|Barbell deadlift/Barbell'),
        L('Lying leg curl', 'Machine', 5, 40, [2, 12, 15], Z, [2, 10, 12], Z, 'Seated leg curl/Machine|Cable pull-through/Cable') ] },
      { n: 'Upper, power', ex: [
        L('Barbell bench press', 'Barbell', 5, 120, [3, 5, 5], [2, 5, 5], [3, 3, 3], [1, 3, 3], 'Smith bench press/Smith|Chest press/Machine|Dumbbell bench press/Dumbbells', 'bench'),
        L('Chest-supported row', 'Machine', 5, 75, [2, 8, 8], [2, 8, 8], [2, 6, 8], Z, 'Seated row/Machine|Seated cable row/Cable|Single-arm dumbbell row/Dumbbells'),
        L('Lateral raise', 'Dumbbells', 2.5, 30, [2, 12, 15], Z, [2, 10, 12], Z, 'Lateral raise machine/Machine|Cable lateral raise/Cable') ] },
      { n: 'Lower, muscle', ex: [
        L('Barbell deadlift', 'Barbell', 10, 120, [3, 5, 5], [2, 5, 5], [3, 3, 3], [1, 1, 1], 'Trap bar deadlift/Barbell|Smith deadlift/Smith|Dumbbell deadlift/Dumbbells', 'dead'),
        L('Leg press', 'Machine', 20, 75, [2, 10, 12], [2, 8, 8], [2, 8, 10], Z, 'Leg extension/Machine|Hack squat/Machine|Goblet squat/Dumbbell'),
        L('Standing calf raise', 'Machine', 10, 30, [2, 12, 15], Z, [2, 10, 12], Z, 'Calf press on leg press/Machine|Seated calf raise/Machine|Dumbbell calf raise/Dumbbells') ] },
      { n: 'Upper, muscle', ex: [
        L('Incline barbell press', 'Barbell', 5, 90, [3, 8, 8], [2, 8, 8], [3, 6, 8], Z, 'Incline dumbbell press/Dumbbells|Incline chest press/Machine|Incline Smith press/Smith'),
        L('Lat pulldown, neutral grip', 'Machine', 5, 75, [3, 8, 10], [2, 10, 10], [3, 8, 10], Z, 'Assisted pull-up/Machine|Pull-up/Bodyweight|Lat pulldown, wide grip/Machine'),
        L('Face pull', 'Cable', 2.5, 20, [2, 15, 20], [2, 20, 20], [2, 15, 20], Z, 'Reverse pec deck/Machine|Dumbbell rear delt fly/Dumbbells') ] },
      { n: 'Full body', ex: [
        L('Goblet squat', 'Dumbbell', 5, 45, [2, 10, 12], [2, 8, 8], [2, 8, 10], Z, 'Leg extension/Machine|Leg press/Machine'),
        L('Dumbbell flat press', 'Dumbbells', 5, 45, [2, 10, 12], [2, 8, 8], [2, 8, 10], Z, 'Chest press/Machine|Pec deck/Machine'),
        L('Cable crunch', 'Cable', 5, 30, [2, 12, 15], [2, 10, 10], [2, 10, 12], Z, 'Ab crunch machine/Machine|Hanging knee raise/Bodyweight') ] }
    ],
    cardio: [
      ['Stationary bike', { a: 'Steady, easy enough to talk', d: 'Very easy spin', i: 'Steady, hold one pace throughout', t: 'Very easy spin, save your legs for the test' }],
      ['Incline treadmill walk', { a: '10 to 12% incline at 3.0 mph', d: '5% incline at 3.0 mph, easy', i: '12 to 15% incline at 3.0 mph', t: '5% incline at 3.0 mph, easy' }],
      ['Rowing machine', { a: 'Steady, 20 to 22 strokes a minute', d: 'Easy, 18 strokes a minute', i: 'Steady, 22 to 24 strokes a minute', t: 'Easy, 18 strokes a minute' }],
      ['Bike intervals', { a: '1 min hard, 1 min easy, 10 rounds', d: 'No intervals, easy spin', i: '1 min hard, 90 sec easy, 8 to 10 rounds', t: 'Easy spin' }],
      ['Elliptical', { a: 'Moderate and steady', d: 'Easy', i: 'Moderate to hard, steady', t: 'Easy' }]
    ] },
    generic: { a: 'Moderate and steady', d: 'Easy', i: 'Moderate to hard', t: 'Easy' },
    machines: ['Stationary bike', 'Bike intervals', 'Incline treadmill walk', 'Rowing machine', 'Elliptical', 'Arc trainer', 'Stair climber', 'Outdoor walk', 'Outdoor bike']
  };
  // A lift keeps its key in both plans, so "use this every week" swaps carry over
  const D = P.old.days; D.forEach((d, i) => d.ex.forEach((l, k) => { l.key = `${i}-${k}`; }));
  const pull = { ...L('Lat pulldown, neutral grip', 'Machine', 5, 45, [2, 10, 12], [2, 10, 10], [2, 8, 10], Z, 'Assisted pull-up/Machine|Pull-up/Bodyweight|Lat pulldown, wide grip/Machine'), key: '3-1' };
  const talk = ' at 3.0 mph. You should be able to talk but not sing, without holding the rails.', easy = '5% incline at 3.0 mph, easy.';
  const walk = ['Incline treadmill walk', ['', '5 to 6% incline' + talk, '7% incline' + talk, '8% incline' + talk, easy, '9% incline' + talk, '10% incline' + talk, '12% incline' + talk, easy], '20 to 30'];
  const bike = ['Bike intervals', {
    a: '5 min easy, then 8 rounds of 1 min hard and 1½ min easy, then 5 min easy.',
    d: 'Easy, steady spin. No intervals this week.',
    i: '5 min easy, then 8 rounds of 1 min hard and 1½ min easy, then 5 min easy. Use a little more resistance than weeks 1 to 3.',
    t: 'Easy, steady spin. Save your legs for Friday’s squats.' }];
  // Heavy legs sit on Friday so they never land the day before bike intervals
  P.now = { cardioMin: 30, lift: 15,
    days: [
      { n: 'Upper body', ex: [pick(D, 1, 0), pick(D, 1, 1), pick(D, 1, 2)] },
      { n: 'Bike intervals', ex: [] },
      { n: 'Full body', ex: [pick(D, 4, 0), pick(D, 4, 1), pull, pick(D, 4, 2)] },
      { n: 'Bike intervals', ex: [] },
      { n: 'Lower body', ex: [pick(D, 0, 0), pick(D, 0, 1), pick(D, 0, 2)] }
    ],
    cardio: [walk, bike, walk, bike, walk] };
})(window);
