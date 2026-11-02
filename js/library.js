"use strict";
/* ---- LIBRARY ---- */

function libraryEscape(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

function renderLibrary(v) {
  const term = state.params.term || '';

  v.innerHTML = `
    <div class="section-head" style="margin-top:0">
      <div>
        <h2>Library</h2>
        <div class="muted" style="font-size:calc(13.5px * var(--ts, 1))">
          Study sets shared by students and clubs at your college.
        </div>
      </div>
    </div>

    <div class="lib-search">
      ${svg('search', 19)}
      <input id="library-search" type="search"
        aria-label="Search sets or courses"
        placeholder="Search sets or courses…"
        value="${libraryEscape(term)}"
        oninput="libSearch(this.value)" autofocus>
    </div>

    ${LIBRARY.length ? `
      <p class="muted" style="margin-bottom:16px">
        Saving shared sets is not available yet.
      </p>
    ` : ''}

    <div class="grid" id="library-results" aria-live="polite">
      ${libraryResultsHTML(term)}
    </div>
  `;
}

function libraryResultsHTML(term) {
  const query = String(term || '').trim().toLowerCase();

  if (!LIBRARY.length) {
    return `
      <div class="card pad" style="grid-column:1 / -1;text-align:center">
        <h3>No shared sets yet</h3>
        <p class="muted" style="margin-top:8px">
          Study sets shared by your college will appear here.
          You can create your own set in Study Sets.
        </p>
        <button type="button" class="btn btn-primary"
          style="margin-top:16px" onclick="go('sets')">
          Go to Study Sets
        </button>
      </div>
    `;
  }

  const list = LIBRARY.filter(l =>
    !query ||
    l.title.toLowerCase().includes(query) ||
    l.course.toLowerCase().includes(query)
  );

  if (!list.length) {
    return `
      <div class="card pad" style="grid-column:1 / -1;text-align:center">
        <h3>No sets match your search</h3>
        <p class="muted" style="margin-top:8px">
          Try a different title or course, or clear your search.
        </p>
        <button type="button" class="btn btn-ghost"
          style="margin-top:16px" onclick="clearLibrarySearch()">
          Clear search
        </button>
      </div>
    `;
  }

  return list.map(l => `
    <div class="card match-card" style="flex-wrap:wrap;min-width:0">
      <div class="set-swatch"
        style="width:46px;height:46px;background:${courseColor(l.course)}">
        ${libraryEscape(l.course.replace(/[^0-9]/g, '').slice(0, 3))}
      </div>

      <div style="flex:1;min-width:0;overflow-wrap:anywhere">
        <div class="row" style="gap:9px;flex-wrap:wrap">
          <strong>${libraryEscape(l.title)}</strong>
          <span class="chip course">${libraryEscape(l.course)}</span>
        </div>

        <div class="muted"
          style="font-size:calc(13px * var(--ts, 1));margin-top:3px">
          by ${libraryEscape(l.author)} · ${l.cards} cards · ${l.saves} saves
        </div>

        <div class="stars" style="margin-top:5px">
          ${'★'.repeat(l.rating)}${'☆'.repeat(5 - l.rating)}
        </div>
      </div>

      <button type="button" class="btn btn-ghost btn-sm"
        disabled title="Saving shared sets is not available yet">
        Save
      </button>
    </div>
  `).join('');
}

function libSearch(term) {
  state.params.term = term;

  const results = $('#library-results');

  if (results) {
    results.innerHTML = libraryResultsHTML(term);
  }
}

function clearLibrarySearch() {
  const input = $('#library-search');

  if (!input) return;

  input.value = '';
  libSearch('');
  input.focus();
}