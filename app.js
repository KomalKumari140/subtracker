/**
 * SubTrackr — Subscription Tracker & Renewal Dashboard
 * =====================================================
 * Core application logic: state management, cost normalisation,
 * date calculations, and DOM rendering.
 */

(function () {
  'use strict';

  // ─── Constants ──────────────────────────────────────────────
  const STORAGE_KEY = 'subtrackr_subscriptions';
  const RENEW_SOON_DAYS = 7;

  // ─── Icon Color Palette for service badges ─────────────────
  const ICON_COLORS = [
    '#e74c3c', '#e67e22', '#f1c40f', '#2ecc71', '#1abc9c',
    '#3498db', '#9b59b6', '#e84393', '#00cec9', '#6c5ce7',
    '#fd79a8', '#00b894', '#fdcb6e', '#74b9ff', '#a29bfe',
  ];

  // ─── Seed Data (first launch only) ─────────────────────────
  function getDefaultSubscriptions() {
    const today = new Date();
    return [
      {
        id: generateId(),
        name: 'Netflix',
        cost: 15.49,
        cycle: 'monthly',
        renewalDate: offsetDate(today, 3),
        active: true,
      },
      {
        id: generateId(),
        name: 'Spotify',
        cost: 10.99,
        cycle: 'monthly',
        renewalDate: offsetDate(today, 12),
        active: true,
      },
      {
        id: generateId(),
        name: 'GitHub Copilot',
        cost: 100.00,
        cycle: 'yearly',
        renewalDate: offsetDate(today, 45),
        active: true,
      },
      {
        id: generateId(),
        name: 'AWS',
        cost: 29.99,
        cycle: 'monthly',
        renewalDate: offsetDate(today, 5),
        active: true,
      },
      {
        id: generateId(),
        name: 'Figma',
        cost: 144.00,
        cycle: 'yearly',
        renewalDate: offsetDate(today, 90),
        active: true,
      },
      {
        id: generateId(),
        name: 'ChatGPT Plus',
        cost: 20.00,
        cycle: 'monthly',
        renewalDate: offsetDate(today, 1),
        active: true,
      },
    ];
  }

  // ─── Utility helpers ───────────────────────────────────────
  function generateId() {
    return '_' + Math.random().toString(36).substring(2, 11);
  }

  function offsetDate(base, days) {
    const d = new Date(base);
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0]; // YYYY-MM-DD
  }

  function formatCurrency(num) {
    return num.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  function formatDateDisplay(isoStr) {
    const d = new Date(isoStr + 'T00:00:00');
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  function getInitial(name) {
    return name.charAt(0).toUpperCase();
  }

  function getIconColor(name) {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return ICON_COLORS[Math.abs(hash) % ICON_COLORS.length];
  }

  // ─── Cost Uniformity Engine ────────────────────────────────
  /** Normalise any subscription cost to a monthly rate */
  function normaliseToMonthly(cost, cycle) {
    return cycle === 'yearly' ? cost / 12 : cost;
  }

  // ─── Date Intersect Calculator ─────────────────────────────
  /**
   * Returns the number of days between today and the renewal date.
   * Negative values mean the renewal date has passed.
   */
  function daysUntilRenewal(renewalDateStr) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const renewal = new Date(renewalDateStr + 'T00:00:00');
    const diffMs = renewal - today;
    return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  }

  function isRenewingSoon(renewalDateStr) {
    const days = daysUntilRenewal(renewalDateStr);
    return days >= 0 && days <= RENEW_SOON_DAYS;
  }

  // ─── State Management ──────────────────────────────────────
  let subscriptions = [];

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        subscriptions = JSON.parse(raw);
      } else {
        subscriptions = getDefaultSubscriptions();
        saveState();
      }
    } catch {
      subscriptions = getDefaultSubscriptions();
      saveState();
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(subscriptions));
  }

  function addSubscription(sub) {
    subscriptions.push(sub);
    saveState();
    render();
    showToast(`"${sub.name}" added successfully!`, 'success');
  }

  function deleteSubscription(id) {
    const sub = subscriptions.find((s) => s.id === id);
    subscriptions = subscriptions.filter((s) => s.id !== id);
    saveState();
    render();
    if (sub) showToast(`"${sub.name}" removed.`, 'delete');
  }

  function toggleActive(id) {
    const sub = subscriptions.find((s) => s.id === id);
    if (sub) {
      sub.active = !sub.active;
      saveState();
      render();
    }
  }

  // ─── Rendering ─────────────────────────────────────────────

  function renderMetrics() {
    const activeSubs = subscriptions.filter((s) => s.active);
    const totalBurn = activeSubs.reduce(
      (sum, s) => sum + normaliseToMonthly(s.cost, s.cycle),
      0
    );
    const upcomingCount = activeSubs.filter((s) =>
      isRenewingSoon(s.renewalDate)
    ).length;

    // Burn
    document.getElementById('burn-amount').textContent =
      formatCurrency(totalBurn);
    document.getElementById('metric-burn-sub').textContent =
      `From ${activeSubs.length} active subscription${activeSubs.length !== 1 ? 's' : ''}`;

    // Alert
    document.getElementById('alert-count').textContent = upcomingCount;
    if (upcomingCount === 0) {
      document.getElementById('metric-alert-sub').textContent =
        'No upcoming renewals';
    } else {
      document.getElementById('metric-alert-sub').textContent =
        `${upcomingCount} renewal${upcomingCount !== 1 ? 's' : ''} within 7 days`;
    }
  }

  function renderTable() {
    const tbody = document.getElementById('subscription-tbody');
    const emptyState = document.getElementById('empty-state');
    const subCountEl = document.getElementById('sub-count');

    subCountEl.textContent = `${subscriptions.length} subscription${subscriptions.length !== 1 ? 's' : ''}`;

    if (subscriptions.length === 0) {
      tbody.innerHTML = '';
      emptyState.style.display = '';
      return;
    }

    emptyState.style.display = 'none';

    // Sort: renewing soon first, then by days ascending
    const sorted = [...subscriptions].sort((a, b) => {
      const dA = daysUntilRenewal(a.renewalDate);
      const dB = daysUntilRenewal(b.renewalDate);
      // Active before paused
      if (a.active !== b.active) return a.active ? -1 : 1;
      return dA - dB;
    });

    tbody.innerHTML = sorted
      .map((sub) => {
        const days = daysUntilRenewal(sub.renewalDate);
        const soon = isRenewingSoon(sub.renewalDate) && sub.active;
        const monthly = normaliseToMonthly(sub.cost, sub.cycle);
        const rowClass = !sub.active
          ? 'row-paused'
          : soon
            ? 'row-urgent'
            : '';
        const color = getIconColor(sub.name);

        let renewalHtml;
        if (soon) {
          renewalHtml = `
            <div class="renewal-info">
              <span class="renewal-date">${formatDateDisplay(sub.renewalDate)}</span>
              <span class="badge-renewing-soon">⚠ Renewing Soon · ${days}d</span>
            </div>`;
        } else if (days < 0) {
          renewalHtml = `
            <div class="renewal-info">
              <span class="renewal-date">${formatDateDisplay(sub.renewalDate)}</span>
              <span class="renewal-days" style="color:var(--accent-red);">Overdue by ${Math.abs(days)}d</span>
            </div>`;
        } else {
          renewalHtml = `
            <div class="renewal-info">
              <span class="renewal-date">${formatDateDisplay(sub.renewalDate)}</span>
              <span class="renewal-days">${days} day${days !== 1 ? 's' : ''} remaining</span>
            </div>`;
        }

        return `
          <tr class="${rowClass}" data-id="${sub.id}">
            <td data-label="Service">
              <div class="service-cell">
                <div class="service-icon" style="background:${color}">${getInitial(sub.name)}</div>
                <span class="service-name">${escapeHtml(sub.name)}</span>
              </div>
            </td>
            <td data-label="Cost">
              <div class="cost-display">
                <span class="cost-original">$${formatCurrency(sub.cost)}</span>
                ${sub.cycle === 'yearly' ? `<span class="cost-normalized">~$${formatCurrency(monthly)}/mo</span>` : ''}
              </div>
            </td>
            <td data-label="Cycle">
              <span class="cycle-badge cycle-badge--${sub.cycle}">${sub.cycle}</span>
            </td>
            <td data-label="Renewal">
              ${renewalHtml}
            </td>
            <td data-label="Status">
              <label class="toggle-switch" id="toggle-${sub.id}">
                <input type="checkbox" ${sub.active ? 'checked' : ''} data-toggle-id="${sub.id}">
                <span class="toggle-slider"></span>
                <span class="toggle-label">${sub.active ? 'Active' : 'Paused'}</span>
              </label>
            </td>
            <td data-label="Actions">
              <button class="btn-delete" data-delete-id="${sub.id}" title="Delete subscription">✕ Delete</button>
            </td>
          </tr>`;
      })
      .join('');
  }

  function render() {
    renderMetrics();
    renderTable();
  }

  // ─── HTML escaping ─────────────────────────────────────────
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ─── Toast Notifications ───────────────────────────────────
  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    const icon = type === 'success' ? '✓' : '✕';
    toast.innerHTML = `<span>${icon}</span> ${escapeHtml(message)}`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-exit');
      toast.addEventListener('animationend', () => toast.remove());
    }, 2800);
  }

  // ─── Form Handling ─────────────────────────────────────────
  function initForm() {
    const form = document.getElementById('subscription-form');
    const nameInput = document.getElementById('input-service-name');
    const costInput = document.getElementById('input-cost');
    const cycleSelect = document.getElementById('select-billing-cycle');
    const dateInput = document.getElementById('input-renewal-date');

    // Set default date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    dateInput.value = tomorrow.toISOString().split('T')[0];
    dateInput.min = new Date().toISOString().split('T')[0];

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      clearValidation();

      // Validate
      let valid = true;
      if (!nameInput.value.trim()) {
        nameInput.classList.add('input-error');
        valid = false;
      }
      if (!costInput.value || parseFloat(costInput.value) <= 0) {
        costInput.classList.add('input-error');
        valid = false;
      }
      if (!dateInput.value) {
        dateInput.classList.add('input-error');
        valid = false;
      }

      if (!valid) return;

      const sub = {
        id: generateId(),
        name: nameInput.value.trim(),
        cost: parseFloat(costInput.value),
        cycle: cycleSelect.value,
        renewalDate: dateInput.value,
        active: true,
      };

      addSubscription(sub);

      // Reset form
      nameInput.value = '';
      costInput.value = '';
      cycleSelect.value = 'monthly';
      const nextTomorrow = new Date();
      nextTomorrow.setDate(nextTomorrow.getDate() + 1);
      dateInput.value = nextTomorrow.toISOString().split('T')[0];
      nameInput.focus();
    });

    // Clear error styling on input
    [nameInput, costInput, dateInput].forEach((el) => {
      el.addEventListener('input', () => el.classList.remove('input-error'));
    });
  }

  function clearValidation() {
    document.querySelectorAll('.input-error').forEach((el) => {
      el.classList.remove('input-error');
    });
  }

  // ─── Event Delegation for table actions ────────────────────
  function initTableEvents() {
    const tbody = document.getElementById('subscription-tbody');

    tbody.addEventListener('change', (e) => {
      if (e.target.dataset.toggleId) {
        toggleActive(e.target.dataset.toggleId);
      }
    });

    tbody.addEventListener('click', (e) => {
      const deleteBtn = e.target.closest('[data-delete-id]');
      if (deleteBtn) {
        deleteSubscription(deleteBtn.dataset.deleteId);
      }
    });
  }

  // ─── Initialise ────────────────────────────────────────────
  function init() {
    loadState();
    initForm();
    initTableEvents();
    render();
  }

  // Wait for DOM
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
