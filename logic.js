/* Lógica pura de la rutina: rotación, contador semanal y avisos. Sin DOM, para poder probarla. */
(function(root){
  var ROTATION = [1,3,4,5,6];
  function real(e){ return e && e.sets ? e.sets.filter(function(s){ return !!s; }) : []; }
  function parse(k){ var q = k.split("-"); return new Date(+q[0], +q[1]-1, +q[2]); }
  function key(d){ function p(n){ return (n<10?"0":"")+n; } return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate()); }
  function idsOn(log, date){
    /* Un plan B ("id_b") cuenta como su ejercicio original */
    return Object.keys(log||{}).filter(function(id){ return (log[id]||[]).some(function(e){ return e.d===date && real(e).length; }); }).map(function(id){ return id.replace(/_b$/, ""); });
  }
  function sessionDates(log){
    var seen = {};
    Object.keys(log||{}).forEach(function(id){ (log[id]||[]).forEach(function(e){ if(real(e).length) seen[e.d] = (seen[e.d]||0)+1; }); });
    return Object.keys(seen).filter(function(d){ return seen[d] >= 2; }).sort();
  }
  function after(k){ return ROTATION[(ROTATION.indexOf(k)+1) % ROTATION.length]; }
  /* prefer: en empate, gana el entreno que tocaba */
  function classify(log, date, days, prefer){
    var ids = idsOn(log, date), bestK = null, bestN = 0;
    ROTATION.forEach(function(k){
      var d = days.filter(function(x){ return x.key===k; })[0]; if(!d || !d.ex) return;
      var n = d.ex.filter(function(x){ return ids.indexOf(x.id) >= 0; }).length;
      if(n > bestN || (n === bestN && n > 0 && k === prefer)){ bestN = n; bestK = k; }
    });
    return bestK;
  }
  /* Sesiones en orden, cada una con su entreno; las que no encajan en ninguno se saltan. */
  function history(log, days){
    var out = [], expect = ROTATION[0];
    sessionDates(log).forEach(function(d){
      var k = classify(log, d, days, expect); if(k == null) return;
      out.push({ d:d, k:k }); expect = after(k);
    });
    return out;
  }
  function nextWorkout(log, days, today){
    var h = history(log, days).filter(function(x){ return x.d <= today; });
    if(!h.length) return ROTATION[0];
    var last = h[h.length-1];
    return last.d === today ? last.k : after(last.k);
  }
  function weekStart(today){ var d = parse(today); d.setDate(d.getDate() - (d.getDay()+6)%7); return key(d); }
  function weekCount(log, today){
    var a = weekStart(today), e = parse(a); e.setDate(e.getDate()+6); var b = key(e);
    return sessionDates(log).filter(function(d){ return d >= a && d <= b; }).length;
  }
  function needsBump(sets, target, planned){
    if(!sets || !sets.length || !target) return false;
    var reps = sets.map(function(s){ return s.r||0; });
    if(sets.length >= planned && Math.min.apply(null, reps) >= target) return true;
    return sets.length >= planned && reps[reps.length-1] >= target + 4;
  }
  function suspicious(w, prev){ return !!(prev > 0 && w != null && (w >= 2*prev || w <= prev/2)); }
  function bodyDue(body, today){
    if(!body || !body.length) return true;
    return Math.round((parse(today) - parse(body[body.length-1].d))/86400000) >= 7;
  }
  var RL = { ROTATION:ROTATION, sessionDates:sessionDates, classify:classify, history:history, nextWorkout:nextWorkout, weekStart:weekStart, weekCount:weekCount, needsBump:needsBump, suspicious:suspicious, bodyDue:bodyDue };
  if(typeof module !== "undefined" && module.exports) module.exports = RL; else root.RL = RL;
})(this);
