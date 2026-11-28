/* ══ Skin Knowledge — rendering + modal logic ══
   Depends on: SKIN_LIBRARY (skin-library.js), t() (translations.js)
   Standalone file — does not require script.js modifications */

let _skActiveGroup = 'all';

function toggleSkChip(btn) {
  document.querySelectorAll('.sk-chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  _skActiveGroup = btn.dataset.skGroup;
  renderSkinKnowledge();
}

function resetSkinKnowledge() {
  document.getElementById('sk-search').value = '';
  _skActiveGroup = 'all';
  document.querySelectorAll('.sk-chip').forEach(c => {
    c.classList.toggle('active', c.dataset.skGroup === 'all');
  });
  renderSkinKnowledge();
}

function renderSkinKnowledge() {
  const grid = document.getElementById('sk-grid');
  const countEl = document.getElementById('sk-count');
  const shownEl = document.getElementById('sk-hero-shown');
  if (!grid) return;

  const q = (document.getElementById('sk-search').value || '').toLowerCase().trim();

  let filtered = SKIN_LIBRARY.filter(p => {
    // Group filter
    if (_skActiveGroup !== 'all' && p.group !== _skActiveGroup) return false;
    // Search filter
    if (q) {
      const haystack = (p.title + ' ' + p.id + ' ' + (p.alsoKnown || '') + ' ' + p.group + ' ' + p.shortDesc).toLowerCase();
      return haystack.includes(q);
    }
    return true;
  });

  if (shownEl) shownEl.textContent = filtered.length;

  if (filtered.length === 0) {
    grid.innerHTML = '<div style="text-align:center;padding:40px 20px;color:var(--muted);font-size:0.92rem;">No matching skin profiles found.</div>';
    if (countEl) { countEl.style.display = 'block'; countEl.textContent = '0 results'; }
    return;
  }

  if (countEl) countEl.style.display = 'none';

  grid.innerHTML = filtered.map(p => {
    const relatedHtml = (p.related || []).slice(0, 4).map(r => {
      const rProfile = SKIN_LIBRARY.find(x => x.id === r);
      const label = rProfile ? rProfile.title : r.replace(/-/g, ' ');
      return `<span class="sk-related-chip">${label}</span>`;
    }).join('');

    return `
      <div class="sk-card" onclick="openSkinModal('${p.id}')">
        <div class="sk-card-head">
          <div class="sk-card-title">${p.title}</div>
          <span class="sk-badge" data-group="${p.group}">${_skGroupLabel(p.group)}</span>
        </div>
        <div class="sk-card-desc">${p.shortDesc}</div>
        ${relatedHtml ? `<div class="sk-card-related">${relatedHtml}</div>` : ''}
        <div class="sk-card-more">Learn more</div>
      </div>
    `;
  }).join('');
}

function _skGroupLabel(group) {
  const map = {
    'Skin type': typeof t === 'function' ? t('sk_chip_type') || 'Skin Type' : 'Skin Type',
    'Concern': typeof t === 'function' ? t('sk_chip_concern') || 'Concern' : 'Concern',
    'Skin pattern': typeof t === 'function' ? t('sk_chip_pattern') || 'Pattern' : 'Pattern',
    'Condition': typeof t === 'function' ? t('sk_chip_condition') || 'Condition' : 'Condition',
  };
  return map[group] || group;
}

/* ── Detail Modal ── */

function openSkinModal(id) {
  const p = SKIN_LIBRARY.find(x => x.id === id);
  if (!p) return;

  const overlay = document.getElementById('sk-overlay');
  const modal = document.getElementById('sk-modal');
  const content = document.getElementById('sk-modal-content');

  let html = `
    <div class="sk-modal-header">
      <div>
        <div class="sk-modal-title">${p.title}</div>
        <span class="sk-badge" data-group="${p.group}" style="margin-top:6px;display:inline-flex">${_skGroupLabel(p.group)}</span>
      </div>
      <button class="sk-modal-close" onclick="closeSkinModal()" aria-label="Close">✕</button>
    </div>
  `;

  if (p.alsoKnown) {
    html += `<div class="sk-modal-aka"><strong>Also known as:</strong> ${p.alsoKnown}</div>`;
  }

  // At a glance
  if (p.glance && p.glance.length) {
    html += `<div class="sk-section-title">✦ At a Glance</div>`;
    html += `<ul class="sk-bullets">${p.glance.map(b => `<li>${b}</li>`).join('')}</ul>`;
  }

  // How to recognise
  if (p.signs && p.signs.length) {
    html += `<div class="sk-section-title">🔍 How to Recognise It</div>`;
    html += `<ul class="sk-bullets">${p.signs.map(s => `<li>${s}</li>`).join('')}</ul>`;
  }

  // Triggers
  if (p.triggers && p.triggers.length) {
    html += `<div class="sk-section-title">⚡ Triggers & Aggravators</div>`;
    html += `<ul class="sk-bullets">${p.triggers.map(t => `<li>${t}</li>`).join('')}</ul>`;
  }

  // What helps
  if (p.helps && p.helps.length) {
    html += `<div class="sk-section-title">💚 What Helps</div>`;
    html += `<div class="sk-chip-row">${p.helps.map(h => `<span class="sk-help-chip">${h}</span>`).join('')}</div>`;
  }

  // What to avoid
  if (p.avoid && p.avoid.length) {
    html += `<div class="sk-section-title">🚫 What to Avoid</div>`;
    html += `<div class="sk-chip-row">${p.avoid.map(a => `<span class="sk-avoid-chip">${a}</span>`).join('')}</div>`;
  }

  // Myths vs facts
  if (p.myths && p.myths.length) {
    html += `<div class="sk-section-title">💡 Myths vs Facts</div>`;
    html += p.myths.map(m => `
      <div class="sk-myth-card">
        <div class="sk-myth-label">Myth</div>
        <div class="sk-myth-text">"${m.myth}"</div>
        <div class="sk-fact-label">Fact</div>
        <div class="sk-fact-text">${m.fact}</div>
      </div>
    `).join('');
  }

  // Timeline
  if (p.timeline) {
    html += `<div class="sk-section-title">⏱ Timeline & Expectations</div>`;
    html += `<div class="sk-timeline">${p.timeline}</div>`;
  }

  // When to see a derm
  if (p.seeDerm && p.seeDerm.length) {
    html += `<div class="sk-section-title">🩺 When to See a Dermatologist</div>`;
    html += `<div class="sk-derm-box">`;
    html += `<ul class="sk-bullets">${p.seeDerm.map(d => `<li>${d}</li>`).join('')}</ul>`;
    html += `</div>`;
  }

  // Related profiles
  if (p.related && p.related.length) {
    const relatedLinks = p.related.map(r => {
      const rp = SKIN_LIBRARY.find(x => x.id === r);
      const label = rp ? rp.title : r.replace(/-/g, ' ');
      return `<span class="sk-related-link" onclick="event.stopPropagation();openSkinModal('${r}')">${label}</span>`;
    });
    html += `
      <div class="sk-related-section">
        <div class="sk-related-title">Related Profiles</div>
        <div class="sk-related-grid">${relatedLinks.join('')}</div>
      </div>
    `;
  }

  content.innerHTML = html;
  overlay.classList.add('open');
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeSkinModal() {
  const overlay = document.getElementById('sk-overlay');
  const modal = document.getElementById('sk-modal');
  if (overlay) overlay.classList.remove('open');
  if (modal) modal.classList.remove('open');
  document.body.style.overflow = '';
}

// Close on Escape
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') closeSkinModal();
});

// Auto-render when page becomes visible
if (typeof window._skInitDone === 'undefined') {
  window._skInitDone = true;
  // Initial render if the page is already visible
  document.addEventListener('DOMContentLoaded', function() {
    // Set "All" chip active by default
    const allChip = document.querySelector('.sk-chip[data-sk-group="all"]');
    if (allChip) allChip.classList.add('active');
    renderSkinKnowledge();
  });
}

/* Hook into showPage without modifying script.js —
   intercept showPage calls to trigger rendering for our page */
(function() {
  const _origShowPage = window.showPage;
  if (typeof _origShowPage === 'function') {
    window.showPage = function(id, triggerBtn) {
      _origShowPage(id, triggerBtn);
      if (id === 'skinknowledge') renderSkinKnowledge();
    };
  }
  // Also handle case where showPage isn't defined yet (scripts loaded before script.js)
  if (typeof _origShowPage !== 'function') {
    // Wait for script.js to define showPage, then patch
    const _waitForShowPage = setInterval(function() {
      if (typeof window.showPage === 'function' && !window._skPatched) {
        window._skPatched = true;
        const orig = window.showPage;
        window.showPage = function(id, triggerBtn) {
          orig(id, triggerBtn);
          if (id === 'skinknowledge') renderSkinKnowledge();
        };
        clearInterval(_waitForShowPage);
      }
    }, 100);
    // Stop after 10 seconds
    setTimeout(function() { clearInterval(_waitForShowPage); }, 10000);
  }
})();
