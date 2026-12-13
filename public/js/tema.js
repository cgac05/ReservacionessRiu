(() => {
  const root = document.documentElement;
  try {
    if (localStorage.getItem('riu-theme') === 'dark') root.dataset.bsTheme = 'dark';
  } catch { /* Almacenamiento desactivado */ }
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('tema');
    if (!button) return;
    for (const input of document.querySelectorAll('.quick input')) {
      input.addEventListener('input', () => {
        if (/\s/.test(input.value)) input.value = input.value.replace(/\s/g, '');
      });
    }
    function sync() {
      const dark = root.dataset.bsTheme === 'dark';
      button.setAttribute('aria-pressed', String(dark));
      button.firstElementChild.className = dark ? 'ti ti-sun' : 'ti ti-moon';
    }
    sync();
    button.addEventListener('click', () => {
      root.dataset.bsTheme = root.dataset.bsTheme === 'dark' ? 'light' : 'dark';
      sync();
      try { localStorage.setItem('riu-theme', root.dataset.bsTheme); } catch { /* Solo esta página */ }
    });
  });
})();
