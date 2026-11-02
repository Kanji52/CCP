"use strict";

/* ---- FIND A PARTNER ---- */
function renderPartner(v) {
  const f = state.params.f || (
    state.params.f = {
      course: 'CS360',
      goal: 'together'
    }
  );

  const matched = state.params.matched;

  v.innerHTML = `
    <div class="section-head" style="margin-top:0">
      <div>
        <h2>Find a Study Partner</h2>
        <div class="muted"
          style="font-size:calc(13.5px * var(--ts, 1))">
          Tell us what you need — we match you with classmates from your college.
        </div>
      </div>
    </div>

    <div class="card pad" style="margin-bottom:20px">
      <div class="form-grid">
        <div class="field">
          <label for="f-course">Course</label>
          <select id="f-course">
            ${COURSES.map(c => {
              const code = c.split(' ')[0];

              return `
                <option value="${code}"
                  ${f.course === code ? 'selected' : ''}>
                  ${c}
                </option>
              `;
            }).join('')}
          </select>
        </div>

        <div class="field">
          <label for="f-avail">Availability</label>
          <select id="f-avail">
            <option>Any time</option>
            <option>Mornings</option>
            <option>Afternoons</option>
            <option>Evenings</option>
            <option>Weekends</option>
          </select>
        </div>
      </div>

      <div class="field" style="margin-top:16px">
        <label>What are you looking for?</label>

        <div class="seg" id="goalseg">
          <div
            class="seg-opt ${f.goal === 'together' ? 'active' : ''}"
            onclick="setGoal('together')">
            👥 Study together
          </div>

          <div
            class="seg-opt ${f.goal === 'learn' ? 'active' : ''}"
            onclick="setGoal('learn')">
            🎓 I want to be taught
          </div>

          <div
            class="seg-opt ${f.goal === 'teach' ? 'active' : ''}"
            onclick="setGoal('teach')">
            💡 I can teach
          </div>
        </div>
      </div>

      <button type="button" class="btn btn-primary"
        style="margin-top:18px" onclick="matchNow()">
        ${svg('partner', 17)}Find matches
      </button>
    </div>

    <div id="matches">
      ${matched ? renderMatches(f) : ''}
    </div>
  `;
}

function setGoal(g) {
  state.params.f.goal = g;

  document.querySelectorAll('#goalseg .seg-opt').forEach((element, i) => {
    element.classList.toggle(
      'active',
      ['together', 'learn', 'teach'][i] === g
    );
  });
}

function matchNow() {
  const f = state.params.f;

  f.course = $('#f-course').value;
  state.params.matched = true;

  $('#matches').innerHTML = renderMatches(f);
}

function renderMatches(f) {
  if (!PARTNERS.length) {
    return `
      <div class="card pad" style="text-align:center">
        <h3>No study partners yet</h3>

        <p class="muted" style="margin-top:8px">
          There are no study partner profiles to show yet.
          You can work on your study sets in the meantime.
        </p>

        <button type="button" class="btn btn-primary"
          style="margin-top:16px" onclick="go('sets')">
          Go to Study Sets
        </button>
      </div>
    `;
  }

  // Complementary goals: a learner matches a teacher, and vice versa.
  const want = f.goal === 'learn'
    ? 'teach'
    : f.goal === 'teach'
      ? 'learn'
      : 'together';

  const list = PARTNERS.map(p => {
    let score = 0;
    const reasons = [];

    if (p.course === f.course) {
      score += 3;
      reasons.push('Same course');
    }

    if (
      p.goal === want ||
      (f.goal === 'together' && p.goal === 'together')
    ) {
      score += 2;

      reasons.push(
        f.goal === 'together'
          ? 'Also wants a study buddy'
          : want === 'teach'
            ? 'Offers to teach'
            : 'Wants to learn'
      );
    }

    return { ...p, score, reasons };
  })
    .filter(p => p.score > 0)
    .sort((a, b) => b.score - a.score);

  if (!list.length) {
    return `
      <div class="card pad" style="text-align:center">
        <h3>No matches for these preferences</h3>

        <p class="muted" style="margin-top:8px">
          Try a different course or study goal,
          then select Find matches again.
        </p>

        <button type="button" class="btn btn-ghost"
          style="margin-top:16px"
          onclick="$('#f-course').focus()">
          Review preferences
        </button>
      </div>
    `;
  }

  return `
    <div class="section-head">
      <h2 style="font-size:calc(18px * var(--ts, 1))">
        ${list.length} match${list.length !== 1 ? 'es' : ''}
      </h2>

      <span class="muted"
        style="font-size:calc(13px * var(--ts, 1))">
        Best fit first
      </span>
    </div>

    <p class="muted" style="margin-bottom:16px">
      Connection requests are not available yet.
    </p>

    <div class="grid">
      ${list.map(p => `
        <div class="card match-card">
          <div class="pm-av"
            style="width:48px;height:48px;font-size:calc(16px * var(--ts, 1));background:${p.color}">
            ${initials(p.name)}
          </div>

          <div style="flex:1;min-width:0">
            <div class="row" style="gap:9px">
              <strong>${p.name}</strong>

              <span class="goal-tag goal-${p.goal}">
                ${goalShort(p.goal)}
              </span>
            </div>

            <div class="muted"
              style="font-size:calc(13px * var(--ts, 1));margin-top:2px">
              ${p.blurb}
            </div>

            <div class="match-reason">
              ${svg('check', 13)}
              ${p.reasons.join(' · ')} · ${p.avail}
            </div>
          </div>

          <button type="button" class="btn btn-primary btn-sm"
            disabled
            title="Connection requests are not available yet">
            Connect
          </button>
        </div>
      `).join('')}
    </div>
  `;
}