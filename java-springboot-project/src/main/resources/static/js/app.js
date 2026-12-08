let authToken = null;

async function apiFetch(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(loginForm);
      try {
        const res = await apiFetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(formData.entries())),
        });
        authToken = res.token;
        window.location.href = '/dashboard.html';
      } catch (err) {
        document.getElementById('authMsg').textContent = err.message;
      }
    });
  }

  const analyzeForm = document.getElementById('analyzeForm');
  if (analyzeForm) {
    analyzeForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(analyzeForm).entries());
      payload.registrationFee = Number(payload.registrationFee || 0);
      try {
        const result = await apiFetch('/api/jobs/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        document.getElementById('resultOutput').innerHTML = `
          <div class="alert alert-secondary">
            <strong>Score: ${result.riskScore}/100 (${result.riskClassification})</strong>
            <p class="mb-0 mt-2 small">${result.summary}</p>
          </div>
        `;
      } catch (err) {
        document.getElementById('resultOutput').innerHTML = `<div class="alert alert-danger small">${err.message}</div>`;
      }
    });
  }
});
