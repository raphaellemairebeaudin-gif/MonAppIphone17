
import * as db from '../../core/db.js?v=246';
import { h, icon, sheet, field, row, empty, today, fmtDate, longDate, toast, num, plur, errMsg, haptic } from '../../core/ui.js?v=246';

export const meta = { label: 'Entraînements', icon: 'barbell' };

const DAYS = [
  { idx: 1, label: 'Lundi' },
  { idx: 2, label: 'Mardi' },
  { idx: 3, label: 'Mercredi' },
  { idx: 4, label: 'Jeudi' },
  { idx: 5, label: 'Vendredi' },
  { idx: 6, label: 'Samedi' },
  { idx: 0, label: 'Dimanche' },
];

function getPlan() {
  const plans = db.all('plan').sort((a,b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  const row = plans.find(p => p.data.active !== false) || null;
  return { row, days: row?.data.days || {}, name: row?.data.name || 'Mon plan' };
}
async function savePlan(days, name) {
  const { row } = getPlan();
  if (row) return db.update(row.id, { ...row.data, name: name || row.data.name || 'Mon plan', days, active: true });
  return db.add('plan', { name: name || 'Mon plan', days, active: true });
}
function addMenu() {
  sheet('Ajouter', close => h('div', { class: 'notes-options' },
    h('button', { class: 'notes-option-row', onclick: () => { close(); window.appNavigate('#/train/live'); } },
      icon('barbell'), 'Démarrer une séance'),
    h('button',{class:'notes-option-row',onclick:()=>{close();workoutSheet();}},icon('calendar'),'Planifier une séance'),
    h('button', { class: 'notes-option-row', onclick: () => { close(); weekPlanSheet(); } },
      icon('calendar-repeat'), 'Nouveau plan d’entraînement'),
    h('button',{class:'notes-option-row',onclick:async()=>{close();const m=await import('../supplements/view.js?v=252');m.quickSupplement();}},icon('pill'),'Nouveau supplément')
  ));
}

const isCompleted = w => w.data.status === 'completed' || (!w.data.status && (w.data.date || '') <= today());
const isPending = w => w.data.status === 'planned' || (!w.data.status && (w.data.date || '') > today());
let cleaningExpired = false;
async function cleanupExpired() {
  if (cleaningExpired) return;
  const expired = db.all('workout').filter(w => w.data.status === 'planned' && w.data.date < today());
  if (!expired.length) return;
  cleaningExpired = true;
  try { for (const w of expired) await db.remove(w.id); }
  catch (e) { console.warn('Nettoyage des séances expirées impossible', e); }
  finally { cleaningExpired = false; }
}
export function render(ctx,param) {
  if(param==='live'||param?.startsWith('live-'))return liveSession(ctx,param==='live'?null:param.slice(5));
  ctx.setHead(({session:'Séance',history:'Historique',progress:'Progrès'}[param]||'Entraînement'),longDate(),{back:'#/gym'});

  ctx.setActions([]);
  ctx.setFab(addMenu);
  let showHistory=param==='history';

  const body = h('div',{class:'dedicated-content training-content'});
  ctx.main.append(body);

  function draw() {
    try {
      const now = today();
      const dow = new Date().getDay();
      const todayInfo = DAYS.find((d) => d.idx === dow);
      const { row: activePlan, days, name: planName } = getPlan();
      const todayRoutine = days[String(dow)];

      const allWorkouts = db.all('workout');

      const upcoming = allWorkouts.filter(w => isPending(w))
        .sort((a,b) => String(a.data.date||'').localeCompare(String(b.data.date||'')));
      const historyList = allWorkouts.filter(isCompleted)
        .sort((a,b) => (b.data.date || '').localeCompare(a.data.date || ''));
      const sections = [musclePanel(historyList),h('section',{class:'dedicated-summary feature-hero'},h('div',{class:'feature-hero-label'},icon('barbell'),h('h2',{},'Mon entraînement')),h('div',{class:'dedicated-metrics'},...[[upcoming.length,'À faire'],[historyList.length,'Terminés'],[todayRoutine?.exercises?.length||0,'Exercices aujourd’hui']].map(([v,l])=>h('div',{},h('strong',{},String(v)),h('span',{},l)))) )];

      if (activePlan) {
        sections.push(h('div', { class: 'card row tap', onclick: weekPlanSheet },
          h('div', { class: 'grow' }, h('div', { class: 't' }, planName),
            h('div', { class: 's' }, 'Plan actif · Répété chaque semaine')),
          icon('chevron-right')));
      }

      if (todayRoutine && (todayRoutine.exercises || []).length) {
        const exCount = (todayRoutine.exercises || []).length;

        sections.push(
          h('div', {
            class: 'card row tap',
            style: { display: 'block', marginTop: '6px' },
            onclick: () => startFromTemplate(todayRoutine),
          },
            h('div', { class: 'lbl' },
              h('span', {
                class: 'pos',
                style: { fontWeight: 600 },
              }, `Programme · ${todayInfo.label}`)
            ),
            h('div', {
              style: {
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                marginTop: '6px',
              },
            },
              h('div', { class: 'grow' },
                h('div', {
                  style: { fontSize: '18px', fontWeight: 600 },
                }, todayInfo.label),
                h('div', { class: 's' },
                  exCount ? plur(exCount, 'exercice') : 'Séance libre')
              ),
              h('span', {
                class: 'pill',
                style: {
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'var(--text)',
                  color: 'var(--bg)',
                },
              }, icon('player-play'), 'Démarrer')
            )
          )
        );
      }

      if (upcoming.length) {
        sections.splice(2,0,h('div', {},
          h('h3', { class: 'sec' }, 'Entraînements à faire'),
          upcoming.map(w => row(
            w.data.name || 'Sans titre',
            fmtDate(w.data.date) + ' · ' + plur((w.data.exercises || []).length, 'exercice'),
            h('button', { class: 'pill', type: 'button',
              onclick: e => { e.stopPropagation(); workoutSheet(w, { startNow: true }); }
            }, 'Démarrer'),
            () => workoutSheet(w)
          ))
        ));
      }

      if (historyList.length) {
        sections.push(
          h('div', {},
            h('div',{class:'dedicated-section-heading'},h('h2',{},'Historique'),historyList.length>5?h('button',{class:'link',type:'button',onclick:()=>{showHistory=!showHistory;draw();}},showHistory?'Réduire':'Tout afficher'):null),
            (showHistory?historyList:historyList.slice(0,5)).map((w) => {
              const exs = w.data.exercises || [];
              const sets = exs.reduce(
                (n, e) => n + (e.sets || []).length,
                0
              );

              return row(
                w.data.name || 'Sans titre',
                `${fmtDate(w.data.date)} · ${plur(exs.length, 'exercice')} · ${plur(sets, 'série')}`,
                null,
                () => workoutSheet(w)
              );
            })
          )
        );
      } else if (!upcoming.length && !activePlan) {
        sections.push(
          empty(
            'Aucun entraînement',
            'Touche + pour préparer un entraînement. Il ira dans l’historique une fois terminé.'
          )
        );
      }

      const supps=db.all('supp').sort((a,b)=>Number(a.data.remaining||0)-Number(b.data.remaining||0));
      const preview=h('section',{class:'integrated-supp'},h('div',{class:'integrated-heading'},h('h2',{},'Mes suppléments'),h('a',{href:'#/supp'},'Tout voir',icon('chevron-right'))),h('div',{class:'today-list'},...(supps.length?supps.slice(0,3).map(s=>h('a',{class:'integrated-supp-row',href:'#/supp'},icon('pill'),h('span',{class:'grow'},h('strong',{},s.data.name||'Supplément'),h('small',{},'Quantité restante')),h('strong',{class:'integrated-count'+(Number(s.data.remaining)<=10?' low':'')},String(s.data.remaining??0)))):[h('a',{class:'integrated-supp-row',href:'#/supp'},icon('pill'),'Gérer mes suppléments',icon('chevron-right'))])));
      sections.splice(Math.min(2,sections.length),0,preview);
      if(param==='progress')body.replaceChildren(...sections.slice(0,2).filter(x=>!x.querySelector('h3')));
      else if(param==='history'){const history=sections.find(x=>x.querySelector('.dedicated-section-heading h2')?.textContent==='Historique');body.replaceChildren(history||empty('Aucune séance terminée','Tes séances apparaîtront ici.'));}
      else if(param==='session')body.replaceChildren(...sections.filter(x=>x!==preview&&!x.classList.contains('muscle-panel')&&x!==sections[0]&&x.querySelector('.dedicated-section-heading h2')?.textContent!=='Historique'));
      else body.replaceChildren(...sections);
    } catch (err) {
      body.replaceChildren(
        h('p', {
          class: 'err',
        }, 'Erreur affichage : ' + (
          err && err.message ? err.message : String(err)
        ))
      );
    }
  }

  ctx.onData(draw);
  draw();
  // Conserver les séances passées : aucune suppression automatique.
}

function startFromTemplate(routine) {
  const prefilled = {
    name: DAYS.find(d => d.idx === new Date().getDay())?.label || 'Séance',
    date: today(),
    exercises: (routine.exercises || []).map((ex) => {
      const lastSets = lastExerciseSets(ex.name);

      return {
        name: ex.name,
        sets: lastSets || (
          ex.sets && ex.sets.length
            ? JSON.parse(JSON.stringify(ex.sets))
            : [{ reps: '', weight: '' }]
        ),
      };
    }),
  };

  workoutSheet(null, { initialData: prefilled });
}

function lastPerformance(name) {
  const key = name.toLowerCase();
  const now = today();

  const ws = db.all('workout')
    .filter((w) => isCompleted(w) && (w.data.date || '') <= now)
    .sort((a, b) =>
      (b.data.date || '').localeCompare(a.data.date || '')
    );

  for (const w of ws) {
    const ex = (w.data.exercises || []).find(
      (e) => e.name.toLowerCase() === key
    );

    if (ex && ex.sets && ex.sets.length) {
      const s = ex.sets.at(-1);
      const parts = [];

      if (s && s.reps) parts.push(s.reps + ' reps');
      if (s && s.weight) parts.push(s.weight + ' kg');

      if (parts.length) {
        return 'Dernier : ' + parts.join(' × ');
      }
    }
  }

  return '';
}

function lastExerciseSets(name) {
  const key = name.toLowerCase();
  const now = today();

  const ws = db.all('workout')
    .filter((w) => isCompleted(w) && (w.data.date || '') <= now)
    .sort((a, b) =>
      (b.data.date || '').localeCompare(a.data.date || '')
    );

  for (const w of ws) {
    const ex = (w.data.exercises || []).find(
      (e) => e.name.toLowerCase() === key
    );

    if (ex && ex.sets && ex.sets.length) {
      return ex.sets.map((s) => ({
        reps: s.reps || '',
        weight: s.weight || '',
      }));
    }
  }

  return null;
}

function buildExercisePicker(onSelect) {
  const searchIn = h('input', {
    placeholder: 'Rechercher ou créer un exercice…',
    oninput: () => drawList(),
    onkeydown: (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addTyped();
      }
    },
  });

  const listBox = h('div', {
    style: {
      maxHeight: '190px',
      overflowY: 'auto',
      background: 'var(--card)',
      borderRadius: '12px',
      marginTop: '8px',
      padding: '0 12px',
    },
  });

  const addTyped = () => {
    const val = searchIn.value.trim();

    if (!val) return;

    onSelect(val);
    searchIn.value = '';
    drawList();
  };

  function drawList() {
    const q = searchIn.value.trim().toLowerCase();

    const saved = library()
      .filter((e) =>
        !q || e.data.name.toLowerCase().includes(q)
      )
      .sort((a, b) =>
        a.data.name.localeCompare(b.data.name, 'fr')
      );

    const items = [];

    const exactMatch = saved.some(
      (e) => e.data.name.toLowerCase() === q
    );

    if (q && !exactMatch) {
      items.push(
        h('div', {
          class: 'row tap',
          style: { padding: '11px 0' },
          onclick: addTyped,
        },
          h('div', { class: 'grow' },
            h('div', { class: 't pos' },
              `+ Créer « ${searchIn.value.trim()} »`
            )
          ),
          icon('plus')
        )
      );
    }

    if (!saved.length && !q) {
      items.push(
        h('div', {
          class: 's',
          style: {
            padding: '12px 0',
            textAlign: 'center',
          },
        }, 'Aucun exercice enregistré. Écris un nom ci-dessus pour l’ajouter.')
      );
    } else {
      saved.forEach((ex) => {
        const last = lastPerformance(ex.data.name);

        const delBtn = ex.id ? h('button', {
          class: 'icon-btn sm',
          type: 'button',
          'aria-label': 'Supprimer de la liste',
          onclick: async (e) => {
            e.stopPropagation();

            if (!confirm(
              `Retirer « ${ex.data.name} » de ta liste d’exercices ?`
            )) return;

            try {
              await db.remove(ex.id);
              drawList();
            } catch (err) {
              toast(errMsg(err));
            }
          },
        }, icon('trash')) : null;

        items.push(
          h('div', {
            class: 'row tap',
            style: { padding: '10px 0' },
            onclick: () => {
              onSelect(ex.data.name);
              searchIn.value = '';
              drawList();
            },
          },
            h('div', { class: 'grow' },
              h('div', { class: 't' }, ex.data.name),
              h('div',{class:'s'},[ex.data.muscle,last].filter(Boolean).join(' · '))
            ),
            h('span', {
              class: 'pos',
              style: {
                fontSize: '13px',
                fontWeight: 500,
              },
            }, '+ Ajouter'),
            delBtn
          )
        );
      });
    }

    listBox.replaceChildren(...items);
  }

  drawList();

  return h('div', {
    style: { marginTop: '10px' },
  },
    h('div', { class: 'addrow' },
      searchIn,
      h('button', {
        class: 'btn',
        type: 'button',
        onclick: addTyped,
      }, icon('plus'), 'Ajouter')
    ),
    listBox
  );
}

async function ensureExercisesInLibrary(exercises) {
  const known = new Set(
    db.all('exercise').map((e) => e.data.name.toLowerCase())
  );

  for (const ex of exercises) {
    if (!known.has(ex.name.toLowerCase())) {
      await db.add('exercise', {
        name: ex.name,
        muscle: 'Autre',
      });

      known.add(ex.name.toLowerCase());
    }
  }
}

function workoutSheet(existing, opts = {}) {
  const now = today();
  let d;

  if (opts.initialData) {
    d = JSON.parse(JSON.stringify(opts.initialData));
  } else if (existing) {
    d = JSON.parse(JSON.stringify(existing.data));

    if (opts.startNow) {
      d.date = now;
    }
  } else {
    d = {
      name: '',
      date: now,
      exercises: [],
    };
  }

  d.exercises = d.exercises || [];
  if (!existing) d.status = 'planned';

  const title = opts.startNow
    ? 'Démarrer la séance'
    : existing
      ? 'Modifier l’entraînement'
      : 'Nouvel entraînement';

  sheet(title, (close) => {
    const err = h('p', { class: 'err' });

    const name = h('input', {
      value: d.name,
      placeholder: 'Pectoraux et triceps',
      oninput: () => {
        d.name = name.value;
      },
    });

    const saveBtn = h('button', {
      class: 'btn primary',
      type: 'button',
      onclick: save,
    }, 'Enregistrer');

    const date = h('input', {
      type: 'date',
      value: d.date,
      oninput: () => {
        d.date = date.value;
        saveBtn.textContent = 'Enregistrer';
      },
    });

    const exBox = h('div');

    const picker = buildExercisePicker((exName) => {
      const prev = lastExerciseSets(exName);

      d.exercises.push({
        name: exName,
        sets: prev || [{ reps: '', weight: '' }],
      });

      drawEx();
    });

    function drawEx() {
      exBox.replaceChildren(
        ...d.exercises.map((ex, i) =>
          h('div', { class: 'exblock' },
            h('div', { class: 'exhead' },
              h('strong', {}, ex.name),
              h('button', {
                class: 'icon-btn sm',
                type: 'button',
                'aria-label': 'Retirer l’exercice',
                onclick: () => {
                  d.exercises.splice(i, 1);
                  drawEx();
                },
              }, icon('trash'))
            ),
            ex.sets.map((s, j) =>
              h('div', { class: 'setrow' },
                h('span', {}, String(j + 1)),
                h('input', {
                  inputmode: 'numeric',
                  placeholder: 'reps',
                  value: s.reps,
                  oninput: (e) => {
                    s.reps = e.target.value;
                  },
                }),
                h('span', {}, '×'),
                h('input', {
                  inputmode: 'decimal',
                  placeholder: 'kg',
                  value: s.weight,
                  oninput: (e) => {
                    s.weight = e.target.value;
                  },
                }),
                h('button', {
                  class: 'icon-btn sm',
                  type: 'button',
                  'aria-label': 'Retirer la série',
                  onclick: () => {
                    ex.sets.splice(j, 1);
                    drawEx();
                  },
                }, icon('x'))
              )
            ),
            h('button', {
              class: 'link',
              type: 'button',
              onclick: () => {
                const l = ex.sets.at(-1) || {
                  reps: '',
                  weight: '',
                };

                ex.sets.push({
                  reps: l.reps,
                  weight: l.weight,
                });

                drawEx();
              },
            }, '+ Ajouter une série')
          )
        )
      );
    }

    async function save() {
      const n = d.name.trim();

      if (!n) {
        err.textContent = 'Donne un nom à l’entraînement.';
        return;
      }

      if (!date.value) {
        err.textContent = 'Choisis une date.';
        return;
      }

      d.name = n;
      d.date = date.value;
      delete d.planned;
      if (opts.startNow || opts.initialData) {
        d.status = 'completed';
        d.completedAt = new Date().toISOString();
      } else if (!existing || !isCompleted(existing)) {
        d.status = 'planned';
      } else {
        d.status = 'completed';
      }

      d.exercises.forEach((ex) =>
        ex.sets.forEach((s) => {
          s.reps = String(num(s.reps) || '');
          s.weight = String(num(s.weight) || '');
        })
      );

      if (d.status === 'planned' && d.date < today()) {
        err.textContent = 'Choisis aujourd’hui ou une date future.';
        return;
      }
      try {
        if (existing) {
          await db.update(existing.id, d);
        } else {
          await db.add('workout', d);
        }

        await ensureExercisesInLibrary(d.exercises);
        haptic('success');
        close();
      } catch (e) {
        err.textContent = errMsg(e);
      }
    }

    drawEx();

    return h('div', {},
      field('Nom', name),
      field('Date', date),
      h('h3', { class: 'sec' }, 'Exercices de la séance'),
      exBox,
      h('h3', { class: 'sec' }, 'Choisir un exercice'),
      picker,
      err,
      h('div', { class: 'btnrow' },
        existing && h('button', {
          class: 'btn danger',
          type: 'button',
          onclick: async () => {
            if (!confirm('Supprimer cet entraînement ?')) return;

            try {
              await db.remove(existing.id);
              close();
            } catch (e) {
              toast(errMsg(e));
            }
          },
        }, 'Supprimer'),
        saveBtn
      )
    );
  });
}

function weekPlanSheet() {
  const currentPlan = getPlan();
  const editing = !!currentPlan.row;
  const planName = h('input', {
    value: editing ? currentPlan.name : '',
    placeholder: 'Nom du plan',
    oninput: () => { draftName = planName.value; }
  });
  let draftName = editing ? currentPlan.name : '';
  let draftDays = JSON.parse(JSON.stringify(editing ? currentPlan.days : {}));
  sheet(editing ? 'Plan d’entraînement' : 'Nouveau plan d’entraînement', close => {
    const body = h('div');
    const err = h('p', { class: 'err' });
    const drawDays = () => {
      body.replaceChildren(
        field('Nom du plan', planName),
        h('p', { class: 'hint' }, 'Ce plan se répète chaque semaine jusqu’à ce que tu y mettes fin. Choisis les jours où tu souhaites t’entraîner.'),
        ...DAYS.map(day => {
          const exercises = draftDays[String(day.idx)]?.exercises || [];
          return row(day.label,
            exercises.length ? plur(exercises.length, 'exercice') : 'Repos / Aucun exercice',
            icon('chevron-right'),
            () => dayPlanSheet(day, draftDays, drawDays));
        }),
        err,
        h('div', { class: 'btnrow' },
          editing ? h('button', { class: 'btn danger', onclick: async () => {
            if (!confirm('Mettre fin à ce plan d’entraînement ? Les séances déjà enregistrées seront conservées.')) return;
            try {
              await db.update(currentPlan.row.id, { ...currentPlan.row.data, active: false, endedAt: new Date().toISOString() });
              toast('Plan terminé');
              close();
            } catch (e) { err.textContent = errMsg(e); }
          } }, 'Mettre fin au plan') : null,
          h('button', { class: 'btn primary', onclick: async () => {
            if (!draftName.trim()) { err.textContent = 'Donne un nom à ton plan.'; return; }
            try {
              await savePlan(draftDays, draftName.trim());
              await ensureExercisesInLibrary(Object.values(draftDays).flatMap(d => d.exercises || []));
              toast('Plan enregistré');
              close();
            } catch (e) { err.textContent = errMsg(e); }
          } }, editing ? 'Enregistrer les modifications' : 'Créer le plan')
        )
      );
    };
    drawDays();
    return body;
  });
}

function dayPlanSheet(day, draftDays, onSaved) {
  const exercises = JSON.parse(JSON.stringify(draftDays[String(day.idx)]?.exercises || []));
  sheet(day.label, close => {
    const err = h('p', { class: 'err' });
    const exBox = h('div');
    const picker = buildExercisePicker(name => {
      exercises.push({ name, sets: lastExerciseSets(name) || [{ reps: '', weight: '' }] });
      drawEx();
    });
    function drawEx() {
      exBox.replaceChildren(...exercises.map((ex, i) => h('div', { class: 'exblock' },
        h('div', { class: 'exhead' }, h('strong', {}, ex.name),
          h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Retirer l’exercice',
            onclick: () => { exercises.splice(i, 1); drawEx(); } }, icon('trash'))),
        ...(ex.sets || []).map((set, j) => h('div', { class: 'setrow' },
          h('span', {}, String(j + 1)),
          h('input', { inputmode: 'numeric', placeholder: 'reps', value: set.reps || '',
            oninput: e => { set.reps = e.target.value; } }),
          h('span', {}, '×'),
          h('input', { inputmode: 'decimal', placeholder: 'kg', value: set.weight || '',
            oninput: e => { set.weight = e.target.value; } }),
          h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Retirer la série',
            onclick: () => { ex.sets.splice(j, 1); drawEx(); } }, icon('x')))),
        h('button', { class: 'link', type: 'button', onclick: () => {
          const last = ex.sets?.at(-1) || { reps: '', weight: '' };
          (ex.sets ||= []).push({ ...last }); drawEx();
        } }, '+ Ajouter une série')
      )));
    }
    drawEx();
    return h('div', {},
      h('p', { class: 'hint' }, 'Ajoute les exercices prévus pour ' + day.label.toLowerCase() + '. Laisse vide pour un jour de repos.'),
      h('h3', { class: 'sec' }, 'Exercices prévus'),
      exBox,
      h('h3', { class: 'sec' }, 'Ajouter un exercice'),
      picker,
      err,
      h('div', { class: 'btnrow' },
        h('button', { class: 'btn primary', onclick: () => {
          if (exercises.length) {
            draftDays[String(day.idx)] = { name: day.label, exercises };
          } else {
            delete draftDays[String(day.idx)];
          }
          onSaved();
          close();
        } }, 'Enregistrer ' + day.label)
      )
    );
  });
}

export function quickWorkout(){window.appNavigate('#/train/live');}

const CATALOG=[
['Développé couché','Poitrine','Barre'],['Développé incliné haltères','Poitrine','Haltères'],['Écarté poulie','Poitrine','Poulie'],['Pompes','Poitrine','Corps'],['Tractions','Dos','Corps'],['Tirage vertical','Dos','Poulie'],['Rowing barre','Dos','Barre'],['Rowing haltère','Dos','Haltères'],['Développé militaire','Épaules','Barre'],['Élévations latérales','Épaules','Haltères'],['Oiseau','Épaules','Haltères'],['Curl haltères','Biceps','Haltères'],['Curl marteau','Biceps','Haltères'],['Extension triceps poulie','Triceps','Poulie'],['Dips','Triceps','Corps'],['Squat','Quadriceps','Barre'],['Presse à jambes','Quadriceps','Machine'],['Leg extension','Quadriceps','Machine'],['Leg curl','Ischio-jambiers','Machine'],['Soulevé de terre roumain','Ischio-jambiers','Barre'],['Hip thrust','Fessiers','Barre'],['Extensions mollets','Mollets','Machine'],['Crunch','Abdominaux','Corps'],['Gainage','Abdominaux','Corps']];
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function library(){const m=new Map(CATALOG.map(([name,muscle,equipment])=>[norm(name),{data:{name,muscle,equipment}}]));for(const e of db.all('exercise')){const old=m.get(norm(e.data.name));m.set(norm(e.data.name),{...e,data:{...old?.data,...e.data,muscle:e.data.muscle==='Autre'&&old?old.data.muscle:e.data.muscle}});}return [...m.values()];}
const GROUPS=['Poitrine','Dos','Épaules','Biceps','Triceps','Abdominaux','Quadriceps','Ischio-jambiers','Fessiers','Mollets'];
function muscleOf(name){const exact=library().find(e=>norm(e.data.name)===norm(name));if(GROUPS.includes(exact?.data.muscle))return exact.data.muscle;const n=norm(name);for(const [re,g] of [[/bench|developpe couche|pec|push.up|chest/,'Poitrine'],[/row|traction|pulldown|tirage/,'Dos'],[/lateral|shoulder|militaire/,'Épaules'],[/triceps|pushdown|dips/,'Triceps'],[/curl.*(leg|jambe)|leg curl|roumain|romanian/,'Ischio-jambiers'],[/curl/,'Biceps'],[/squat|leg press|presse|leg extension/,'Quadriceps'],[/hip thrust|glute/,'Fessiers'],[/calf|mollet/,'Mollets'],[/crunch|plank|gainage/,'Abdominaux']])if(re.test(n))return g;return null;}
function musclePanel(history){const last=new Map();for(const w of history){const stamp=Date.parse(w.data.completedAt||w.data.date+'T23:59:59');if(!Number.isFinite(stamp))continue;for(const e of w.data.exercises||[]){if(!(e.sets||[]).some(s=>Number(s.reps)>0))continue;const g=muscleOf(e.name);if(g)last.set(g,Math.max(last.get(g)||0,stamp));}}const status=g=>!last.has(g)?'unknown':Date.now()-last.get(g)<48*3600000?'recent':'recovered';
const ns='http://www.w3.org/2000/svg';function shape(tag,attrs){const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;}
function body(back){const svg=shape('svg',{viewBox:'0 0 140 280',role:'img','aria-label':back?'Dos':'Face'});const add=(d,g)=>svg.append(shape('path',{d,class:'muscle-shape '+(g?status(g):'unknown')}));svg.append(shape('ellipse',{cx:70,cy:23,rx:15,ry:20,class:'muscle-shape unknown'}));add('M60 40 L80 40 L83 53 L57 53 Z');for(const side of [1,-1]){const group=shape('g',{transform:side===-1?'translate(140 0) scale(-1 1)':''});const paths=[['M69 55 Q48 48 37 66 L43 86 Q58 92 69 79 Z',back?'Dos':'Poitrine'],['M37 62 Q22 64 25 87 L42 82 Z','Épaules'],['M25 87 L18 116 Q25 124 34 111 L42 85 Z',back?'Triceps':'Biceps'],['M18 116 L7 151 L15 155 L34 113 Z',null],['M69 82 L44 88 L48 124 L69 138 Z',back?'Dos':'Abdominaux'],['M48 124 L69 139 L68 158 L43 155 Z',back?'Fessiers':'Abdominaux'],['M43 156 L68 159 L62 207 L48 213 L39 189 Z',back?'Ischio-jambiers':'Quadriceps'],['M48 214 L62 210 L59 257 L48 260 L44 239 Z','Mollets'],['M48 261 L59 260 L61 273 L39 273 Z',null]];for(const [d,g] of paths)group.append(shape('path',{d,class:'muscle-shape '+(g?status(g):'unknown')}));svg.append(group);}return svg;}
return h('section',{class:'muscle-panel'},h('h2',{},'Récupération musculaire'),h('div',{class:'muscle-legend'},h('span',{class:'recent'},'● Récent'),h('span',{class:'recovered'},'● Récupéré'),h('span',{},'● Inconnu')),h('div',{class:'muscle-bodies'},body(false),body(true)),h('p',{class:'hint'},'Estimation à 48 h après une séance enregistrée, pas une mesure de récupération réelle.'),h('details',{},h('summary',{},'Détail par muscle'),GROUPS.map(g=>h('div',{class:'row'},h('span',{class:'grow'},g),h('span',{class:status(g)},status(g)==='recent'?'Récent':status(g)==='recovered'?'Récupéré':'Inconnu')))));}
let liveDraft=null;
function liveSession(ctx,plannedId=null){const owner=ctx.session?.user?.id;const planned=plannedId?db.get(plannedId):null;if(plannedId&&(!planned||!isPending(planned))){toast('Cette séance n’est plus disponible.');window.appNavigate('#/train');return;}if(!liveDraft||liveDraft.owner!==owner||((liveDraft.plannedId||null)!==plannedId)){if(liveDraft?.owner===owner&&!confirm('Remplacer la séance en cours non enregistrée ?')){window.appNavigate('#/train/live'+(liveDraft.plannedId?'-'+liveDraft.plannedId:''));return;}liveDraft={owner,plannedId,plannedVersion:planned?.updated_at,start:Date.now(),restEnd:0,exercises:(planned?.data.exercises||[]).map(ex=>({...ex,sets:(ex.sets?.length?ex.sets:[{reps:'',weight:''}]).map(s=>({...s,reps:String(s.reps??''),weight:String(s.weight??''),done:false}))})),name:planned?.data.name||'Séance '+(db.all('workout').length+1)};}const d=liveDraft;ctx.setHead('Séance en cours','',{back:'#/train'});ctx.setFab(null);const elapsed=h('strong'),rest=h('strong'),box=h('div',{class:'live-exercises'}),err=h('p',{class:'err'});const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');function tick(){elapsed.textContent=fmt(Math.max(0,Math.floor((Date.now()-d.start)/1000)));rest.textContent=fmt(Math.max(0,Math.ceil((d.restEnd-Date.now())/1000)));}const timer=setInterval(tick,500);ctx.onLeave(()=>clearInterval(timer));tick();const picker=()=>sheet('Bibliothèque d’exercices',close=>buildExercisePicker(name=>{d.exercises.push({name,sets:[{reps:'',weight:'',done:false}]});close();draw();}));function draw(){box.replaceChildren(...d.exercises.map((ex,i)=>h('section',{class:'live-exercise'},h('div',{class:'exhead'},h('div',{class:'grow'},h('strong',{},ex.name),h('p',{class:'s'},muscleOf(ex.name)||'Muscle non classé')),h('button',{class:'icon-btn',type:'button','aria-label':'Retirer exercice',onclick:()=>{if(confirm('Retirer cet exercice de la séance ?')){d.exercises.splice(i,1);draw();}}},icon('x'))),h('div',{class:'live-set-label'},'Série · Répétitions · kg · Validée'),ex.sets.map((s,j)=>h('div',{class:'setrow'},h('span',{},String(j+1)),h('input',{inputmode:'numeric',placeholder:'reps',value:s.reps,oninput:e=>{s.reps=e.target.value;}}),h('span',{},'×'),h('input',{inputmode:'decimal',placeholder:'kg',value:s.weight,oninput:e=>{s.weight=e.target.value;}}),h('button',{class:'pill '+(s.done?'done':''),type:'button','aria-label':'Valider série',onclick:()=>{if(!s.done&&!(Number(s.reps)>0)){toast('Entre les répétitions.');return;}s.done=!s.done;if(s.done)d.restEnd=Date.now()+90000;tick();draw();}},s.done?'✓':'○'))),h('button',{class:'link',type:'button',onclick:()=>{ex.sets.push({reps:'',weight:'',done:false});draw();}},'+ Série'))));}draw();const finish=h('button',{class:'btn primary',type:'button',onclick:async()=>{if(finish.disabled)return;const exercises=d.exercises.map(ex=>({...ex,sets:ex.sets.filter(s=>s.done)})).filter(ex=>ex.sets.length);if(!exercises.length){err.textContent='Valide au moins une série.';return;}if(exercises.some(ex=>ex.sets.some(s=>!/^\d+$/.test(s.reps)||Number(s.reps)<=0||!/^\d*(?:[.,]\d+)?$/.test(s.weight)))){err.textContent='Vérifie les répétitions et les charges.';return;}finish.disabled=true;try{const result={name:d.name,date:today(),status:'completed',completedAt:new Date().toISOString(),durationSeconds:Math.floor((Date.now()-d.start)/1000),exercises};if(d.plannedId){const original=db.get(d.plannedId);if(!original||original.updated_at!==d.plannedVersion||!isPending(original))throw Error('La séance planifiée a changé. Tes séries restent dans la séance en cours.');await db.update(d.plannedId,{...original.data,...result});}else await db.add('workout',result);liveDraft=null;window.appNavigate('#/train');}catch(e){err.textContent=errMsg(e);finish.disabled=false;}}},'Terminer');ctx.setActions([finish]);ctx.main.append(h('div',{class:'live-clock'},elapsed,h('span',{},'Durée')),h('input',{value:d.name,'aria-label':'Nom de séance',oninput:e=>d.name=e.target.value}),box,h('button',{class:'btn page-create',type:'button',onclick:picker},'+ Ajouter un exercice'),err,h('div',{class:'rest-dock'},h('span',{},'Repos'),rest,h('button',{class:'pill',type:'button',onclick:()=>{d.restEnd=Date.now()+90000;tick();}},'90 s'),h('button',{class:'pill',type:'button',onclick:()=>{d.restEnd=0;tick();}},'Reset')));}

export function planWorkout(){workoutSheet();}
