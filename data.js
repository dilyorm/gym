/* Exercise library, default program, research notes and baseline log.
   Images: free-exercise-db (public domain, github.com/yuhonas/free-exercise-db). */

window.MUSCLES = {
  chest: 'Chest', lats: 'Lats', upperback: 'Upper back', frontdelts: 'Front delts',
  sidedelts: 'Side delts', reardelts: 'Rear delts', biceps: 'Biceps', triceps: 'Triceps',
  quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves', abs: 'Abs'
};

window.SOURCES = {
  volume: { t: 'Schoenfeld, Ogborn & Krieger 2017. Weekly training volume and muscle growth: dose-response meta-analysis', u: 'https://doi.org/10.1080/02640414.2016.1210197' },
  pelland: { t: 'Pelland et al. 2024. Meta-regressions on weekly volume and frequency for hypertrophy and strength (preprint)', u: 'https://sportrxiv.org/index.php/server/preprint/view/460' },
  failure: { t: 'Refalo et al. 2023. Proximity to failure and hypertrophy: systematic review and meta-analysis', u: 'https://pubmed.ncbi.nlm.nih.gov/36334240/' },
  rir: { t: 'Robinson et al. 2024. Dose-response of proximity to failure, strength and hypertrophy', u: 'https://doi.org/10.1007/s40279-024-02069-2' },
  load: { t: 'Schoenfeld et al. 2017. Low- vs high-load training: strength and hypertrophy meta-analysis', u: 'https://pubmed.ncbi.nlm.nih.gov/28834797/' },
  freq: { t: 'Schoenfeld, Ogborn & Krieger 2016. Training frequency and hypertrophy meta-analysis', u: 'https://pubmed.ncbi.nlm.nih.gov/27102172/' },
  rest: { t: 'Schoenfeld et al. 2016. Longer rest periods (3 min vs 1 min) enhance strength and hypertrophy', u: 'https://pubmed.ncbi.nlm.nih.gov/26605807/' },
  overload: { t: 'Plotkin et al. 2022. Progressing load vs progressing reps: both build muscle', u: 'https://pubmed.ncbi.nlm.nih.gov/36199287/' },
  legcurl: { t: 'Maeo et al. 2021. Seated leg curls grew hamstrings more than lying leg curls', u: 'https://pubmed.ncbi.nlm.nih.gov/33009197/' },
  triceps: { t: 'Maeo et al. 2023. Overhead triceps extensions grew triceps more than neutral-arm extensions', u: 'https://pubmed.ncbi.nlm.nih.gov/35819335/' },
  legext: { t: 'Pedrosa et al. 2022. Leg extension partials at long muscle lengths', u: 'https://doi.org/10.1080/17461391.2021.1927199' },
  calves: { t: 'Kassiano et al. 2023. Calf raises at long muscle lengths grew the gastrocnemius more', u: 'https://pubmed.ncbi.nlm.nih.gov/37015016/' },
  rom: { t: 'Which ROMs lead to Rome? 2023 systematic review of range of motion and hypertrophy', u: 'https://pubmed.ncbi.nlm.nih.gov/36662126/' },
  protein: { t: 'Morton et al. 2018. Protein intake and gains in muscle mass: meta-analysis (~1.6 g/kg/day)', u: 'https://pubmed.ncbi.nlm.nih.gov/28698222/' },
  images: { t: 'Exercise photos: free-exercise-db (public domain)', u: 'https://github.com/yuhonas/free-exercise-db' }
};

/* inc = weight step in kg. rest = seconds. uni = log left and right reps separately.
   bw = bodyweight exercise. alt = history to borrow when this exercise is new. */
window.EX = {
  chest_press: {
    name: 'Chest press', sub: 'Machine', img: 'Leverage_Chest_Press', p: ['chest'], s: ['frontdelts', 'triceps'],
    kind: 'compound', inc: 2.5, rest: 150, perSide: true,
    cues: ['Handles level with mid-chest', 'Shoulder blades pinned back and down', 'Lower slowly (2–3 s) into a deep chest stretch', 'Press up, stop just short of locking out'],
    why: 'Your main chest builder. Machines are stable, so you can push close to failure safely.', src: ['load']
  },
  lat_pulldown: {
    name: 'Lat pulldown', sub: 'Cable', img: 'Wide-Grip_Lat_Pulldown', p: ['lats'], s: ['biceps', 'upperback'],
    kind: 'compound', inc: 2.5, rest: 150,
    cues: ['Thighs locked under the pad', 'Let the bar pull your arms fully up: full stretch every rep', 'Drive elbows down to your ribs, bar to upper chest', 'Lean back no more than a little'],
    why: 'Vertical pull for back width. The stretch at the top is where most of the growth stimulus is.', src: ['rom']
  },
  shoulder_press: {
    name: 'Shoulder press', sub: 'Machine', img: 'Machine_Shoulder_Military_Press', p: ['frontdelts'], s: ['sidedelts', 'triceps'],
    kind: 'compound', inc: 2.5, rest: 150,
    cues: ['Seat so handles start at ear level', 'Ribs down, back on the pad', 'Lower to ear level or a bit below', 'Press up and slightly back'],
    why: 'Overhead pressing for front and side delts. Kept, but placed after chest work so it does not steal from your chest press.', src: ['load']
  },
  machine_row: {
    name: 'Single-arm machine row', sub: 'Machine', img: 'Leverage_Iso_Row', p: ['upperback', 'lats'], s: ['reardelts', 'biceps'],
    kind: 'compound', inc: 2.5, rest: 120,
    cues: ['Chest on the pad', 'Reach forward and let the shoulder blade spread', 'Pull the elbow back toward your hip', 'Pause one second squeezed'],
    why: 'Horizontal pull for thickness. One arm at a time lets you fix side-to-side differences.', src: ['rom']
  },
  pec_deck: {
    name: 'Pec deck fly', sub: 'Machine', img: 'Butterfly', p: ['chest'], s: [],
    kind: 'isolation', inc: 2.5, rest: 90,
    cues: ['Slight bend in the elbows, fixed', 'Open wide until you feel the chest stretch', 'Squeeze the handles together, pause', 'Same weight for every set'],
    why: 'Chest isolation with a big stretch. Last time you jumped 29 to 34 kg and set 2 fell to 7 reps: pick one weight and keep it.', src: ['rom']
  },
  reverse_pec_deck: {
    name: 'Reverse pec deck', sub: 'Machine', img: 'Reverse_Machine_Flyes', p: ['reardelts'], s: ['upperback'],
    kind: 'isolation', inc: 2.5, rest: 90,
    cues: ['Chest on the pad, arms long', 'Sweep the handles out in a wide arc', 'Think "hands away", not "squeeze shoulder blades"', 'Control the return'],
    why: 'Rear delts give the shoulder its 3D look and are rarely hit by pressing.', src: ['load']
  },
  cable_lateral: {
    name: 'Cable lateral raise', sub: 'One arm, cable', img: 'Cable_Seated_Lateral_Raise', p: ['sidedelts'], s: [],
    kind: 'isolation', inc: 1, rest: 75, uni: true,
    cues: ['Low pulley, cable crosses in front of your body', 'Lead with the elbow up to shoulder height', 'Slow on the way down; the cable keeps tension at the bottom', 'Start with your LEFT (weaker) arm, match its reps on the right'],
    why: 'Side delts make shoulders look wider. Your left arm is behind (11/10 vs 13/9 reps), so it leads every set.', src: ['rom']
  },
  oh_triceps: {
    name: 'Overhead triceps extension', sub: 'Cable, rope', img: 'Cable_Rope_Overhead_Triceps_Extension', p: ['triceps'], s: [],
    kind: 'isolation', inc: 2.5, rest: 90, alt: { id: 'triceps_pushdown', f: 0.7 },
    cues: ['Face away from the cable, rope behind your head', 'Elbows point forward, stay still', 'Let the hands sink deep behind your head', 'Extend fully, then lower slowly'],
    why: 'Arm overhead stretches the long head of the triceps. In a 12-week study it grew the triceps about 1.4x more than the same exercise with arms at the sides.', src: ['triceps']
  },
  pushdown_1arm: {
    name: 'Single-arm pushdown', sub: 'Cable', img: 'Cable_One_Arm_Tricep_Extension', p: ['triceps'], s: [],
    kind: 'isolation', inc: 1, rest: 75, uni: true,
    cues: ['Elbow pinned to your side', 'Full lockout, squeeze', 'Let the forearm come all the way up', 'LEFT arm first, then match on the right'],
    why: 'Kept from your routine to even out the left arm (9/5 vs 11/7 reps).', src: []
  },
  triceps_pushdown: {
    name: 'Triceps pushdown', sub: 'Cable', img: 'Triceps_Pushdown', p: ['triceps'], s: [],
    kind: 'isolation', inc: 2.5, rest: 90,
    cues: ['Elbows pinned to your sides', 'Lock out and squeeze', 'Control the way up'],
    why: 'Fine exercise; the overhead version is the main triceps lift in your plan.', src: ['triceps']
  },
  incline_curl: {
    name: 'Incline dumbbell curl', sub: 'Dumbbells', img: 'Incline_Dumbbell_Curl', p: ['biceps'], s: [],
    kind: 'isolation', inc: 1, rest: 90, alt: { id: 'db_curl', f: 0.75 },
    cues: ['Bench at ~45°, arms hang straight down behind you', 'Curl without letting the elbows drift forward', 'Lower all the way to a full stretch'],
    why: 'Arms behind the body stretch the biceps; training at long muscle lengths tends to grow muscle more.', src: ['rom']
  },
  db_curl: {
    name: 'Dumbbell biceps curl', sub: 'Dumbbells', img: 'Dumbbell_Bicep_Curl', p: ['biceps'], s: [],
    kind: 'isolation', inc: 1, rest: 90,
    cues: ['Elbows by your sides', 'Turn the palms up as you curl', 'No swinging; lower in 2 s'],
    why: 'Simple, heavy biceps work. Rest longer here: your reps dropped 13 to 9 between sets.', src: ['rest']
  },
  leg_press: {
    name: 'Leg press', sub: 'Machine', img: 'Leg_Press', p: ['quads'], s: ['glutes'],
    kind: 'compound', inc: 5, rest: 180,
    cues: ['Feet shoulder-width, mid-platform', 'Lower until knees are deep, lower back stays on the pad', 'Push through the whole foot', 'Do not lock the knees hard'],
    why: 'Main quad builder. You did 26 and 25 reps: the weight is too light, so it jumps up to land in 8–15.', src: ['load']
  },
  rdl: {
    name: 'Romanian deadlift', sub: 'Barbell or dumbbells', img: 'Romanian_Deadlift', p: ['hamstrings', 'glutes'], s: [],
    kind: 'compound', inc: 2.5, rest: 180,
    cues: ['Soft knees, hips push straight back', 'Bar slides down the thighs, back flat', 'Stop when the hamstrings are fully stretched (usually mid-shin)', 'Stand up by squeezing the glutes'],
    why: 'Hamstrings and glutes under a big stretch. Heavier now: 30 kg for 12 means you had more in the tank.', src: ['rom']
  },
  leg_extension: {
    name: 'Leg extension', sub: 'Machine', img: 'Leg_Extensions', p: ['quads'], s: [],
    kind: 'isolation', inc: 2.5, rest: 90,
    cues: ['Knee lined up with the machine pivot', 'Lean back slightly to stretch the rectus femoris', 'Lower all the way; the deep bent-knee part counts most', 'Pause 1 s at the top'],
    why: 'Training the deep, bent-knee part of the movement grew the quads more than the locked-out part.', src: ['legext']
  },
  leg_curl_seated: {
    name: 'Seated leg curl', sub: 'Machine', img: 'Seated_Leg_Curl', p: ['hamstrings'], s: [],
    kind: 'isolation', inc: 2.5, rest: 90, alt: { id: 'leg_curl_lying', f: 1 },
    cues: ['Lean your torso forward a little for more stretch', 'Lock the thigh pad down tight', 'Curl fully, then let the legs straighten slowly'],
    why: 'Swapped from lying curls: in a 12-week study the seated version grew the hamstrings 14% vs 9%. No seated machine? Use the lying one, same sets.', src: ['legcurl']
  },
  leg_curl_lying: {
    name: 'Lying leg curl', sub: 'Machine', img: 'Lying_Leg_Curls', p: ['hamstrings'], s: [],
    kind: 'isolation', inc: 2.5, rest: 90,
    cues: ['Hips pressed into the pad', 'Curl heels to glutes', 'Lower slowly to full stretch'],
    why: 'Good backup when no seated curl is free.', src: ['legcurl']
  },
  calf_raise: {
    name: 'Calf raise', sub: 'Machine', img: 'Standing_Calf_Raises', p: ['calves'], s: [],
    kind: 'isolation', inc: 5, rest: 75,
    cues: ['Drop the heels as low as they go', 'Pause 2 s in the bottom stretch, no bouncing', 'Rise fully onto the big toe', 'Knees straight'],
    why: 'Calves respond best to work in the deep stretch at the bottom.', src: ['calves']
  },
  hanging_leg_raise: {
    name: 'Hanging leg raise', sub: 'Bodyweight', img: 'Hanging_Leg_Raise', p: ['abs'], s: [],
    kind: 'isolation', inc: 0, rest: 75, bw: true,
    cues: ['Dead hang, no swinging', 'Curl the pelvis up, do not just lift the legs', 'Lower slowly'],
    why: 'Strong lower-abs move. When you pass 15 reps, slow the lowering to 3 s or hold a dumbbell between the feet.', src: []
  },
  cable_crunch: {
    name: 'Cable crunch', sub: 'Cable, rope', img: 'Cable_Crunch', p: ['abs'], s: [],
    kind: 'isolation', inc: 2.5, rest: 75,
    cues: ['Kneel, rope by your ears', 'Crunch ribs toward hips; hips stay still', 'Round the spine, then stretch tall'],
    why: 'Replaces floor crunches: abs grow like any muscle and need load you can add over time.', src: ['load']
  },
  crunch: {
    name: 'Crunch', sub: 'Bodyweight', img: 'Crunches', p: ['abs'], s: [],
    kind: 'isolation', inc: 0, rest: 60, bw: true,
    cues: ['Lower back on the floor', 'Curl the ribs toward the hips', 'Slow and controlled'],
    why: 'Fine as a finisher; cable crunches are easier to progress.', src: []
  }
};

/* Default plan: Upper/Lower 4-day rotation. Each muscle twice a week, ~10-14 hard sets per muscle. */
window.DEFAULT_PROGRAM = {
  name: 'Upper / Lower',
  days: [
    {
      id: 'UA', name: 'Upper A', focus: 'Chest · shoulders · triceps', items: [
        { ex: 'chest_press', sets: 4, lo: 6, hi: 10, rir: '1–2' },
        { ex: 'lat_pulldown', sets: 3, lo: 8, hi: 12, rir: '1–2' },
        { ex: 'shoulder_press', sets: 3, lo: 8, hi: 12, rir: '1–2' },
        { ex: 'machine_row', sets: 3, lo: 10, hi: 12, rir: '1–2' },
        { ex: 'pec_deck', sets: 3, lo: 10, hi: 15, rir: '0–1' },
        { ex: 'cable_lateral', sets: 4, lo: 12, hi: 20, rir: '0–1' },
        { ex: 'oh_triceps', sets: 3, lo: 10, hi: 15, rir: '0–1' }
      ]
    },
    {
      id: 'LA', name: 'Lower A', focus: 'Quads · calves · abs', items: [
        { ex: 'leg_press', sets: 3, lo: 8, hi: 12, rir: '1–2' },
        { ex: 'rdl', sets: 3, lo: 8, hi: 12, rir: '2' },
        { ex: 'leg_extension', sets: 3, lo: 10, hi: 15, rir: '0–1' },
        { ex: 'leg_curl_seated', sets: 2, lo: 10, hi: 15, rir: '0–1' },
        { ex: 'calf_raise', sets: 4, lo: 10, hi: 15, rir: '0–1' },
        { ex: 'hanging_leg_raise', sets: 3, lo: 10, hi: 15, rir: '1' }
      ]
    },
    {
      id: 'UB', name: 'Upper B', focus: 'Back · delts · biceps', items: [
        { ex: 'lat_pulldown', sets: 3, lo: 6, hi: 10, rir: '1–2' },
        { ex: 'chest_press', sets: 3, lo: 10, hi: 15, rir: '1' },
        { ex: 'machine_row', sets: 3, lo: 8, hi: 12, rir: '1–2' },
        { ex: 'shoulder_press', sets: 2, lo: 10, hi: 15, rir: '1' },
        { ex: 'reverse_pec_deck', sets: 3, lo: 12, hi: 20, rir: '0–1' },
        { ex: 'cable_lateral', sets: 4, lo: 12, hi: 20, rir: '0–1' },
        { ex: 'incline_curl', sets: 3, lo: 8, hi: 12, rir: '0–1' },
        { ex: 'pushdown_1arm', sets: 2, lo: 10, hi: 15, rir: '0–1' }
      ]
    },
    {
      id: 'LB', name: 'Lower B', focus: 'Hamstrings · glutes · arms', items: [
        { ex: 'rdl', sets: 3, lo: 6, hi: 10, rir: '2' },
        { ex: 'leg_press', sets: 3, lo: 10, hi: 15, rir: '1' },
        { ex: 'leg_curl_seated', sets: 3, lo: 8, hi: 12, rir: '0–1' },
        { ex: 'leg_extension', sets: 2, lo: 12, hi: 20, rir: '0–1' },
        { ex: 'calf_raise', sets: 4, lo: 12, hi: 20, rir: '0–1' },
        { ex: 'db_curl', sets: 3, lo: 8, hi: 12, rir: '0–1' },
        { ex: 'cable_crunch', sets: 3, lo: 10, hi: 15, rir: '1' }
      ]
    }
  ]
};

/* Your log from before the plan (Dec 2026). Dates are approximate. */
window.BASELINE = [
  {
    id: 'base-upper', dayId: 'base', name: 'Upper body + abs (before plan)', date: '2026-12-17', at: 1, entries: [
      { ex: 'lat_pulldown', sets: [{ w: 40, r: 9 }, { w: 40, r: 8 }] },
      { ex: 'shoulder_press', sets: [{ w: 45, r: 11 }, { w: 45, r: 11 }] },
      { ex: 'machine_row', note: 'logged as 15|8, 14|8', sets: [{ w: 25, r: 15 }, { w: 25, r: 14 }] },
      { ex: 'chest_press', note: '12.5 kg each hand, new machine', sets: [{ w: 12.5, r: 13 }, { w: 12.5, r: 13 }] },
      { ex: 'reverse_pec_deck', sets: [{ w: 19, r: 11 }, { w: 19, r: 9 }] },
      { ex: 'pec_deck', sets: [{ w: 29, r: 15 }, { w: 34, r: 7 }] },
      { ex: 'cable_lateral', sets: [{ w: 4, rL: 11, rR: 13 }, { w: 4, rL: 10, rR: 9 }] },
      { ex: 'db_curl', sets: [{ w: 16, r: 13 }, { w: 16, r: 9 }] },
      { ex: 'triceps_pushdown', sets: [{ w: 24, r: 13 }, { w: 24, r: 12 }] }
    ]
  },
  {
    id: 'base-lower', dayId: 'base', name: 'Legs + abs + arms (before plan)', date: '2026-12-18', at: 1, entries: [
      { ex: 'leg_press', sets: [{ w: 55, r: 26 }, { w: 60, r: 25 }] },
      { ex: 'rdl', sets: [{ w: 25, r: 17 }, { w: 30, r: 12 }] },
      { ex: 'leg_extension', sets: [{ w: 45, r: 17 }, { w: 45, r: 14 }] },
      { ex: 'leg_curl_lying', sets: [{ w: 25, r: 17 }, { w: 25, r: 11 }] },
      { ex: 'calf_raise', note: '60 kg on the machine scale', sets: [{ w: 40, r: 11 }, { w: 40, r: 15 }, { w: 40, r: 12 }] },
      { ex: 'crunch', sets: [{ w: 0, r: 11 }, { w: 0, r: 14 }] },
      { ex: 'hanging_leg_raise', sets: [{ w: 0, r: 16 }, { w: 0, r: 11 }] },
      { ex: 'db_curl', sets: [{ w: 12, r: 13 }, { w: 12, r: 13 }, { w: 12, r: 9 }] },
      { ex: 'pushdown_1arm', sets: [{ w: 9, rL: 9, rR: 11 }, { w: 9, rL: 5, rR: 7 }] }
    ]
  }
];

/* What the log says, and what changed. */
window.ANALYSIS = [
  { h: 'Too few hard sets per muscle', p: 'Two sets per exercise gives most muscles about 4 hard sets a week if each day runs once. Growth keeps rising with weekly sets up to roughly 10–20 per muscle. The new plan lands most muscles at 10–14, split over two sessions.', src: ['volume', 'pelland', 'freq'] },
  { h: 'Some weights are too light for the reps', p: 'Leg press 26 and 25 reps, RDL 17, leg curl 17, leg extension 17. Very high reps still build muscle when close to failure, but effort is hard to judge and sets drag on. Loads go up so you land in the target range: leg press starts around 75 kg.', src: ['load'] },
  { h: 'Rep drop-offs point to short rest', p: 'Curls 13 to 9, leg curl 17 to 11, single-arm pushdown 7/5 on set 2. Rest 2–3 min on big lifts and about 1.5–2 min on small ones; the timer starts on its own when you log a set.', src: ['rest'] },
  { h: 'Your left side is weaker', p: 'Lateral raise left 11/10 vs right 13/9; pushdown left 9/5 vs right 11/7. Unilateral moves log both arms, start with the left, and the right stops at the left\'s reps.', src: [] },
  { h: 'Swaps for long muscle lengths', p: 'Lying curl to seated curl, pushdown to overhead extension, add incline curls and a 2 s pause at the bottom of calf raises. These train muscles in a stretched position, which repeatedly grew more muscle in studies.', src: ['legcurl', 'triceps', 'calves', 'legext', 'rom'] },
  { h: 'One weight per exercise', p: 'Changing weight between sets (pec deck 29 to 34, leg press 55 to 60) makes progress hard to read. Keep one working weight for all sets, add reps, then add weight once every set hits the top of the range.', src: ['overload'] },
  { h: 'Worth keeping', p: 'Machines (stable, easy to push hard), rear delts, lateral raises, calves and abs. Most people skip these; they make a big difference to how a physique looks.', src: [] }
];

window.PRINCIPLES = [
  { k: 'Volume', v: '10–20 hard sets / muscle / week', p: 'More weekly sets, more growth, with diminishing returns. Start near 10 and add sets to lagging muscles.', src: ['volume', 'pelland'] },
  { k: 'Effort', v: '0–3 reps left in the tank', p: 'Sets should end close to failure. Isolation moves can go to 0–1 reps left; big compounds 1–2 so technique holds.', src: ['failure', 'rir'] },
  { k: 'Reps', v: '6–20 reps works', p: 'Light and heavy loads build similar muscle when sets are hard. Big lifts 6–12, small lifts 10–20.', src: ['load'] },
  { k: 'Progression', v: 'Double progression', p: 'Keep the weight and add reps. Once every set hits the top of the range, add the smallest weight step.', src: ['overload'] },
  { k: 'Rest', v: '2–3 min big lifts, 1.5–2 small', p: 'Longer rest kept performance up and produced more growth in trained lifters.', src: ['rest'] },
  { k: 'Frequency', v: 'Each muscle 2× a week', p: 'Splitting weekly sets over two sessions keeps every set high quality.', src: ['freq'] },
  { k: 'Stretch', v: 'Train long muscle lengths', p: 'Full range with a controlled, deep stretch. Never cut the bottom of the rep short.', src: ['rom', 'legcurl', 'triceps', 'calves'] },
  { k: 'Protein', v: '≈1.6 g/kg/day', p: 'Up to ~2.2 g/kg if cutting. Spread over 3–5 meals. Sleep 7–9 h.', src: ['protein'] }
];
