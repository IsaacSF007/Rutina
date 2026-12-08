const test = require("node:test");
const assert = require("node:assert");
const RL = require("../logic.js");
const fx = require("./fixture.json");
const DAYS = [
  { key:0, rest:true }, { key:2, rest:true },
  { key:1, ex:["press_hombro_maq","lateral_maq","pecdeck_rev","curl_maq","triceps_cuerda","triceps_cabeza","plancha","cardio_post"].map(id=>({id})) },
  { key:3, ex:["jalon_recto","jalon_pecho","remo_polea","remo_apoyo","jalon_neutro","curl_barra","martillo","cardio_post"].map(id=>({id})) },
  { key:4, ex:["press_pecho_maq","press_incl","press_hombro_maq","lateral_maq","pecdeck","triceps_cuerda","cardio_post"].map(id=>({id})) },
  { key:5, ex:["cardio_largo","lateral_maq","jalon_recto","crunch"].map(id=>({id})) },
  { key:6, ex:["prensa_pie","prensa_sentada","ext_cuad","curl_femoral","hip_thrust","pantorrilla","abs_maq","cardio_post"].map(id=>({id})) }
];
const clone = o => JSON.parse(JSON.stringify(o));

test("classify maps logged dates to the right workout", () => {
  assert.strictEqual(RL.classify(fx.log, "2026-12-03", DAYS), 4);
  assert.strictEqual(RL.classify(fx.log, "2026-12-07", DAYS), 1);
  assert.strictEqual(RL.classify(fx.log, "2026-12-02", DAYS), 3);
});
test("nextWorkout follows the rotation", () => {
  assert.strictEqual(RL.nextWorkout(fx.log, DAYS, "2026-12-08"), 3);
  assert.strictEqual(RL.nextWorkout({}, DAYS, "2026-12-08"), 1);
});
test("nextWorkout keeps today's workout once started", () => {
  const log = clone(fx.log);
  log.jalon_pecho.push({ d:"2026-12-08", sets:[{w:70,r:10}] });
  log.remo_polea.push({ d:"2026-12-08", sets:[{w:50,r:10}] });
  assert.strictEqual(RL.nextWorkout(log, DAYS, "2026-12-08"), 3);
});
test("weekCount counts sessions Monday to Sunday", () => {
  assert.strictEqual(RL.weekCount(fx.log, "2026-12-08"), 1);
  assert.strictEqual(RL.weekCount(fx.log, "2026-12-06"), 3);
  assert.strictEqual(RL.weekCount(fx.log, "2026-12-14"), 0);
});
test("a date with one exercise is not a session", () => {
  const log = { a:[{ d:"2026-12-01", sets:[{w:1,r:1}] }] };
  assert.deepStrictEqual(RL.sessionDates(log), []);
});
test("needsBump", () => {
  assert.strictEqual(RL.needsBump([{w:30,r:15},{w:30,r:15},{w:30,r:15},{w:30,r:25}], 15, 4), true);
  assert.strictEqual(RL.needsBump([{w:30,r:10},{w:40,r:10},{w:40,r:10},{w:40,r:9}], 10, 4), false);
});
test("suspicious", () => {
  assert.strictEqual(RL.suspicious(65, 27.5), true);
  assert.strictEqual(RL.suspicious(30, 27.5), false);
  assert.strictEqual(RL.suspicious(40, null), false);
});
test("bodyDue", () => {
  assert.strictEqual(RL.bodyDue([], "2026-12-08"), true);
  assert.strictEqual(RL.bodyDue([{d:"2026-12-05",w:178}], "2026-12-08"), false);
  assert.strictEqual(RL.bodyDue([{d:"2026-12-01",w:178}], "2026-12-08"), true);
});

test("needsBump needs all sets even when the last one flew", () => {
  assert.strictEqual(RL.needsBump([{r:10},{r:8},{r:15}], 10, 4), false);
});
test("ties go to the workout that was expected next", () => {
  const log = {
    jalon_pecho:[{ d:"2026-12-02", sets:[{w:60,r:10}] }], remo_polea:[{ d:"2026-12-02", sets:[{w:45,r:10}] }],
    press_hombro_maq:[{ d:"2026-12-08", sets:[{w:40,r:10}] }], lateral_maq:[{ d:"2026-12-08", sets:[{w:30,r:15}] }]
  };
  assert.strictEqual(RL.nextWorkout(log, DAYS, "2026-12-08"), 4);
  assert.strictEqual(RL.nextWorkout(log, DAYS, "2026-12-09"), 5);
  assert.deepStrictEqual(RL.history(log, DAYS).map(x => x.k), [3, 4]);
});
