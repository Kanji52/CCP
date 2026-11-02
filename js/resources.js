"use strict";

/* ---- RESOURCES (shared study materials) ---- */
function renderResources(v) {
  v.innerHTML = `
    <div class="section-head" style="margin-top:0">
      <div>
        <h2>Resources</h2>
        <div class="muted" style="font-size:calc(13.5px * var(--ts, 1))">
          Share study materials with your classmates and find what others posted.
        </div>
      </div>
    </div>

    <div class="card pad" style="margin-bottom:20px">
      <h3 style="margin-bottom:14px">Share a resource</h3>

      <div class="form-grid">
        <div class="field">
          <label for="res-course">Course</label>
          <select id="res-course">
            ${COURSES.map(c => `
              <option value="${c.split(' ')[0]}">${c}</option>
            `).join('')}
          </select>
        </div>

        <div class="field">
          <label for="res-kind">Kind</label>
          <select id="res-kind">
            <option>Notes</option>
            <option>Summary</option>
            <option>Past paper</option>
            <option>Slides</option>
            <option>Link</option>
            <option>Other</option>
          </select>
        </div>
      </div>

      <div class="field" style="margin-top:14px">
        <label for="res-title">Title</label>
        <input id="res-title" placeholder="e.g. Chapter 3 summary">
      </div>

      <div class="field" style="margin-top:14px">
        <label for="res-link">Link (optional)</label>
        <input id="res-link" placeholder="https://…">
      </div>

      <button type="button" class="btn btn-primary"
        style="margin-top:16px" onclick="addResource()">
        ${svg('plus', 17)}Share resource
      </button>
    </div>

    <div class="section-head">
      <h2 style="font-size:calc(18px * var(--ts, 1))">
        Shared by classmates
      </h2>
      <span class="muted" style="font-size:calc(13px * var(--ts, 1))">
        ${RESOURCES.length} item${RESOURCES.length !== 1 ? 's' : ''}
      </span>
    </div>

    <div class="grid">
      ${RESOURCES.length ? RESOURCES.map((r, index) => `
        <div class="card res-card"
          style="display:flex;flex-direction:column;padding:20px;min-width:0">

          <div class="row"
            style="gap:8px;margin-bottom:7px;flex-wrap:wrap">
            <span class="chip course">${r.course}</span>
            <span class="chip">${r.kind}</span>
          </div>

          <h3 style="font-size:calc(15.5px * var(--ts, 1));overflow-wrap:anywhere">
            ${r.title}
          </h3>

          <div class="muted"
            style="font-size:calc(12.5px * var(--ts, 1));margin-top:5px">
            by ${r.author}
          </div>

          <div class="res-actions"
            style="display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin-top:14px">

            ${r.link
              ? `
                <a class="btn btn-ghost btn-sm"
                  style="min-height:44px;text-decoration:none"
                  href="${r.link}" target="_blank" rel="noopener">
                  Open link
                </a>
              `
              : `
                <button type="button" class="btn btn-ghost btn-sm"
                  style="min-height:44px" disabled>
                  No file attached
                </button>
              `
            }

            ${r.author === 'You'
              ? `
                <button type="button" class="btn btn-ghost btn-sm"
                  style="color:var(--bad);min-height:44px"
                  onclick="deleteResource(${index})">
                  Delete
                </button>
              `
              : ''
            }
          </div>
        </div>
      `).join('') : `
        <div class="card pad"
          style="grid-column:1 / -1;text-align:center">
          <h3>No resources yet</h3>

          <p class="muted" style="margin-top:8px">
            Add notes, a summary, or a useful link to get started.
          </p>

          <button type="button" class="btn btn-primary"
            style="margin-top:16px"
            onclick="$('#res-title').focus()">
            ${svg('plus', 17)}Add your first resource
          </button>
        </div>
      `}
    </div>
  `;
}

function addResource() {
  const title = $('#res-title').value.trim();

  if (!title) {
    toast('Add a title', 'error');
    $('#res-title').focus();
    return;
  }

  RESOURCES.unshift({
    course: $('#res-course').value,
    kind: $('#res-kind').value,
    title,
    link: $('#res-link').value.trim(),
    author: 'You'
  });

  render();
  toast('Resource added for this session');
}

function deleteResource(index) {
  const resource = Number.isInteger(index) ? RESOURCES[index] : null;

  if (!resource) {
    toast('Resource not found', 'error');
    return;
  }

  if (resource.author !== 'You') {
    toast('You can only delete your own resources', 'error');
    return;
  }

  if (!window.confirm('Delete this resource? This cannot be undone.')) {
    return;
  }

  RESOURCES.splice(index, 1);
  render();
  toast('Resource deleted');
}